// Stage 0b integrity manifest smoke test. Verifies snapshot shape only.
// Passing this test does NOT mean the database has been reconstructed or matched.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const a=JSON.parse(fs.readFileSync('docs/stage0b-source-fingerprints.json','utf8'));
const b=JSON.parse(fs.readFileSync('docs/stage0b-secondary-fingerprints.json','utf8'));
assert.equal(a.stage0b_status,'PARTIAL — baseline replay and fingerprint comparison pending');
assert.equal(a.server_version,'17.12');
assert.equal(a.migration_sources.length,36);
assert.equal(a.functions.length,33);
assert.equal(a.policies.length,20);
assert.equal(a.tables.length,30);
assert.equal(b.indexes.length,42);
assert.equal(b.constraints.length,104);
assert.equal(b.triggers.length,13);
assert.equal(b.table_permissions.length,30);
assert.equal(b.storage_policies.length,3);
const hash=/^[a-f0-9]{64}$/;
for(const m of a.migration_sources)assert.match(m.sha256,hash);
for(const f of a.functions)assert.match(f.definition_sha256,hash);
for(const p of a.policies)assert.match(p.definition_sha256,hash);
for(const t of a.tables)assert.match(t.column_signature_sha256,hash);
for(const section of ['indexes','constraints','triggers','storage_policies'])
 for(const v of b[section])assert.match(v.definition_sha256,hash);
const anonInvoice=a.functions.find(f=>f.schema==='private'&&f.name==='pos_issue_invoice');
assert.ok(anonInvoice?.anon_execute===true,'Track known anon execute privilege until Stage 1 revoke');
assert.ok(!Object.keys(a).some(k=>k==='sql'||k==='secret'));
assert.ok(!Object.keys(b).some(k=>k==='sql'||k==='secret'));
const product=a.tables.find(t=>t.schema==='public'&&t.name==='products');
assert.ok(product&&product.rls===true);
console.log('PASS: source metadata fingerprints and known access-review flags; Stage 0b still PARTIAL');
