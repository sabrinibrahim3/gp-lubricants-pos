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
const a=new Function(accounting.replace(/^export /gm,'')+';return {summary,movementLines,inPeriod,accountCatalog,creditAllowed,saleQuantityPieces,BANKS,EXTERNAL_COMPANIES};')();
assert.ok(!a.BANKS.includes('Nova'),'Nova must never be classified as bank');
assert.ok(!a.accountCatalog.some(x=>x.bank==='Nova'||x.id.includes('Nova')),'Nova must not appear among bank accounts');
assert.deepEqual(a.EXTERNAL_COMPANIES,[{name:'Nova',associatedWith:'Aman',category:'external_company'}]);
assert.match(ui,/External companies — not banks/);
const rec={
 stockReceipts:[{date:'2026-12-31',productId:1,product:'15W40 4×4L carton',qty:1000}],
 sales:[{date:'2026-12-31',productId:1,product:'15W40 4×4L carton',qty:500,total:50000000,paid:30000000,remainder:20000000,account:'Shop 1 Cash',ref:'TEST-S1',customer:'Test only'}],
 movements:[
  {date:'2026-12-31',type:'expense',account:'Shop 1 Cash',amount:1000000,note:'Transport',ref:'TEST-E1'},
  {date:'2026-12-31',type:'deposit',from:'Shop 1 Cash',to:'Semira Umer | CBE',amount:10000000,status:'pending',ref:'TEST-D1'},
  {date:'2026-12-31',type:'collection',account:'Shop 1 Cash',amount:4000000,note:'Old invoice',ref:'TEST-C1'}
 ]};
const view=a.summary(rec,'This month','2026-12-31');
assert.ok(!('received' in view)&&!('sold' in view),'Do not aggregate mixed stock units');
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

// C1: strict credit limits, including existing debt and zero-credit accounts.
assert.equal(a.creditAllowed({limit:0,debt:0,existingUnpaid:0,newUnpaid:1}),false);
assert.equal(a.creditAllowed({limit:0,debt:0,existingUnpaid:0,newUnpaid:0}),true);
assert.equal(a.creditAllowed({limit:100,debt:90,existingUnpaid:5,newUnpaid:6}),false);
assert.equal(a.creditAllowed({limit:100,debt:90,existingUnpaid:5,newUnpaid:5}),true);
assert.equal(a.creditAllowed({limit:100,debt:101,existingUnpaid:0,newUnpaid:1}),false);
assert.match(ui,/creditAllowed\(\{limit:registered.limit,debt:registered.debt/);
// C2: each product/packaging is separate, no physical totals across mixed pack types.
const mixed=a.summary({
 stockReceipts:[{date:'2026-12-31',productId:1,product:'15W40 4x4',qty:8},{date:'2026-12-31',productId:2,product:'SAE 140 25L',qty:2}],
 sales:[{date:'2026-12-31',productId:1,product:'15W40 4x4',qty:4,total:100,paid:100,remainder:0}],
 movements:[]
},'This month','2026-12-31');
assert.equal(mixed.byProduct.length,2);
assert.deepEqual(mixed.byProduct.map(p=>p.remaining),[4,2]);
assert.ok(!('received' in mixed)&&!('sold' in mixed));
assert.ok(!/a\.received\+|a\.sold\+|a\.received-a\.sold/.test(ui));
// C3: sale quantity is explicit per piece or full pack; stock is always individual units.
assert.equal(a.saleQuantityPieces(3,'pack',4),12);
assert.equal(a.saleQuantityPieces(3,'pcs',4),3);
assert.equal(a.saleQuantityPieces(2,'pack',12),24);
assert.throws(()=>a.saleQuantityPieces(1.5,'pack',4));
assert.throws(()=>a.saleQuantityPieces(1,'invalid',4));
assert.match(ui,/id="saleUnit"/);
assert.match(ui,/qty:pieces,enteredQty:qty,sellingUnit:state.saleUnit/);
console.log('PASS: C1-C3 credit limits, mixed stock units and sale pack conversion');
console.log('PASS: session-only reconciliation, cash classification, pending deposits, quantities, and periods');
