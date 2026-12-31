const fs=require('node:fs');
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const html=fs.readFileSync('app/index.html','utf8');
const css=fs.readFileSync('app/css/app.css','utf8');
const ui=fs.readFileSync('app/js/main.js','utf8');
const mock=fs.readFileSync('app/js/mock.js','utf8');
assert.match(html,/EDITABLE WORKSPACE/);
assert.match(html,/<meta\s+name="robots"\s+content="noindex">/);
const externalAssets=/<(?:script|link)\b[^>]*(?:src|href)\s*=\s*["'](?:https?:)?\/\//i;
assert.ok(!externalAssets.test(html),'Preview must not load external scripts or stylesheet/link resources');
for(const name of ['Beyan','Negash','Coop']) {
  assert.ok(!new RegExp('\\b'+name+'\\b','i').test(mock),'Potential real customer name in public mock data: '+name);
}
for(const name of ['Demo Customer A','Sample Trading','Example Garage']) {
  assert.ok(mock.includes(name),'Expected clearly fictitious customer: '+name);
}
assert.match(html,/Browser-session workspace/);
assert.match(html,/assets\/gp-general-petroleum-official\.webp/);
assert.match(css,/@media\(max-width:780px\)/);
for(const role of ['Shop 1','Shop 2','Warehouse','Admin / Owner'])assert.ok(ui.includes(role),'Missing role '+role);
for(const page of ['New Sale','Money In / Money Out','Check Stock','Close Day','Dispatch','Reports'])assert.ok(ui.includes(page),'Missing screen '+page);
assert.match(ui,/rpt_account_statement/);
assert.match(ui,/Automatic remainder/);
assert.match(ui,/Add to session sales/);
assert.match(ui,/Add tranche to session/);
assert.match(ui,/Add big customer/);
assert.match(ui,/customerCatalog/);
assert.match(ui,/data-edit-customer/);
assert.match(ui,/sessionRecords/);
assert.match(ui,/No bank balance, stock or customer balance was changed/);
assert.ok(!/createClient|https:\/\/.*supabase\.co|\.from\(|\.rpc\(|fetch\(/.test(ui),'Preview must not connect to a database');
assert.ok(!/createClient|https:\/\/.*supabase\.co|\.from\(|\.rpc\(|fetch\(/.test(mock),'Mock must not connect to a database');
assert.ok(!/localStorage|sessionStorage/.test(ui+mock),'Preview must not store sensitive state');
for(const f of ['app/js/main.js','app/js/mock.js'])execFileSync(process.execPath,['--check',f],{stdio:'pipe'});
console.log('PASS: GP UI preview is syntactically valid, role-complete and safely mock-only');
