import {demo} from './mock.js';
import {sourceCatalog,expectedStockSnapshotDate,sourceLocations} from './products.js';
import {accountCatalog,summary,movementLines,formatDate,creditAllowed,saleQuantityPieces,EXTERNAL_COMPANIES} from './accounting.js';
const $=id=>document.getElementById(id), money=v=>new Intl.NumberFormat('en-US',{minimumFractionDigits:2,maximumFractionDigits:2}).format(Number(v)||0)+' ETB';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const roles=['Shop 1','Shop 2','Admin / Owner'];
const adminOnlyPages=new Set(['customers','products','receive','transfer','staff','accounts','exceptions']);
const isAdmin=()=>state.role==='Admin / Owner';
const canOpen=page=>!adminOnlyPages.has(page)||isAdmin();
const definitions={
 'Shop 1':[['home','⌂','Home'],['sell','▤','New Sale'],['dispatch','▣','Tranche Request'],['payments','▣','Receive Payment'],['flow','⇅','Money Flow'],['stock','▦','Check Stock'],['deposit','⇧','Deposit Cash'],['expenses','−','Expenses'],['closing','✓','Close Day'],['reports','▥','Reports']],
 'Shop 2':[['home','⌂','Home'],['sell','▤','New Sale'],['dispatch','▣','Tranche Request'],['payments','▣','Receive Payment'],['flow','⇅','Money Flow'],['stock','▦','Check Stock'],['deposit','⇧','Deposit Cash'],['closing','✓','Close Day'],['reports','▥','Reports']],
 'Admin / Owner':[['home','⌂','Home'],['reports','▥','Reports'],['flow','⇅','Money Flow'],['expenses','−','Expenses'],['customers','♙','Big / Credit Customers'],['products','▦','Products'],['receive','＋','Warehouse: Receive'],['transfer','⇄','Warehouse: Transfer'],['stock','▦','Stock'],['dispatch','▣','Dispatch / Tranche'],['exceptions','⚑','Exceptions'],['accounts','▤','Accounts'],['staff','♧','Staff & Setup']]
};
const sessionRecords={sales:[],tranches:[],customers:[],products:sourceCatalog.map(p=>({...p})),customerCounter:0,stockReceipts:[],movements:[],closings:[],stockSnapshot:null};
const productCatalog=()=>sessionRecords.products;
const packagingOptions=['1x12','4x4','4x5','20L','25L','208L','GL-5','0.25ml'];
const usedRef={};
const accountName=id=>accountCatalog.find(a=>a.id===id)?.label||id;
const accountSelect=(selected='',allowCredit=false)=>'<option value="">Choose account</option>'+accountCatalog.map(a=>'<option value="'+esc(a.id)+'" '+(a.id===selected?'selected':'')+'>'+esc(a.label)+'</option>').join('')+(allowCredit?'<option value="Credit">Credit / unpaid</option>':'');
const nowDate=()=>formatDate();
const sumNow=()=>summary(sessionRecords,state.period,nowDate(),state.from,state.to);
const reportPeriods=['Today','Yesterday','This week','This month','This quarter','This year','All','Custom'];
const customerCatalog=()=>sessionRecords.customers;
const customerOptions=(selected,type='All')=>{const names=customerCatalog().filter(c=>type==='All'||c.type===type).map(c=>c.name);return (type==='Walk-in'?['Walk-in']:type==='All'?['Walk-in',...names]:names).map(name=>'<option '+(name===selected?'selected':'')+'>'+esc(name)+'</option>').join('')};
const customerTypeOptions=()=>['Walk-in','Big / Cash','Credit'].map(t=>'<option value="'+esc(t)+'" '+(state.customerType===t?'selected':'')+'>'+esc(t==='Big / Cash'?'Big Customer (Cash)':t==='Credit'?'Credit Customer':'Walk-in')+'</option>').join('');
const nextReference=(prefix,arr)=>prefix+'-'+String(usedRef[prefix]=(usedRef[prefix]||0)+1).padStart(4,'0');
const state={customerType:'Walk-in',saleUnit:'pcs',unitPrice:null,role:'Shop 1',page:'home',product:1,qty:1,method:'Cash',split:false,paid:0,search:'',location:'All locations',flowAccount:'All accounts',period:'This month',from:'',to:'',saleCustomer:'Walk-in',previewStep:1};
const shop=()=>state.role.startsWith('Shop ')?state.role:'Shop 1';
const el=(name,attrs={})=>{const n=document.createElement(name);Object.entries(attrs).forEach(([k,v])=>n.setAttribute(k,v));return n};
function pageHead(title,subtitle,extra=''){return '<div class="page-header"><div><h1>'+esc(title)+'</h1><p class="subtext">'+subtitle+'</p></div><div class="page-actions">'+extra+'<button type="button" class="secondary-button" data-print="page">Print / Save PDF</button></div></div>'}
function metric(label,value,note,kind='blue'){return '<div class="metric '+kind+'"><span class="metric-label">'+label+'</span><strong class="value">'+value+'</strong><span class="metric-note">'+note+'</span></div>'}
function actions(list){return '<div class="action-grid">'+list.map(([id,ic,name,desc])=>'<button class="action-card" data-go="'+id+'"><span class="action-icon">'+ic+'</span><span><strong>'+name+'</strong><small>'+desc+'</small></span></button>').join('')+'</div>'}
function metrics(){
 const a=sumNow();return '<div class="metrics">'+
 metric('Sales',money(a.gross),'Entries in selected period','blue')+
 metric('Customer money received',money(a.paid+a.collectedOld),'Current sales + old debt','green')+
 metric('Outstanding from sales',money(a.due),'Not collected yet','orange')+
 metric('Expenses',money(a.expenses),'Separate from sales','red')+'</div>';
}
function nav(){const opts=definitions[state.role];$('navHeading').textContent=state.role.toUpperCase();$('roleButton').textContent=state.role+' ⌄';$('navigation').innerHTML=opts.map(([id,ic,title])=>'<button class="nav-item '+(state.page===id?'active':'')+'" data-go="'+id+'"><span class="nav-icon">'+ic+'</span><span>'+title+'</span></button>').join('');const mobile=opts.filter(([id])=>['home','sell','dispatch','customers','stock'].includes(id)).slice(0,5);$('mobileTabs').innerHTML=mobile.map(([id,ic,title])=>'<button class="mobile-tab '+(state.page===id?'active':'')+'" data-go="'+id+'"><span class="tab-ico">'+ic+'</span>'+title+'</button>').join('')}
function overview(){
 const admin=isAdmin(),warehouse=false;
 const actionsList=admin?[
 ['reports','▥','Reconciliation','Sales, stock, collections and expenses'],
 ['accounts','▤','Banks & Cash','By account holder and bank'],
 ['flow','⇅','Transactions','Every money movement'],
 ['customers','♙','Big / Credit Customers','Admin creates customer accounts'],
 ['products','▦','Product Catalog','Add real grade and packaging'],
 ['receive','＋','Warehouse Receipts','Admin-controlled stock receiving'],
 ['dispatch','▣','Warehouse Dispatch','Review tranche details and proof'],
 ['stock','▦','Stock Movement','Received minus sold'],
 ['expenses','−','Record Expense','Account and payment proof']
 ]:warehouse?[
 ['receive','＋','Receive GP Stock','Enter quantities and receiving employee'],
 ['dispatch','▣','Prepare Tranche','Required employee, customer, location, plate and photo'],
 ['stock','▦','Stock Movement','See in and out'],
 ['reports','▥','Reconciliation','See quantity movement by period']
 ]:[
 ['sell','▤','New Sale','Enter sale and payment'],
 ['dispatch','▣','Tranche','Create an unsubmitted order'],
 
 ['payments','▣','Receive Payment','Against an older invoice'],
 ['deposit','⇧','Bank Deposit','Track cash transfer separately'],
 ['expenses','−','Record Expense','Cash or bank expenses']
 ];
 return pageHead(admin?'Owner Dashboard':warehouse?'Warehouse Desk':state.role+' Dashboard',
 'Record quantities and money separately, then reconcile them by period. Browser-session entries only.')+
 '<div class="notice"><b>Who controls the warehouse?</b> Admin/Owner controls warehouse receipts, product setup and customer registration; shop users can request tranches and record sales. This role selector is only a visual preview, not real security.</div>'+
 metrics()+'<h2 class="section-title">Main tasks</h2>'+actions(actionsList)+
 '<div class="panel"><h2>Current session</h2><div class="flow-bridge"><span>Stock receipts</span><b>'+sessionRecords.stockReceipts.length+'</b></div><div class="flow-bridge"><span>Sales</span><b>'+sessionRecords.sales.length+'</b></div><div class="flow-bridge"><span>Tranches (not dispatched)</span><b>'+sessionRecords.tranches.length+'</b></div><div class="flow-bridge"><span>Other money movements</span><b>'+sessionRecords.movements.length+'</b></div></div>';
}
function stock(){
 const snapshot=sessionRecords.stockSnapshot;
 const move=sumNow();
 const group=sourceLocations.map((x,i)=>({name:x,key:['shop1','shop2','sedil','store2'][i]}));
 const snapshotPanel=snapshot?'<div class="panel"><div class="panel-head"><h2>Stock by location — '+esc(snapshot.snapshot_date)+'</h2><span class="tag">Historical snapshot</span></div>'+
 '<div class="table-wrap"><table class="item-table"><thead><tr><th>Grade</th><th>Pack</th><th>Counting unit</th>'+group.map(g=>'<th>'+esc(g.name)+'</th>').join('')+'<th>Total</th><th>Review notes</th></tr></thead><tbody>'+
 snapshot.products.map(p=>{const src=productCatalog().find(x=>x.grade===p.item&&x.pack===p.pack);return '<tr><td>'+esc(p.item)+'</td><td>'+esc(p.pack)+'</td><td>'+esc(src?.unit||'unit')+'</td>'+group.map(g=>'<td>'+p[g.key]+'</td>').join('')+'<td><b>'+p.total+'</b></td><td>'+esc(p.notes||'—')+'</td></tr>'}).join('')+
 '</tbody></table></div><p class="field-hint">Counts in 1x12, 4x4, 4x5 and GL-5 lines are converted to individual pieces in the source workbook. Pails/drums/containers are counted as individual units. Do not add different pack types as if they were cartons.</p></div>':
 '<div class="panel"><h2>Historical snapshot not loaded</h2><p>The private 3 December 2026 Excel stock counts are not built into this public website. Admin can import the matching JSON snapshot under <b>Products</b> to inspect all four locations without posting data online.</p></div>';
 return pageHead('Stock — by product and location','Product register: '+productCatalog().length+' grade/packaging combinations from the uploaded stock Excel. Historical stock is not today’s physical balance.')+
 snapshotPanel+
 '<div class="panel"><h2 class="section-title">Movement entered in this browser session — '+esc(state.period)+'</h2>'+
 '<div class="table-wrap"><table class="item-table"><thead><tr><th>Product</th><th>Received since starting session</th><th>Sold since starting session</th><th>Movement difference</th><th>Sales value (ETB)</th></tr></thead><tbody>'+
 (move.byProduct.length?move.byProduct.map(x=>'<tr><td>'+esc(x.product)+'</td><td>'+x.received+'</td><td>'+x.sold+'</td><td>'+x.remaining+'</td><td>'+money(x.salesETB)+'</td></tr>').join(''):'<tr><td colspan="5" class="empty">No session movements recorded in this period.</td></tr>')+
 '</tbody></table></div><p class="field-hint">Stock dated 3 December 2026 and later session movements are intentionally separate. Verified current stock requires all sales, receipts, transfers, returns and count approvals after that date.</p></div>'+
 actions([...(isAdmin()?[['products','▦','Manage Products','Search and import dated stock'],['receive','＋','Receive GP Stock','Register stock receipt']]:[]),['sell','▤','Record Sale','Track sold quantity and amount']]);
}
function chosen(){return productCatalog().find(p=>p.id===Number(state.product))||productCatalog()[0]}
function calculate(){return (state.unitPrice===null?chosen().price:Number(state.unitPrice))*(Number(state.qty)||0)}
function sell(){
 const p=chosen(),total=calculate(),paid=state.split?Math.max(0,Math.min(total,Number(state.paid)||0)):state.method==='Credit'?0:total,remaining=Math.max(0,total-paid);
 return pageHead('New Sale','Editable entry form. Entries remain in this browser tab until it is closed or refreshed.')+
 '<div class="panel"><div class="panel-head"><h2>1 · Choose products</h2><span class="tag">Shop: '+esc(shop())+'</span></div><div class="form-grid"><div class="field"><label for="saleProduct">Product / packaging</label><select id="saleProduct">'+productCatalog().map(x=>'<option value="'+x.id+'" '+(state.product===x.id?'selected':'')+'>'+esc(x.grade+' — '+x.pack)+'</option>').join('')+'</select></div><div class="field"><label for="saleUnit">Selling unit</label><select id="saleUnit"><option value="pcs" '+(state.saleUnit==='pcs'?'selected':'')+'>'+esc(p.unit==='pcs'?'Individual piece':p.unit==='pail'?'Pail':p.unit==='drum'?'Drum':'Individual container')+'</option>'+(Number(p.per)>1?'<option value="pack" '+(state.saleUnit==='pack'?'selected':'')+'>Full pack ('+Number(p.per)+' pieces)</option>':'')+'</select></div><div class="field"><label for="saleQty">Quantity ('+(state.saleUnit==='pack'?'packs':'individual units')+')</label><input type="number" id="saleQty" min="1" step="1" value="'+esc(state.qty)+'"><small class="field-hint">Stock deduction: '+(state.qty*(state.saleUnit==='pack'?p.per:1))+' individual units</small></div><div class="field"><label for="salePrice">Price per '+(state.saleUnit==='pack'?'full pack':'individual unit')+' (ETB)</label><input id="salePrice" type="number" min="0.01" step="0.01" value="'+(state.unitPrice===null?p.price:state.unitPrice)+'"></div><div class="field"><label>Subtotal before tax</label><input readonly value="'+money(total)+'"></div></div></div>'+
 '<div class="panel"><div class="panel-head"><h2>2 · Customer & payment</h2><span class="tag">Automatic remainder</span></div><div class="form-grid"><div class="field"><label for="saleCustomerType">Customer type</label><select id="saleCustomerType">'+customerTypeOptions()+'</select></div><div class="field"><label for="saleCustomer">Customer</label><select id="saleCustomer">'+customerOptions(state.saleCustomer,state.customerType)+'</select><small class="field-hint">Big and Credit customers must be registered by Admin first.</small></div><div class="field"><label for="saleMethod">First payment</label><select id="saleMethod"><option value="Cash" '+(state.method==='Cash'?'selected':'')+'>Cash</option><option value="Credit" '+(state.method==='Credit'?'selected':'')+'>Credit / unpaid</option>'+accountCatalog.filter(a=>a.kind==='bank').map(a=>'<option value="'+esc(a.id)+'" '+(state.method===a.id?'selected':'')+'>'+esc(a.label)+'</option>').join('')+'</select></div></div><div class="mini-item"><label><input id="saleSplit" type="checkbox" '+(state.split?'checked':'')+'> Partial payment / credit</label><strong>'+money(total)+'</strong></div>'+
 (state.split?'<div class="form-grid"><div class="field"><label for="salePaid">Amount received now</label><input id="salePaid" type="number" min="0" max="'+total+'" step=".01" value="'+(Number(state.paid)||0)+'"></div><div class="field"><label for="saleRemaining">Unpaid remainder · automatic</label><input id="saleRemaining" readonly value="'+money(remaining)+'"></div></div>':'')+'</div>'+
 '<div class="big-summary"><div><span class="muted">Subtotal before tax (not posted)</span><br><strong>'+money(total)+'</strong></div><button class="primary" id="previewSale">Add to session sales</button></div><p class="field-hint">Amounts are before tax; this session does not issue invoices or post VAT/withholding. An unpaid remainder is NOT a collection.</p>'+
 '<div class="panel"><h2 class="section-title">Sales entered in this session ('+sessionRecords.sales.length+')</h2><div class="table-wrap"><table class="item-table"><thead><tr><th>Reference</th><th>Customer</th><th>Product</th><th>Qty</th><th>Subtotal</th><th>Paid</th><th>Unpaid</th><th></th></tr></thead><tbody>'+
 (sessionRecords.sales.length?sessionRecords.sales.map((s,i)=>'<tr><td>'+esc(s.ref)+'</td><td>'+esc(s.customer)+'</td><td>'+esc(s.product)+'</td><td>'+s.qty+'</td><td>'+money(s.total)+'</td><td>'+money(s.paid)+'</td><td>'+money(s.remainder)+'</td><td><button class="secondary-button" data-remove-sale="'+i+'">Remove</button></td></tr>').join(''):'<tr><td colspan="8" class="empty">No sales added yet.</td></tr>')+
 '</tbody></table></div></div>'
}
function flow(){
 const lines=movementLines(sessionRecords,state.period,state.flowAccount,nowDate(),state.from,state.to);
 const incoming=lines.filter(x=>x.direction==='in').reduce((n,x)=>n+x.amount,0);
 const outgoing=lines.filter(x=>x.direction==='out').reduce((n,x)=>n+x.amount,0);
 return pageHead('Money In / Money Out','Cash, banks, collections, expenses and internal deposits. All figures are session entries.')+
 '<div class="toolbar"><div class="field"><label for="flowAccount">Account</label><select id="flowAccount"><option>All accounts</option>'+accountCatalog.map(x=>'<option value="'+esc(x.id)+'" '+(state.flowAccount===x.id?'selected':'')+'>'+esc(x.label)+'</option>').join('')+'</select></div>'+
 '<div class="field"><label for="flowPeriod">Period</label><select id="flowPeriod">'+reportPeriods.map(p=>'<option '+(state.period===p?'selected':'')+'>'+p+'</option>').join('')+'</select></div></div>'+
 '<div class="metrics">'+metric('Money in',money(incoming),'Includes internal deposits','green')+
 metric('Money out',money(outgoing),'Includes internal transfers','orange')+
 metric('Net movement',money(incoming-outgoing),'Not a verified bank balance','blue')+
 metric('Opening balance','Not loaded','Requires owner approval','red')+'</div>'+
 '<div class="panel"><h2>Transaction details ('+lines.length+')</h2><div class="table-wrap"><table class="item-table"><thead><tr><th>Date</th><th>Account</th><th>Type</th><th>Description</th><th>Reference</th><th>Money in</th><th>Money out</th></tr></thead><tbody>'+
 (lines.length?lines.map(x=>'<tr><td>'+esc(x.date)+'</td><td>'+esc(accountName(x.account))+'</td><td>'+esc(x.type)+'</td><td>'+esc(x.details)+'</td><td>'+esc(x.ref)+'</td><td class="positive">'+(x.direction==='in'?money(x.amount):'—')+'</td><td class="negative">'+(x.direction==='out'?money(x.amount):'—')+'</td></tr>').join(''):'<tr><td colspan="7" class="empty">No transactions in this period.</td></tr>')+
 '</tbody></table></div></div><div class="notice">Internal deposits are money transfers, NOT new sales. Bank confirmation, verified opening balances and cross-device sharing require backend controls.</div>';
}
function reports(){
 const a=sumNow();
 return pageHead('Sales, Stock & Cash Reconciliation','One period, separate categories. Derived only from this browser session.')+
 '<div class="panel"><div class="pill-row">'+reportPeriods.map(x=>'<button class="pill-button '+(state.period===x?'selected':'')+'" data-period="'+x+'">'+x+'</button>').join('')+'</div>'+
 (state.period==='Custom'?'<div class="form-grid"><div class="field"><label>From</label><input type="date" id="fromDate" value="'+esc(state.from)+'"></div><div class="field"><label>To</label><input type="date" id="toDate" value="'+esc(state.to)+'"></div></div>':'')+'</div>'+
 '<div class="metrics">'+metric('Sales before tax',money(a.gross),'From recorded items','blue')+
 metric('Cash / bank received on sales',money(a.paid),'Current-period sales','green')+
 metric('Unpaid on sales',money(a.due),'Customer debt to collect','orange')+
 metric('Difference',money(a.receiptDifference),'Sales − paid − unpaid','red')+'</div>'+
 '<div class="cards-two"><div class="panel"><h2>Stock movement by product</h2><p>Products and packaging sizes are reported separately. No mixed carton/pail/drum total is calculated.</p><p class="field-hint">See the product movement table below for received, sold and remaining units per SKU.</p></div>'+
 '<div class="panel"><h2>Collections & spending</h2><div class="flow-bridge"><span>Money from current sales</span><b>'+money(a.paid)+'</b></div><div class="flow-bridge"><span>Older invoices collected</span><b>'+money(a.collectedOld)+'</b></div><div class="flow-bridge"><span>Expenses</span><b>'+money(a.expenses)+'</b></div><div class="flow-bridge"><span>Cash-to-bank deposits (internal)</span><b>'+money(a.deposits)+'</b></div></div></div>'+
 '<div class="panel"><h2>By product</h2><div class="table-wrap"><table class="item-table"><thead><tr><th>Product</th><th>Received</th><th>Sold</th><th>Difference</th><th>Sales ETB</th></tr></thead><tbody>'+
 (a.byProduct.length?a.byProduct.map(x=>'<tr><td>'+esc(x.product)+'</td><td>'+x.received+'</td><td>'+x.sold+'</td><td>'+x.remaining+'</td><td>'+money(x.salesETB)+'</td></tr>').join(''):'<tr><td colspan="5" class="empty">No entries for this period.</td></tr>')+'</tbody></table></div></div>'+
 '<div class="warning-note">These are amounts before VAT / withholding. Permanent audit-ready reconciliation requires verified opening stock and bank balances, unique posted invoices, approved transfers and deposit confirmation.</div>';
}
function products(){
 if(!isAdmin())return pageHead('Products','Admin-managed only.');
 const rows=productCatalog();
 return pageHead('Product Catalog','Products are set up here by Admin. Add every actual grade and packaging from GP invoices or approved stock records, without guessed quantities or prices.')+
 '<div class="panel"><h2 class="section-title">Import dated stock snapshot (Admin only)</h2><p class="muted">Select the private JSON export prepared from the 3 December 2026 stock Excel. The file is processed only inside this browser tab; no upload or database call occurs.</p><input type="file" id="stockSnapshotFile" accept="application/json,.json"><p id="stockImportStatus" class="field-hint">'+(sessionRecords.stockSnapshot?'Snapshot loaded: '+esc(sessionRecords.stockSnapshot.snapshot_date)+' · '+sessionRecords.stockSnapshot.products.length+' products':'No stock snapshot loaded. Product names are available, but balances are not.')+'</p></div><div class="panel"><h2 class="section-title">Add product</h2><div class="form-grid">'+
 '<div class="field"><label for="newGrade">Product grade / name *</label><input id="newGrade" maxlength="90" placeholder="e.g. 15W40, SAE90"></div>'+
 '<div class="field"><label for="newPack">Packaging *</label><select id="newPack">'+packagingOptions.map(p=>'<option value="'+esc(p)+'">'+esc(p)+'</option>').join('')+'</select></div>'+
 '<div class="field"><label for="newUnit">Unit type</label><select id="newUnit"><option value="ctn">Carton</option><option value="pail">Pail</option><option value="drum">Drum</option><option value="container">Container</option><option value="pcs">Piece</option></select></div>'+
 '<div class="field"><label for="newPer">Pieces per pack</label><input type="number" id="newPer" min="1" step="1" value="4"></div>'+
 '</div><button id="addProduct" class="primary">Add Product</button><p class="field-hint">Source Excel formats include 1x12, 4x4, 4x5, 20L, 25L, 208L and unresolved GL-5. Units for cartons were converted to pieces; verify unusual packaging before approving. Prices and stock must be authorized separately.</p></div>'+
 '<div class="panel"><h2 class="section-title">Product list ('+rows.length+')</h2>'+
 '<div class="field"><label for="catalogSearch">Search all grades and packaging</label><input id="catalogSearch" type="search" placeholder="Type grade or packaging"></div>'+
 '<div class="table-wrap"><table class="item-table" id="catalogTable"><thead><tr><th>Grade</th><th>Packaging</th><th>Unit</th><th>Pack pieces</th></tr></thead><tbody>'+
 rows.map(p=>'<tr><td>'+esc(p.grade)+'</td><td>'+esc(p.pack)+'</td><td>'+esc(p.unit)+'</td><td>'+p.per+'</td></tr>').join('')+
 '</tbody></table></div></div><div class="warning-note">Changes stay in this browser session. The full production product list will be loaded from the authorized Supabase products table when Stage 0b and secure integration are ready.</div>';
}
async function importStockSnapshot(file){
 if(!isAdmin())return alert('Admin workspace required.');
 if(!file||file.size>1_000_000)return alert('Select a stock JSON file below 1 MB.');
 try{
  const parsed=JSON.parse(await file.text());
  if(parsed.snapshot_date!==expectedStockSnapshotDate||!Array.isArray(parsed.products)||parsed.products.length!==sourceCatalog.length)throw Error('Unexpected snapshot date or product count.');
  const seen=new Set();
  for(const p of parsed.products){
   const key=p.item+'|'+p.pack;
   if(seen.has(key)||!sourceCatalog.some(x=>x.grade===p.item&&x.pack===p.pack))throw Error('Duplicate or unrecognized product '+key);
   seen.add(key);
   if(!['shop1','shop2','sedil','store2','total'].every(k=>Number.isSafeInteger(p[k])&&p[k]>=0))throw Error('Invalid count for '+key);
   if(p.shop1+p.shop2+p.sedil+p.store2!==p.total)throw Error('Location totals do not match for '+key);
  }
  sessionRecords.stockSnapshot=parsed;
  render(false);
  showConfirm('Stock snapshot loaded','<p>Imported '+parsed.products.length+' product rows from 3 December 2026 with 4 recorded locations.</p><div class="warning-note">Historical reference only. Not approved December 31 stock or January 1 opening balance. Not uploaded to a server.</div>');
 }catch(e){alert('Import rejected: '+e.message)}
}
function addProduct(){
 if(!isAdmin())return alert('Only Admin can add products.');
 const grade=$('newGrade')?.value.trim(),pack=$('newPack')?.value,unit=$('newUnit')?.value,per=Number($('newPer')?.value);
 if(!grade||!pack||!unit||!Number.isSafeInteger(per)||per<1)return alert('Enter grade, packaging, unit and valid pack pieces.');
 if(productCatalog().some(p=>p.grade.toLowerCase()===grade.toLowerCase()&&p.pack.toLowerCase()===pack.toLowerCase()))return alert('That product and packaging is already registered.');
 const id=productCatalog().reduce((n,p)=>Math.max(n,p.id),0)+1;
 sessionRecords.products.push({id,grade,pack,unit,per,price:0,stock:{}});
 render(false);
 showConfirm('Product added for review','<p>'+esc(grade)+' — '+esc(pack)+' is now selectable in sales, receiving and tranche entry.</p><div class="warning-note">Browser session only; no product has been created in Supabase.</div>');
}
function customers(){
 if(!isAdmin())return pageHead('Big / Credit Customers','Admin setup only.');
 const rows=customerCatalog();
 return pageHead('Big Customers','Add, edit and review big customers. New entries stay in this browser session only.')+
 '<div class="panel"><h2 class="section-title">Add big customer</h2><div class="form-grid">'+
 '<div class="field"><label for="bigName">Customer / business name *</label><input id="bigName" maxlength="100" placeholder="Business or customer name"></div>'+
 '<div class="field"><label for="bigPhone">Phone</label><input id="bigPhone" maxlength="35" placeholder="Optional phone"></div>'+
 '<div class="field"><label for="bigType">Customer type</label><select id="bigType"><option>Big / Cash</option><option>Credit</option></select></div>'+
 '<div class="field"><label for="bigLimit">Credit limit (ETB)</label><input id="bigLimit" type="number" min="0" step="0.01" value="0"></div>'+
 '<div class="field"><label for="bigNote">Notes</label><input id="bigNote" maxlength="180" placeholder="Optional notes"></div></div>'+
 '<button class="primary" id="addBigCustomer">Add big customer</button>'+
 '<p class="field-hint">Opening debt and advances require verified starting balances; they are not added here.</p></div>'+
 '<div class="panel"><h2 class="section-title">Customer list ('+rows.length+')</h2>'+
 '<div class="table-wrap"><table class="item-table"><thead><tr><th>Customer</th><th>Type</th><th>Phone</th><th>Credit limit</th><th>Debt</th><th>Advance</th><th>Source</th><th></th></tr></thead><tbody>'+
 rows.map(c=>'<tr><td><b>'+esc(c.name)+'</b></td><td>'+esc(c.type||'Big / Credit')+'</td><td>'+esc(c.phone||'—')+'</td><td>'+money(c.limit)+'</td><td>'+money(c.debt||0)+'</td><td>'+money(c.advance||0)+'</td><td>'+esc(c.source||'Session')+'</td><td>'+(c.source==='Session'?'<button class="secondary-button" data-edit-customer="'+esc(c.id)+'">Edit</button>':'—')+'</td></tr>').join('')+
 '</tbody></table></div></div><div class="notice">Newly added customers are available for sales and tranche entry in this tab only. No contacts are uploaded to a public database.</div>';
}
function addBigCustomer(){
 if(!isAdmin())return alert('Only Admin can register Big and Credit customers.');
 const name=$('bigName').value.trim(),phone=$('bigPhone').value.trim(),type=$('bigType').value,limit=Number($('bigLimit').value),note=$('bigNote').value.trim();
 if(!name)return alert('Enter the business or customer name.');
 if(customerCatalog().some(c=>c.name.toLowerCase()===name.toLowerCase()))return alert('Customer name already exists.');
 if(!Number.isFinite(limit)||limit<0)return alert('Enter a valid credit limit.');
 const c={id:'LOCAL-C'+(++sessionRecords.customerCounter),name,phone,type,limit:Math.round(limit*100)/100,note,debt:0,advance:0,source:'Session'};
 sessionRecords.customers.push(c);state.saleCustomer=name;render(false);
 showConfirm('Big customer added','<p>'+esc(name)+' can now be selected in New Sale and Tranche.</p><div class="warning-note">The record is not stored in the live database.</div>');
}
function editBigCustomer(id){
 if(!isAdmin())return alert('Only Admin can edit customers.');
 const c=sessionRecords.customers.find(c=>c.id===id);if(!c)return;
 const name=prompt('Edit customer name',c.name);if(name===null)return;
 const clean=name.trim();if(!clean)return alert('Customer name is required.');
 if(customerCatalog().some(x=>x.id!==id&&x.name.toLowerCase()===clean.toLowerCase()))return alert('Customer name already exists.');
 const limit=prompt('Edit credit limit (ETB)',String(c.limit));if(limit===null)return;
 const value=Number(limit);if(!Number.isFinite(value)||value<0)return alert('Invalid credit limit.');
 const prev=c.name;c.name=clean;c.limit=Math.round(value*100)/100;
 if(state.saleCustomer===prev)state.saleCustomer=clean;
 sessionRecords.sales.forEach(s=>{if(s.customer===prev)s.customer=clean});
 sessionRecords.tranches.forEach(t=>{if(t.customer===prev)t.customer=clean});
 render(false);
}
function dispatch(){
 return pageHead(isAdmin()?'Warehouse Tranche / Dispatch':'Tranche Request','Shops prepare unsubmitted requests; Admin controls warehouse fulfilment. Neither action posts stock in this preview.')+
 '<div class="panel"><h2 class="section-title">'+(isAdmin()?'Prepare warehouse tranche':'Request a tranche')+'</h2><div class="form-grid">'+
 '<div class="field"><label for="trCustomer">Customer</label><select id="trCustomer">'+customerOptions(state.saleCustomer)+'</select></div>'+
 '<div class="field"><label for="trProduct">Product</label><select id="trProduct">'+productCatalog().map(p=>'<option value="'+p.id+'">'+esc(p.grade+' — '+p.pack)+'</option>').join('')+'</select></div>'+
 '<div class="field"><label for="trQty">Quantity</label><input id="trQty" type="number" min="1" step="1" value="1"></div>'+
 '<div class="field"><label for="trLocation">Dispatch location</label><select id="trLocation">'+['Warehouse 1','Warehouse 2','Warehouse 3','Shop 1','Shop 2'].map(x=>'<option>'+x+'</option>').join('')+'</select></div>'+
 '<div class="field"><label for="trEmployee">Warehouse / dispatch employee *</label><input id="trEmployee" maxlength="100" placeholder="Full name (required)"></div>'+
 '<div class="field"><label for="trDriver">Driver name (optional)</label><input id="trDriver" maxlength="100" placeholder="Driver name"></div>'+
 '<div class="field"><label for="trPlate">Vehicle plate *</label><input id="trPlate" maxlength="50" placeholder="Plate number"></div>'+
 '<div class="field"><label for="trWaybill">Waybill number *</label><input id="trWaybill" maxlength="80" placeholder="Waybill reference"></div>'+
 '<div class="field"><label for="trPhoto">Photo proof *</label><input id="trPhoto" type="file" accept="image/*"><small class="field-hint">Photo can be selected for review but is not uploaded or stored.</small></div>'+
 '</div><button class="primary" id="addTranche" type="button">Add tranche to session</button><p class="field-hint">Mandatory: customer, product, quantity, dispatch location, employee, plate, waybill and photograph. Driver name is optional. Does not reserve or dispatch stock.</p></div>'+
 '<div class="panel"><h2 class="section-title">Tranches entered in this browser session ('+sessionRecords.tranches.length+')</h2>'+
 '<div class="table-wrap"><table class="item-table"><thead><tr><th>Reference</th><th>Customer</th><th>Product</th><th>Qty</th><th>Location</th><th>Employee</th><th>Waybill</th><th>Photo</th><th>Status</th><th class="no-print"></th></tr></thead><tbody>'+
 (sessionRecords.tranches.length?sessionRecords.tranches.map((x,i)=>'<tr><td>'+esc(x.ref)+'</td><td>'+esc(x.customer)+'</td><td>'+esc(x.product)+'</td><td>'+x.qty+'</td><td>'+esc(x.location)+'</td><td>'+esc(x.employee)+'</td><td>'+esc(x.waybill)+'</td><td><img class="proof-thumb" src="'+esc(x.photoUrl)+'" alt="Selected dispatch photograph"></td><td>Unsubmitted</td><td class="no-print"><button class="secondary-button" data-remove-tranche="'+i+'">Remove</button></td></tr>').join(''):'<tr><td colspan="10" class="empty">No tranches entered yet.</td></tr>')+
 '</tbody></table></div></div>';
}
function addSale(){
 const qty=Number(state.qty),total=calculate(),product=chosen();
 let pieces;try{pieces=saleQuantityPieces(qty,state.saleUnit,product.per)}catch(e){return alert(e.message)}
 const customer=$('saleCustomer')?.value.trim()||'';
 const payment=state.method,paid=state.split?Number(state.paid):payment==='Credit'?0:total;
 const secondMethod='Credit';
 if(payment==='Credit'&&state.split&&paid>0)return alert('Select the account that received the first payment, or turn off partial payment.');
 if(!Number.isSafeInteger(qty)||qty<=0||!Number.isFinite(total)||total<=0)return alert('Enter a valid positive quantity.');
 if(!Number.isFinite(paid)||paid<0||paid>total)return alert('First payment must be between zero and sale total.');
 if(state.split&&Number(state.paid)<total&&customer==='Walk-in')return alert('Choose a registered customer for unpaid credit sales.');
 if(!state.split&&payment==='Credit'&&customer==='Walk-in')return alert('Choose a registered customer for credit sales.');
 if(state.customerType==='Walk-in'&&customer!=='Walk-in')return alert('Choose Walk-in for walk-in sales.');
 if(state.customerType!=='Walk-in'&&(!customer||!customerCatalog().some(c=>c.name===customer&&c.type===state.customerType)))return alert('Choose a customer registered by Admin under the selected customer type.');
 const dueNow=Math.round((total-paid)*100)/100;
 const registered=customerCatalog().find(c=>c.name===customer);
 if(dueNow>0&&(!registered||registered.type!=='Credit'))return alert('Unpaid sales require a registered Credit customer. Big / Cash customers cannot buy on credit.');
 if(dueNow>0){
  const existing=sessionRecords.sales.filter(x=>x.customer===customer).reduce((n,x)=>n+Number(x.remainder),0);
  if(!creditAllowed({limit:registered.limit,debt:registered.debt,existingUnpaid:existing,newUnpaid:dueNow}))return alert('Credit limit exceeded or zero: existing debt + unpaid sales + this sale exceeds the authorized limit.');
 }
 const sale={customerType:state.customerType,date:nowDate(),account:payment==='Cash'?shop()+' Cash':payment,productId:product.id,ref:nextReference('LOCAL-S',sessionRecords.sales),product:product.grade+' '+product.pack,qty:pieces,enteredQty:qty,sellingUnit:state.saleUnit,customer,price:state.unitPrice===null?product.price:state.unitPrice,total,payment,paid:Math.round(paid*100)/100,remainder:Math.round((total-paid)*100)/100,secondMethod:state.split?secondMethod:null,shop:shop(),time:new Date().toLocaleString()};
 sessionRecords.sales.push(sale);render(false);
 showConfirm('Sale added to browser session','<p><b>'+esc(sale.ref)+'</b> · '+esc(sale.product)+'</p><p>Qty: '+sale.qty+' · Subtotal: '+money(sale.total)+'</p><p>First payment: '+money(sale.paid)+' · Remaining: '+money(sale.remainder)+'</p><div class="warning-note">Not a tax invoice. No verified bank balance, physical stock or customer ledger was changed. This record exists in this open page only.</div>');
}
function addTranche(){
 // Shops may prepare an unsubmitted request; Admin controls actual warehouse dispatch.
 const field=id=>$(id)?.value?.trim()||'';
 const customer=field('trCustomer'),employee=field('trEmployee'),driver=field('trDriver'),plate=field('trPlate'),waybill=field('trWaybill'),location=field('trLocation'),qty=Number(field('trQty'));
 if(!customer||customer==='Walk-in'||!employee||!plate||!waybill||!location||!Number.isSafeInteger(qty)||qty<=0)return alert('Customer, employee, plate, waybill, dispatch location and positive quantity are required.');
 const p=productCatalog().find(p=>p.id===Number(field('trProduct')));
 const file=$('trPhoto')?.files?.[0];
 if(!file||!file.type.startsWith('image/'))return alert('Select the required dispatch photo before reviewing a tranche.');
 if(file.size>8*1024*1024)return alert('Select a photograph smaller than 8 MB.');
 const tranche={photoUrl:URL.createObjectURL(file),date:nowDate(),ref:nextReference('LOCAL-TR',sessionRecords.tranches),customer,employee,driver,plate,waybill,location,qty,product:p.grade+' '+p.pack,productId:p.id,photoName:file.name,status:'Unsubmitted — session only'};
 sessionRecords.tranches.push(tranche);render(false);
 showConfirm('Tranche added to browser session','<p><b>'+esc(tranche.ref)+'</b> · '+esc(tranche.customer)+'</p><p>'+tranche.qty+' × '+esc(tranche.product)+'</p><p>Proof selected: '+esc(tranche.photoName)+'</p><div class="warning-note">Not dispatched or reserved. The image was not uploaded or stored.</div>');
}
function accounts(){
 const groups=['Shop 1','Shop 2','Semira Umer','Aman','Bilal','Hamid','Reconciliation'];
 return pageHead('Banks & Cash — by holder','Configured account labels (no account numbers or verified balances). Enter actual movements under the correct holder.')+
 groups.map(holder=>'<div class="panel"><h2 class="section-title">'+esc(holder)+'</h2><div class="table-wrap"><table class="item-table"><thead><tr><th>Account</th><th>Money in</th><th>Money out</th><th>Net movement</th><th>Opening balance</th></tr></thead><tbody>'+
 accountCatalog.filter(a=>a.holder===holder).map(a=>{const rows=movementLines(sessionRecords,state.period,a.id,nowDate(),state.from,state.to);const income=rows.filter(x=>x.direction==='in').reduce((n,x)=>n+x.amount,0),out=rows.filter(x=>x.direction==='out').reduce((n,x)=>n+x.amount,0);return '<tr><td>'+esc(a.label)+'</td><td>'+money(income)+'</td><td>'+money(out)+'</td><td>'+money(income-out)+'</td><td>Not loaded</td></tr>'}).join('')+
 '</tbody></table></div></div>').join('')+
 '<div class="panel"><h2>External companies — not banks</h2><div class="table-wrap"><table class="item-table"><thead><tr><th>Company</th><th>Associated with</th><th>Classification</th><th>Balance</th></tr></thead><tbody>'+EXTERNAL_COMPANIES.map(x=>'<tr><td>'+esc(x.name)+'</td><td>'+esc(x.associatedWith)+'</td><td>External company</td><td>Not yet reconciled</td></tr>').join('')+'</tbody></table></div><p class="field-hint">Transactions with external companies must be categorized and matched separately; never record these as bank deposits or bank balances.</p></div>'+ 
 '<div class="panel"><h2>Deposit reconciliation (in transit until bank matched)</h2><div class="table-wrap"><table class="item-table"><thead><tr><th>Shop cash</th><th>Destination bank</th><th>Amount</th><th>Deposit slip</th><th>Status</th><th></th></tr></thead><tbody>'+
 (sessionRecords.movements.filter(m=>m.type==='deposit').length?sessionRecords.movements.map((m,i)=>({m,i})).filter(x=>x.m.type==='deposit').map(({m,i})=>'<tr><td>'+esc(accountName(m.from))+'</td><td>'+esc(accountName(m.to))+'</td><td>'+money(m.amount)+'</td><td>'+esc(m.ref)+'</td><td>'+esc(m.status==='confirmed'?'Matched: '+(m.bankRef||''):'In transit')+'</td><td>'+(state.role==='Admin / Owner'&&m.status!=='confirmed'?'<button class="secondary-button" data-match-deposit="'+i+'">Match to bank reference</button>':'—')+'</td></tr>').join(''):'<tr><td colspan="6" class="empty">No cash-to-bank deposits entered.</td></tr>')+'</tbody></table></div></div>'+
 '<div class="notice">Bank/holder combinations are configuration candidates, not confirmed active accounts. Match bank deposits only using actual statement evidence; this preview is not an authenticated approval system. No opening balances have been invented.</div>';
}
function matchDeposit(index){
 if(state.role!=='Admin / Owner')return alert('Only the Admin/Owner workspace can mark deposits matched in this preview.');
 const m=sessionRecords.movements[index];if(!m||m.type!=='deposit'||m.status==='confirmed')return;
 const bankRef=prompt('Enter exact bank statement reference for this deposit:');
 if(bankRef===null)return;
 if(!bankRef.trim())return alert('Bank statement reference is required.');
 m.status='confirmed';m.bankRef=bankRef.trim();render(false);
 showConfirm('Session-only bank match','<p>Deposit '+esc(m.ref)+' has been marked matched to '+esc(m.bankRef)+' in this browser tab.</p><div class="warning-note">Not verified against any actual bank statement or approved by production access controls.</div>');
}

