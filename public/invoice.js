const h=React.createElement;let root;
function unmount(){root?.unmount();root=null}
function mount(el){unmount();main.innerHTML='<div></div>';root=ReactDOM.createRoot(main.firstChild);root.render(el);scrollTo(0,0)}
const paise=i=>Math.round((+i.qty||0)*(+i.price||0)*100)-Math.round((+i.discount||0)*100);
function words(p){const a='Zero One Two Three Four Five Six Seven Eight Nine Ten Eleven Twelve Thirteen Fourteen Fifteen Sixteen Seventeen Eighteen Nineteen'.split(' '),t='  Twenty Thirty Forty Fifty Sixty Seventy Eighty Ninety'.split(' ');
 const w=n=>n<20?a[n]:n<100?t[n/10|0]+(n%10?' '+a[n%10]:''):[[1e7,'Crore'],[1e5,'Lakh'],[1e3,'Thousand'],[100,'Hundred']].filter(([v])=>n>=v).slice(0,1).map(([v,u])=>w(n/v|0)+' '+u+(n%v?' '+w(n%v):''))[0];
 return'Rupees '+w(Math.floor(p/100))+(p%100?' and '+w(p%100)+' Paise':'')+' Only'}
const field=(label,value,set,props={})=>h('label',null,label,h('input',{value,onChange:e=>set(e.target.value),...props}));
const select=(label,value,set,opts)=>h('label',null,label,h('select',{value,onChange:e=>set(e.target.value)},opts.map(([v,l])=>h('option',{key:v,value:v},l))));
function Editor({edit}){const old=edit?JSON.parse(edit.data):{},cases=D.cases.filter(c=>c.status==='OPEN'||c.id===edit?.case_id);
 const blank={name:'',qty:1,price:'',discount:''};
 const[v,setV]=React.useState({case_id:edit?.case_id||cases[0].id,date:edit?.date||today(),from:old.from||'',to:old.to||'',gstp:old.gstp??(S.gst?S.gstpct||'':''),notes:old.notes||'',adv:'',method:'Cash',ref:'',by:''});
 const[items,setItems]=React.useState(old.items||[blank]),[busy,setBusy]=React.useState(false),[uid]=React.useState(()=>crypto.randomUUID());
 const set=k=>x=>setV(o=>({...o,[k]:x})),upd=(n,k,x)=>setItems(l=>l.map((i,j)=>j===n?{...i,[k]:x}:i));
 const c=caseOf(v.case_id),p=person('P',c.patient_id),acc={kind:'P',case_id:c.id,person_id:c.patient_id};
 const prev=net(edit?acct(edit).filter(x=>x.id<edit.id):acct(acc));
 const extra=Math.round((old.extra||0)*100)-Math.round((old.discount||0)*100),taxable=items.reduce((s,i)=>s+paise(i),0)+extra,gst=Math.round(taxable*(+v.gstp||0)/100),adv=Math.round((+v.adv||0)*100);
 async function save(ev){ev.preventDefault();if(v.from&&v.to&&v.from>v.to)return alert('Billing period: From is after To');setBusy(true);
  const data={items,from:v.from,to:v.to,period:v.from||v.to?`${v.from} to ${v.to}`:'',notes:v.notes,gstp:v.gstp,extra:old.extra||0,discount:old.discount||0};
  const ok=await post('entry',{type:'B',kind:'P',id:edit?.id,case_id:c.id,date:v.date,uid:edit?edit.uid:uid,data,advance:{amount:v.adv,data:{method:v.method,ref:v.ref,by:v.by}}});
  if(ok)location.hash==='#Invoices'?render():location.hash='Invoices';else setBusy(false)}
 return h('form',{onSubmit:save},h('h1',null,edit?'Edit '+edit.no:'New invoice'),
  h('div',{className:'card fg'},edit?h('label',null,'Patient',h('input',{value:p.name,disabled:true})):select('Patient',v.case_id,set('case_id'),cases.map(c=>[c.id,person('P',c.patient_id).name])),
   field('Contact number',p.phone||'',()=>{},{disabled:true}),field('Invoice date',v.date,set('date'),{type:'date',required:true}),field('Billing from',v.from,set('from'),{type:'date'}),field('Billing to',v.to,set('to'),{type:'date'})),
  h('div',{className:'card'},h('h3',null,'Services'),h('datalist',{id:'svc'},S.services.split(/[;\n]/).map(s=>h('option',{key:s,value:s.trim()}))),
   items.map((i,n)=>h('div',{className:'line',key:n},[['name','Service description'],['qty','Qty / days / hours'],['price','Rate ₹'],['discount','Discount ₹']].map(([k,ph])=>h('input',{key:k,placeholder:ph,'aria-label':ph,value:i[k]||'',onChange:e=>upd(n,k,e.target.value),...(k==='name'?{list:'svc',required:true}:{type:'number',step:'any',min:0,required:k!=='discount'})})),h('b',null,rs(paise(i))),h('button',{type:'button',disabled:items.length<2,onClick:()=>setItems(items.filter((_,j)=>j!==n))},'✕'))),
   h('button',{type:'button',onClick:()=>setItems([...items,blank])},'+ Add service')),
  h('div',{className:'card fg'},S.gst&&field('GST %',v.gstp,set('gstp'),{type:'number',min:0,max:100,step:'any'}),field('Notes (optional)',v.notes,set('notes'),{placeholder:'Notes or terms'}),
   !edit&&[h(React.Fragment,{key:'a'},field('Advance paid ₹',v.adv,set('adv'),{type:'number',min:0,step:'any',placeholder:'0'}),select('Payment mode',v.method,set('method'),['Cash','UPI','Bank Transfer','Card','Other'].map(x=>[x,x])),field('Transaction reference',v.ref,set('ref'),{placeholder:'Optional'}),field('Received by',v.by,set('by'),{placeholder:'Staff name'}))]),
  h('div',{className:'card'},h('p',null,`Grand total ${rs(taxable+gst)} · Previous balance ${rs(prev)} · Balance due ${rs(prev+taxable+gst-adv)}`),h('button',{disabled:busy},'Save invoice'),h('button',{type:'button',onClick:render},'Cancel')))}
