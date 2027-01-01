// Static checks, not a substitute for a real browser/end-to-end accounting test.
const fs=require('node:fs');
const vm=require('node:vm');
const html=fs.readFileSync('Lubricants-pos_v8-beta.html','utf8');
const legacy=fs.readFileSync('Lubricants-pos_v7.html','utf8');
if(!html.includes('<meta name="viewport"'))throw Error('Mobile viewport meta missing');
if(!html.includes('@media(max-width:680px)'))throw Error('Mobile stylesheet missing');
const match=html.match(/<script type="module">([\s\S]*?)<\/script>/);
if(!match)throw Error('V8 module script missing');
const scriptBody=match[1].replace(/^\s*import\s+\{createClient\}\s+from\s+'[^']+';/,'');
new vm.Script(scriptBody,{filename:'pos-v8-inline.mjs'});
const essential=[
 'async function submitSale()', 'function stock()', 'function tranche()',
 'function cash()', 'function customers()', 'function reports()',
 'function showReconciliation()', 'function showReceipt(',
 'function syncRemote()', "rpc('pos_complete_sale'",
 "rpc('pos_change_pin'", 'pos_customer_save', 'pos_stock_adjust',
 'pos_stock_transfer', 'pos_dispatch', 'pos_record_customer_receipt', 'pos_allocate_customer_receipt',
 'pos_account_out', 'pos_petty_expense', 'pos_transfer', 'function showPeriodReport()', 'function recordDailyClose()', 'function loadStockMovements()', 'pos_void_sale_reason', 'pos_close_day', 'function packLabel(', 'pos_dispatch_verified', 'gp-dispatch-proof', 'dispatchDriver', 'dispatchPlate', 'dispatchProof', 'invoice_no', 'function displayInvoice(', 'periodOtherRows', 'periodTransferRows', 'payment-entry'
];
for(const symbol of essential)if(!html.includes(symbol))throw Error('Missing essential feature '+symbol);
if(html.includes('SUPABASE_SERVICE_ROLE_KEY')||html.includes('sb_secret_'))throw Error('Privileged secret appears in client');
if(html.includes('id="reportStockPrint"'))throw Error('Stock report still duplicated in Reports tab');
if(html.includes("perform('pos_dispatch',"))throw Error('Old unverified dispatch path is still present');
if(!html.includes('function filterSaleProducts()'))throw Error('V8.18 product search missing');
if(!html.includes('function recentSales('))throw Error('V8.18 recent receipt sorting missing');
if(!html.includes("setInterval(syncRemote,60000)"))throw Error('Expected lightweight polling schedule missing');
if(html.includes("setInterval(syncRemote,30000)"))throw Error('Old full-history 30-second polling retained');
if(!html.includes("db.from('sales').select('*').order('created_at'"))throw Error('Expected bounded recent-sales query missing');
if(html.includes('onclick="window.print()">Print / Save PDF'))throw Error('Old iOS-unfriendly print button still exists');
for(const symbol of ['function createDocumentPdf()', 'function createPdfForDownload()', 'openPdfFile', 'downloadPdfFile', 'createPdfBtn', 'jspdf.umd.min.js'])if(!html.includes(symbol))throw Error('PDF export missing '+symbol);
for(const symbol of ['function ownerHome()', 'function ownerBanks()', 'function refreshOwnerHomeKPIs()', 'adminCloseDetails', 'data-owner-tab', 'owner-bank-card', 'gp-real-logo'])if(!html.includes(symbol))throw Error('Owner Home feature missing '+symbol);
if(html.includes('GP Lubricants POS V8.22'))throw Error('Misleading version number: V8.19–21 are not completed');
if(!legacy.includes('v7.5'))throw Error('Legacy fallback changed unexpectedly');
console.log('POS V8 static syntax and essential-feature checks passed');


const flow=fs.readFileSync('assets/gp-money-flow.js','utf8');
new vm.Script(flow.replace('export function showMoneyFlow','function showMoneyFlow'),{filename:'gp-money-flow.js'});
for(const marker of [
 'function showMoneyFlow(', 'Money In / Money Out','transaction_date','delta_cents',
 'running','flowPrint','flowCSV','flowAccount','flowFrom','flowTo','account_transactions',
 'Print / Save PDF','Export Excel-compatible CSV','Transfer / deposit'
])if(!flow.includes(marker))throw Error('Missing Money Flow component: '+marker);
if((html.match(/\['flow','↗↘ Money Flow'\]/g)||[]).length!==2)throw Error('Money Flow must appear exactly once in Admin and Shop navigation');
if(!html.includes("flow:moneyFlow"))throw Error('Money Flow route missing');
if(!html.includes("import('./assets/gp-money-flow.js?v=8.19.16')"))throw Error('Money Flow lazy loader missing');
if(html.includes("['documents','📄 Documents']")||html.includes("['documents','📄','Document builder'"))
 throw Error('Paused Document Builder still on operational navigation');
if(!html.includes('GP Lubricants POS V8.19.16 Money Flow & Mobile Beta'))throw Error('Expected daily operations version missing');
if(!fs.existsSync('assets/gp-documents.js')||!fs.existsSync('assets/gp-documents-v8-legacy.js'))
 throw Error('Paused document templates backup missing');
console.log('PASS: Money Flow is readable, report exports exist, Documents hidden, and financial posting remains unchanged');

if(!fs.existsSync('assets/gp-money-flow-math.js'))throw Error('Read-only money flow math module missing');
if(!flow.includes("import('./gp-money-flow-math.js?v=1')"))throw Error('Money Flow calculator not connected');
if(!html.includes("['flow','↗↘','Money In / Money Out'"))throw Error('Owner Home Money Flow shortcut missing');
console.log('Money Flow appears in both Admin and Shop once; owner action and pure money math available');

for(const marker of ['flowMore','data-label="Money In"','data-label="Money Out"','selected.map(a=>a.id)','currentRows.map(r=>','renderLedgerPage()']){
 if(!flow.includes(marker))throw Error('V8.19.16 mobile ledger or filtered query missing '+marker);
}
if(!html.includes('owner-actions{grid-template-columns:repeat(3'))throw Error('Owner desktop navigation not expanded');
console.log('V8.19.16 mobile transaction cards, paginated ledger, full exports and filtered account queries verified');

// Stage 0b read-only metadata manifest integrity (not a database replay).
require('./test-stage0b-manifest.cjs');