function exceptions(){return pageHead('Exceptions','Differences stay visible until reviewed. This is a sample list.')+'<div class="panel">'+demo.exceptions.map(e=>'<div class="entry"><div class="entry-top"><b>'+esc(e.title)+'</b><span class="status pending">'+esc(e.severity)+'</span></div><div class="entry-detail">'+esc(e.detail)+'</div></div>').join('')+'</div>'}
function operations(){
 const field=(id,label,control)=>'<div class="field"><label for="'+id+'">'+label+'</label>'+control+'</div>';
 const f=(id,label,placeholder='')=>field(id,label,'<input id="'+id+'" placeholder="'+placeholder+'" maxlength="140">');
 const moneyInput=(id,label)=>field(id,label,'<input id="'+id+'" type="number" min="0.01" step="0.01" value="">');
 const isReceipt=state.page==='receive',isExpense=state.page==='expenses',isDeposit=state.page==='deposit',isPayment=state.page==='payments';
 let title=isReceipt?'Receive GP Stock':isExpense?'Record Expense':isDeposit?'Cash to Bank Deposit':'Receive Old Invoice Payment';
 const common='<div class="form-grid">'+field('opDate','Business date (Ethiopia)','<input id="opDate" type="date" value="'+nowDate()+'">');
 let form='';
 if(isReceipt)form=common+
 field('opProduct','Product / packaging','<select id="opProduct">'+productCatalog().map(x=>'<option value="'+x.id+'">'+esc(x.grade+' — '+x.pack)+'</option>').join('')+'</select>')+
 field('opQty','Quantity (individual stock units)','<input id="opQty" type="number" min="1" step="1">')+
 field('opLocation','Received at','<select id="opLocation">'+['Warehouse 1','Warehouse 2','Warehouse 3','Shop 1','Shop 2'].map(x=>'<option>'+x+'</option>').join('')+'</select>')+
 f('opEmployee','Received by (employee) *')+f('opReference','Supplier waybill / reference *')+
 '</div><button class="primary" id="saveOperation">Record GP receipt in session</button>';
 if(isExpense)form=common+field('opAccount','Paid from *','<select id="opAccount">'+accountSelect()+'</select>')+
 field('opCategory','Expense category *','<select id="opCategory">'+['Transport','Fuel','Shop supplies','Staff','Rent / utilities','Other'].map(x=>'<option>'+x+'</option>').join('')+'</select>')+
 moneyInput('opAmount','Amount ETB *')+f('opEmployee','Recorded by *')+f('opReference','Voucher / receipt reference *')+f('opNote','Expense details *')+
 '</div><button class="primary" id="saveOperation">Record expense in session</button>';
 if(isDeposit)form=common+field('opFrom','From shop cash *','<select id="opFrom">'+accountCatalog.filter(a=>a.kind==='cash').map(a=>'<option value="'+esc(a.id)+'">'+esc(a.label)+'</option>').join('')+'</select>')+
 field('opAccount','Destination bank *','<select id="opAccount">'+accountSelect()+'</select>')+
 moneyInput('opAmount','Amount ETB *')+f('opEmployee','Deposited by *')+f('opReference','Deposit slip reference *')+f('opNote','Notes')+
 '</div><button class="primary" id="saveOperation">Record deposit in session</button>';
 if(isPayment)form=common+field('opCustomer','Customer *','<select id="opCustomer">'+customerOptions('')+'</select>')+
 field('opAccount','Received into *','<select id="opAccount">'+accountSelect()+'</select>')+
 moneyInput('opAmount','Amount ETB *')+f('opReference','Original invoice reference *')+f('opEmployee','Received by *')+
 '</div><button class="primary" id="saveOperation">Record collection in session</button>';
 return pageHead(title,'Enter a traceable transaction. No real bank, cash or stock balance is changed.')+
 '<div class="panel">'+form+'<p class="field-hint">All entries disappear on reload and are not approved financial records. Print for review only.</p></div>';
}
function saveOperation(){
 const v=id=>$(id)?.value?.trim()||'',date=v('opDate'),employee=v('opEmployee'),ref=v('opReference');
 if(!date||!employee||!ref)return alert('Date, employee and reference are required.');
 if(state.page==='receive'){
  if(!isAdmin())return alert('Only Admin may record warehouse stock receiving.');
  const qty=Number(v('opQty')),p=productCatalog().find(x=>x.id===Number(v('opProduct')));
  if(!p||!Number.isSafeInteger(qty)||qty<1)return alert('Enter a valid quantity.');
  sessionRecords.stockReceipts.push({date,employee,ref,qty,productId:p.id,product:p.grade+' '+p.pack,location:v('opLocation'),supplier:'GP'});
 }else{
  const account=v('opAccount'),amount=Number(v('opAmount'));
  if(!account||!Number.isFinite(amount)||amount<=0)return alert('Select an account and valid amount.');
  if(state.page==='deposit'){
   const target=accountCatalog.find(a=>a.id===account);
   if(!target||target.kind!=='bank')return alert('Deposit destination must be a bank account.');
   sessionRecords.movements.push({date,type:'deposit',amount,from:v('opFrom'),to:account,employee,ref,note:v('opNote'),status:'pending'});
  }else if(state.page==='expenses'){
   if(!v('opNote'))return alert('Expense details are required.');
   sessionRecords.movements.push({date,type:'expense',amount,account,employee,ref,note:v('opCategory')+' — '+v('opNote')});
  }else{
   if(v('opCustomer')==='Walk-in')return alert('Choose a registered customer.');
   sessionRecords.movements.push({date,type:'collection',amount,account,employee,ref,note:v('opCustomer')+' · Invoice '+ref});
  }
 }
 render(false);
 showConfirm('Recorded for review only','<p>Entry added to this browser session. It is not saved on the server or synchronized with shops.</p>');
}