function invoiceForm(id){const e=id&&D.ledger.find(x=>x.id==id);if(e&&caseOf(e.case_id).status!=='OPEN')return alert('Reopen the case first');if(!e&&!D.cases.some(c=>c.status==='OPEN'))return alert('Open a care case first (Active Cases page).');mount(h(Editor,{edit:e}))}
function Invoice({e}){const d=JSON.parse(e.data||'{}'),f=figures(e),p=person('P',e.person_id),ref=React.useRef();
 const all=acct(e),next=all.find(x=>x.type==='B'&&x.id>e.id),pays=all.filter(x=>x.type==='R'&&x.id>e.id&&(!next||x.id<next.id)).map(x=>JSON.parse(x.data||'{}'));
 const join=k=>[...new Set(pays.map(x=>x[k]).filter(Boolean))].join(', ')||'-';
 const gross=d.items.reduce((s,i)=>s+Math.round(i.qty*i.price*100),0)+Math.round((d.extra||0)*100),off=d.items.reduce((s,i)=>s+Math.round((i.discount||0)*100),0)+Math.round((d.discount||0)*100);
 const row=(l,x,b)=>h('tr',{key:l},h('td',null,b?h('b',null,l):l),h('td',{className:'r'},b?h('b',null,x):x));
 const pdf=()=>window.html2pdf?html2pdf().set({margin:8,filename:e.no+'.pdf',html2canvas:{scale:2},jsPDF:{format:'a4'},pagebreak:{mode:['css','legacy']}}).from(ref.current).save():alert('PDF tool did not load. Use Print and choose Save as PDF.');
 const contact=[S.phone,S.alt,S.email].filter(Boolean).join(' · ');
 return h(React.Fragment,null,h('div',{className:'noprint'},h('button',{onClick:()=>print()},'Print Invoice'),h('button',{onClick:pdf},'Download PDF'),h('button',{onClick:render},'Back')),
  h('div',{className:'sheet',ref},h('header',null,h('div',null,S.logo&&h('img',{className:'logo',src:S.logo}),h('h2',null,S.name),S.managed&&h('div',null,'Managed by '+S.managed),h('div',null,S.address),h('div',null,contact),S.gst&&h('div',null,'GSTIN: '+S.gst)),h('div',{className:'r'},h('h2',null,'INVOICE'+(e.void?' (VOID)':'')),h('div',null,e.no),h('div',null,'Date: '+e.date),h('b',null,f.status))),
   h('p',null,h('b',null,'Billed to: '+p.name),h('br'),'Contact: '+p.phone,d.period&&[h('br',{key:1}),'Billing period: '+d.period]),
   h('table',null,h('thead',null,h('tr',null,['Sl. No.','Service Description','Qty / Days / Hours','Rate (₹)','Discount (₹)','Amount (₹)'].map(x=>h('th',{key:x},x)))),h('tbody',null,d.items.map((i,n)=>h('tr',{key:n},[n+1,i.name,i.qty,rs(i.price*100),rs((i.discount||0)*100),rs(paise(i))].map((x,j)=>h('td',{key:j},x)))))),
   h('table',{className:'sum'},h('tbody',null,row('Subtotal',rs(gross)),row('Discount',rs(off)),d.gst>0&&row(`GST (${d.gstp}%)`,rs(d.gst)),row('Grand Total',rs(e.amount),1),f.prev>0&&row('Previous balance',rs(f.prev)),row('Advance / amount paid',rs(f.paid)),row('Balance Due',rs(f.left),1))),
   h('p',null,h('b',null,'Grand total in words: '),words(e.amount)),h('p',null,`Payment mode: ${join('method')} · Reference: ${join('ref')} · Received by: ${join('by')}`),h('p',null,d.notes),h('p',null,S.terms),
   h('footer',null,h('div',{className:'r'},S.sign&&h('img',{className:'logo',src:S.sign}),h('p',null,'Authorised signature')),h('p',{style:{textAlign:'center'}},h('b',null,S.thanks),h('br'),contact))))}
function viewInvoice(e){mount(h(Invoice,{e}))}
