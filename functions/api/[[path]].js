const F={patients:['gender','name','phone','alt','guardian','address','start','service','rate','notes'],staff:['gender','name','phone','alt','address','job','start','daily','monthly','notes']};
const ALL={settings:['k','v'],patients:['id',...F.patients],staff:['id',...F.staff],cases:['id','patient_id','staff_id','start','end','status'],ledger:['id','type','kind','case_id','person_id','date','amount','no','uid','data','void']};
const BAL="SELECT COALESCE(SUM(CASE type WHEN 'B' THEN amount ELSE -amount END),0) FROM ledger WHERE void=0 AND kind=? AND case_id=? AND person_id=?";
const fail=m=>{throw new Error(m)};
const ins=(db,t,cols,o)=>db.prepare(`INSERT INTO ${t}(${cols}) VALUES(${cols.map(()=>'?')})`).bind(...cols.map(c=>o[c]??null));
const close=(db,id)=>db.prepare("UPDATE cases SET status='CLOSED' WHERE id=?1 AND COALESCE(end,'')<>'' AND NOT EXISTS(SELECT 1 FROM ledger WHERE case_id=?1 AND void=0 GROUP BY kind,person_id HAVING SUM(CASE type WHEN 'B' THEN amount ELSE -amount END)<>0)").bind(id).run();
async function dump(db){const o={};for(const t in ALL)o[t]=(await db.prepare(`SELECT * FROM ${t}`).all()).results;return o}

async function act(db,a,b){
 if(a==='person'){const t=b.table;F[t]||fail('Bad table');b.name?.trim()||fail('Name is required');/^\d{10}$/.test(b.phone||'')||fail('Phone must be 10 digits');
  if(b.id)return db.prepare(`UPDATE ${t} SET ${F[t].map(c=>c+'=?')} WHERE id=?`).bind(...F[t].map(c=>b[c]??null),b.id).run();
  return ins(db,t,F[t],b).run()}
 if(a==='case'){
  if(b.id){await db.prepare("UPDATE cases SET staff_id=?,end=? WHERE id=? AND status='OPEN'").bind(b.staff_id||null,b.end||null,b.id).run();return close(db,b.id)}
  return ins(db,'cases',['patient_id','staff_id','start'],b).run()}
 if(a==='reopen')return db.prepare("UPDATE cases SET status='OPEN',end=NULL WHERE id=?").bind(b.id).run();
 if(a==='entry'){
  const c=await db.prepare('SELECT * FROM cases WHERE id=?').bind(b.case_id).first();c||fail('Select a case');
  const bill=b.type==='B',P=b.kind==='P';(bill||b.type==='R')&&(P||b.kind==='S')||fail('Bad entry');
  if(bill&&c.status!=='OPEN')fail('Case is closed. Reopen it first.');
  const person=P?c.patient_id:+b.person_id;person||fail('No caregiver selected');
  let amount=Math.round(+b.amount*100),data=b.data||{};
  if(bill){const items=(data.items||[]).map(i=>({name:String(i.name).trim(),qty:+i.qty,price:+i.price,discount:+i.discount||0}));
   items.length&&items.every(i=>i.name&&i.qty>0&&i.price>=0&&i.discount>=0&&Math.round(i.qty*i.price*100)>=Math.round(i.discount*100))||fail('Check item name, quantity and price');
   const extra=+data.extra||0,discount=+data.discount||0;extra>=0&&discount>=0||fail('Charges and discount cannot be negative');
   amount=items.reduce((s,i)=>s+Math.round(i.qty*i.price*100)-Math.round(i.discount*100),0)+Math.round(extra*100)-Math.round(discount*100);
   const gstp=+data.gstp||0;gstp>=0&&gstp<=100||fail('GST must be between 0 and 100');const gst=Math.round(amount*gstp/100);amount+=gst;data={...data,items,extra,discount,gstp,gst}}
  amount>0&&b.date&&b.uid||fail('Enter a date and an amount above zero');
  const key=[b.kind,c.id,person],adv=Math.round((+b.advance?.amount||0)*100);
  if(b.id){const r=await db.prepare(`UPDATE ledger SET date=?,amount=?,data=? WHERE id=? AND type='B' AND void=0 AND case_id=? AND (${BAL})-amount+?>=0`).bind(b.date,amount,JSON.stringify(data),b.id,c.id,...key,amount).run();
   r.meta.changes||fail('Cannot save: the new total is less than what was already paid');return close(db,c.id)}
  if(bill&&adv){adv>0&&adv<=Object.values(await db.prepare(BAL).bind(...key).first())[0]+amount||fail('Advance is more than the amount due')}
  const s=await db.prepare("SELECT v FROM settings WHERE k='prefix'").first();
  const prefix=bill?(P?(s?.v||'VHC'):'SAL'):(P?'RCPT':'VCH');
  // one statement, so numbering and the overpayment check cannot race
  const r=await db.prepare(`INSERT INTO ledger(type,kind,case_id,person_id,date,amount,uid,data,no) SELECT ?,?,?,?,?,?,?,?,printf('%s-%05d',?,(SELECT COUNT(*)+1 FROM ledger WHERE type=? AND kind=?)) WHERE ?='B' OR (${BAL})>=?`)
   .bind(b.type,...key,b.date,amount,b.uid,JSON.stringify(data),prefix,b.type,b.kind,b.type,...key,amount).run();
  r.meta.changes||fail('Payment is more than the outstanding balance');
  if(bill&&adv)await act(db,'entry',{...b,type:'R',amount:adv/100,advance:null,uid:b.uid+'-adv',data:b.advance.data});
  return close(db,c.id)}
 if(a==='void'){const e=await db.prepare('SELECT * FROM ledger WHERE id=? AND void=0').bind(b.id).first();e||fail('Not found');
  const c=await db.prepare('SELECT status FROM cases WHERE id=?').bind(e.case_id).first();c.status==='OPEN'||fail('Reopen the case first');
  if(e.type==='B'){const bal=Object.values(await db.prepare(BAL).bind(e.kind,e.case_id,e.person_id).first())[0];bal>=e.amount||fail('Void the related payments first')}
  await db.prepare('UPDATE ledger SET void=1 WHERE id=?').bind(e.id).run();return close(db,e.case_id)}
 if(a==='settings')return db.batch(Object.entries(b).map(([k,v])=>db.prepare('INSERT OR REPLACE INTO settings VALUES(?,?)').bind(k,v)));
 if(a==='restore'){Object.keys(ALL).every(t=>Array.isArray(b[t]))||fail('Invalid backup file');
  return db.batch([...Object.keys(ALL).reverse().map(t=>db.prepare(`DELETE FROM ${t}`)),...Object.keys(ALL).flatMap(t=>b[t].map(r=>ins(db,t,ALL[t],r)))])}
 if(a==='sample'){(await db.prepare('SELECT 1 FROM patients UNION SELECT 1 FROM staff').first())&&fail('Sample data only loads into an empty database');
  return db.batch(["INSERT INTO patients(id,name,phone,guardian,address,start,service) VALUES(1,'Rajesh Kumar','9876543210','Suresh Kumar','Bengaluru, Karnataka','2026-12-01','Home Care Assistance')",
  "INSERT INTO staff(id,name,phone,address,job,start,daily) VALUES(1,'Priya Sharma','9876501234','Bengaluru, Karnataka','Caretaker','2026-12-01',800)",
  "INSERT INTO cases(id,patient_id,staff_id,start) VALUES(1,1,1,'2026-12-01')",
  `INSERT INTO ledger(type,kind,case_id,person_id,date,amount,no,uid,data) VALUES('B','P',1,1,'2026-12-01',100000,'SAMPLE-1','s1','{"items":[{"name":"Diapers","qty":1,"price":500},{"name":"Medical Supplies","qty":1,"price":300},{"name":"Other Expenses","qty":1,"price":200}]}'),('B','S',1,1,'2026-12-01',80000,'SAMPLE-2','s2','{"items":[{"name":"Daily Care Service","qty":1,"price":800}]}')`,
  "INSERT OR REPLACE INTO settings VALUES('sample','1')"].map(q=>db.prepare(q)))}
 if(a==='reset'){(await db.prepare("SELECT 1 FROM settings WHERE k='sample' AND v='1'").first())||fail('Not in sample mode');
  return db.batch(['ledger','cases','patients','staff',"settings WHERE k='sample'"].map(t=>db.prepare('DELETE FROM '+t)))}
 fail('Unknown action')}