function closing(){
 const shopName=shop(),account=shopName+' Cash',day=nowDate();
 const closingRows=sessionRecords.closings.filter(x=>x.shop===shopName);
 return pageHead('Daily Cash Closing','Count physical cash and reconcile it with recorded receipts, expenses and deposits. Opening cash must be entered and verified.')+
 '<div class="panel"><div class="form-grid"><div class="field"><label>Shop</label><input readonly value="'+esc(shopName)+'"></div>'+
 '<div class="field"><label for="closeDate">Business date (Ethiopia)</label><input id="closeDate" type="date" value="'+day+'"></div>'+
 '<div class="field"><label for="closeOpening">Authorized opening cash (ETB) *</label><input id="closeOpening" type="number" min="0" step="0.01"></div>'+
 '<div class="field"><label for="closeCounted">Physically counted cash (ETB) *</label><input id="closeCounted" type="number" min="0" step="0.01"></div>'+
 '<div class="field"><label for="closeEmployee">Counted by employee *</label><input id="closeEmployee" maxlength="100"></div>'+
 '<div class="field"><label for="closeNotes">Reason for difference (if any)</label><input id="closeNotes" maxlength="180"></div></div>'+
 '<button class="primary" id="saveClosing">Calculate & record cash closing</button></div>'+
 '<div class="panel"><h2>Previous session closings</h2><div class="table-wrap"><table class="item-table"><thead><tr><th>Date</th><th>Opening</th><th>Money in</th><th>Money out</th><th>Expected cash</th><th>Counted</th><th>Difference</th><th>Employee</th></tr></thead><tbody>'+
 (closingRows.length?closingRows.map(x=>'<tr><td>'+esc(x.date)+'</td><td>'+money(x.opening)+'</td><td>'+money(x.incoming)+'</td><td>'+money(x.outgoing)+'</td><td>'+money(x.expected)+'</td><td>'+money(x.counted)+'</td><td>'+money(x.difference)+'</td><td>'+esc(x.employee)+'</td></tr>').join(''):'<tr><td colspan="8" class="empty">No cash close entered for this shop.</td></tr>')+
 '</tbody></table></div><p class="field-hint">In this preview, the closing is not submitted to the backend or approved by an admin.</p></div>';
}
function saveClosing(){
 const num=id=>Number($(id)?.value),date=$('closeDate').value,opening=num('closeOpening'),counted=num('closeCounted'),employee=$('closeEmployee').value.trim(),note=$('closeNotes').value.trim();
 if(!$('closeOpening').value||!$('closeCounted').value||!employee||!date||![opening,counted].every(x=>Number.isFinite(x)&&x>=0))return alert('Date, authorized opening, physical count and employee are required.');
 const account=shop()+' Cash';
 const rows=movementLines(sessionRecords,'Custom',account,nowDate(),date,date);
 const incoming=rows.filter(x=>x.direction==='in').reduce((n,x)=>n+x.amount,0);
 const outgoing=rows.filter(x=>x.direction==='out').reduce((n,x)=>n+x.amount,0);
 const expected=Math.round((opening+incoming-outgoing)*100)/100,difference=Math.round((counted-expected)*100)/100;
 if(difference!==0&&!note)return alert('Enter a reason for the cash difference.');
 sessionRecords.closings.push({date,shop:shop(),opening,counted,incoming,outgoing,expected,difference,employee,note});
 render(false);
 showConfirm('Cash close recorded in session','<p>Expected cash: <b>'+money(expected)+'</b><p>Physically counted: '+money(counted)+'</p><p>Difference: <b>'+money(difference)+'</b></p><div class="warning-note">Not an approved financial closing; no records saved to the server.</div>');
}

