// GP POS Money Flow — read-only, on-demand account ledger.
export function showMoneyFlow(root,{accounts,query,money,esc,ethiopiaDate,roleAdmin,assigned,onBack,printPanel}){
 const mine=accounts.filter(a=>roleAdmin()||a.shop_id===assigned());
 const aById=new Map(mine.map(a=>[a.id,a]));
 const e=esc,m=money,el=id=>root.querySelector('#'+id);
 const today=ethiopiaDate(),start=today.slice(0,7)+'-01';
 const css=String.raw`
 .flow-page{max-width:1280px;margin:auto}
 .flow-title{display:flex;align-items:center;flex-wrap:wrap;gap:10px;justify-content:space-between;margin-bottom:10px}
 .flow-title h2{font-size:1.3rem;margin:0}.flow-title p{color:#5c6d7d;margin:5px 0}
 .flow-filters{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;align-items:end}
 .flow-filters label{display:block;white-space:normal}
 .flow-filters button{margin:0;min-height:43px}
 .flow-metrics{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin:12px 0}
 .flow-metric{padding:13px;border-radius:10px;background:#f5f8fb;border:1px solid #dce5ee;min-width:0}
 .flow-metric b{display:block;font-size:1.13rem;white-space:normal;overflow-wrap:anywhere}
 .flow-metric small{font-weight:650}
 .flow-scroll{overflow-x:auto}
 .flow-table{width:100%;min-width:790px;border-collapse:collapse;font-size:13px}
 .flow-table th{font-size:12px;color:#405268;background:#edf2f7;white-space:nowrap}
 .flow-table td,.flow-table th{padding:9px 8px;border-bottom:1px solid #e0e6ec}
 .flow-table tr:nth-child(even) td{background:#fafbfd}
 .flow-money{font-weight:700;text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
 .flow-money.in{color:#177245}.flow-money.out{color:#b45309}
 .flow-chip{display:inline-block;border:1px solid #dce3ec;background:#f4f6f9;border-radius:20px;font-size:11px;padding:3px 6px}
 .flow-tools{display:flex;flex-wrap:wrap;gap:7px;margin:12px 0}
 .flow-tools button{min-height:40px}
 .flow-status{padding:8px 0;color:#44596a}
 .flow-notice{font-size:12px;color:#526477}
 .flow-account-list{display:grid;grid-template-columns:repeat(auto-fit,minmax(175px,1fr));gap:8px;margin-top:12px}
 .flow-account{padding:12px;border:1px solid #dae3ee;border-radius:8px}
 .flow-account b,.flow-account span{display:block}
 @media(max-width:780px){.flow-filters{grid-template-columns:1fr 1fr}.flow-metrics{grid-template-columns:1fr 1fr}.flow-title h2{font-size:1.18rem}.flow-money{font-size:12px}
 .flow-table{min-width:0!important}.flow-table thead{display:none}.flow-table tbody tr{display:block;border:1px solid #dce5ec;border-radius:10px;margin:10px 0;background:white;overflow:hidden}.flow-table tbody td{display:flex;gap:10px;justify-content:space-between;align-items:flex-start;text-align:right!important;min-height:33px;white-space:normal!important;overflow-wrap:anywhere}.flow-table td::before{content:attr(data-label);font-size:12px;color:#576a7c;flex:0 0 85px;text-align:left;font-weight:650}.flow-table td[colspan]::before{content:none}.flow-table td[colspan]{display:block;text-align:left!important}
 }
 @media(max-width:450px){.flow-filters{grid-template-columns:1fr}.flow-metrics{grid-template-columns:1fr 1fr}.flow-metric{padding:9px}.flow-metric b{font-size:1rem}}
 `;
 const style=document.createElement('style');style.textContent=css;root.append(style);
 const html=`<section class="flow-page">
 <div class="flow-title"><div><h2>Money In / Money Out</h2><p>Cash and bank movements — like your daily handwritten flow book.</p></div><button class="secondary" id="flowBack">← Back</button></div>
 <div class="card">
 <div class="flow-filters">
 <div><label>From date</label><input type="date" id="flowFrom" value="\${start}"></div>
 <div><label>To date</label><input type="date" id="flowTo" value="\${today}"></div>
 <div><label>Account</label><select id="flowAccount"><option value="">All visible accounts</option>\${mine.map(a=>'<option value="'+e(a.id)+'">'+e(a.name)+'</option>').join('')}</select></div>
 <div><button id="flowRun" type="button">Show movements</button></div>
 </div>
 <div class="flow-tools"><button id="flowPrint" class="secondary" disabled>Print / Save PDF</button><button id="flowCSV" class="secondary" disabled>Export Excel-compatible CSV</button></div>
 <p class="flow-notice">Money in/out means movements in POS accounts, not necessarily sales or profit. Transfers between cash and banks appear on both accounts; they are not additional customer payments.</p>
 <div id="flowStatus" class="flow-status">Choose the period to view transactions.</div>
 <div id="flowSummary"></div>
 <div id="flowResult"></div>
 </div>
 </section>`;
 root.insertAdjacentHTML('beforeend',html);
 let currentRows=[],currentAccounts=[],currentSummary='';
 el('flowBack').onclick=()=>onBack();
 const sum=(rows)=>rows.reduce((s,r)=>s+Number(r.delta_cents||0),0);
 const toCents=n=>Math.round(Number(n||0));
 function classify(r,all){
  const text=(r.description||'').toLowerCase();
  const group=r.transaction_group;
  if(group&&all.some(x=>x.transaction_group===group&&x.id!==r.id&&x.account_id!==r.account_id&&Math.sign(Number(x.delta_cents))!==Math.sign(Number(r.delta_cents))))return 'Transfer / deposit';
  if(/deposit|transfer|tranche load cash movement/.test(text))return 'Transfer / deposit';
  if(/expense|payment to|petty|supplier|refund/.test(text))return 'Expense / payment';
  if(/sale|receipt|collection|repayment|advance/.test(text))return 'Received';
  if(/adjust|opening|correct/.test(text))return 'Adjustment';
  return 'Other movement';
 }
 function csvCell(v){return '"'+String(v??'').replace(/"/g,'""')+'"'}
 function exportCsv(){
  const headers=['Date','Account','Type','Details','Reference','Money In ETB','Money Out ETB','Running balance ETB'];
  const rows=currentRows.map(r=>[r.transaction_date,aById.get(r.account_id)?.name||r.account_id,r.flowType,r.description||'',r.reference||'',r.delta_cents>0?(r.delta_cents/100).toFixed(2):'',r.delta_cents<0?(-r.delta_cents/100).toFixed(2):'',(r.running/100).toFixed(2)]);
  const data='\ufeff'+[headers,...rows].map(r=>r.map(csvCell).join(',')).join('\r\n');
  const url=URL.createObjectURL(new Blob([data],{type:'text/csv;charset=utf-8;'}));
  const anchor=document.createElement('a');anchor.href=url;anchor.download='GP-money-flow-'+el('flowFrom').value+'-to-'+el('flowTo').value+'.csv';document.body.append(anchor);anchor.click();anchor.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);
 }
 el('flowCSV').onclick=exportCsv;
 el('flowPrint').onclick=()=>{
  const header='<table><thead><tr><th>Date</th><th>Account</th><th>Details</th><th>Type</th><th>Reference</th><th>Money In</th><th>Money Out</th><th>Running</th></tr></thead><tbody>';
  const allRows=currentRows.map(r=>'<tr><td>'+e(r.transaction_date)+'</td><td>'+e(aById.get(r.account_id)?.name||r.account_id)+'</td><td>'+e(r.description||'—')+'</td><td>'+e(r.flowType)+'</td><td>'+e(r.reference||'—')+'</td><td>'+(r.delta_cents>0?e(m(r.delta_cents)):'')+'</td><td>'+(r.delta_cents<0?e(m(-r.delta_cents)):'')+'</td><td>'+e(m(r.running))+'</td></tr>').join('');
  printPanel('GP Money In / Money Out — '+el('flowFrom').value+' to '+el('flowTo').value,currentSummary+header+allRows+'</tbody></table>');
 };
 async function run(){
  const from=el('flowFrom').value,to=el('flowTo').value,account=el('flowAccount').value;
  if(!from||!to||from>to){el('flowStatus').textContent='Choose a valid date range.';return}
  if(!mine.length){el('flowStatus').textContent='No authorized accounts available.';return}
  el('flowRun').disabled=true;el('flowPrint').disabled=true;el('flowCSV').disabled=true;
  el('flowSummary').innerHTML='';el('flowResult').innerHTML='';el('flowStatus').textContent='Loading actual account entries from Supabase…';
  try{
   // All entries FROM the selected date are needed to derive opening balances
   // from each account's current POS balance, including later-dated corrections.
   const accountSet=new Set(account?[account]:mine.map(a=>a.id));
   const all=await query('account_transactions','*',q=>q.gte('transaction_date',from));
   const selected=account?[aById.get(account)]:mine;
   const {buildMoneyFlow}=await import('./gp-money-flow-math.js?v=1');
   const {rows:ledger,opening:openings,running,inTotal,outTotal,openingTotal:opening,closingTotal:closing}=
    buildMoneyFlow(selected,all,from,to);
   currentRows=ledger;
   el('flowSummary').innerHTML='<div class="flow-metrics">'+[
    ['Opening (POS)',m(opening)],['Money in',m(inTotal)],['Money out',m(outTotal)],['Closing (POS)',m(closing)]
   ].map(([label,value])=>'<div class="flow-metric"><small>'+e(label)+'</small><b>'+e(value)+'</b></div>').join('')+'</div>'+
   '<div class="flow-account-list">'+selected.map(a=>{
    const entries=ledger.filter(r=>r.account_id===a.id);const incoming=entries.filter(r=>r.delta_cents>0).reduce((n,x)=>n+Number(x.delta_cents),0);
    const outgoing=-entries.filter(r=>r.delta_cents<0).reduce((n,x)=>n+Number(x.delta_cents),0);
    return '<div class="flow-account"><b>'+e(a.name)+'</b><small>Opening: '+e(m(openings.get(a.id)))+'</small><span>In: '+e(m(incoming))+'</span><span>Out: '+e(m(outgoing))+'</span><b>Closing: '+e(m(running.get(a.id)))+'</b></div>';
   }).join('')+'</div>';
   currentAccounts=selected;
   currentSummary=el('flowSummary').innerHTML;

   let visibleCount=150;
   function renderLedgerPage(){
    const shown=ledger.slice(0,visibleCount);
    el('flowResult').innerHTML='<div class="flow-scroll"><table class="flow-table"><thead><tr><th>Date</th><th>Account</th><th>Details</th><th>Type</th><th>Reference</th><th>Money In</th><th>Money Out</th><th>Running</th></tr></thead><tbody>'+
    (ledger.length?shown.map(r=>'<tr><td data-label="Date">'+e(r.transaction_date)+'</td><td data-label="Account">'+e(aById.get(r.account_id)?.name||r.account_id)+'</td><td data-label="Details">'+e(r.description||'—')+'</td><td data-label="Type"><span class="flow-chip">'+e(r.flowType)+'</span></td><td data-label="Reference">'+e(r.reference||'—')+'</td><td data-label="Money In" class="flow-money in">'+(r.delta_cents>0?e(m(r.delta_cents)):'—')+'</td><td data-label="Money Out" class="flow-money out">'+(r.delta_cents<0?e(m(-r.delta_cents)):'—')+'</td><td data-label="Running" class="flow-money">'+e(m(r.running))+'</td></tr>').join(''):'<tr><td colspan="8">No posted account movements for this period.</td></tr>')+
    '</tbody></table></div>'+(visibleCount<ledger.length?'<button class="secondary" id="flowMore" type="button">Show more entries ('+Math.min(visibleCount,ledger.length)+' of '+ledger.length+')</button>':'');
    if(el('flowMore'))el('flowMore').onclick=()=>{visibleCount+=150;renderLedgerPage()};
   }
   renderLedgerPage();

   el('flowStatus').textContent=ledger.length+' entries for '+selected.length+' account(s). POS-derived balances; verify historical opening entries before final reconciliation.';
   el('flowCSV').disabled=!ledger.length;el('flowPrint').disabled=false;
  }catch(err){el('flowStatus').textContent='Could not load the money flow: '+(err.message||err)}
  finally{el('flowRun').disabled=false}
 }
 el('flowRun').onclick=run;
 // Read-only initial view: run when opened without requiring a second click.
 run();
}
