import {demo} from './mock.js';
const $=id=>document.getElementById(id), money=v=>new Intl.NumberFormat('en-US',{minimumFractionDigits:2,maximumFractionDigits:2}).format(Number(v)||0)+' ETB';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const roles=['Shop 1','Shop 2','Warehouse','Admin / Owner'];
const definitions={
 'Shop 1':[['home','⌂','Home'],['sell','▤','New Sale'],['dispatch','▣','Tranche'],['customers','♙','Big Customers'],['payments','▣','Receive Payment'],['flow','⇅','Money Flow'],['stock','▦','Check Stock'],['deposit','⇧','Deposit Cash'],['closing','✓','Close Day'],['reports','▥','Reports']],
 'Shop 2':[['home','⌂','Home'],['sell','▤','New Sale'],['dispatch','▣','Tranche'],['customers','♙','Big Customers'],['payments','▣','Receive Payment'],['flow','⇅','Money Flow'],['stock','▦','Check Stock'],['deposit','⇧','Deposit Cash'],['closing','✓','Close Day'],['reports','▥','Reports']],
 'Warehouse':[['home','⌂','Home'],['dispatch','▣','Dispatch'],['receive','＋','Receive Stock'],['transfer','⇄','Transfer Stock'],['stock','▦','Stock'],['reports','▥','Reports']],
 'Admin / Owner':[['home','⌂','Home'],['reports','▥','Reports'],['flow','⇅','Money Flow'],['customers','♙','Big Customers'],['stock','▦','Stock'],['dispatch','▣','Tranche'],['exceptions','⚑','Exceptions'],['accounts','▤','Accounts'],['staff','♧','Staff & Setup']]
};
const sessionRecords={sales:[],tranches:[],customers:[],customerCounter:0};
const customerCatalog=()=>[...demo.customers.map(c=>({...c,type:'Big / Credit',source:'Example'})),...sessionRecords.customers];
const customerOptions=selected=>['Walk-in',...customerCatalog().map(c=>c.name)].map(name=>'<option '+(name===selected?'selected':'')+'>'+esc(name)+'</option>').join('');
const nextReference=(prefix,arr)=>prefix+'-'+String(arr.length+1).padStart(4,'0');
const state={unitPrice:null,role:'Shop 1',page:'home',product:1,qty:1,method:'Cash',split:false,paid:0,search:'',location:'All locations',flowAccount:'All accounts',period:'Today',saleCustomer:'Walk-in',previewStep:1};
const shop=()=>state.role.startsWith('Shop ')?state.role:'Shop 1';
const el=(name,attrs={})=>{const n=document.createElement(name);Object.entries(attrs).forEach(([k,v])=>n.setAttribute(k,v));return n};
function pageHead(title,subtitle,extra=''){return '<div class="page-header"><div><h1>'+esc(title)+'</h1><p class="subtext">'+subtitle+'</p></div><div class="page-actions">'+extra+'</div></div>'}
function metric(label,value,note,kind='blue'){return '<div class="metric '+kind+'"><span class="metric-label">'+label+'</span><strong class="value">'+value+'</strong><span class="metric-note">'+note+'</span></div>'}
function actions(list){return '<div class="action-grid">'+list.map(([id,ic,name,desc])=>'<button class="action-card" data-go="'+id+'"><span class="action-icon">'+ic+'</span><span><strong>'+name+'</strong><small>'+desc+'</small></span></button>').join('')+'</div>'}
function metrics(){const isAdmin=state.role==='Admin / Owner';return '<div class="metrics">'+metric("Today's sales",money(demo.metrics.sales),"Example · excluding collections",'blue')+metric("Collected today",money(demo.metrics.collections),"Example · sales + debt receipts",'green')+metric("Old debt collected",money(demo.metrics.oldDebt),"Explains the collection difference",'orange')+metric(isAdmin?'Exceptions to review':'Stock availability',isAdmin?'3 flagged':'View all locations',isAdmin?'Example issues · not real alerts':'Tap Check Stock to see quantities','red')+'</div>'}
function nav(){const opts=definitions[state.role];$('navHeading').textContent=state.role.toUpperCase();$('roleButton').textContent=state.role+' ⌄';$('navigation').innerHTML=opts.map(([id,ic,title])=>'<button class="nav-item '+(state.page===id?'active':'')+'" data-go="'+id+'"><span class="nav-icon">'+ic+'</span><span>'+title+'</span></button>').join('');const mobile=opts.filter(([id])=>['home','sell','dispatch','customers','stock'].includes(id)).slice(0,5);$('mobileTabs').innerHTML=mobile.map(([id,ic,title])=>'<button class="mobile-tab '+(state.page===id?'active':'')+'" data-go="'+id+'"><span class="tab-ico">'+ic+'</span>'+title+'</button>').join('')}
function overview(){
 const admin=state.role==='Admin / Owner', warehouse=state.role==='Warehouse';
 const greeting=admin?'Owner Dashboard':warehouse?'Warehouse Operations':state.role+' Dashboard';
 const shortcuts=admin?[
 ['reports','▥','Reports','Sales, collections and periods'],['exceptions','⚑','Review Differences','Find transactions needing attention'],['flow','⇅','Money In / Out','Account statements and movements'],['customers','♙','Big Customers','Register credit customers'],['stock','▦','Available Stock','All shops and warehouses'],['accounts','▤','Banks & Cash','Balances and account details']
 ]:warehouse?[
 ['dispatch','▣','New Tranche','Enter dispatch details and photo'],['receive','＋','Receive Stock','Supplier goods into warehouse'],['transfer','⇄','Transfer Stock','Warehouse to shop movements'],['stock','▦','Stock Availability','All products and locations']
 ]:[
 ['sell','▤','New Sale','Fast selling and split payment'],['dispatch','▣','New Tranche','Prepare a tranche with dispatch details'],['customers','♙','Big Customers','Add credit customers'],['payments','▣','Receive Payment','Old invoices and advances'],['stock','▦','Check Stock','All shops and warehouses'],['deposit','⇧','Deposit Cash','Send shop cash to bank'],['closing','✓','Close Day','Count and reconcile cash'],['flow','⇅','Money In / Out','Detailed account movements']
 ];
 return pageHead(greeting,'A simple overview of what matters today. All amounts shown here are demonstration examples.','<span class="tag">28 Dec 2026 · Demo date</span>')+
 (warehouse?'<div class="metrics">'+metric('Pending tranche orders','3','Awaiting dispatch','orange')+metric('Warehouse locations','3','Sample locations','blue')+metric('Stock types','5','Example product records','green')+metric('Warnings','1','Sample alert','red')+'</div>':metrics())+
 '<h2 class="section-title">Quick actions</h2>'+actions(shortcuts)+
 '<div class="split-panel"><div class="panel"><div class="panel-head"><h2>Recent activity</h2><button class="text-button" data-go="flow">View money flow</button></div>'+demo.money.slice(0,4).map(v=>'<div class="mini-item"><div><b>'+esc(v.type)+'</b><div class="secondary">'+esc(v.ref)+' · '+esc(v.account)+'</div></div><span class="amount '+(v.in?'positive':'negative')+'">'+(v.in?'+':'−')+money(v.in||v.out)+'</span></div>').join('')+'</div><div class="panel"><div class="panel-head"><h2>Needs attention</h2><button class="text-button" data-go="exceptions">See exceptions</button></div>'+demo.exceptions.map(v=>'<div class="entry"><div class="entry-top">'+esc(v.title)+' <span class="status pending">Demo</span></div><div class="entry-detail">'+esc(v.detail)+'</div></div>').join('')+'</div></div>'
}
function stock(){
 const l=['All locations','Shop 1','Shop 2','Warehouse 1','Warehouse 2','Warehouse 3'];
 const options=l.map(x=>'<option '+(state.location===x?'selected':'')+'>'+x+'</option>').join('');
 const search=state.search.toLowerCase();
 const rows=demo.products.flatMap(p=>Object.entries(p.stock).filter(([loc,qty])=>(state.location==='All locations'||loc===state.location)&&(p.grade+' '+p.pack+' '+loc).toLowerCase().includes(search)).map(([loc,qty])=>({p,loc,qty})));
 return pageHead('Stock availability','Search by grade, packaging or location. Quantities are sample figures, not live inventory.')+'<div class="panel"><div class="toolbar"><div class="field"><label for="stockSearch">Search stock</label><input id="stockSearch" placeholder="15W40, 25L, carton, shop..." value="'+esc(state.search)+'"></div><div class="field"><label for="stockLocation">Location</label><select id="stockLocation">'+options+'</select></div></div><div class="table-wrap"><table class="item-table"><thead><tr><th>Product</th><th>Packaging</th><th>Location</th><th>On hand</th><th>Reserved</th><th>Available</th></tr></thead><tbody>'+rows.map(r=>'<tr><td><b>'+esc(r.p.grade)+'</b></td><td>'+esc(r.p.pack)+'</td><td>'+esc(r.loc)+'</td><td>'+r.qty+'</td><td>—</td><td><b>'+r.qty+'</b></td></tr>').join('')+'</tbody></table></div><p class="field-hint">'+rows.length+' example rows. Reservations will be calculated by the approved server-side ledger once integrated.</p></div>'
}
function chosen(){return demo.products.find(p=>p.id===Number(state.product))||demo.products[0]}
function calculate(){return (state.unitPrice===null?chosen().price:Number(state.unitPrice))*(Number(state.qty)||0)}
function sell(){
 const p=chosen(),total=calculate(),paid=state.split?Math.max(0,Math.min(total,Number(state.paid)||0)):total,remaining=Math.max(0,total-paid);
 return pageHead('New Sale','Editable entry form. Entries remain in this browser tab until it is closed or refreshed.')+
 '<div class="panel"><div class="panel-head"><h2>1 · Choose products</h2><span class="tag">Shop: '+esc(shop())+'</span></div><div class="form-grid"><div class="field"><label for="saleProduct">Product / packaging</label><select id="saleProduct">'+demo.products.map(x=>'<option value="'+x.id+'" '+(state.product===x.id?'selected':'')+'>'+esc(x.grade+' — '+x.pack)+'</option>').join('')+'</select></div><div class="field"><label for="saleQty">Quantity ('+esc(p.unit)+')</label><input type="number" id="saleQty" min="1" step="1" value="'+esc(state.qty)+'"></div><div class="field"><label for="salePrice">Unit price (ETB)</label><input id="salePrice" type="number" min="0.01" step="0.01" value="'+(state.unitPrice===null?p.price:state.unitPrice)+'"></div><div class="field"><label>Subtotal before tax</label><input readonly value="'+money(total)+'"></div></div></div>'+
 '<div class="panel"><div class="panel-head"><h2>2 · Customer & payment</h2><span class="tag">Automatic remainder</span></div><div class="form-grid"><div class="field"><label for="saleCustomer">Customer</label><select id="saleCustomer">'+customerOptions(state.saleCustomer)+'</select><small class="field-hint"><button type="button" class="text-button" data-go="customers">Add big customer</button></small></div><div class="field"><label for="saleMethod">First payment</label><select id="saleMethod">'+['Cash','CBE — Main','Awash','Credit'].map(x=>'<option '+(state.method===x?'selected':'')+'>'+x+'</option>').join('')+'</select></div></div><div class="mini-item"><label><input id="saleSplit" type="checkbox" '+(state.split?'checked':'')+'> Split payment</label><strong>'+money(total)+'</strong></div>'+
 (state.split?'<div class="form-grid"><div class="field"><label for="salePaid">First payment amount</label><input id="salePaid" type="number" min="0" max="'+total+'" step=".01" value="'+(Number(state.paid)||0)+'"></div><div class="field"><label for="saleRemaining">Remaining amount · automatic</label><input id="saleRemaining" readonly value="'+money(remaining)+'"></div><div class="field"><label>Remaining method</label><select id="saleSecondMethod"><option>Cash</option><option>CBE — Main</option><option>Credit</option></select></div></div>':'')+'</div>'+
 '<div class="big-summary"><div><span class="muted">Subtotal before tax (not posted)</span><br><strong>'+money(total)+'</strong></div><button class="primary" id="previewSale">Add to session sales</button></div><p class="field-hint">These are session-only entries, not official invoices. VAT, withholding, customer balances and stock are not posted.</p>'+
 '<div class="panel"><h2 class="section-title">Sales entered in this session ('+sessionRecords.sales.length+')</h2><div class="table-wrap"><table class="item-table"><thead><tr><th>Reference</th><th>Customer</th><th>Product</th><th>Qty</th><th>Subtotal</th><th>Paid</th><th>Remaining</th><th></th></tr></thead><tbody>'+
 (sessionRecords.sales.length?sessionRecords.sales.map((s,i)=>'<tr><td>'+esc(s.ref)+'</td><td>'+esc(s.customer)+'</td><td>'+esc(s.product)+'</td><td>'+s.qty+'</td><td>'+money(s.total)+'</td><td>'+money(s.paid)+'</td><td>'+money(s.remainder)+'</td><td><button class="secondary-button" data-remove-sale="'+i+'">Remove</button></td></tr>').join(''):'<tr><td colspan="8" class="empty">No sales added yet.</td></tr>')+
 '</tbody></table></div></div>'
}
function flow(){
 const opts=['All accounts',...demo.accounts.map(a=>a.name)];
 const entries=demo.money.filter(v=>state.flowAccount==='All accounts'||v.account===state.flowAccount);
 const sumIn=entries.reduce((n,e)=>n+e.in,0),sumOut=entries.reduce((n,e)=>n+e.out,0);
 return pageHead('Money In / Money Out','A clear handwritten-style view with amounts, dates, accounts and references. Demo entries only.')+
 '<div class="toolbar"><div class="field"><label for="flowAccount">Account</label><select id="flowAccount">'+opts.map(s=>'<option '+(state.flowAccount===s?'selected':'')+'>'+esc(s)+'</option>').join('')+'</select></div><div class="field"><label for="flowPeriod">Period</label><select id="flowPeriod">'+['Today','This week','This month','This quarter','This year','Custom'].map(s=>'<option '+(state.period===s?'selected':'')+'>'+s+'</option>').join('')+'</select></div><div class="toolbar-actions"><button class="secondary-button" id="flowPrint" type="button">Print preview</button></div></div>'+
 '<div class="metrics">'+metric('Opening balance','—','Requires verified ledger','blue')+metric('Money in',money(sumIn),'Example entries in view','green')+metric('Money out',money(sumOut),'Example entries in view','orange')+metric('Closing balance','—','Calculated by server later','blue')+'</div>'+
 '<div class="panel"><div class="panel-head"><h2>Transaction details</h2><span class="tag">'+entries.length+' example entries</span></div><div class="table-wrap"><table class="item-table"><thead><tr><th>Date</th><th>Account</th><th>Details</th><th>Reference</th><th>Money in</th><th>Money out</th></tr></thead><tbody>'+entries.map(x=>'<tr><td>'+esc(x.date)+'</td><td>'+esc(x.account)+'</td><td>'+esc(x.type)+'<div class="entry-detail">'+esc(x.info)+'</div></td><td>'+esc(x.ref)+'</td><td class="positive">'+(x.in?money(x.in):'—')+'</td><td class="negative">'+(x.out?money(x.out):'—')+'</td></tr>').join('')+'</tbody></table></div></div><div class="warning-note">Opening, running and closing balances are intentionally not fabricated. These will come from <b>rpt_account_statement</b> after database integration.</div>'
}
function reports(){
 const buttons=['Today','Yesterday','This week','This month','This quarter','This year','Custom'];
 return pageHead('Reports & reconciliation','Sales, customer collections and internal movements are kept separate. Example calculations only.')+
 '<div class="panel"><div class="panel-head"><h2>Choose reporting period</h2><span class="tag">Ethiopia business time</span></div><div class="pill-row">'+buttons.map(s=>'<button class="pill-button '+(state.period===s?'selected':'')+'" data-period="'+s+'">'+s+'</button>').join('')+'</div></div>'+
 '<div class="metrics">'+metric('Sales',money(200000),'A · Invoices','blue')+metric('Collections',money(250000),'B · Customer payments','green')+metric('Older debt collected',money(50000),'Explained difference','orange')+metric('Unexplained difference',money(0),'Example test scenario','green')+'</div>'+
 '<div class="cards-two"><div class="panel"><h2 class="section-title">A · Sales</h2><div class="flow-bridge"><span>Today’s invoices</span><b>'+money(200000)+'</b></div><div class="flow-bridge"><span>Credit invoices</span><b>—</b></div><div class="flow-bridge"><span>Sales total</span><strong>'+money(200000)+'</strong></div></div><div class="panel"><h2 class="section-title">B · Customer Collections</h2><div class="flow-bridge"><span>Paid for today’s invoices</span><b>'+money(200000)+'</b></div><div class="flow-bridge"><span>Collected against old debt</span><b>'+money(50000)+'</b></div><div class="flow-bridge"><span>Collections total</span><strong>'+money(250000)+'</strong></div></div></div>'+
 '<div class="panel"><h2 class="section-title">C · Internal movements (not sales)</h2><p class="muted">Cash deposits, bank transfers, expenses and petty cash movement are reported here independently. They must never be counted as customer collections again.</p></div><div class="notice"><b>Explained difference:</b> Collections 250,000 − Sales 200,000 = 50,000 ETB from older invoices. This is a demonstration of the accounting rule, not a verified business report.</div>'
}
function customers(){
 const rows=customerCatalog();
 return pageHead('Big Customers','Add, edit and review big customers. New entries stay in this browser session only.')+
 '<div class="panel"><h2 class="section-title">Add big customer</h2><div class="form-grid">'+
 '<div class="field"><label for="bigName">Customer / business name *</label><input id="bigName" maxlength="100" placeholder="Business or customer name"></div>'+
 '<div class="field"><label for="bigPhone">Phone</label><input id="bigPhone" maxlength="35" placeholder="Optional phone"></div>'+
 '<div class="field"><label for="bigType">Customer type</label><select id="bigType"><option>Big / Credit</option><option>Big / Cash</option></select></div>'+
 '<div class="field"><label for="bigLimit">Credit limit (ETB)</label><input id="bigLimit" type="number" min="0" step="0.01" value="0"></div>'+
 '<div class="field"><label for="bigNote">Notes</label><input id="bigNote" maxlength="180" placeholder="Optional notes"></div></div>'+
 '<button class="primary" id="addBigCustomer">Add big customer</button>'+
 '<p class="field-hint">Opening debt and advances require verified starting balances; they are not added here.</p></div>'+
 '<div class="panel"><h2 class="section-title">Customer list ('+rows.length+')</h2>'+
 '<div class="table-wrap"><table class="item-table"><thead><tr><th>Customer</th><th>Type</th><th>Phone</th><th>Credit limit</th><th>Debt</th><th>Advance</th><th>Source</th><th></th></tr></thead><tbody>'+
 rows.map(c=>'<tr><td><b>'+esc(c.name)+'</b></td><td>'+esc(c.type||'Big / Credit')+'</td><td>'+esc(c.phone||'—')+'</td><td>'+money(c.limit)+'</td><td>'+money(c.debt||0)+'</td><td>'+money(c.advance||0)+'</td><td>'+esc(c.source||'Session')+'</td><td>'+(c.source==='Session'?'<button class="secondary-button" data-edit-customer="'+esc(c.id)+'">Edit</button>':'—')+'</td></tr>').join('')+
 '</tbody></table></div></div><div class="notice">Existing examples are fictional. Newly added customers are available for sales and tranche entry in this tab only.</div>';
}
function addBigCustomer(){
 const name=$('bigName').value.trim(),phone=$('bigPhone').value.trim(),type=$('bigType').value,limit=Number($('bigLimit').value),note=$('bigNote').value.trim();
 if(!name)return alert('Enter the business or customer name.');
 if(customerCatalog().some(c=>c.name.toLowerCase()===name.toLowerCase()))return alert('Customer name already exists.');
 if(!Number.isFinite(limit)||limit<0)return alert('Enter a valid credit limit.');
 const c={id:'LOCAL-C'+(++sessionRecords.customerCounter),name,phone,type,limit:Math.round(limit*100)/100,note,debt:0,advance:0,source:'Session'};
 sessionRecords.customers.push(c);state.saleCustomer=name;render(false);
 showConfirm('Big customer added','<p>'+esc(name)+' can now be selected in New Sale and Tranche.</p><div class="warning-note">The record is not stored in the live database.</div>');
}
function editBigCustomer(id){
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
 return pageHead('Tranche & Dispatch','Enter and review tranche orders. Dispatch posting is not connected to the live ledger.')+
 '<div class="panel"><h2 class="section-title">New tranche order</h2><div class="form-grid">'+
 '<div class="field"><label for="trCustomer">Customer</label><select id="trCustomer">'+customerOptions(state.saleCustomer)+'</select></div>'+
 '<div class="field"><label for="trProduct">Product</label><select id="trProduct">'+demo.products.map(p=>'<option value="'+p.id+'">'+esc(p.grade+' — '+p.pack)+'</option>').join('')+'</select></div>'+
 '<div class="field"><label for="trQty">Quantity</label><input id="trQty" type="number" min="1" step="1" value="1"></div>'+
 '<div class="field"><label for="trLocation">Dispatch location</label><select id="trLocation">'+['Warehouse 1','Warehouse 2','Warehouse 3','Shop 1','Shop 2'].map(x=>'<option>'+x+'</option>').join('')+'</select></div>'+
 '<div class="field"><label for="trEmployee">Employee responsible</label><input id="trEmployee" maxlength="100" placeholder="Full name (required)"></div>'+
 '<div class="field"><label for="trDriver">Driver name</label><input id="trDriver" maxlength="100" placeholder="Driver name"></div>'+
 '<div class="field"><label for="trPlate">Vehicle plate</label><input id="trPlate" maxlength="50" placeholder="Plate number"></div>'+
 '<div class="field"><label for="trWaybill">Waybill</label><input id="trWaybill" maxlength="80" placeholder="Waybill reference"></div>'+
 '<div class="field"><label for="trPhoto">Dispatch photo</label><input id="trPhoto" type="file" accept="image/*"><small class="field-hint">Photo can be selected for review but is not uploaded or stored.</small></div>'+
 '</div><button class="primary" id="addTranche" type="button">Add tranche to session</button><p class="field-hint">This is an unsubmitted tranche record. It does not reserve or dispatch stock.</p></div>'+
 '<div class="panel"><h2 class="section-title">Tranches entered in this browser session ('+sessionRecords.tranches.length+')</h2>'+
 '<div class="table-wrap"><table class="item-table"><thead><tr><th>Reference</th><th>Customer</th><th>Product</th><th>Qty</th><th>Location</th><th>Employee</th><th>Status</th><th></th></tr></thead><tbody>'+
 (sessionRecords.tranches.length?sessionRecords.tranches.map((x,i)=>'<tr><td>'+esc(x.ref)+'</td><td>'+esc(x.customer)+'</td><td>'+esc(x.product)+'</td><td>'+x.qty+'</td><td>'+esc(x.location)+'</td><td>'+esc(x.employee)+'</td><td>Session only</td><td><button class="secondary-button" data-remove-tranche="'+i+'">Remove</button></td></tr>').join(''):'<tr><td colspan="8" class="empty">No tranches entered yet.</td></tr>')+
 '</tbody></table></div></div>';
}
function addSale(){
 const qty=Number(state.qty),total=calculate(),product=chosen();
 const customer=$('saleCustomer')?.value.trim()||'Walk-in';
 const payment=state.method,paid=state.split?Number(state.paid):payment==='Credit'?0:total;
 const secondMethod=$('saleSecondMethod')?.value||'Credit';
 if(!Number.isSafeInteger(qty)||qty<=0||!Number.isFinite(total)||total<=0)return alert('Enter a valid positive quantity.');
 if(!Number.isFinite(paid)||paid<0||paid>total)return alert('First payment must be between zero and sale total.');
 if(state.split&&secondMethod==='Credit'&&customer==='Walk-in')return alert('Choose a customer for credit sales.');
 if(!state.split&&payment==='Credit'&&customer==='Walk-in')return alert('Choose a customer for credit sales.');
 const sale={ref:nextReference('LOCAL-S',sessionRecords.sales),product:product.grade+' '+product.pack,qty,customer,price:state.unitPrice===null?product.price:state.unitPrice,total,payment,paid:Math.round(paid*100)/100,remainder:Math.round((total-paid)*100)/100,secondMethod:state.split?secondMethod:null,shop:shop(),time:new Date().toLocaleString()};
 sessionRecords.sales.push(sale);render(false);
 showConfirm('Sale added to browser session','<p><b>'+esc(sale.ref)+'</b> · '+esc(sale.product)+'</p><p>Qty: '+sale.qty+' · Subtotal: '+money(sale.total)+'</p><p>First payment: '+money(sale.paid)+' · Remaining: '+money(sale.remainder)+'</p><div class="warning-note">Not a tax invoice. No bank balance, stock or customer balance was changed. This record exists in this open page only.</div>');
}
function addTranche(){
 const field=id=>$(id)?.value?.trim()||'';
 const customer=field('trCustomer'),employee=field('trEmployee'),driver=field('trDriver'),plate=field('trPlate'),waybill=field('trWaybill'),location=field('trLocation'),qty=Number(field('trQty'));
 if(!customer||customer==='Walk-in'||!employee||!driver||!plate||!waybill||!Number.isSafeInteger(qty)||qty<=0)return alert('Enter customer, employee, driver, plate, waybill and a positive whole quantity.');
 const p=demo.products.find(p=>p.id===Number(field('trProduct')));
 const file=$('trPhoto')?.files?.[0];
 if(!file||!file.type.startsWith('image/'))return alert('Select the required dispatch photo before reviewing a tranche.');
 const tranche={ref:nextReference('LOCAL-TR',sessionRecords.tranches),customer,employee,driver,plate,waybill,location,qty,product:p.grade+' '+p.pack,photoName:file.name};
 sessionRecords.tranches.push(tranche);render(false);
 showConfirm('Tranche added to browser session','<p><b>'+esc(tranche.ref)+'</b> · '+esc(tranche.customer)+'</p><p>'+tranche.qty+' × '+esc(tranche.product)+'</p><p>Proof selected: '+esc(tranche.photoName)+'</p><div class="warning-note">Not dispatched or reserved. The image was not uploaded or stored.</div>');
}
function accounts(){return pageHead('Cash & Banks','An uncluttered list of accounts. All balances are sample values.')+'<div class="cards-two">'+demo.accounts.map(a=>'<div class="panel"><div class="panel-head"><h2>'+esc(a.name)+'</h2><span class="tag">'+esc(a.type.replaceAll('_',' '))+'</span></div><strong style="font-size:1.5rem">'+money(a.balance)+'</strong><p class="muted">'+esc(a.shop)+' · Example amount</p><button class="secondary-button" data-go="flow">Transactions →</button></div>').join('')+'</div>'}
function exceptions(){return pageHead('Exceptions','Differences stay visible until reviewed. This is a sample list.')+'<div class="panel">'+demo.exceptions.map(e=>'<div class="entry"><div class="entry-top"><b>'+esc(e.title)+'</b><span class="status pending">'+esc(e.severity)+'</span></div><div class="entry-detail">'+esc(e.detail)+'</div></div>').join('')+'</div>'}
function simplePage(){
 const d={payments:['Receive Customer Payment','Choose a customer, identify the invoice and record money received.','Payment', ['Customer','Receipt amount (ETB)','Payment account','Reference']],deposit:['Deposit Cash','Record when shop cash is handed over and track it until confirmed at the bank.','Deposit',['From account','To bank','Amount (ETB)','Deposit slip reference']],closing:['Close Day','Count the physical cash and show differences without altering the expected amount.','Daily close',['Business date','Expected cash','Counted cash','Difference / reason']],receive:['Receive Supplier Stock','Record received goods with a supplier, location and source reference.','Supplier receipt',['Supplier','Destination warehouse','Product','Reference']],transfer:['Transfer Stock','Move stock between authorized locations with a traceable reference.','Transfer',['From location','To location','Product','Quantity']],staff:['Staff & Setup','Role permissions, personal PIN switching and setup will be enabled after the security stage.','Employee setup',['Employee','Role','Assigned locations','Permissions']]};
 const [title,sub,action,fields]=d[state.page]||d.staff;
 return pageHead(title,sub)+'<div class="panel"><h2 class="section-title">'+esc(action)+' · layout preview</h2><div class="form-grid">'+fields.map(f=>'<div class="field"><label>'+esc(f)+'</label><input readonly placeholder="Available after integration"></div>').join('')+'</div><p class="field-hint">This screen is a design preview. No records can be posted.</p><div style="margin-top:17px"><button class="secondary-button" id="explainAction">View planned workflow</button></div></div>'
}
function render(resetScroll=true){
 nav();const fn={home:overview,stock,sell,flow,reports,customers,dispatch,accounts,exceptions};$('content').innerHTML=(fn[state.page]||simplePage)();
 $('content').querySelectorAll('[data-go]').forEach(b=>b.addEventListener('click',()=>go(b.dataset.go)));
 document.querySelectorAll('.nav-item,.mobile-tab').forEach(b=>b.addEventListener('click',()=>go(b.dataset.go)));
 $('content').querySelectorAll('[data-period]').forEach(b=>b.addEventListener('click',()=>{state.period=b.dataset.period;render(false)}));
 const s=$('stockSearch');if(s){s.oninput=()=>{state.search=s.value;const start=s.selectionStart;render(false);const next=$('stockSearch');next.focus();next.setSelectionRange(start,start)};$('stockLocation').onchange=e=>{state.location=e.target.value;render(false)}}
 if($('addBigCustomer'))$('addBigCustomer').onclick=addBigCustomer;
 $('content').querySelectorAll('[data-edit-customer]').forEach(b=>b.onclick=()=>editBigCustomer(b.dataset.editCustomer));
 if($('saleProduct')){$('saleProduct').onchange=e=>{state.product=+e.target.value;state.unitPrice=null;state.paid=0;render(false)};if($('salePrice'))$('salePrice').onchange=e=>{state.unitPrice=Number(e.target.value);render(false)};$('saleQty').onchange=e=>{state.qty=Math.max(1,Math.floor(Number(e.target.value)||1));render(false)};$('saleMethod').onchange=e=>{state.method=e.target.value};$('saleCustomer').onchange=e=>{state.saleCustomer=e.target.value};$('saleSplit').onchange=e=>{state.split=e.target.checked;state.paid=0;render(false)};if($('salePaid'))$('salePaid').oninput=e=>{state.paid=Number(e.target.value)||0;const r=$('saleRemaining');if(r)r.value=money(Math.max(0,calculate()-state.paid))};$('previewSale').onclick=addSale}
 if($('flowAccount')){$('flowAccount').onchange=e=>{state.flowAccount=e.target.value;render(false)};$('flowPeriod').onchange=e=>{state.period=e.target.value;render(false)};$('flowPrint').onclick=()=>window.print()}
 if($('explainAction'))$('explainAction').onclick=()=>showConfirm('Integration pending','<p>This screen demonstrates the final interface structure. Posting buttons will be connected only to approved server functions, with personal employee identity and ledger tests.</p>');
 if($('addTranche'))$('addTranche').onclick=addTranche;
 $('content').querySelectorAll('[data-remove-tranche]').forEach(b=>b.onclick=()=>{sessionRecords.tranches.splice(Number(b.dataset.removeTranche),1);render(false)});
 $('content').querySelectorAll('[data-remove-sale]').forEach(b=>b.onclick=()=>{sessionRecords.sales.splice(Number(b.dataset.removeSale),1);render(false)});
 if(resetScroll)window.scrollTo({top:0,behavior:'instant'});
}
function go(page){state.page=page;render()}
function showConfirm(title,body){$('confirmTitle').textContent=title;$('confirmBody').innerHTML=body;$('confirmDialog').hidden=false}
$('roleButton').onclick=()=>{$('roleOptions').innerHTML=roles.map(r=>'<button class="role-option" data-role="'+esc(r)+'"><span>'+esc(r)+'</span><span>→</span></button>').join('');$('roleOptions').querySelectorAll('[data-role]').forEach(b=>b.onclick=()=>{state.role=b.dataset.role;state.page='home';$('roleDialog').hidden=true;render()});$('roleDialog').hidden=false};
$('closeRoleDialog').onclick=()=>$('roleDialog').hidden=true;
$('closeConfirmDialog').onclick=$('closeConfirm').onclick=()=>$('confirmDialog').hidden=true;
for(const id of ['roleDialog','confirmDialog'])$(id).addEventListener('click',e=>{if(e.target===$(id))$(id).hidden=true});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){$('roleDialog').hidden=true;$('confirmDialog').hidden=true}});
render();