function simplePage(){
 const d={payments:['Receive Customer Payment','Choose a customer, identify the invoice and record money received.','Payment', ['Customer','Receipt amount (ETB)','Payment account','Reference']],deposit:['Deposit Cash','Record when shop cash is handed over and track it until confirmed at the bank.','Deposit',['From account','To bank','Amount (ETB)','Deposit slip reference']],closing:['Close Day','Count the physical cash and show differences without altering the expected amount.','Daily close',['Business date','Expected cash','Counted cash','Difference / reason']],receive:['Receive Supplier Stock','Record received goods with a supplier, location and source reference.','Supplier receipt',['Supplier','Destination warehouse','Product','Reference']],transfer:['Transfer Stock','Move stock between authorized locations with a traceable reference.','Transfer',['From location','To location','Product','Quantity']],staff:['Staff & Setup','Role permissions, personal PIN switching and setup will be enabled after the security stage.','Employee setup',['Employee','Role','Assigned locations','Permissions']]};
 const [title,sub,action,fields]=d[state.page]||d.staff;
 return pageHead(title,sub)+'<div class="panel"><h2 class="section-title">'+esc(action)+' · layout preview</h2><div class="form-grid">'+fields.map(f=>'<div class="field"><label>'+esc(f)+'</label><input readonly placeholder="Available after integration"></div>').join('')+'</div><p class="field-hint">This screen is a design preview. No records can be posted.</p><div style="margin-top:17px"><button class="secondary-button" id="explainAction">View planned workflow</button></div></div>'
}
function render(resetScroll=true){
 nav();const fn={home:overview,stock,sell,flow,reports,customers,products,dispatch,accounts,exceptions,expenses:operations,deposit:operations,receive:operations,payments:operations,closing};$('content').innerHTML=(fn[state.page]||simplePage)();
 $('content').querySelectorAll('[data-go]').forEach(b=>b.addEventListener('click',()=>go(b.dataset.go)));
 document.querySelectorAll('.nav-item,.mobile-tab').forEach(b=>b.addEventListener('click',()=>go(b.dataset.go)));
 $('content').querySelectorAll('[data-print]').forEach(b=>b.onclick=()=>window.print());
 if($('saveOperation'))$('saveOperation').onclick=saveOperation;
 if($('saveClosing'))$('saveClosing').onclick=saveClosing;
 if($('fromDate'))$('fromDate').onchange=e=>{state.from=e.target.value;render(false)};
 if($('toDate'))$('toDate').onchange=e=>{state.to=e.target.value;render(false)};
 $('content').querySelectorAll('[data-period]').forEach(b=>b.addEventListener('click',()=>{state.period=b.dataset.period;render(false)}));
 const s=$('stockSearch');if(s){s.oninput=()=>{state.search=s.value;const start=s.selectionStart;render(false);const next=$('stockSearch');next.focus();next.setSelectionRange(start,start)};$('stockLocation').onchange=e=>{state.location=e.target.value;render(false)}}
 if($('addBigCustomer'))$('addBigCustomer').onclick=addBigCustomer;
 if($('addProduct'))$('addProduct').onclick=addProduct;
 if($('stockSnapshotFile'))$('stockSnapshotFile').onchange=e=>importStockSnapshot(e.target.files?.[0]);
 if($('catalogSearch'))$('catalogSearch').oninput=e=>{const q=e.target.value.toLowerCase();$('catalogTable').querySelectorAll('tbody tr').forEach(row=>row.hidden=!row.textContent.toLowerCase().includes(q))};
 if($('newPack'))$('newPack').onchange=e=>{const p=e.target.value;$('newPer').value=p.startsWith('4x')?4:p.startsWith('1x12')?12:p==='GL-5'?4:1;$('newUnit').value=['4x4','4x5','1x12','GL-5','0.25ml'].includes(p)?'pcs':p==='20L'?'container':p==='25L'?'pail':'drum'};
 $('content').querySelectorAll('[data-match-deposit]').forEach(b=>b.onclick=()=>matchDeposit(Number(b.dataset.matchDeposit)));
 $('content').querySelectorAll('[data-edit-customer]').forEach(b=>b.onclick=()=>editBigCustomer(b.dataset.editCustomer));
 if($('saleProduct')){$('saleProduct').onchange=e=>{state.product=+e.target.value;state.saleUnit='pcs';state.unitPrice=null;state.paid=0;render(false)};if($('saleUnit'))$('saleUnit').onchange=e=>{state.saleUnit=e.target.value;state.unitPrice=null;state.paid=0;render(false)};if($('salePrice'))$('salePrice').onchange=e=>{state.unitPrice=Number(e.target.value);render(false)};$('saleQty').onchange=e=>{state.qty=Math.max(1,Math.floor(Number(e.target.value)||1));render(false)};$('saleMethod').onchange=e=>{state.method=e.target.value};$('saleCustomer').onchange=e=>{state.saleCustomer=e.target.value};$('saleCustomerType').onchange=e=>{state.customerType=e.target.value;state.saleCustomer=state.customerType==='Walk-in'?'Walk-in':'';render(false)};$('saleSplit').onchange=e=>{state.split=e.target.checked;state.paid=0;render(false)};if($('salePaid'))$('salePaid').oninput=e=>{state.paid=Number(e.target.value)||0;const r=$('saleRemaining');if(r)r.value=money(Math.max(0,calculate()-state.paid))};$('previewSale').onclick=addSale}
 if($('flowAccount')){$('flowAccount').onchange=e=>{state.flowAccount=e.target.value;render(false)};$('flowPeriod').onchange=e=>{state.period=e.target.value;render(false)};$('flowPrint').onclick=()=>window.print()}
 if($('explainAction'))$('explainAction').onclick=()=>showConfirm('Integration pending','<p>This screen demonstrates the final interface structure. Posting buttons will be connected only to approved server functions, with personal employee identity and ledger tests.</p>');
 if($('addTranche'))$('addTranche').onclick=addTranche;
 $('content').querySelectorAll('[data-remove-tranche]').forEach(b=>b.onclick=()=>{const removed=sessionRecords.tranches.splice(Number(b.dataset.removeTranche),1)[0];if(removed?.photoUrl)URL.revokeObjectURL(removed.photoUrl);render(false)});
 $('content').querySelectorAll('[data-remove-sale]').forEach(b=>b.onclick=()=>{sessionRecords.sales.splice(Number(b.dataset.removeSale),1);render(false)});
 if(resetScroll)window.scrollTo({top:0,behavior:'instant'});
}
function go(page){if(!canOpen(page)){showConfirm('Admin-controlled setup','<p>Only the Admin workspace can manage customers, products and warehouse stock operations in this preview. Real access control requires Supabase authentication.</p>');return}state.page=page;render()}
function showConfirm(title,body){$('confirmTitle').textContent=title;$('confirmBody').innerHTML=body;$('confirmDialog').hidden=false}
$('roleButton').onclick=()=>{$('roleOptions').innerHTML=roles.map(r=>'<button class="role-option" data-role="'+esc(r)+'"><span>'+esc(r)+'</span><span>→</span></button>').join('');$('roleOptions').querySelectorAll('[data-role]').forEach(b=>b.onclick=()=>{state.role=b.dataset.role;state.page='home';state.customerType='Walk-in';state.saleCustomer='Walk-in';$('roleDialog').hidden=true;render()});$('roleDialog').hidden=false};
$('closeRoleDialog').onclick=()=>$('roleDialog').hidden=true;
$('closeConfirmDialog').onclick=$('closeConfirm').onclick=()=>$('confirmDialog').hidden=true;
for(const id of ['roleDialog','confirmDialog'])$(id).addEventListener('click',e=>{if(e.target===$(id))$(id).hidden=true});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){$('roleDialog').hidden=true;$('confirmDialog').hidden=true}});
window.addEventListener('beforeunload',e=>{if(sessionRecords.sales.length||sessionRecords.tranches.length||sessionRecords.customers.length||sessionRecords.stockReceipts.length||sessionRecords.movements.length||sessionRecords.closings.length||sessionRecords.stockSnapshot){e.preventDefault();e.returnValue='';}});
render();