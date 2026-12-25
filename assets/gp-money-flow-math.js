// Pure, read-only POS account movement math. Money is integer cents.
export function buildMoneyFlow(accounts,transactions,from,to){
 const relevant=new Set(accounts.map(x=>x.id));
 const valid=transactions.filter(x=>relevant.has(x.account_id)&&x.transaction_date>=from);
 const all=valid.slice().sort((a,b)=>String(a.transaction_date).localeCompare(String(b.transaction_date))||String(a.created_at||'').localeCompare(String(b.created_at||'') )||String(a.id).localeCompare(String(b.id)));
 const totalsFrom=new Map();
 for(const x of all)totalsFrom.set(x.account_id,(totalsFrom.get(x.account_id)||0)+Number(x.delta_cents||0));
 const opening=new Map(accounts.map(a=>[a.id,Number(a.balance_cents||0)-(totalsFrom.get(a.id)||0)]));
 const running=new Map(opening);
 const groups=new Map();
 for(const r of all){
  if(!r.transaction_group)continue;
  const g=groups.get(r.transaction_group)||[];g.push(r);groups.set(r.transaction_group,g);
 }
 function category(r){
  const pair=groups.get(r.transaction_group)||[];
  if(r.transaction_group&&pair.some(x=>x.id!==r.id&&x.account_id!==r.account_id&&Math.sign(Number(x.delta_cents))!==Math.sign(Number(r.delta_cents))))return 'Transfer / deposit';
  const t=String(r.description||'').toLowerCase();
  if(/deposit|transfer/.test(t))return 'Transfer / deposit';
  if(/expense|payment to|petty|supplier|refund/.test(t))return 'Expense / payment';
  if(/sale|receipt|collection|repayment|advance/.test(t))return 'Received';
  if(/adjust|opening|correct/.test(t))return 'Adjustment';
  return 'Other movement';
 }
 const rows=[];
 for(const r of all){
  if(r.transaction_date>to)continue;
  const balance=(running.get(r.account_id)||0)+Number(r.delta_cents||0);
  running.set(r.account_id,balance);
  rows.push({...r,running:balance,flowType:category(r)});
 }
 const inTotal=rows.reduce((n,r)=>n+Math.max(0,Number(r.delta_cents||0)),0);
 const outTotal=rows.reduce((n,r)=>n+Math.max(0,-Number(r.delta_cents||0)),0);
 const openingTotal=[...opening.values()].reduce((n,v)=>n+v,0);
 const closingTotal=[...running.values()].reduce((n,v)=>n+v,0);
 if(openingTotal+inTotal-outTotal!==closingTotal)throw Error('Money flow did not balance; report cancelled.');
 return {rows,opening,running,inTotal,outTotal,openingTotal,closingTotal};
}
