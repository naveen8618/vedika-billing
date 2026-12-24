CREATE TABLE IF NOT EXISTS settings(k TEXT PRIMARY KEY, v TEXT);
CREATE TABLE IF NOT EXISTS patients(id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, phone TEXT, alt TEXT, guardian TEXT, address TEXT, start TEXT, service TEXT, rate REAL, notes TEXT);
CREATE TABLE IF NOT EXISTS staff(id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, phone TEXT, alt TEXT, address TEXT, job TEXT, start TEXT, daily REAL, monthly REAL, notes TEXT);
CREATE TABLE IF NOT EXISTS cases(id INTEGER PRIMARY KEY AUTOINCREMENT, patient_id INTEGER NOT NULL REFERENCES patients(id), staff_id INTEGER REFERENCES staff(id), start TEXT, end TEXT, status TEXT NOT NULL DEFAULT 'OPEN');
CREATE UNIQUE INDEX IF NOT EXISTS one_open ON cases(patient_id) WHERE status='OPEN';
-- type: B=bill/salary, R=receipt/voucher. kind: P=patient, S=staff. amount is in paise.
CREATE TABLE IF NOT EXISTS ledger(id INTEGER PRIMARY KEY AUTOINCREMENT, type TEXT, kind TEXT, case_id INTEGER REFERENCES cases(id), person_id INTEGER, date TEXT, amount INTEGER CHECK(amount>0), no TEXT UNIQUE, uid TEXT UNIQUE, data TEXT, void INTEGER DEFAULT 0);
