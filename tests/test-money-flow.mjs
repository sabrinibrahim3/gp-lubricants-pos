import assert from 'node:assert/strict';
import fs from 'node:fs';
const raw=fs.readFileSync('assets/gp-money-flow-math.js','utf8');
const {buildMoneyFlow}=await import('data:text/javascript;charset=utf-8,'+encodeURIComponent(raw));
const a=[
 {id:'s1Sales',name:'Shop 1 cash',balance_cents:50000000},
 {id:'CBE-1',name:'CBE Bank',balance_cents:25000000}
];
const tx=[
 {id:'sale',account_id:'s1Sales',delta_cents:20000000,transaction_date:'2026-12-20',created_at:'2026-12-20T10:00:00Z',description:'Today sale'},
 {id:'old',account_id:'s1Sales',delta_cents:5000000,transaction_date:'2026-12-20',created_at:'2026-12-20T10:05:00Z',description:'Older debt receipt'},
 {id:'out',account_id:'s1Sales',delta_cents:-10000000,transaction_date:'2026-12-21',created_at:'2026-12-21T10:00:00Z',description:'Cash to CBE',transaction_group:'g1'},
 {id:'in',account_id:'CBE-1',delta_cents:10000000,transaction_date:'2026-12-21',created_at:'2026-12-21T10:00:00Z',description:'Bank deposit',transaction_group:'g1'},
 {id:'future',account_id:'s1Sales',delta_cents:1000000,transaction_date:'2026-12-26',created_at:'2026-12-26T12:00:00Z',description:'Later collection'}
];
const result=buildMoneyFlow(a,tx,'2026-12-20','2026-12-21');
assert.equal(result.rows.length,4);
assert.equal(result.inTotal,35000000);
assert.equal(result.outTotal,10000000);
assert.equal(result.openingTotal,49000000);
assert.equal(result.closingTotal,74000000);
assert.equal(result.openingTotal+result.inTotal-result.outTotal,result.closingTotal);
assert.equal(result.opening.get('s1Sales'),34000000);
assert.equal(result.opening.get('CBE-1'),15000000);
assert.equal(result.rows.find(x=>x.id==='out').flowType,'Transfer / deposit');
assert.equal(result.rows.find(x=>x.id==='in').flowType,'Transfer / deposit');
assert.equal(result.rows.find(x=>x.id==='old').flowType,'Received');
const single=buildMoneyFlow([a[0]],tx,'2026-12-21','2026-12-21');
assert.equal(single.rows.length,1);
assert.equal(single.openingTotal,59000000);
assert.equal(single.closingTotal,49000000);
console.log('PASS: POS money flow balances, 200k today sale + 50k debt, deposit transfer, date cutoff, single account');
