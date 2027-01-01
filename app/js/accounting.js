// Browser-session arithmetic only. Not an accounting ledger or source of truth.
// Real posting and authorized opening balances must come from the verified backend.
export const BANKS=['CBE','Awash','Abyssinia','Dashen','Cooperative Oromia'];
// Separate legal counterparty, associated with Aman: NEVER include in cash/bank balances.
export const EXTERNAL_COMPANIES=Object.freeze([{name:'Nova',associatedWith:'Aman',category:'external_company'}]);
export const HOLDERS=['Semira Umer','Aman','Bilal','Hamid'];
export const accountCatalog=[
 {id:'Deposits in Transit',label:'Deposits in Transit — awaiting bank verification',holder:'Reconciliation',bank:null,kind:'transit'},
 ...['Shop 1','Shop 2'].flatMap(shop=>[{id:shop+' Cash',label:shop+' — Sales Cash',holder:shop,bank:null,kind:'cash'},{id:shop+' Petty Cash',label:shop+' — Petty Cash',holder:shop,bank:null,kind:'petty'}]),
 ...[
 ['Semira Umer','CBE'],['Semira Umer','Abyssinia'],
 ['Semira Umer','Awash'],['Semira Umer','Dashen'],['Semira Umer','Cooperative Oromia'],
 ['Aman','CBE'],['Aman','Awash'],['Aman','Abyssinia'],
 ['Bilal','CBE'],['Bilal','Awash'],['Bilal','Abyssinia'],
 ['Hamid','CBE']
 ].map(([holder,bank])=>({id:holder+' | '+bank,label:holder+' — '+bank,holder,bank,kind:'bank'}))
];
const round=n=>Math.round((Number(n)||0)*100)/100;
export const formatDate=()=>new Date().toLocaleDateString('sv-SE',{timeZone:'Africa/Addis_Ababa'});
export function inPeriod(date,period,now=formatDate(),from='',to=''){
 if(!date)return false;
 const d=new Date(date+'T12:00:00Z'),current=new Date(now+'T12:00:00Z');
 if(period==='Custom')return (!from||date>=from)&&(!to||date<=to);
 const days=Math.round((current-d)/86400000);
 if(period==='Today')return date===now;
 if(period==='Yesterday')return days===1;
 if(period==='This week'){const wd=(current.getUTCDay()+6)%7;return days>=0&&days<=wd;}
 if(period==='This month')return date.slice(0,7)===now.slice(0,7);
 if(period==='This quarter'){return d.getUTCFullYear()===current.getUTCFullYear()&&Math.floor(d.getUTCMonth()/3)===Math.floor(current.getUTCMonth()/3);}
 if(period==='This year')return date.slice(0,4)===now.slice(0,4);
 return true;
}
export function summary(records,period='This month',now=formatDate(),from='',to=''){
 const select=arr=>arr.filter(x=>inPeriod(x.date,period,now,from,to));
 const sales=select(records.sales||[]),receipts=select(records.stockReceipts||[]);
 const movements=select(records.movements||[]);
 const total=xs=>round(xs.reduce((a,x)=>a+Number(x||0),0));
 const gross=total(sales.map(s=>s.total)),paid=total(sales.map(s=>s.paid)),due=total(sales.map(s=>s.remainder));
 const collectedOld=total(movements.filter(m=>m.type==='collection').map(m=>m.amount));
 const expenses=total(movements.filter(m=>m.type==='expense').map(m=>m.amount));
 const deposits=total(movements.filter(m=>m.type==='deposit').map(m=>m.amount));
 const byProduct=new Map();
 for(const row of receipts){const k=row.productId;const entry=byProduct.get(k)||{product:row.product,received:0,sold:0,salesETB:0};entry.received+=Number(row.qty);byProduct.set(k,entry);}
 for(const row of sales){const k=row.productId;const entry=byProduct.get(k)||{product:row.product,received:0,sold:0,salesETB:0};entry.sold+=Number(row.qty);entry.salesETB=round(entry.salesETB+Number(row.total));byProduct.set(k,entry);}
 return {sales,receipts,movements,byProduct:[...byProduct.values()].map(e=>({...e,remaining:e.received-e.sold})),gross,paid,due,receiptDifference:round(gross-paid-due),collectedOld,expenses,deposits};
}
export function movementLines(records,period,account='All accounts',now=formatDate(),from='',to=''){
 const lines=[];
 for(const s of records.sales||[]){
  if(s.paid>0)lines.push({date:s.date,account:s.account,type:'Sale collection',details:s.customer,ref:s.ref,amount:round(s.paid),direction:'in',classification:'collection'});
 }
 for(const m of records.movements||[]){
  if(m.type==='deposit'){lines.push({date:m.date,account:m.from,type:'Cash sent to bank',details:m.note,ref:m.ref,amount:round(m.amount),direction:'out',classification:'internal'});lines.push({date:m.date,account:m.status==='confirmed'?m.to:'Deposits in Transit',type:m.status==='confirmed'?'Bank deposit confirmed':'Deposit awaiting bank verification',details:m.note,ref:m.ref,amount:round(m.amount),direction:'in',classification:'internal'});}
  else lines.push({date:m.date,account:m.account,type:m.type==='expense'?'Expense':'Older invoice receipt',details:m.note,ref:m.ref,amount:round(m.amount),direction:m.type==='expense'?'out':'in',classification:m.type==='expense'?'expense':'collection'});
 }
 return lines.filter(x=>inPeriod(x.date,period,now,from,to)&&(account==='All accounts'||x.account===account)).sort((a,b)=>b.date.localeCompare(a.date));
}

// These calculations are preview-only. In production enforce both inside a posting transaction.
export function creditAllowed({limit,debt=0,existingUnpaid=0,newUnpaid}){
 const values=[limit,debt,existingUnpaid,newUnpaid].map(Number);
 return values.every(x=>Number.isFinite(x)&&x>=0)&&values[1]+values[2]+values[3]<=values[0]+1e-9;
}
export function saleQuantityPieces(quantity,unit,piecesPerPack){
 const qty=Number(quantity),per=Number(piecesPerPack);
 if(!Number.isSafeInteger(qty)||qty<1||!Number.isSafeInteger(per)||per<1)throw new Error('Quantity and pack conversion must be positive integers');
 if(!['pcs','pack'].includes(unit))throw new Error('Unknown sale quantity unit');
 const pieces=unit==='pack'?qty*per:qty;
 if(!Number.isSafeInteger(pieces))throw new Error('Quantity is too large');
 return pieces;
}
