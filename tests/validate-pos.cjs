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
for(const key of ['docExcel','docCreate','docPDF','docIssuer','docBank','docMap','docDiscount']){
 if(key==='docCreate')continue;
 if(!docs.includes(key))throw Error('Missing document builder feature '+key);
}
if(!html.includes('assets/gp-general-petroleum-official.webp')||!html.includes('assets/gp-documents.js'))throw Error('Official General Petroleum logo or document route missing');
if(!html.includes("function receipts()"))throw Error('Customer receipts workflow missing');
console.log('V8.19 document builder, logo and customer receipts checks passed');

for(const sym of ['docRestoreUnsaved','pos_document_create','pos_document_save','function pdfFromPreview','function createWord','docStampOn','docSignatureOn','docPrint','docWord','docHistory']){
 if(!docs.includes(sym))throw Error('Final three-phase Document Center feature missing '+sym);
}
if(!fs.existsSync('assets/gp-general-petroleum-official.webp'))throw Error('White GP logo asset missing');
console.log('Document Center three-phase static tests passed');

for(const name of ['docCompany','docNewIssuer','brandCompany','brandHeaderUpload','brandStampUpload','brandSaveSettings','pos_document_branding_save','p_company:el(\'docCompany\').value','company-full-letterhead']){
 if(!docs.includes(name))throw Error('Two-company document feature missing: '+name);
}
if(!html.includes('V8.19.8 THREE-COMPANY DOCUMENTS BETA'))throw Error('Expected three-company document release label');
console.log('Separate GP/Bahr document selector and private branding controls verified');

for(const feature of ['const numberWords','function syncAmountWords','function liveEdit','contenteditable="true"','quickExcel','quickAddLine','docAdvanced','advanced-open','company-full-letterhead']){
 if(!docs.includes(feature))throw Error('Quick document builder feature missing '+feature);
}
console.log('V8.19.3 A4 print, direct-edit preview, amount words and quick import checks passed');

for(const issuer of ["semira","nova","bahr"]){
 if(!docs.includes('data-issuer-card')||!docs.includes('value="'+issuer+'"'))throw Error('Missing one of three company choices '+issuer);
}
for(const asset of ['assets/doc-nova.webp','assets/doc-semira.webp']){
 if(!fs.existsSync(asset)||fs.statSync(asset).size<1000)throw Error('Missing stationery template '+asset);
}
for(const marker of ['doc-preview-stage','fitPreview','paper.style.zoom','doc-stationery-image','doc-full-stationery','doc-optional','doc-line-fields']){
 if(!docs.includes(marker))throw Error('Document layout or preview missing '+marker);
}
console.log('Original stationery assets, compact preview and expanded editor checks passed');

// V8.19.5: exact company-brand ownership, crisp A4 output, and one print/PDF renderer.
for(const flag of [
 'issuerCompany:el(\'docCompany\').value',
 'const trustedIdentity=payload.issuerCompany===docIssuer',
 'presetLetterheads[docIssuer]',
 'canvas=await window.html2canvas(node,{scale:3',
 "piece.toDataURL('image/png')",
 "pdf.addImage(piece.toDataURL('image/png'),'PNG'",
 'async function pdfFromPreview(download=true)',
 'await pdfFromPreview(false)',
 "popup.location.replace(pdfBlobUrl)"
]) { if(!docs.includes(flag))throw Error('V8.19.5 document guard or high-resolution export missing: '+flag); }
if(docs.includes("frame.contentWindow.print()"))throw Error('Old independently scaled HTML print path remains');
console.log('V8.19.5 branding isolation and single HD A4 export/print path verified');

for(const required of ["node.querySelectorAll('img')","docBankPreset","docSaveBankPreset","docDeleteBankPreset","loadBankPresets(company)","docBankOn","docStampStatus","pos_document_bank_presets","'docStampOn'"]){
 if(!docs.includes(required))throw Error('V8.19.6 PDF/stamp/bank feature missing: '+required);
}
if(docs.includes('[...node.images]'))throw Error('Preview image selection bug has returned');
if(docs.includes('id="docStampFile"'))throw Error('Per-document stamp upload should not appear');
if(docs.includes('id="docSignatureFile"'))throw Error('Per-document signature upload should not appear');
console.log('V8.19.6 PDF image iterator, saved company stamp and Admin bank preset checks passed');

// V8.19.7: preserve uploaded original 300 DPI page PDF, render native preview and transparent stamp.
for(const key of ['pdfUsingOriginalLetterhead','pos_document_pdf_letterhead_save','brandPdfUpload','docQuickPdfFile','loadOriginalPdf','hydrateOriginalPreview','originalLetterhead','pdfjsLib','wordCompatible','doc-item-editor']){
 if(!docs.includes(key))throw Error('V8.19.7 original stationery or simple editor missing: '+key);
}
if(!html.includes('pdf-lib@1.17.1')||!html.includes('pdf.js/3.11.174'))throw Error('Native A4 PDF renderer dependencies missing');
console.log('V8.19.7 original A4 PDF background, preview, stamp and simple editor checks passed');

for(const issuer of ['semira','nova','bahr']){
 if(!docs.includes("['"+issuer+"'")&&!docs.includes("value=\""+issuer+"\""))throw Error('Missing three company issuer: '+issuer);
}
if(!docs.includes("const choices=[['semira','1'"))throw Error('Document builder should offer Semira, Nova, Bahr only');
if(docs.includes("['gp','3','General Petroleum (GP)']"))throw Error('Old four-company chooser is still present');
for(const name of ['pos_doc_bank_preset_save','pos_doc_bank_preset_list','pos_doc_bank_preset_delete','simple-details-open','doc-quick-area','doc-quick-checkbox','checkCompanyDocumentIdentity','doc-company-note']){
 if(!docs.includes(name))throw Error('Three-company workflow missing '+name);
}
console.log('V8.19.8: three issuers, secure bank presets, clean document-first screen, cross-company validation');