// tables are created automatically; IF NOT EXISTS keeps existing data
const SCHEMA=[
 "CREATE TABLE IF NOT EXISTS settings(k TEXT PRIMARY KEY, v TEXT)",
 "CREATE TABLE IF NOT EXISTS patients(id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, phone TEXT, alt TEXT, guardian TEXT, address TEXT, start TEXT, service TEXT, rate REAL, notes TEXT)",
 "CREATE TABLE IF NOT EXISTS staff(id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, phone TEXT, alt TEXT, address TEXT, job TEXT, start TEXT, daily REAL, monthly REAL, notes TEXT)",
 "CREATE TABLE IF NOT EXISTS cases(id INTEGER PRIMARY KEY AUTOINCREMENT, patient_id INTEGER NOT NULL REFERENCES patients(id), staff_id INTEGER REFERENCES staff(id), start TEXT, end TEXT, status TEXT NOT NULL DEFAULT 'OPEN')",
 "CREATE UNIQUE INDEX IF NOT EXISTS one_open ON cases(patient_id) WHERE status='OPEN'",
 "CREATE TABLE IF NOT EXISTS ledger(id INTEGER PRIMARY KEY AUTOINCREMENT, type TEXT, kind TEXT, case_id INTEGER REFERENCES cases(id), person_id INTEGER, date TEXT, amount INTEGER CHECK(amount>0), no TEXT UNIQUE, uid TEXT UNIQUE, data TEXT, void INTEGER DEFAULT 0)"
];

export async function onRequest({request,env,params}){
 try{
  if(!env.DB)fail('Database not connected: add a D1 binding named DB in the Pages settings, then redeploy');
  await env.DB.batch(SCHEMA.map(q=>env.DB.prepare(q)));
  for(const t of ['patients','staff'])try{await env.DB.prepare(`ALTER TABLE ${t} ADD COLUMN gender TEXT`).run()}catch{/* already added */}
  if(request.method==='GET')return Response.json(await dump(env.DB));
  // blocks cross-site form posts
  if(!request.headers.get('content-type')?.startsWith('application/json'))fail('JSON only');
  await act(env.DB,params.path[0],await request.json());return Response.json({ok:1})
 }catch(e){return Response.json({error:/UNIQUE/.test(e.message)?'Duplicate: already saved, or this patient already has an open case':e.message},{status:400})}
}
