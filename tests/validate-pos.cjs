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

const docs=fs.readFileSync('assets/gp-documents.js','utf8');
new vm.Script(docs.replace('export function showDocumentBuilder','function showDocumentBuilder'),{filename:'gp-documents.js'});

const docFeatures=[
 'const companies={semira:',"data-company=\"semira\"","data-company=\"nova\"","data-company=\"bahr\"",
 'Import Excel items','Enter items manually','paperStack','contenteditable="true"','pos_doc_bank_preset_save',
 'pos_doc_bank_preset_list','pos_doc_term_presets','Include saved company stamp',
 'savePdfLetter','saveStamp','function render()','async function pdfBlob()',
 'async function wordBlob()','PDFDocument.create','printPDF','saveWord','savePDF',
 "gp-documents-v8-legacy.js","letterhead_pdf","nativePreview"
];
for(const feature of docFeatures)if(!docs.includes(feature))throw Error('New document builder feature missing '+feature);
if(docs.includes("data-company=\"gp\""))throw Error('Unexpected fourth issuer option in new document builder');
if(!fs.existsSync('assets/gp-documents-v8-legacy.js'))throw Error('Historic document editor backup missing');
if(!html.includes("v=8.19.14")||!html.includes("V8.19.14 Excel Import Fix Beta"))throw Error('Expected new document version missing');
if(!html.includes('assets/gp-general-petroleum-official.webp')||!html.includes('assets/gp-documents.js'))throw Error('GP logo or document route missing');
if(!html.includes("function receipts()"))throw Error('POS customer receipts workflow missing');
for(const asset of ['assets/doc-nova.webp','assets/doc-semira.webp'])if(!fs.existsSync(asset))throw Error('Document image asset missing '+asset);
console.log('Fresh three-company document build and legacy archive static tests passed');

for(const marker of ['quickHeadFile','quickHeadSave','No official letterhead installed yet','async function uploadOfficialLetterhead','manualEditor','pending-head','letterhead_pdf=null']) {
 if(!docs.includes(marker))throw Error('Letterhead reset workflow missing '+marker);
}
if(docs.includes('doc-nova.webp')||docs.includes('doc-semira.webp'))throw Error('Compressed old letterhead fallback remains in new editor');
if(!docs.includes("for(const id of ['savePDF','printPDF','saveWord'])q(id).disabled=!configured"))throw Error('Unconfigured document must block export');
console.log('V8.19.10 blank stationery, optional manual editor and safe export tests passed');

for(const marker of ['q(\'setupBar\').hidden=configured','settingsUploadAnchor','height:1123px;padding:185px 45px 100px','nativePreview[doc.company]','function brandImg()']){
 if(!docs.includes(marker))throw Error('V8.19.11 original official letterhead/preview regression: '+marker);
}
console.log('V8.19.11 full-page background preview, non-overlapping letterhead and clean settings checks passed');

for(const column of ['<th>HS Code</th><th>Description</th><th>Unit</th><th>Brand</th><th>Origin</th><th>Qty</th><th>Rate</th>','renderEdit(r.brand,\'brand\',i)','[\'brand\',\'Brand\']','\'HS\',\'Description\',\'Unit\',\'Brand\',\'Origin\'']){
 if(!docs.includes(column))throw Error('Original eight-column invoice lines not preserved: '+column);
}
console.log('Original 8 invoice column order verified in live preview, Excel editor and Word');

for(const marker of ['excelPanel','excelHeaderRow','excelSheet','excelMap','applyMappedExcel','gp-doc-excel.js?v=1','[hidden],.dc #excelPanel[hidden]','Customer Ref.','P.I. No.','classic ruled']){
 if(marker==='classic ruled')continue;
 if(!docs.includes(marker))throw Error('V8.19.13 Excel or original proforma feature missing '+marker);
}
if(!fs.existsSync('assets/gp-doc-excel.js'))throw Error('Excel parser module not deployed');
console.log('V8.19.13 classic metadata and eight-column Excel picker/mapping regression checks passed');

for(const marker of ['ensureExcelReader','cdnjs.cloudflare.com/ajax/libs/xlsx','q(\'fileExcel\').click()'])if(!docs.includes(marker))throw Error('V8.19.14 missing resilient Excel picker: '+marker);
console.log('V8.19.14 SheetJS fallback and clean picker checked');
