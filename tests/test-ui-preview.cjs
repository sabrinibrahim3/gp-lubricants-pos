const fs=require('node:fs');
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const html=fs.readFileSync('app/index.html','utf8');
const css=fs.readFileSync('app/css/app.css','utf8');
const ui=fs.readFileSync('app/js/main.js','utf8');
const mock=fs.readFileSync('app/js/mock.js','utf8');
const productSource=fs.readFileSync('app/js/products.js','utf8');
assert.match(html,/EDITABLE WORKSPACE/);
assert.match(html,/<meta\s+name="robots"\s+content="noindex">/);
const externalAssets=/<(?:script|link)\b[^>]*(?:src|href)\s*=\s*["'](?:https?:)?\/\//i;
assert.ok(!externalAssets.test(html),'Preview must not load external scripts or stylesheet/link resources');
for(const name of ['Beyan','Negash','Coop']) {
  assert.ok(!new RegExp('\\b'+name+'\\b','i').test(mock),'Potential real customer name in public mock data: '+name);
}
assert.match(mock,/products:\[\]/);
assert.match(mock,/customers:\[\]/);
assert.equal((productSource.match(/"grade":/g)||[]).length,35,'All 35 source product/packaging combinations must be present');
assert.ok(!/"shop1"|"shop2"|"sedil"|"store2"/.test(productSource),'Private stock counts must not be committed to public assets');
assert.match(ui,/stockSnapshotFile/);
assert.match(ui,/importStockSnapshot/);
assert.match(ui,/expectedStockSnapshotDate/);
assert.match(ui,/Snapshot loaded/);
assert.ok(!/stock:\{'Shop/.test(mock),'Do not ship fabricated stock balances');
assert.match(mock,/pending:\[\]/);
assert.match(mock,/money:\[\]/);
assert.ok(!/Demo Customer A|Sample Trading|Example Garage/.test(mock),'No customer examples in public pages');
assert.match(html,/Browser-session workspace/);
assert.match(html,/assets\/gp-general-petroleum-official\.webp/);
assert.match(css,/@media\(max-width:780px\)/);
for(const role of ['Shop 1','Shop 2','Admin / Owner'])assert.ok(ui.includes(role),'Missing role '+role);
for(const page of ['New Sale','Money In / Money Out','Check Stock','Close Day','Dispatch','Reports'])assert.ok(ui.includes(page),'Missing screen '+page);
assert.match(ui,/summary\(sessionRecords/);
assert.match(ui,/movementLines\(sessionRecords/);
assert.match(ui,/Automatic remainder/);
assert.match(ui,/Add to session sales/);
assert.match(ui,/Add tranche to session/);
assert.match(ui,/Add big customer/);
assert.match(ui,/const adminOnlyPages=new Set\(\['customers','products','receive','transfer'/);
assert.match(ui,/const roles=\['Shop 1','Shop 2','Admin \/ Owner'\]/);
assert.match(ui,/saleCustomerType/);
assert.match(ui,/customerTypeOptions/);
assert.match(ui,/Big Customer \(Cash\)/);
assert.match(ui,/Credit Customer/);
assert.match(ui,/Only Admin can register Big and Credit customers/);
assert.match(ui,/Only Admin may record warehouse stock receiving/);
assert.match(ui,/Only Admin can add products/);
assert.match(ui,/sessionRecords\.products\.push/);
assert.match(ui,/catalogSearch/);
assert.match(ui,/packagingOptions/);
assert.match(ui,/Record GP receipt in session/);
assert.match(ui,/Record expense in session/);
assert.match(ui,/Record deposit in session/);
assert.match(ui,/Print \/ Save PDF/);
assert.match(ui,/customerCatalog/);
assert.match(ui,/data-edit-customer/);
assert.match(ui,/sessionRecords/);
assert.match(ui,/No verified bank balance, physical stock or customer ledger was changed/);
assert.ok(!/createClient|https:\/\/.*supabase\.co|\.from\(|\.rpc\(|fetch\(/.test(ui),'Preview must not connect to a database');
assert.ok(!/createClient|https:\/\/.*supabase\.co|\.from\(|\.rpc\(|fetch\(/.test(mock),'Mock must not connect to a database');
assert.ok(!/localStorage|sessionStorage/.test(ui+mock),'Preview must not store sensitive state');
for(const f of ['app/js/main.js','app/js/mock.js','app/js/accounting.js','app/js/products.js'])execFileSync(process.execPath,['--check',f],{stdio:'pipe'});

const accounting=fs.readFileSync('app/js/accounting.js','utf8');
assert.ok(!/fetch\(|localStorage|sessionStorage|createClient|\.rpc\(/.test(accounting));
const a=new Function(accounting.replace(/^export /gm,'')+';return {summary,movementLines,inPeriod,accountCatalog};')();
const rec={
 stockReceipts:[{date:'2026-12-31',productId:1,product:'15W40 4×4L carton',qty:1000}],
 sales:[{date:'2026-12-31',productId:1,product:'15W40 4×4L carton',qty:500,total:50000000,paid:30000000,remainder:20000000,account:'Shop 1 Cash',ref:'TEST-S1',customer:'Test only'}],
 movements:[
  {date:'2026-12-31',type:'expense',account:'Shop 1 Cash',amount:1000000,note:'Transport',ref:'TEST-E1'},
  {date:'2026-12-31',type:'deposit',from:'Shop 1 Cash',to:'Semira Umer | CBE',amount:10000000,status:'pending',ref:'TEST-D1'},
  {date:'2026-12-31',type:'collection',account:'Shop 1 Cash',amount:4000000,note:'Old invoice',ref:'TEST-C1'}
 ]};
const view=a.summary(rec,'This month','2026-12-31');
assert.equal(view.received,1000);
assert.equal(view.sold,500);
assert.equal(view.byProduct[0].remaining,500);
assert.equal(view.gross,50000000);
assert.equal(view.paid,30000000);
assert.equal(view.due,20000000);
assert.equal(view.receiptDifference,0);
assert.equal(view.expenses,1000000);
assert.equal(view.deposits,10000000);
assert.equal(view.collectedOld,4000000);
const cash=a.movementLines(rec,'This month','Shop 1 Cash','2026-12-31');
assert.equal(cash.filter(x=>x.direction==='in').reduce((n,x)=>n+x.amount,0),34000000);
assert.equal(cash.filter(x=>x.direction==='out').reduce((n,x)=>n+x.amount,0),11000000);
assert.equal(a.movementLines(rec,'This month','Semira Umer | CBE','2026-12-31').length,0,'Pending deposit must not appear as bank received');
assert.equal(a.movementLines(rec,'This month','Deposits in Transit','2026-12-31').length,1);
assert.equal(a.summary(rec,'This month','2027-01-15').gross,0);
assert.equal(a.summary(rec,'This quarter','2026-12-31').gross,50000000);
assert.equal(a.summary(rec,'This year','2026-12-31').gross,50000000);
console.log('PASS: session-only reconciliation, cash classification, pending deposits, quantities, and periods');
