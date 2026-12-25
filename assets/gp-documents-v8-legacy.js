// GP Owner Document Builder: prepares draft documents only; never posts sales, stock, or cash.
export function showDocumentBuilder(root,props){
 const logo=props.logoUrl;
 const brandNames={nova:'NOVA Energy Services PLC',bahr:'Bahr Al Ahmar General Trading L.L.C.',gp:'General Petroleum (GP)',semira:'Semira Umer Importer'};
 let brands={nova:null,bahr:null,gp:null,semira:null};
 const presetLetterheads={nova:'./assets/doc-nova.webp',semira:'./assets/doc-semira.webp'};
 let nativePreviewCompany='';const nativePreviewCache={};

 const el=id=>root.querySelector('#'+id);
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const nums=n=>Number(n||0).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
 const presets={proforma:['PROFORMA INVOICE','Partial shipment: Not Allowed\nDelivery Terms: FOB\nPort of Loading:\nPort of Discharge:\nPayment Mode: Telegraphic Transfer (TT)'],permit:['PERMIT SUPPORTING DOCUMENT — DRAFT','Purpose:\nCountry of Origin:\nPort of Loading:\nPort of Discharge:\nSupporting references:'],commercial:['COMMERCIAL INVOICE','Delivery Terms:\nPayment Terms:\nPort of Loading:\nPort of Discharge:'],custom:['CUSTOM BUSINESS DOCUMENT','Terms and conditions:']};
 let rows=[{hs:'27101960',description:'',unit:'PAIL',brand:'GP',origin:'UAE',qty:1,price:0}],workbook=null,sheetRows=[],headers=[],pdfBlobUrl=null;
 root.innerHTML='<section class="doc-welcome"><h2>📄 Business Document Builder</h2><p>Choose Semira Umer, NOVA or Bahr Al Ahmar. Import Excel, edit the page and print or export. Drafts do not post POS transactions.</p><button class="secondary" id="docBack">← Owner Home</button></section>'+
 '<div class="doc-toolstrip"><button id="docNew">New document</button><button id="quickExcel">📊 Import Excel</button><button id="quickAddLine" class="secondary">+ Item</button><button id="docAdvanced" class="secondary">⚙ More fields</button><button id="docSave" class="secondary">Save Draft</button><button id="docPDF">Save PDF</button><button id="docQuickPdf" class="secondary" type="button" title="One-time original letterhead setup">Set HD letterhead</button><input type="file" id="docQuickPdfFile" accept=".pdf,application/pdf" hidden></div>'+
 '<div class="doc-layout"><section class="card doc-form"><h3>Template and references</h3><div class="row">'+
 '<div><label>Issuing company</label><select id="docCompany"><option value="semira">Semira Umer (GP branded)</option><option value="nova">NOVA Energy Services</option><option value="bahr">Bahr Al Ahmar</option></select></div><div><label>Type</label><select id="docType"><option value="proforma">Proforma invoice</option><option value="permit">Permit supporting document</option><option value="commercial">Commercial invoice</option><option value="custom">Other / custom</option></select></div>'+
 '<div><label>Document title</label><input id="docTitle" value="PROFORMA INVOICE"></div><div><label>Document number</label><input id="docNumber" placeholder="GP-PI-001"></div>'+
 '<div><label>Document date</label><input id="docDate" type="date"></div><div><label>Valid until</label><input id="docValid" type="date"></div><div><label>Currency</label><select id="docCurrency"><option>USD</option><option>ETB</option><option>AED</option><option>EUR</option></select></div></div>'+
 '<h3>Letterhead & company identity</h3><p class="doc-warning">Each issuer has its own letterhead and stamp. Brand details below are optional adjustments.</p><label>English company name</label><input id="docIssuer" value="General Petroleum (GP)"><label>English company address / contact</label><textarea id="docIssuerAddress" rows="2" placeholder="Verified GP company address and phone"></textarea><label>Arabic company details (optional, right side)</label><textarea id="docIssuerArabic" rows="2" dir="rtl" placeholder="الاسم والعنوان العربي"></textarea>'+
 '<label>Customer</label><input id="docCustomer" placeholder="Customer name"><label>Customer phone</label><input id="docPhone" placeholder="Customer phone"><label>Customer address</label><textarea id="docAddress" rows="2"></textarea><label>Ship to / destination</label><input id="docShip" placeholder="Addis Ababa, Ethiopia">'+
 '<h3>Excel items</h3><label class="doc-filepick">Pull items from Excel<input id="docExcel" type="file" accept=".xlsx,.xls,.csv" hidden></label>'+
 '<div id="docMapArea" hidden><label>Excel worksheet</label><select id="docSheet"></select><div id="docMap"></div><button id="docImport">Import selected worksheet lines</button><p id="docImportStatus"></p></div>'+
 '<div id="docLines"></div><button class="secondary" id="docAdd">+ Add item</button><label>Discount</label><input id="docDiscount" type="number" min="0" step="0.01" value="0"><label>Amount in words (optional)</label><input id="docWords">'+
 '<h3>Editable footer and authorized seals</h3><label>Terms and conditions</label><textarea id="docTerms" rows="6"></textarea><label class="doc-check"><input type="checkbox" id="docBankOn"> Include bank details in document</label><select id="docBankPreset"><option value="">Choose a saved bank account</option></select><textarea id="docBank" rows="5" placeholder="Choose a saved bank or enter new authorized details"></textarea><div class="doc-bank-actions"><input id="docBankPresetName" placeholder="Save as: Bank name / currency"><button type="button" class="secondary" id="docSaveBankPreset">Save bank for future</button><button type="button" class="secondary" id="docDeleteBankPreset">Remove saved bank</button></div><small id="docBankStatus" class="muted"></small><label>Thank-you/footer</label><textarea id="docFooter" rows="3">Thank you for your order.</textarea><label>Signatory label</label><input id="docSignatory" value="For General Petroleum"><label class="doc-check"><input type="checkbox" id="docStampOn"> Include the saved company stamp (optional)</label><div id="docStampStatus" class="muted"></div><label class="doc-check"><input type="checkbox" id="docSignatureOn"> Include saved company signature (optional)</label><p class="muted">Admin can upload a company stamp/signature once in Company Settings, not for every document.</p><p class="doc-warning">Draft only. A permit supporting document is not an official permit. An editable proforma is not a posted POS invoice, and creating it will not affect stock or balances.</p></section>'+
 '<section class="card doc-preview-section"><h3>A4 document — click text or item quantities to edit directly</h3><div class="doc-paper" id="docPreview"></div><div class="doc-ready" id="docReady" hidden><p>PDF ready. On iPhone, open it then Share → Save to Files.</p><a id="docOpenPDF" target="_blank" rel="noopener" class="doc-filepick">Open PDF</a><a id="docDownloadPDF" class="doc-filepick" download>Download PDF</a></div></section></div>';

 const db=props.db;
 let activeDraft=null,stampImage='',signatureImage='',letterheadImage='',savingDraft=false;
 const currentType=()=>el('docType').value;
 const typeCodes={proforma:'PI',permit:'PM',commercial:'CI',custom:'OT'};
 const takeSnapshot=()=>({fields:model(),issuerCompany:el('docCompany').value,items:rows.map(x=>({...x})),headerImage:letterheadImage,stamp:stampImage,signature:signatureImage});
 const backupLocal=()=>{try{const payload=takeSnapshot();delete payload.headerImage;delete payload.stamp;delete payload.signature;localStorage.setItem('gp-document-edit-cache',JSON.stringify({saved:activeDraft?{id:activeDraft.id,document_no:activeDraft.document_no,version:activeDraft.version,doc_type:activeDraft.doc_type,status:activeDraft.status}:null,doc:payload,at:Date.now()}))}catch(e){}};
 const setMsg=t=>{const elStatus=el('docStatus');if(elStatus)elStatus.textContent=t};
 const actions='<div class="doc-library card"><div class="doc-library-heading"><div><h2>📂 Company Document Center</h2><p class="muted">Select a ready-made company template, edit it, and save as PDF or Word.</p></div><button id="docOwnerHome" class="secondary">Owner Home</button></div><label>Issuing company for new documents</label><select id="docNewIssuer"><option value="semira">Semira Umer (GP branded)</option><option value="nova">NOVA Energy Services</option><option value="bahr">Bahr Al Ahmar</option></select><details class="doc-brand-settings"><summary>⚙ Company letterhead and stamp settings (Admin)</summary><p class="muted">Upload each company’s approved images once. Files are saved in Admin-restricted company settings.</p><label>Company</label><select id="brandCompany"><option value="semira">Semira Umer (GP branded)</option><option value="nova">NOVA Energy Services</option><option value="bahr">Bahr Al Ahmar</option></select><label>Original full-page PDF letterhead — best printing quality (upload once)</label><input id="brandPdfUpload" type="file" accept=".pdf,application/pdf"><button id="brandSavePdf" type="button" class="secondary">Save HD PDF letterhead</button><small class="muted">Preserves the original high-resolution header, watermark and footer. Upload for the selected company only (max 900 KB).</small><label>Preview image (optional)</label><input id="brandHeaderUpload" type="file" accept="image/png,image/jpeg,image/webp"><label>Approved company stamp</label><input id="brandStampUpload" type="file" accept="image/png,image/jpeg,image/webp"><label>Approved signature (optional)</label><input id="brandSignUpload" type="file" accept="image/png,image/jpeg,image/webp"><div id="brandImagePreview"></div><label>English company name</label><input id="brandEnglishName"><label>English address and contact</label><textarea id="brandEnglishAddress" rows="2"></textarea><label>Arabic company details</label><textarea id="brandArabic" rows="2" dir="rtl"></textarea><label>Signatory label</label><input id="brandSignatory"><button id="brandSaveSettings">Save company settings</button><p id="brandStatus" class="muted"></p></details><div class="doc-start-actions"><button data-doc-start="proforma">+ Proforma</button><button data-doc-start="permit">+ Permit supporting draft</button><button data-doc-start="commercial">+ Commercial invoice</button><button data-doc-start="custom">+ Other document</button></div><div class="doc-list-search"><input id="docSearchHistory" placeholder="Search number or customer"><button id="docReloadHistory" class="secondary">Refresh</button></div><div id="docHistory">Loading documents…</div><button id="docRestoreUnsaved" class="secondary" hidden>Restore unsaved draft from this device</button></div>';
 root.insertAdjacentHTML('afterbegin',actions);
 const style=document.createElement('style');style.textContent="\n .doc-check{display:flex!important;align-items:center;gap:9px}.doc-check input{width:20px;height:20px;flex:0 0 auto}\n .doc-paper{font-family:Arial,sans-serif;color:#151515;background:#fff;box-shadow:none;border:1px solid #b8c3cd;padding:18px;min-height:940px;max-width:794px;margin:auto}\n .gp-letterhead{display:grid;grid-template-columns:1fr 1.2fr 1fr;align-items:start;gap:12px;min-height:105px}\n .gp-letter-en,.gp-letter-ar{font-size:11px;white-space:normal;overflow-wrap:anywhere}.gp-letter-en b{font-size:14px}.gp-letter-ar{text-align:right}\n .gp-letterhead img{display:block;width:100%;max-height:90px;object-fit:contain;background:transparent}\n .doc-paper h2{text-align:center;font:bold 16px Arial,sans-serif;margin:12px 0 17px}\n .doc-paper table{table-layout:fixed;border-collapse:collapse;width:100%;font-size:10px}\n .doc-paper th,.doc-paper td{border:1px solid #161616;padding:4px 5px;overflow-wrap:anywhere;vertical-align:top}\n .doc-paper th{text-align:left}.doc-paper .numeric{text-align:right}\n .gp-meta-table th{width:13%}.gp-meta-table td{width:20%}\n .gp-line-table{overflow-x:auto}.gp-line-table th{text-align:center}.gp-line-table td{font-size:10px}\n .gp-totals th{width:26%}.gp-terms{display:grid;grid-template-columns:1fr 1fr;min-height:170px;border:1px solid #111;margin-top:34px}\n .gp-terms>div{padding:8px;font-size:10px;overflow-wrap:anywhere}.gp-terms>div+div{border-left:1px solid #111}.gp-terms b{display:block;border-bottom:1px solid #111;padding-bottom:7px}.gp-terms p{white-space:pre-wrap;line-height:1.55}\n .gp-bottom{min-height:112px;display:flex;align-items:end;justify-content:space-between;gap:12px;margin-top:22px}\n .gp-bottom>div{align-self:center}.gp-bottom figure{width:180px;margin:0;text-align:center}.gp-bottom img{display:block;max-height:86px;max-width:166px;object-fit:contain;margin:auto}.gp-bottom figcaption{border-top:1px solid #444;padding-top:5px}\n .doc-library{width:100%}.doc-library-heading{display:flex;justify-content:space-between;align-items:start;gap:12px}\n .doc-start-actions{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin:13px 0}.doc-start-actions button{min-height:65px;white-space:normal}\n .doc-list-search{display:flex;gap:8px;margin:10px 0}.doc-list-search input{max-width:350px}\n .doc-history-row{display:grid;grid-template-columns:minmax(140px,1.1fr) minmax(110px,.7fr) minmax(180px,1.2fr);gap:10px;align-items:center;border-bottom:1px solid #e2e8ee;padding:11px 0}\n .doc-history-row small{display:block;color:#667c8c}.doc-history-buttons{display:flex;gap:5px;flex-wrap:wrap}.doc-history-buttons button{padding:7px 9px;margin:0;font-size:.84rem}\n @media(max-width:680px){.doc-start-actions{grid-template-columns:repeat(2,minmax(0,1fr))}.doc-history-row{grid-template-columns:1fr 1fr}.doc-history-buttons{grid-column:1/-1}.doc-paper{padding:9px;min-height:0}.gp-letterhead{min-height:65px;gap:5px}.gp-letterhead img{max-height:55px}.gp-letter-en,.gp-letter-ar{font-size:6.5px}.gp-letter-en b{font-size:8px}.doc-paper th,.doc-paper td{font-size:7px;padding:2px}.gp-terms>div{font-size:8px}.gp-terms{min-height:130px}}\n";root.appendChild(style);const brandStyle=document.createElement('style');brandStyle.textContent="\n.company-full-letterhead{display:block;width:100%;max-height:143px;height:auto;object-fit:contain;margin-bottom:5px;}\n.bahr-wordmark{font-size:18px;font-weight:900;color:#a8323e;text-align:center;align-self:center}\n.doc-brand-settings{padding:12px;border:1px solid #c8d5e0;border-radius:10px;background:#f8fafc;margin:13px 0}\n.doc-brand-settings>summary{cursor:pointer;font-size:.96rem;font-weight:750;min-height:38px}\n.doc-brand-settings input[type=file]{max-width:100%}\n@media(max-width:650px){.company-full-letterhead{max-height:82px}.bahr-wordmark{font-size:12px}}\n";root.appendChild(brandStyle);const quickStyle=document.createElement('style');quickStyle.textContent="\n/* Fixed A4 paper size: mobile scrolls instead of squeezing or cropping table columns. */\n.doc-layout{grid-template-columns:minmax(0,1fr)!important;}\n.doc-form{display:none;}\n.doc-layout.advanced-open{grid-template-columns:minmax(250px,360px) minmax(0,1fr)!important;}\n.doc-layout.advanced-open .doc-form{display:block;}\n.doc-preview-section{min-width:0!important;overflow-x:auto!important;max-width:100%}\n.doc-paper{box-sizing:border-box!important;width:794px!important;max-width:none!important;min-width:794px!important;min-height:1123px!important;margin:0 auto!important;padding:35px!important;overflow:visible!important;}\n.gp-meta-table,.gp-totals,.gp-line-table table{width:100%!important;table-layout:fixed!important}\n.gp-line-table{overflow:visible!important;}\n.doc-live-edit{cursor:text;display:inline-block;min-width:12px;max-width:100%;overflow-wrap:anywhere;white-space:pre-wrap}\n.doc-live-edit:focus{outline:2px solid #d7a027;background:#fff9e7;outline-offset:1px}\n.doc-edit-placeholder{opacity:.35}\n.doc-quick-actions{display:flex;gap:9px;align-items:center;flex-wrap:wrap;margin:12px 0;}\n.doc-quick-actions button,.doc-quick-actions label{margin:0;min-height:42px}\n.doc-preview h3{margin:0 0 8px}\n@media(max-width:950px){.doc-layout.advanced-open{display:block!important;}.doc-layout.advanced-open .doc-form{margin-bottom:12px;}}\n@media(max-width:840px){.doc-paper{margin:0!important;}.doc-preview{overflow-x:auto!important}}\n@media print{.doc-live-edit{outline:none!important;}.doc-edit-placeholder{display:none}}\n";root.appendChild(quickStyle);const layoutStyle=document.createElement('style');layoutStyle.textContent="\n/* V8.19.4: generous editor; compact true A4 preview (zoom only in UI). */\n.doc-layout,.doc-layout.advanced-open{display:grid!important;grid-template-columns:minmax(520px,1.55fr) minmax(330px,1fr)!important;gap:16px!important;align-items:start!important;}\n.doc-form,.doc-layout.advanced-open .doc-form{display:block!important;min-width:0!important;overflow:visible!important;}\n.doc-preview-section{overflow:hidden!important;min-width:0!important;max-width:100%!important;position:sticky;top:10px;}\n.doc-preview-section .doc-paper{margin:0!important;width:794px!important;min-width:794px!important;max-width:794px!important;padding:34px!important;}\n.doc-form .row{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;}\n.doc-form .row>*{min-width:0!important;}\n.doc-form label{display:block;margin-bottom:5px;}\n.doc-form textarea,.doc-form input,.doc-form select{width:100%;max-width:100%!important;min-width:0;box-sizing:border-box;}\n.doc-form details.doc-optional{margin:14px 0;border:1px solid #d2dce7;border-radius:10px;padding:10px 12px;background:#f7fafc;}\n.doc-form details.doc-optional summary{font-weight:700;cursor:pointer;padding:7px 1px;}\n.doc-line{display:grid!important;grid-template-columns:1fr 40px!important;gap:10px!important;align-items:start!important;border:1px solid #dbe4ec!important;border-radius:10px;padding:12px!important;margin:10px 0!important;}\n.doc-line-main{grid-column:1/-1}.doc-line-main input{width:100%}\n.doc-line-fields{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:8px;min-width:0}\n.doc-line-fields>div{min-width:0}\n.doc-line-fields input{width:100%;min-width:0;box-sizing:border-box}\n.doc-line-fields label{font-size:11px!important;white-space:normal}\n.doc-line button{grid-column:2;grid-row:2;min-width:36px;padding:8px;}\n.doc-toolstrip{display:flex;gap:8px;flex-wrap:wrap;position:sticky;top:0;z-index:3;background:#fff;border:1px solid #d6e0ea;border-radius:10px;padding:10px!important;margin:8px 0;}\n.doc-toolstrip>*{margin:0;min-height:40px!important}\n@media (max-width:1100px){.doc-layout,.doc-layout.advanced-open{grid-template-columns:1fr!important}.doc-preview-section{position:static;}.doc-line-fields{grid-template-columns:repeat(3,minmax(0,1fr));}}\n@media (max-width:540px){.doc-line-fields{grid-template-columns:repeat(2,minmax(0,1fr));}.doc-form .row{grid-template-columns:1fr}.doc-toolstrip{position:static}.doc-form{padding:10px!important}}\n";root.appendChild(layoutStyle);const paperStyle=document.createElement('style');paperStyle.textContent="\n.doc-preview-stage{width:100%;box-sizing:border-box;overflow:hidden;}\n.doc-preview-stage .doc-paper{transform:none!important;transform-origin:top left!important;}\n.doc-paper{box-shadow:none!important}\n";root.appendChild(paperStyle);const stationeryStyle=document.createElement('style');stationeryStyle.textContent="\n.doc-paper.doc-full-stationery{position:relative;isolation:isolate;background:#fff;}\n.doc-full-stationery>.doc-stationery-image{position:absolute!important;inset:0!important;width:100%!important;height:100%!important;object-fit:fill!important;pointer-events:none!important;z-index:-1!important}\n.doc-full-stationery>.doc-stationery-clearance{height:118px;min-height:118px}\n.doc-full-stationery>.gp-bottom{padding-bottom:66px}\n.doc-full-stationery>.gp-terms{background:rgba(255,255,255,.91)}\n@media print{.doc-full-stationery>.doc-stationery-image{print-color-adjust:exact!important;-webkit-print-color-adjust:exact!important}}\n";root.appendChild(stationeryStyle);const actionStyle=document.createElement('style');actionStyle.textContent="\n.company-quick-cards{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin:12px 0 16px}\n.company-quick-card{display:flex;flex-direction:column;align-items:start;gap:5px;text-align:left;padding:15px;border:1px solid #c9d8e3;background:#f7fafc;border-radius:12px;color:#19334a;min-height:96px;cursor:pointer}\n.company-quick-card>span{font-size:.77rem;background:#e0eaf3;border-radius:100%;height:26px;width:26px;display:grid;place-items:center;font-weight:700}\n.company-quick-card>b{font-size:.91rem}.company-quick-card small{color:#647789}\n.company-quick-card:hover{border-color:#d79e31;background:#fff9ed}\n.doc-more-actions{margin:0!important;border:1px solid #c7d5e1;padding:5px 8px;border-radius:9px;min-width:110px}\n.doc-more-actions summary{cursor:pointer;font-weight:650;padding:6px 9px;list-style:revert}\n.doc-more-actions[open]{display:flex;gap:7px;align-items:center;flex-wrap:wrap}\n.doc-toolstrip #quickExcel,.doc-toolstrip #docPDF{background:#1d2d3e;color:#fff}\n@media(max-width:760px){.company-quick-cards{grid-template-columns:repeat(2,minmax(0,1fr))}}\n";root.appendChild(actionStyle);const finalPaperStyle=document.createElement('style');finalPaperStyle.textContent="\n.doc-paper{display:flex!important;flex-direction:column!important;}\n.gp-terms{margin-top:auto!important}\n.doc-full-stationery>.doc-stationery-image{z-index:0!important}\n.doc-full-stationery> :not(.doc-stationery-image){position:relative!important;z-index:1!important}\n.gp-bottom{flex-shrink:0}\n@media print{.gp-terms,.gp-bottom{break-inside:avoid!important}}\n";root.appendChild(finalPaperStyle);const bankStyle=document.createElement('style');bankStyle.textContent="\n.doc-bank-actions{display:grid;grid-template-columns:minmax(160px,1fr) auto auto;gap:8px;align-items:center;margin:9px 0}\n.doc-bank-actions input{min-width:0;width:100%}.doc-bank-actions button{margin:0}\n#docStampStatus{font-size:.84rem;margin:5px 0 12px}\n@media(max-width:700px){.doc-bank-actions{grid-template-columns:1fr}.doc-bank-actions button{width:100%}}\n";root.appendChild(bankStyle);const easyStyle=document.createElement('style');easyStyle.textContent="\n.doc-item-editor{margin-top:10px!important}\n.doc-item-editor>summary{padding:9px 4px;font-size:.95rem;cursor:pointer}\n#docWords{background:#f6f8fb!important}\n";root.appendChild(easyStyle);const checkboxFix=document.createElement('style');checkboxFix.textContent=".doc-form .doc-check{display:flex!important;align-items:center!important;gap:10px!important;max-width:100%!important;white-space:normal!important;line-height:1.35!important;margin:12px 0!important;cursor:pointer!important;font-size:14px!important;font-weight:600!important}.doc-form .doc-check input[type=checkbox]{appearance:auto!important;width:19px!important;height:19px!important;min-width:19px!important;max-width:19px!important;flex:0 0 19px!important;margin:0!important;position:static!important}.company-quick-cards{grid-template-columns:repeat(3,minmax(0,1fr))!important}@media(max-width:740px){.company-quick-cards{grid-template-columns:1fr!important}}";root.appendChild(checkboxFix);const simpleStyle=document.createElement('style');simpleStyle.textContent="\n.doc-quick-area{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;margin:12px 0;padding:14px;border:1px solid #d6e0e9;border-radius:12px;background:#fff}\n.doc-company-note{display:flex;flex-direction:column;gap:2px}\n.doc-company-note b{font-size:1rem}.doc-company-note small{color:#607181}\n.doc-quick-row{display:flex;gap:12px;align-items:end;flex-wrap:wrap;flex:1;justify-content:flex-end}\n.doc-quick-bank{min-width:180px;flex:0 1 230px}.doc-quick-bank label{display:block;font-size:.8rem;font-weight:650;margin-bottom:4px}\n.doc-quick-bank select{width:100%;max-width:100%;min-width:0}\n.doc-quick-checks{display:flex;gap:12px;align-items:center}\n.doc-quick-checkbox{display:flex!important;align-items:center!important;gap:6px!important;white-space:nowrap!important;font-weight:600!important;margin:0!important;cursor:pointer}\n.doc-quick-checkbox input{appearance:auto!important;width:18px!important;height:18px!important;min-width:18px!important;flex:0 0 18px!important;margin:0!important;position:static!important}\n.doc-quick-bank-edit{border:1px solid #d6e1ec;border-radius:8px;padding:7px 12px}\n.doc-quick-bank-edit summary{cursor:pointer;font-weight:600}\n.doc-quick-bank-fields{display:grid;gap:8px;min-width:260px;max-width:390px;padding-top:10px}\n.doc-quick-bank-fields textarea{width:100%;box-sizing:border-box;min-height:80px}\n.doc-layout:not(.simple-details-open){display:block!important}\n.doc-layout:not(.simple-details-open)>.doc-form{display:none!important}\n.doc-layout:not(.simple-details-open)>.doc-preview-section{width:100%;max-width:820px!important;margin:auto;position:static}\n.doc-layout:not(.simple-details-open) .doc-preview-stage{max-width:100%}\n.doc-toolstrip{position:static!important;gap:8px!important;align-items:center}\n.doc-toolstrip button{min-height:38px!important}\n@media(max-width:800px){.doc-quick-area{align-items:stretch}.doc-quick-row{justify-content:flex-start}.doc-quick-bank-edit{width:100%}.doc-quick-bank-fields{max-width:100%;min-width:0}.doc-quick-checkbox{font-size:12px!important}}\n";root.appendChild(simpleStyle);const visibilityStyle=document.createElement('style');visibilityStyle.textContent=".doc-quick-area[hidden]{display:none!important}";root.appendChild(visibilityStyle);
 // Show the essential editor first; keep letterhead/stamp settings one click away.
 const mainForm=root.querySelector('.doc-form');

 const quickArea=document.createElement('div');quickArea.className='doc-quick-area';quickArea.hidden=true;
 quickArea.innerHTML='<div class="doc-company-note"><b id="docQuickCompany">Semira Umer</b><small>Import Excel · Edit on page · Save PDF / Print / Word</small></div>'+
 '<div class="doc-quick-row"><div class="doc-quick-bank"><label for="docBankPreset">Saved bank details (optional)</label></div><div class="doc-quick-checks"></div>'+
 '<details class="doc-quick-bank-edit"><summary>Add or edit saved bank</summary><div class="doc-quick-bank-fields"></div></details></div>';
 root.querySelector('.doc-layout').before(quickArea);
 quickArea.querySelector('.doc-quick-bank').append(el('docBankPreset'));
 quickArea.querySelector('.doc-quick-checks').append(el('docBankOn'),el('docStampOn'));
 const bankCheckbox=el('docBankOn'),stampCheckbox=el('docStampOn');
 for(const [input,label] of [[bankCheckbox,'Include bank'],[stampCheckbox,'Include stamp']]){
  const wrapper=document.createElement('label');wrapper.className='doc-quick-checkbox';
  input.before(wrapper);wrapper.append(input,document.createTextNode(label));
 }
 // Remove empty legacy label wrappers after moving the controls to the quick bar.
 for(const label of mainForm.querySelectorAll('label.doc-check')){
  if(!label.querySelector('input'))label.remove();
 }
 const bankFields=quickArea.querySelector('.doc-quick-bank-fields');
 for(const id of ['docBank','docBankPresetName','docSaveBankPreset','docDeleteBankPreset','docBankStatus','docStampStatus'])bankFields.append(el(id));
 function syncQuickCompany(){
  el('docQuickCompany').textContent=brandNames[el('docCompany').value]||'Company document';
 }


 // Everyday editor: import Excel and click the preview; only expand long item forms when required.
 const itemEditor=document.createElement('details');itemEditor.className='doc-optional doc-item-editor';
 itemEditor.innerHTML='<summary>Detailed item editor (optional — click the preview to edit)</summary>';
 el('docLines').before(itemEditor);itemEditor.append(el('docLines'),el('docAdd'));

 for(const heading of [...mainForm.querySelectorAll(':scope > h3')]){
  if(!/^(Letterhead|Editable footer)/i.test(heading.textContent))continue;
  const details=document.createElement('details');details.className='doc-optional';
  const summary=document.createElement('summary');
  summary.textContent=/Letterhead/i.test(heading.textContent)?'Company letterhead settings':'Terms, bank details, stamp & signature';
  details.append(summary);heading.before(details);
  let node=heading;
  while(node&&!((node!==heading)&&node.nodeType===1&&node.tagName==='H3')){
   const next=node.nextSibling;details.append(node);node=next;
  }
 }
 // Paper stays at true 794px A4 width internally, but its onscreen display is scaled to its panel.
 const paper=el('docPreview'),stage=document.createElement('div');stage.className='doc-preview-stage';
 paper.parentNode.insertBefore(stage,paper);stage.append(paper);
 function fitPreview(){
  if(!stage.isConnected)return;
  const width=stage.clientWidth||380,zoom=Math.min(.94,Math.max(.28,(width-8)/794));
  paper.style.zoom=String(zoom);
  stage.style.minHeight=Math.ceil(paper.getBoundingClientRect().height)+6+'px';
 }
 if(typeof ResizeObserver==='function'){const observer=new ResizeObserver(fitPreview);observer.observe(root.querySelector('.doc-preview-section'))}
 else window.addEventListener('resize',fitPreview);

 root.querySelector('.doc-welcome').hidden=true;
 root.querySelector('.doc-toolstrip').hidden=true;
 root.querySelector('.doc-layout').hidden=true;
 root.querySelector('.doc-toolstrip').insertAdjacentHTML('beforeend','<button id="docWord" class="secondary">Export Word (.docx)</button><button id="docPrint" class="secondary">Print</button><button id="docDuplicate" class="secondary">Duplicate</button><button id="docComplete" class="secondary">Mark Completed</button>');
 root.querySelector('.doc-welcome').insertAdjacentHTML('beforeend','<div id="docStatus" class="doc-warning">Text and items are cached on this device. Uploaded stamp/signature images are saved only with an Admin Save Draft, not stored in the browser cache.</div>');
 el('docNumber').readOnly=true;

 // Starting a new document is a single company selection; the common template is Proforma.
 const choices=[['semira','1','Semira Umer (GP branded)'],['nova','2','NOVA Energy Services'],['bahr','3','Bahr Al Ahmar']];
 const companyCards=document.createElement('div');companyCards.className='company-quick-cards';
 companyCards.innerHTML=choices.map(([id,n,name])=>'<button class="company-quick-card" data-issuer-card="'+id+'"><span>'+n+'</span><b>'+name+'</b><small>Create proforma</small></button>').join('');
 root.querySelector('.doc-start-actions').before(companyCards);
 root.querySelectorAll('[data-issuer-card]').forEach(button=>button.onclick=()=>{
   el('docNewIssuer').value=button.dataset.issuerCard;newDoc('proforma');
 });
 // Make the five routine actions prominent; move uncommon operations into a disclosure.
 const secondaryActions=document.createElement('details');secondaryActions.className='doc-more-actions';
 secondaryActions.innerHTML='<summary>More options</summary>';
 for(const id of ['docNew','docAdvanced','docDuplicate','docComplete']){
  const element=el(id);if(element)secondaryActions.append(element);
 }
 root.querySelector('.doc-toolstrip').append(secondaryActions);

 const revealEditor=()=>{try{sessionStorage.setItem('gp-doc-active','1')}catch(e){}root.querySelector('.doc-library').hidden=true;root.querySelector('.doc-welcome').hidden=false;root.querySelector('.doc-toolstrip').hidden=false;root.querySelector('.doc-layout').hidden=false;quickArea.hidden=false};
 const revealLibrary=()=>{try{sessionStorage.setItem('gp-doc-active','0')}catch(e){}backupLocal();root.querySelector('.doc-library').hidden=false;root.querySelector('.doc-welcome').hidden=true;root.querySelector('.doc-toolstrip').hidden=true;root.querySelector('.doc-layout').hidden=true;quickArea.hidden=true;loadHistory()};


 let bankPresets=[],bankRequest=0;

 async function loadBankPresets(company){
  const request=++bankRequest;
  const {data,error}=await db.rpc('pos_doc_bank_preset_list',{p_company:company});
  if(error)throw error;
  if(request!==bankRequest||el('docCompany').value!==company)return;
  bankPresets=data||[];
  const current=el('docBankPreset').value;
  el('docBankPreset').innerHTML='<option value="">Choose saved bank account (optional)</option>'+
   bankPresets.map(b=>'<option value="'+esc(b.id)+'">'+esc(b.preset_name)+'</option>').join('');
  const match=bankPresets.find(b=>b.id===current||b.details===el('docBank').value);
  if(match){el('docBankPreset').value=match.id;el('docBankPresetName').value=match.preset_name;}
  el('docBankStatus').textContent=bankPresets.length?bankPresets.length+' saved bank(s) available for '+brandNames[company]+'.':'No saved bank details for this company yet.';
 }

 el('docBankPreset').onchange=()=>{
  const bank=bankPresets.find(b=>b.id===el('docBankPreset').value);
  if(!bank)return;
  el('docBank').value=bank.details;el('docBankOn').checked=true;el('docBankPresetName').value=bank.preset_name;
  preview();backupLocal();
 };
 el('docSaveBankPreset').onclick=async()=>{
  const company=el('docCompany').value,preset_name=el('docBankPresetName').value.trim(),
   details=el('docBank').value.trim(),status=el('docBankStatus');
  if(!preset_name||!details){status.textContent='Enter a bank label and the approved bank details first.';return}
  if(!confirm('Save these verified bank details for '+brandNames[company]+'?'))return;
  el('docSaveBankPreset').disabled=true;
  try{
   const {data:created,error}=await db.rpc('pos_doc_bank_preset_save',{p_company:company,p_name:preset_name,p_details:details});
   if(error)throw error;
   if(!created?.id)throw Error('Bank save was not confirmed by the database');
   await loadBankPresets(company);
   el('docBankPreset').value=bankPresets.find(b=>b.preset_name===preset_name)?.id||'';
   status.textContent='✓ Bank details saved for '+brandNames[company]+' and available in future documents.';
  }catch(e){status.textContent='Unable to save bank details: '+e.message}
  finally{el('docSaveBankPreset').disabled=false}
 };
 el('docDeleteBankPreset').onclick=async()=>{
  const bank=bankPresets.find(b=>b.id===el('docBankPreset').value);
  if(!bank){el('docBankStatus').textContent='Choose a saved bank first.';return}
  if(!confirm('Remove saved bank preset "'+bank.preset_name+'"? Existing document details will remain unchanged.'))return;
  const {error}=await db.rpc('pos_doc_bank_preset_delete',{p_id:bank.id,p_company:el('docCompany').value});
  if(error){el('docBankStatus').textContent='Unable to remove: '+error.message;return}
  el('docBankPresetName').value='';el('docBankPreset').value='';
  await loadBankPresets(el('docCompany').value);
  el('docBankStatus').textContent='Saved bank removed. The current document bank text was not erased.';
 };

 function applyBrand(company,overwrite){
  const brand=brands[company]||{},isBahr=company==='bahr';
  if(overwrite){
   el('docIssuer').value=brand.english_name||brandNames[company];
   el('docIssuerAddress').value=brand.english_address||'';
   el('docIssuerArabic').value=brand.arabic_details||'';
   el('docSignatory').value=brand.authorized_signatory||('For '+brandNames[company]);
   el('docBank').value='';el('docBankOn').checked=false;el('docBankPreset').value='';el('docBankPresetName').value=''; // Bank details never carry between companies.
   if(company==='bahr')el('docTerms').value='Partial Shipment: Not Allowed\nDelivery Terms: FOB\nPort of Origin: Jebel Ali Port, UAE\nPort of discharge: Djibouti\nDestination: Modjo dry Port, Ethiopia\nPayment Terms: N/A\nPayment Mode: Telegraphic Transfer (TT)';
   el('docStampOn').checked=false;el('docSignatureOn').checked=false;
  }
  letterheadImage=brand.header_image||presetLetterheads[company]||'';
  nativePreviewCompany='';
  hydrateOriginalPreview(company).catch(e=>setMsg('HD preview unavailable: '+e.message));
  stampImage=brand.stamp_image||'';
  signatureImage=brand.signature_image||'';
  el('docStampStatus').textContent=stampImage?'✓ Company stamp is ready; tick the box to include it.':'No approved stamp has been saved for this company. Admin can add it once under Company Settings.';
  loadBankPresets(company).catch(e=>{el('docBankStatus').textContent='Bank list unavailable: '+e.message});
  if(isBahr&&!letterheadImage)setMsg('Bahr Al Ahmar requires its approved letterhead in Company settings.');
  preview();backupLocal();
 }
 function fillBrandSettings(){
  const company=el('brandCompany').value,b=brands[company]||{},starter=b.header_image||presetLetterheads[company]||'';
  el('brandEnglishName').value=b.english_name||brandNames[company];
  el('brandEnglishAddress').value=b.english_address||'';
  el('brandArabic').value=b.arabic_details||'';
  el('brandSignatory').value=b.authorized_signatory||'For '+brandNames[company];
  el('brandImagePreview').innerHTML=
   (starter?'<img style="display:block;width:100%;max-height:120px;object-fit:contain" alt="Company letterhead starter" src="'+starter+'">':'<p class="muted">No company letterhead uploaded.</p>')+
   (b.stamp_image?'<img style="max-width:190px;max-height:110px;object-fit:contain" alt="Saved company stamp" src="'+b.stamp_image+'">':'<p class="muted">No company stamp saved.</p>');
 }
 async function loadBrandProfiles(){
  const {data,error}=await db.from('pos_document_branding').select('*');if(error)throw error;
  for(const b of data||[])brands[b.issuer_company]=b;
  fillBrandSettings();
  if(!root.querySelector('.doc-layout').hidden&&!activeDraft&&!letterheadImage){applyBrand(el('docCompany').value,false)}
 }


 async function hydrateOriginalPreview(company){
  if(!window.pdfjsLib)return;
  let imageUrl=nativePreviewCache[company];
  if(!imageUrl){
   const original=await loadOriginalPdf(company);
   if(!original)return;
   const bytes=Uint8Array.from(atob(original.split(',')[1]),c=>c.charCodeAt(0));
   window.pdfjsLib.GlobalWorkerOptions.workerSrc='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
   const task=window.pdfjsLib.getDocument({data:bytes});
   const pdf=await task.promise,page=await pdf.getPage(1),viewport0=page.getViewport({scale:1});
   const viewport=page.getViewport({scale:794/viewport0.width});
   const canvas=document.createElement('canvas');canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);
   await page.render({canvasContext:canvas.getContext('2d'),viewport}).promise;
   imageUrl=canvas.toDataURL('image/png');nativePreviewCache[company]=imageUrl;
   await pdf.destroy();
  }
  if(el('docCompany').value!==company)return;
  nativePreviewCompany=company;letterheadImage=imageUrl;preview();
 }

 async function loadOriginalPdf(company){
  const {data,error}=await db.from('pos_document_branding').select('letterhead_pdf')
   .eq('issuer_company',company).single();
  if(error)throw error;
  return data?.letterhead_pdf||'';
 }

 async function saveOriginalPdfFile(company,file,feedback){
  if(!file)throw Error('Choose an original A4 PDF letterhead.');
  if(file.size>900000)throw Error('PDF exceeds 900 KB. Choose the original optimized A4 file.');
  const raw=new Uint8Array(await file.arrayBuffer());
  if(String.fromCharCode(...raw.subarray(0,5))!=='%PDF-')throw Error('Selected file is not a PDF.');
  if(window.PDFLib){
   const pdf=await window.PDFLib.PDFDocument.load(raw);
   if(pdf.getPageCount()!==1)throw Error('Letterhead must be one A4 page.');
   const {width,height}=pdf.getPage(0).getSize();
   if(Math.abs(width/height-210/297)>.025)throw Error('Letterhead must be A4 portrait.');
  }
  if(window.pdfjsLib){
   const doc=await window.pdfjsLib.getDocument({data:raw.slice()}).promise;
   try{
    const page=await doc.getPage(1);
    const text=(await page.getTextContent()).items.map(x=>x.str||'').join(' ').toLowerCase();
    if(/proforma invoice|commercial invoice|\b[a-z]{2}-pi-20[0-9]{2}|\bamount in words\b/.test(text))
     throw Error('This file contains an invoice, not a blank company letterhead. Upload the original empty A4 stationery PDF instead.');
   }finally{await doc.destroy()}
  }
  let chunks='';for(let i=0;i<raw.length;i+=8192)chunks+=String.fromCharCode(...raw.subarray(i,i+8192));
  await docRpc('pos_document_pdf_letterhead_save',{p_company:company,p_pdf:'data:application/pdf;base64,'+btoa(chunks)});
  delete nativePreviewCache[company];await hydrateOriginalPreview(company);
  feedback.textContent='✓ HD letterhead saved for '+brandNames[company]+'. All future PDF exports use the original quality.';
 }
 el('docQuickPdf').onclick=()=>el('docQuickPdfFile').click();
 el('docQuickPdfFile').onchange=async()=>{
  const file=el('docQuickPdfFile').files?.[0],company=el('docCompany').value;
  if(!file)return;
  if(!confirm('Use '+file.name+' as the approved letterhead for '+brandNames[company]+'?'))return;
  el('docQuickPdf').disabled=true;
  try{await saveOriginalPdfFile(company,file,el('docStatus'))}
  catch(e){setMsg('Could not save HD letterhead: '+e.message)}
  finally{el('docQuickPdf').disabled=false;el('docQuickPdfFile').value=''}
 };

 el('brandSavePdf').onclick=async()=>{
  const company=el('brandCompany').value,file=el('brandPdfUpload').files?.[0],status=el('brandStatus');
  el('brandSavePdf').disabled=true;
  try{await saveOriginalPdfFile(company,file,status)}
  catch(e){status.textContent='HD letterhead not saved: '+e.message}
  finally{el('brandSavePdf').disabled=false;el('brandPdfUpload').value=''}
 };

 el('brandCompany').onchange=fillBrandSettings;
 el('docCompany').onchange=()=>{
  if(activeDraft){el('docCompany').value=activeDraft.issuer_company||'gp';return}
  applyBrand(el('docCompany').value,true);
 };
 el('docNewIssuer').onchange=()=>{if(!root.querySelector('.doc-library').hidden)el('brandCompany').value=el('docNewIssuer').value};
 el('brandSaveSettings').onclick=async()=>{
  const company=el('brandCompany').value,existing=brands[company]||{},brand={
   header_image:existing.header_image||'',stamp_image:existing.stamp_image||'',signature_image:existing.signature_image||'',
   english_name:el('brandEnglishName').value.trim(),
   english_address:el('brandEnglishAddress').value,
   arabic_details:el('brandArabic').value,
   authorized_signatory:el('brandSignatory').value
  };
  const fileMap=[['brandHeaderUpload','header_image'],['brandStampUpload','stamp_image'],['brandSignUpload','signature_image']];
  try{
   el('brandSaveSettings').disabled=true;
   for(const [id,key] of fileMap)if(el(id).files?.[0])brand[key]=await imageData(el(id).files[0],key==='header_image');
   const out=await docRpc('pos_document_branding_save',{p_company:company,p_branding:brand});
   brands[company]=out;el('brandStatus').textContent='✓ '+brandNames[company]+' company settings saved privately.';
   for(const [id] of fileMap)el(id).value='';
   fillBrandSettings();
   if(el('docCompany').value===company&&!activeDraft)applyBrand(company,false);
  }catch(e){el('brandStatus').textContent='Could not save company identity: '+e.message}
  finally{el('brandSaveSettings').disabled=false}
 };
 loadBrandProfiles().catch(e=>{el('brandStatus').textContent='Unable to load company settings: '+e.message});

 const loadDoc=(d)=>{
  activeDraft=d||null;
  const payload=d?.doc_payload;if(payload?.fields){
   for(const [k,v] of Object.entries(payload.fields))if(el(k)){if(el(k).type==='checkbox')el(k).checked=!!v;else el(k).value=v;}
   if(payload.fields.docBankOn===undefined)el('docBankOn').checked=Boolean(payload.fields.docBank?.trim());
   rows=payload.items||rows;
   const docIssuer=d.issuer_company||'gp',issuerBrand=brands[docIssuer]||{};
   // Old drafts sometimes carried another issuer's letterhead/stamp. Never replay those.
   const foreignImage=(candidate,kind)=>Boolean(candidate&&Object.entries(brands).some(([other,details])=>
     other!==docIssuer&&details&&details[kind]&&details[kind]===candidate));
   const trustedIdentity=payload.issuerCompany===docIssuer;
   const safeHeader=trustedIdentity&&!foreignImage(payload.headerImage,'header_image')?payload.headerImage:'';
   const safeStamp=trustedIdentity&&!foreignImage(payload.stamp,'stamp_image')?payload.stamp:'';
   const safeSignature=trustedIdentity&&!foreignImage(payload.signature,'signature_image')?payload.signature:'';
   letterheadImage=safeHeader||issuerBrand.header_image||presetLetterheads[docIssuer]||'';
   stampImage=safeStamp||issuerBrand.stamp_image||'';
   signatureImage=safeSignature||issuerBrand.signature_image||'';
   if(!trustedIdentity||!safeHeader||!safeStamp&&Boolean(payload.stamp)){
    el('docIssuer').value=issuerBrand.english_name||brandNames[docIssuer];
    el('docSignatory').value=issuerBrand.authorized_signatory||('For '+brandNames[docIssuer]);
    if(!safeStamp)el('docStampOn').checked=false;
    if(!safeSignature)el('docSignatureOn').checked=false;
   }
   // Legacy documents remain accessible, but cross-company signatory/bank details
   // are never accepted as ready-to-issue information.
   const forbidden={
    nova:['bahr al ahmar','semira umer','for general petroleum'],
    semira:['bahr al ahmar','nova energy services'],
    bahr:['semira umer','nova energy services','for general petroleum'],
    gp:['bahr al ahmar','nova energy services','semira umer']
   }[docIssuer]||[];
   const bankString=String(el('docBank').value||'').toLowerCase();
   if(forbidden.some(x=>bankString.includes(x))){
    el('docBankOn').checked=false;
    el('docBank').value='';
    el('docBankStatus').textContent='A bank account belonging to another company was excluded. Choose an approved bank for this issuer.';
   }
   if(forbidden.some(x=>String(el('docSignatory').value||'').toLowerCase().includes(x))){
    el('docSignatory').value=issuerBrand.authorized_signatory||'For '+brandNames[docIssuer];
   }
  }
  el('docNumber').value=d?.document_no||'Assigned when you save the draft';
  if(d?.issuer_company==='gp'&&!el('docCompany').querySelector('option[value="gp"]')){const opt=document.createElement('option');opt.value='gp';opt.textContent='GP (historic document only)';el('docCompany').append(opt)}
  el('docCompany').value=d?.issuer_company||el('docCompany').value||'semira';
  el('docType').disabled=!!d;el('docCompany').disabled=!!d;syncQuickCompany();
  loadBankPresets(el('docCompany').value).catch(e=>{el('docBankStatus').textContent='Bank list unavailable: '+e.message});
  revealEditor();drawLines();preview();backupLocal();
  setMsg(d?'Opened '+d.document_no+' — version '+d.version:'New document. Number is generated on first Save Draft.');
 };
 const newDoc=(type)=>{
  activeDraft=null;rows=[{hs:'27101960',description:'',unit:'CTN',brand:'GP',origin:'UAE',qty:1,price:0}];stampImage='';signatureImage='';letterheadImage='';
  el('docType').disabled=false;el('docCompany').disabled=false;el('docType').value=type;
  el('docCompany').value=el('docNewIssuer').value||'semira';syncQuickCompany();root.querySelector('.doc-layout').classList.remove('simple-details-open');el('docAdvanced').textContent='⚙ Edit details';
  for(const id of fieldIds)if(!['docCompany','docType','docCurrency','docDate'].includes(id)&&el(id))el(id).value='';
  el('docTitle').value=presets[type][0];el('docTerms').value=presets[type][1];el('docFooter').value='Thank you for your order.';
  el('docDiscount').value=0;loadDoc(null);applyBrand(el('docCompany').value,true);
 };

 function checkCompanyDocumentIdentity(){
  const issuer=el('docCompany').value;
  if(!activeDraft&&issuer==='gp')throw Error('New GP-only documents are no longer offered. Choose Semira Umer (GP-branded).');
  if(activeDraft&&activeDraft.issuer_company!==issuer)throw Error('Document issuer and saved reference do not match. Reopen the original or start a new document.');
  const bank=el('docBank').value.toLowerCase();
  const signature=el('docSignatory').value.toLowerCase();
  const otherNames={
    nova:['bahr al ahmar','semira umer','for general petroleum'],
    semira:['bahr al ahmar','nova energy services'],
    bahr:['semira umer','nova energy services','for general petroleum'],
    gp:['bahr al ahmar','nova energy services','semira umer']
  }[issuer]||[];
  if(el('docBankOn').checked&&otherNames.some(x=>bank.includes(x))){
   throw Error('The bank account details contain a different company name. Select a saved '+brandNames[issuer]+' bank or remove the bank section.');
  }
  if(otherNames.some(x=>signature.includes(x))){
   throw Error('The signatory belongs to another company. Correct it before issuing this document.');
  }
  const issuerName=el('docIssuer').value.toLowerCase();
  if(otherNames.some(x=>issuerName.includes(x)))throw Error('Document company name does not match selected issuer.');
 }

 function validateIssuedAppearance(){
  checkCompanyDocumentIdentity();
  const company=el('docCompany').value;
  const expected=brands[company]||{};
  if(activeDraft?.issuer_company&&activeDraft.issuer_company!==company)throw Error('Issuer does not match the saved document. Duplicate this document instead.');
  if(!brandNames[company])throw Error('Choose a valid issuing company.');
  if(company==='gp'&&letterheadImage&&expected.header_image&&letterheadImage!==expected.header_image)throw Error('GP letterhead differs from its approved company profile. Reload GP branding.');
  if(el('docCompany').value==='bahr'&&!letterheadImage)throw Error('Bahr Al Ahmar requires its approved letterhead. Open Company settings, upload the Bahr letterhead and save it.');
  if(el('docStampOn').checked&&!stampImage)throw Error('Stamp is selected but the approved stamp image is missing.');
  if(el('docSignatureOn').checked&&!signatureImage)throw Error('Signature is selected but the signature image is missing.');
 }
 async function docRpc(name,args){const {data,error}=await db.rpc(name,args);if(error)throw error;return data}
 async function saveDocument(state='draft'){
  if(state==='completed')validateIssuedAppearance();
  else checkCompanyDocumentIdentity();
  if(savingDraft)return; savingDraft=true;el('docSave').disabled=true;
  try{
   const payload=takeSnapshot();let result;
   if(activeDraft)result=await docRpc('pos_document_save',{p_id:activeDraft.id,p_version:activeDraft.version,p_payload:payload,p_status:state});
   else{result=await docRpc('pos_document_create',{p_type:currentType(),p_payload:payload,p_company:el('docCompany').value});if(state==='completed')result=await docRpc('pos_document_save',{p_id:result.id,p_version:result.version,p_payload:payload,p_status:'completed'})}
   activeDraft=result;el('docNumber').value=result.document_no;el('docType').disabled=true;el('docCompany').disabled=true;
   preview();backupLocal();setMsg('✓ '+result.document_no+' saved as '+result.status+'. Version '+result.version);return result;
  }finally{savingDraft=false;el('docSave').disabled=false}
 }
 let docList=[];
 async function loadHistory(){
  const holder=el('docHistory');holder.textContent='Loading saved documents…';
  try{const {data,error}=await db.from('pos_document_drafts').select('id,document_no,doc_type,issuer_company,status,version,updated_at,doc_payload').order('updated_at',{ascending:false}).limit(500);
   if(error)throw error;docList=data||[];renderHistory();
  }catch(e){holder.textContent='Unable to open drafts: '+e.message}
 }
 function renderHistory(){
  const q=String(el('docSearchHistory').value||'').toLowerCase();
  el('docHistory').innerHTML=docList.filter(d=>(d.document_no+' '+(d.doc_payload?.fields?.docCustomer||'')+' '+d.doc_type+' '+(d.issuer_company||'gp')).toLowerCase().includes(q)).map(d=>
    '<div class="doc-history-row"><div><b>'+esc(d.document_no)+'</b><small>'+esc(brandNames[d.issuer_company||'gp'])+' · '+esc(d.doc_payload?.fields?.docCustomer||'No customer')+'</small></div><div>'+esc(d.doc_type)+'<small>'+esc(d.status)+'</small></div><div class="doc-history-buttons"><button data-doc-open="'+d.id+'">Open / Edit</button><button class="secondary" data-doc-copy="'+d.id+'">Duplicate</button><button class="secondary" data-doc-archive="'+d.id+'">Archive</button></div></div>'
   ).join('')||'<p>No saved documents match your search.</p>';
  root.querySelectorAll('[data-doc-open]').forEach(b=>b.onclick=()=>loadDoc(docList.find(d=>d.id===b.dataset.docOpen)));
  root.querySelectorAll('[data-doc-copy]').forEach(b=>b.onclick=()=>{const d=docList.find(x=>x.id===b.dataset.docCopy);el('docNewIssuer').value=d.issuer_company||'gp';newDoc(d.doc_type);for(const [k,v] of Object.entries(d.doc_payload.fields||{}))if(el(k)){if(el(k).type==='checkbox')el(k).checked=!!v;else el(k).value=v;}rows=d.doc_payload.items.map(x=>({...x}));stampImage=d.doc_payload.stamp||'';signatureImage=d.doc_payload.signature||'';letterheadImage=d.doc_payload.headerImage||'';drawLines();preview();backupLocal()});
  root.querySelectorAll('[data-doc-archive]').forEach(b=>b.onclick=async()=>{const d=docList.find(x=>x.id===b.dataset.docArchive);if(!confirm('Archive '+d.document_no+'? The record remains available.'))return;try{await docRpc('pos_document_save',{p_id:d.id,p_version:d.version,p_payload:d.doc_payload,p_status:'archived'});await loadHistory()}catch(e){alert(e.message)}});
 }
 root.querySelectorAll('[data-doc-start]').forEach(b=>b.onclick=()=>newDoc(b.dataset.docStart));
 el('docOwnerHome').onclick=props.onBack;
 el('docBack').onclick=revealLibrary;
 el('docReloadHistory').onclick=loadHistory;
 el('docSearchHistory').oninput=renderHistory;
 el('docSave').onclick=()=>saveDocument().catch(e=>alert('Save draft: '+e.message));
 el('docComplete').onclick=()=>saveDocument('completed').catch(e=>alert(e.message));
 el('docDuplicate').onclick=()=>{if(!activeDraft){alert('Save the original draft first');return}const d=activeDraft;activeDraft=null;el('docNumber').value='Assigned when you save';el('docType').disabled=false;el('docCompany').disabled=false;preview();backupLocal();setMsg('Duplicate draft. Save to generate a new reference.')};
 const cached=(()=>{try{return JSON.parse(localStorage.getItem('gp-document-edit-cache')||'null')}catch{return null}})();
 if(cached?.doc&&Date.now()-cached.at<7*86400000){
  el('docRestoreUnsaved').hidden=false;el('docRestoreUnsaved').onclick=()=>{loadDoc(cached.saved);for(const [k,v] of Object.entries(cached.doc.fields||{}))if(el(k)){if(el(k).type==='checkbox')el(k).checked=!!v;else el(k).value=v;}rows=cached.doc.items||rows;stampImage='';signatureImage='';letterheadImage=brands[el('docCompany').value]?.header_image||presetLetterheads[el('docCompany').value]||'';drawLines();preview();backupLocal()};
 }
 // Local cache survives when the user switches browser tabs or navigates away.
 root.addEventListener('input',e=>{if(!e.target.closest('.doc-layout'))return;backupLocal()});
 root.addEventListener('change',e=>{if(!e.target.closest('.doc-layout'))return;backupLocal()});
 loadHistory();

 const fieldIds=['docCompany','docType','docTitle','docNumber','docDate','docValid','docCurrency','docIssuer','docIssuerAddress','docIssuerArabic','docCustomer','docPhone','docAddress','docShip','docDiscount','docWords','docTerms','docBankOn','docBank','docFooter','docSignatory','docStampOn','docSignatureOn'];
 el('docDate').value=new Date().toLocaleDateString('en-CA',{timeZone:'Africa/Addis_Ababa'});
 el('docTerms').value=presets.proforma[1];
 const model=()=>Object.fromEntries(fieldIds.map(id=>[id,el(id).type==='checkbox'?el(id).checked:el(id).value]));
 const totals=()=>rows.reduce((sum,r)=>sum+Number(r.qty||0)*Number(r.price||0),0);
 const net=()=>Math.max(0,totals()-Number(el('docDiscount').value||0));

 const numberWords=(amount,currency)=>{
  const unit={USD:['US dollar','US dollars','cent','cents'],ETB:['Ethiopian birr','Ethiopian birr','cent','cents'],AED:['UAE dirham','UAE dirhams','fils','fils'],EUR:['euro','euros','cent','cents']}[currency]||['unit','units','cent','cents'];
  if(!Number.isFinite(+amount)||+amount<0||+amount>999999999999.99)return 'Amount outside supported range';
  const ones=['zero','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve','thirteen','fourteen','fifteen','sixteen','seventeen','eighteen','nineteen'];
  const tens=['','','twenty','thirty','forty','fifty','sixty','seventy','eighty','ninety'];
  const small=n=>n<20?ones[n]:n<100?tens[Math.floor(n/10)]+(n%10?'-'+ones[n%10]:''):ones[Math.floor(n/100)]+' hundred'+(n%100?' '+small(n%100):'');
  const cardinal=n=>{
   if(!n)return 'zero';
   let parts=[];
   for(const [div,name] of [[1000000000,'billion'],[1000000,'million'],[1000,'thousand'],[1,'']]){
    const chunk=Math.floor(n/div);n%=div;
    if(chunk)parts.push(small(chunk)+(name?' '+name:''));
   }
   return parts.join(' ');
  };
  const value=Math.round(Number(amount)*100),whole=Math.floor(value/100),minor=value%100;
  return (cardinal(whole)+' '+(whole===1?unit[0]:unit[1])+(minor?' and '+cardinal(minor)+' '+(minor===1?unit[2]:unit[3]):' only')).replace(/^./,c=>c.toUpperCase());
 };
 function syncAmountWords(){
  const result=numberWords(net(),el('docCurrency').value);
  el('docWords').value=result;
  return result;
 }


 function drawLines(){
  el('docLines').innerHTML=rows.map((r,i)=>'<div class="doc-line">'+
   '<div class="doc-line-main"><label>Product description · item '+(i+1)+'</label><input data-i="'+i+'" data-k="description" value="'+esc(r.description)+'"></div>'+
   '<div class="doc-line-fields">'+
   [['hs','HS Code'],['unit','Unit'],['brand','Brand'],['origin','Origin'],['qty','Quantity'],['price','Price']].map(([k,label])=>
    '<div><label>'+label+'</label><input '+(['qty','price'].includes(k)?'type="number" min="0" step="any" ':'')+'data-i="'+i+'" data-k="'+k+'" value="'+esc(r[k]??'')+'"></div>'
   ).join('')+'</div><button class="secondary" data-delete="'+i+'" title="Delete line '+(i+1)+'">×</button></div>').join('');
  el('docLines').querySelectorAll('[data-i]').forEach(input=>input.oninput=()=>{
   const k=input.dataset.k;rows[+input.dataset.i][k]=['qty','price'].includes(k)?Number(input.value)||0:input.value;backupLocal();preview();
  });
  el('docLines').querySelectorAll('[data-delete]').forEach(button=>button.onclick=()=>{
   rows.splice(+button.dataset.delete,1);
   if(!rows.length)rows.push({hs:'27101960',description:'',unit:'CTN',brand:'GP',origin:'UAE',qty:1,price:0});
   drawLines();backupLocal();preview();
  });
 }

 function editable(value,field,index){
  return '<span class="doc-live-edit" contenteditable="true" spellcheck="false" role="textbox" tabindex="0" data-edit-field="'+esc(field)+'" '+(index===undefined?'':'data-edit-row="'+index+'"')+' aria-label="Edit '+esc(field)+'" title="Click to edit">'+(esc(String(value??'')).replace(/\n/g,'<br>')||'&nbsp;')+'</span>';
 }
 function liveEdit(event){
  const target=event.target.closest('[data-edit-field]');if(!target||!el('docPreview').contains(target))return;
  const field=target.dataset.editField,raw=target.innerText.trim();
  if(target.dataset.editRow!==undefined){
   const row=rows[Number(target.dataset.editRow)];
   if(!row)return;
   const key=field==='brand'?'brand':field;
   if(['qty','price'].includes(key)){
    const val=Number(raw.replace(/,/g,''));
    if(!Number.isFinite(val)||val<0){alert('Enter a valid nonnegative number');preview();return}
    row[key]=val;
   }else row[key]=raw;
   drawLines();
  }else{
   const id=el(field);if(!id)return;
   if(id.type==='number'){const n=Number(raw.replace(/,/g,''));if(!Number.isFinite(n)||n<0){preview();return}id.value=n;}
   else if(id.type==='date'){if(!/^\d{4}-\d\d-\d\d$/.test(raw)){preview();return}id.value=raw;}
   else id.value=raw;
  }
  syncAmountWords();backupLocal();preview();
 }
 el('docPreview').addEventListener('focusout',liveEdit);
 el('docPreview').addEventListener('keydown',e=>{
  if(e.target.closest('[data-edit-field]')&&e.key==='Enter'&&!e.shiftKey){e.preventDefault();e.target.blur();}
 });

 function preview(){
  syncAmountWords();const m=model(),currency=m.docCurrency,breaks=s=>esc(s).replace(/\n/g,'<br>'),amount=x=>nums(x)+' '+currency;
  const ref=activeDraft?.document_no||'ASSIGNED ON SAVE';
  const tableRows=rows.map((r,i)=>'<tr><td>'+editable(r.hs,'hs',i)+'</td><td>'+editable(r.description,'description',i)+'</td><td>'+editable(r.unit,'unit',i)+'</td><td>'+editable(r.brand||'GP','brand',i)+'</td><td>'+editable(r.origin,'origin',i)+'</td><td class="numeric">'+editable(r.qty,'qty',i)+'</td><td class="numeric">'+editable(r.price,'price',i)+'</td><td class="numeric">'+nums(Number(r.qty)*Number(r.price))+'</td></tr>').join('');
  const company=m.docCompany||'semira';
  const fullStationery=(company==='nova'||company==='semira'||nativePreviewCompany===company)&&!!letterheadImage;
  const fullHeader=!fullStationery&&letterheadImage?'<img class="company-full-letterhead" src="'+letterheadImage+'" alt="'+esc(brandNames[company])+' approved letterhead">':null;
  const header=fullStationery?'<div class="doc-stationery-clearance"></div>':fullHeader||('<div class="gp-letterhead"><div class="gp-letter-en"><b>'+esc(m.docIssuer)+'</b><p>'+breaks(m.docIssuerAddress)+'</p></div>'+
   (company==='gp'?'<img src="'+esc(logo)+'" alt="General Petroleum logo">':'<div class="bahr-wordmark">'+esc(brandNames[company])+'</div>')+
   '<div class="gp-letter-ar" dir="rtl">'+breaks(m.docIssuerArabic)+'</div></div>');
  el('docPreview').classList.toggle('doc-full-stationery',fullStationery);
  el('docPreview').innerHTML=(fullStationery?'<img class="doc-stationery-image" src="'+letterheadImage+'" alt="'+esc(brandNames[company])+' stationery background">':'')+header+
   '<h2>'+editable(m.docTitle,'docTitle')+'</h2>'+
   '<table class="gp-meta-table"><tbody><tr><th>Customer</th><td>'+editable(m.docCustomer,'docCustomer')+'</td><th>Ship To</th><td>'+editable(m.docShip,'docShip')+'</td><th>P.I No.</th><td>'+esc(ref)+'</td></tr>'+
   '<tr><th>Address</th><td>'+editable(m.docAddress,'docAddress')+'</td><th>Phone</th><td>'+editable(m.docPhone,'docPhone')+'</td><th>Date</th><td>'+esc(m.docDate)+'</td></tr>'+
   '<tr><th></th><td></td><th></th><td></td><th>Valid Up To</th><td>'+esc(m.docValid)+'</td></tr></tbody></table>'+
   '<div class="gp-line-table"><table><colgroup><col width="12%"><col width="32%"><col width="8%"><col width="8%"><col width="8%"><col width="8%"><col width="12%"><col width="12%"></colgroup>'+
   '<thead><tr><th>HS Code</th><th>Description</th><th>Unit</th><th>Brand</th><th>Origin</th><th>QTY</th><th>Rate<br>'+esc(currency)+'</th><th>T. Amount<br>'+esc(currency)+'</th></tr></thead>'+
   '<tbody>'+tableRows+'</tbody></table></div>'+
   '<table class="gp-totals"><tr><th>TOTAL</th><td class="numeric">'+amount(totals())+'</td></tr><tr><th>Discount</th><td class="numeric">'+editable(m.docDiscount,'docDiscount')+' '+esc(currency)+'</td></tr><tr><th>Net Amount '+esc(currency)+'</th><td class="numeric"><b>'+amount(net())+'</b></td></tr><tr><th>Amount in Words</th><td>'+esc(m.docWords)+'</td></tr></table>'+
   '<div class="gp-terms" style="grid-template-columns:'+(m.docBankOn?'1fr 1fr':'1fr')+'"><div><b>Terms &amp; Conditions</b><p>'+editable(m.docTerms,'docTerms')+'</p></div>'+(m.docBankOn?'<div><b>Beneficiary / bank details:</b><p>'+editable(m.docBank,'docBank')+'</p></div>':'')+'</div>'+
   '<div class="gp-bottom"><div>'+editable(m.docFooter,'docFooter')+'</div><figure>'+
   (el('docStampOn')?.checked&&stampImage?'<img src="'+stampImage+'" alt="'+esc(brandNames[company])+' authorized stamp">':'')+
   (el('docSignatureOn')?.checked&&signatureImage?'<img src="'+signatureImage+'" alt="Authorized signature">':'')+
   '<figcaption>'+editable(m.docSignatory||'For General Petroleum','docSignatory')+'</figcaption></figure></div>';
  requestAnimationFrame(fitPreview);
 }


 async function imageData(file,fullHeader=false){
  if(!file||file.size>4*1024*1024)throw Error('Image exceeds 4MB');
  const img=new Image(),url=URL.createObjectURL(file);
  try{img.src=url;await img.decode();const canvas=document.createElement('canvas'),scale=Math.min(1,(fullHeader?1450:650)/Math.max(img.width,img.height));
   canvas.width=Math.round(img.width*scale);canvas.height=Math.round(img.height*scale);const ctx=canvas.getContext('2d');if(fullHeader){ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height)}ctx.drawImage(img,0,0,canvas.width,canvas.height);
   return canvas.toDataURL('image/png');
  }finally{URL.revokeObjectURL(url)}
 }


 el('docBankOn').onchange=()=>{backupLocal();preview()};
 el('docBank').addEventListener('input',()=>{if(el('docBank').value.trim())el('docBankOn').checked=true;preview()});
 el('docStampOn').onchange=()=>{backupLocal();preview()};
 el('docSignatureOn').onchange=()=>{backupLocal();preview()};
 fieldIds.forEach(id=>el(id).addEventListener(id==='docType'?'change':'input',()=>{if(id==='docType'){const p=presets[el('docType').value];el('docTitle').value=p[0];el('docTerms').value=p[1]}preview()}));
 el('docAdd').onclick=()=>{rows.push({hs:'27101960',description:'',unit:'CTN',brand:'GP',origin:'UAE',qty:1,price:0});drawLines();preview()};
 el('docNew').onclick=()=>{if(confirm('Start a new document? Save Draft first if you need to keep current changes.')){el('docNewIssuer').value=el('docCompany').value;newDoc(el('docType').value)}};
 el('quickExcel').onclick=()=>el('docExcel').click();
 el('quickAddLine').onclick=()=>{root.querySelector('.doc-layout').classList.add('simple-details-open');itemEditor.open=true;el('docAdd').click();};
 el('docAdvanced').onclick=()=>{const isOpen=root.querySelector('.doc-layout').classList.toggle('simple-details-open');mainForm.querySelectorAll('details.doc-optional').forEach(d=>d.open=isOpen);el('docAdvanced').textContent=isOpen?'✓ Hide extra fields':'⚙ Edit details';if(isOpen)mainForm.scrollIntoView({block:'start',behavior:'smooth'})};

 function saveFile(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1500)}
 // Saved documents use the restricted Supabase drafts table; Word export is available below.
 // Document drafts are stored in the Owner library, not downloaded as raw JSON files.
 const columnTypes=[['description','Description'],['hs','HS Code'],['unit','Unit'],['brand','Brand'],['origin','Origin'],['qty','Quantity'],['price','Unit Price']];
 const synonyms={description:/description|product|item|goods/,hs:/hscode|tariff/,unit:/unit|pack|size/,brand:/brand|manufacturer/,origin:/origin|country/,qty:/qty|quantity|pieces|ctn/,price:/unitprice|price|rate/};
 const normalize=s=>String(s||'').toLowerCase().replace(/[^a-z0-9]/g,'');
 function parseSheet(){
  const matrix=window.XLSX.utils.sheet_to_json(workbook.Sheets[el('docSheet').value],{header:1,defval:'',raw:true});
  const headerIdx=Math.max(0,matrix.findIndex(row=>row.some(v=>/description|product|item|qty|quantity/i.test(String(v)))));
  headers=(matrix[headerIdx]||[]).map(String);sheetRows=matrix.slice(headerIdx+1).filter(r=>r.some(v=>String(v).trim())).slice(0,500);
  el('docMap').innerHTML='<p>'+sheetRows.length+' candidate data rows. Choose which Excel columns to use:</p><div class="doc-mapping">'+columnTypes.map(([k,label])=>{
   const n=headers.findIndex(h=>synonyms[k].test(normalize(h)));
   return '<div><label>'+label+'</label><select data-map="'+k+'"><option value="-1">Not imported</option>'+headers.map((h,i)=>'<option value="'+i+'" '+(n===i?'selected':'')+'>'+esc(h||'Column '+(i+1))+'</option>').join('')+'</select></div>'
  }).join('')+'</div>';
 }
 el('docExcel').onchange=async()=>{
  try{const file=el('docExcel').files?.[0];if(!file)return;if(file.size>8*1024*1024)throw Error('Excel file must be 8 MB or smaller');
   if(!window.XLSX)throw Error('Excel reader is unavailable. Reload online to enable it.');
   workbook=window.XLSX.read(await file.arrayBuffer(),{type:'array'});root.querySelector('.doc-layout').classList.add('simple-details-open');el('docSheet').innerHTML=workbook.SheetNames.map(s=>'<option>'+esc(s)+'</option>').join('');el('docMapArea').hidden=false;parseSheet();
  }catch(e){alert('Excel import: '+e.message)}
 };
 el('docSheet').onchange=parseSheet;
 el('docImport').onclick=()=>{
  const index={};el('docMap').querySelectorAll('select[data-map]').forEach(e=>index[e.dataset.map]=Number(e.value));
  if(index.description<0||index.qty<0)return alert('Map Description and Quantity to import the items.');
  const val=(row,key)=>index[key]>=0?String(row[index[key]]??'').trim():'';
  const imported=sheetRows.map(x=>({hs:val(x,'hs'),description:val(x,'description'),unit:val(x,'unit'),brand:val(x,'brand')||'GP',origin:val(x,'origin'),qty:Number(val(x,'qty').replace(/,/g,''))||0,price:Number(val(x,'price').replace(/,/g,''))||0})).filter(r=>r.description&&!/^(total|subtotal|net amount)/i.test(r.description)&&r.qty>0);
  if(!imported.length)return alert('No valid rows: check the Excel columns and quantities.');
  rows=imported.slice(0,300);drawLines();preview();backupLocal();el('docImportStatus').textContent='Imported '+rows.length+' rows; click the A4 preview to edit.';el('docAdvanced').textContent='⚙ Edit details';itemEditor.open=false;root.querySelector('.doc-layout').classList.remove('simple-details-open');
 };


 async function pdfUsingOriginalLetterhead(pdfData){
  if(!window.PDFLib)throw Error('Original PDF renderer not loaded. Refresh the page.');
  const original=await window.PDFLib.PDFDocument.load(
   Uint8Array.from(atob(pdfData.split(',')[1]),c=>c.charCodeAt(0)));
  if(original.getPageCount()!==1)throw Error('The original letterhead must contain exactly one A4 page.');
  const origPage=original.getPage(0),size=origPage.getSize();
  if(Math.abs(size.width/size.height-210/297)>.025)throw Error('The original letterhead must be A4 portrait.');
  const pageNode=el('docPreview'),wasZoom=pageNode.style.zoom;
  pageNode.style.zoom='1';
  let canvas;
  try{
   await document.fonts.ready;
   canvas=await window.html2canvas(pageNode,{
    scale:2,backgroundColor:null,logging:false,useCORS:true,windowWidth:1200,
    onclone(doc){
     const sheet=doc.getElementById('docPreview');
     if(!sheet)return;
     sheet.style.background='transparent';sheet.style.boxShadow='none';sheet.style.border='0';
     for(const item of sheet.querySelectorAll('.doc-stationery-image,.gp-letterhead,.company-full-letterhead,.bahr-wordmark'))item.style.visibility='hidden';
     for(const item of sheet.querySelectorAll('.gp-terms'))item.style.background='transparent';
    }
   });
  }finally{pageNode.style.zoom=wasZoom;requestAnimationFrame(fitPreview)}
  const final=await window.PDFLib.PDFDocument.create();
  final.setTitle((activeDraft?.document_no||'Company document')+' — '+brandNames[el('docCompany').value]);
  const pagePixelHeight=Math.round(canvas.width*size.height/size.width);
  for(let top=0;top<canvas.height;top+=pagePixelHeight){
   const height=Math.min(pagePixelHeight,canvas.height-top),part=document.createElement('canvas');
   part.width=canvas.width;part.height=height;
   part.getContext('2d').drawImage(canvas,0,top,canvas.width,height,0,0,part.width,part.height);
   const [page]=await final.copyPages(original,[0]);final.addPage(page);
   const layer=await final.embedPng(part.toDataURL('image/png'));
   const layerHeight=height/canvas.width*size.width;
   page.drawImage(layer,{x:0,y:size.height-layerHeight,width:size.width,height:layerHeight});
  }
  return new Blob([await final.save()],{type:'application/pdf'});
 }

 async function pdfFromPreview(download=true){
  validateIssuedAppearance();
  if(!window.html2canvas||!window.jspdf?.jsPDF)throw Error('PDF renderer unavailable. Reload online.');
  if(!activeDraft)await saveDocument();

  const originalLetterhead=await loadOriginalPdf(el('docCompany').value);
  if(!originalLetterhead&&['nova','semira'].includes(el('docCompany').value))throw Error('High-quality '+brandNames[el('docCompany').value]+' export requires the original PDF letterhead. Click Set HD letterhead once and choose its original A4 PDF.');
  let output;
  if(originalLetterhead){
   output=await pdfUsingOriginalLetterhead(originalLetterhead);
  }else{
   // Fallback when the Admin has not yet supplied a native PDF letterhead.
   const node=el('docPreview'),oldZoom=node.style.zoom;node.style.zoom='1';
   let canvas;
   try{
    await document.fonts.ready;
    await Promise.all(Array.from(node.querySelectorAll('img')).map(x=>x.decode().catch(()=>{})));
    canvas=await window.html2canvas(node,{scale:3,windowWidth:1200,backgroundColor:'#fff',logging:false,useCORS:true});
   }finally{node.style.zoom=oldZoom;requestAnimationFrame(fitPreview)}
   const pdf=new window.jspdf.jsPDF({unit:'mm',format:'a4',compress:true}),
    margin=8,usable=194,pix=Math.floor(canvas.width*(281/usable));
   let page=0;
   for(let top=0;top<canvas.height;top+=pix){
    const height=Math.min(pix,canvas.height-top),piece=document.createElement('canvas');
    piece.width=canvas.width;piece.height=height;
    piece.getContext('2d').drawImage(canvas,0,top,canvas.width,height,0,0,canvas.width,height);
    if(page++)pdf.addPage();
    pdf.addImage(piece.toDataURL('image/png'),'PNG',margin,margin,usable,height/canvas.width*usable);
   }
   output=pdf.output('blob');
  }
  if(pdfBlobUrl)URL.revokeObjectURL(pdfBlobUrl);
  pdfBlobUrl=URL.createObjectURL(output);
  el('docOpenPDF').href=pdfBlobUrl;el('docDownloadPDF').href=pdfBlobUrl;
  el('docDownloadPDF').download=(activeDraft?.document_no||'GP-DRAFT')+'.pdf';
  el('docReady').hidden=false;
  setMsg('PDF ready. You can download it or print the same A4 layout.');
  if(download&&!/iPhone|iPad|iPod/i.test(navigator.userAgent)){const a=document.createElement('a');a.href=pdfBlobUrl;a.download=el('docDownloadPDF').download;document.body.appendChild(a);a.click();a.remove()}
 }
 el('docPDF').onclick=async()=>{try{el('docPDF').disabled=true;await pdfFromPreview()}catch(e){alert('PDF export: '+e.message)}finally{el('docPDF').disabled=false}};

 el('docPrint').onclick=async()=>{
  // Printing the exported PDF avoids browser HTML page scaling, clipping and accidental blank pages.
  const popup=window.open('about:blank','_blank');
  try{
   el('docPrint').disabled=true;
   await pdfFromPreview(false);
   if(popup){popup.location.replace(pdfBlobUrl);setMsg('Print-ready A4 PDF opened. Choose Print in the PDF viewer (Ctrl+P on desktop).')}
   else{el('docReady').hidden=false;setMsg('Your browser blocked the new tab. Click Open PDF and choose Print.')}
  }catch(e){if(popup)popup.close();alert('Print: '+e.message)}
  finally{el('docPrint').disabled=false}
 };

 // Genuine Office Open XML document (not JSON or HTML renamed as .docx).
 function docRun(v){return '<w:r><w:t xml:space="preserve">'+esc(String(v??'')).replace(/\n/g,' ')+'</w:t></w:r>'}
 function docPara(v){return '<w:p>'+docRun(v)+'</w:p>'}
 function docCell(v){return '<w:tc><w:tcPr><w:tcW w:w="2100" w:type="dxa"/></w:tcPr>'+docPara(v)+'</w:tc>'}
 function docTable(lines){return '<w:tbl><w:tblPr><w:tblBorders>'+['top','left','bottom','right','insideH','insideV'].map(k=>'<w:'+k+' w:val="single" w:sz="5"/>').join('')+'</w:tblBorders></w:tblPr>'+lines.map(x=>'<w:tr>'+x.map(docCell).join('')+'</w:tr>').join('')+'</w:tbl>'}
 function docImage(relId,width,height){
  return '<w:p><w:r><w:drawing><wp:inline xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"><wp:extent cx="'+width+'" cy="'+height+'"/><wp:docPr id="1" name="Company image"/><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="0" name="Company image"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" r:embed="'+relId+'"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="'+width+'" cy="'+height+'"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>';
 }
 async function createWord(){
  validateIssuedAppearance();
  if(!window.JSZip)throw Error('Word export library unavailable. Reload online.');
  if(!activeDraft)await saveDocument();
  const zip=new window.JSZip(),relationships=[],types=['<Default Extension="xml" ContentType="application/xml"/>','<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'];
  async function attachImage(path,fileName){
   let raw;if(path.startsWith('data:'))raw=Uint8Array.from(atob(path.split(',')[1]),c=>c.charCodeAt(0));
   else{const response=await fetch(path);if(!response.ok)throw Error('Unable to load GP logo');raw=new Uint8Array(await response.arrayBuffer())}
   const rel='rId'+(relationships.length+1);zip.file('word/media/'+fileName,raw);
   relationships.push('<Relationship Id="'+rel+'" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/'+fileName+'"/>');
   return rel;
  }

  const issuer=model().docCompany||'gp',isPageStationery=['nova','semira'].includes(issuer)&&!!letterheadImage;
  async function cropStationery(src,area){
   const image=new Image();image.src=src;await image.decode();
   const top=area==='top'?0:Math.floor(image.height*.90);
   const cropHeight=area==='top'?Math.floor(image.height*.17):image.height-top;
   const canvas=document.createElement('canvas');canvas.width=Math.max(1,image.width);canvas.height=Math.max(1,cropHeight);
   const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
   ctx.drawImage(image,0,top,image.width,cropHeight,0,0,canvas.width,cropHeight);
   return canvas.toDataURL('image/jpeg',.9);
  }
  const chosenHeader=isPageStationery?await cropStationery(letterheadImage,'top'):(letterheadImage||(issuer==='gp'?logo:''));
  async function wordCompatible(src){
   if(!src||src.startsWith('data:image/jpeg'))return src;
   const pic=new Image();pic.src=src;await pic.decode();
   const canvas=document.createElement('canvas');canvas.width=pic.naturalWidth;canvas.height=pic.naturalHeight;
   const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(pic,0,0);
   return canvas.toDataURL('image/jpeg',.92);
  }
  const wordHeader=await wordCompatible(chosenHeader);
  const relLogo=wordHeader?await attachImage(wordHeader,'letterhead.jpg'):null;
  const relFooter=isPageStationery?await attachImage(await cropStationery(letterheadImage,'footer'),'page-footer.jpg'):null;

  types.push('<Default Extension="webp" ContentType="image/webp"/>');
  if(isPageStationery||(el('docStampOn').checked&&stampImage)||(el('docSignatureOn').checked&&signatureImage))types.push('<Default Extension="jpg" ContentType="image/jpeg"/>');
  types.push('<Default Extension="png" ContentType="image/png"/>');
  const relStamp=el('docStampOn').checked&&stampImage?await attachImage(stampImage,'stamp.png'):null;
  const relSignature=el('docSignatureOn').checked&&signatureImage?await attachImage(signatureImage,'sign.png'):null;
  const m=model(),parts=[
   docPara(letterheadImage?'':m.docIssuer),relLogo?docImage(relLogo,letterheadImage?5600000:2400000,isPageStationery?1000000:letterheadImage?1300000:1100000):'',docPara(letterheadImage?'':m.docIssuerAddress),docPara(letterheadImage?'':m.docIssuerArabic),docPara(m.docTitle),
   docTable([['Customer',m.docCustomer,'Ship To',m.docShip],['Address',m.docAddress,'P.I No.',activeDraft.document_no],['Phone',m.docPhone,'Date',m.docDate],['Valid until',m.docValid,'Currency',m.docCurrency]]),
   docTable([['HS Code','Description','Unit','Brand','Origin','QTY','Rate','T. Amount'],...rows.map(x=>[x.hs,x.description,x.unit,x.brand||'GP',x.origin,String(x.qty),nums(x.price),nums(Number(x.qty)*Number(x.price))])]),
   docTable([['TOTAL',nums(totals())+' '+m.docCurrency],['Discount',nums(m.docDiscount)+' '+m.docCurrency],['Net Amount',nums(net())+' '+m.docCurrency],['Amount in words',m.docWords]]),
   docTable(m.docBankOn?[['Terms & Conditions','Bank details'],[m.docTerms,m.docBank]]:[['Terms & Conditions'],[m.docTerms]]),docPara(m.docFooter),
   relStamp?docImage(relStamp,2200000,1100000):'',relSignature?docImage(relSignature,2000000,900000):'',docPara(m.docSignatory),relFooter?docImage(relFooter,5600000,480000):''
  ];
  zip.file('[Content_Types].xml','<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'+types.join('')+'<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>');
  zip.file('_rels/.rels','<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');
  zip.file('word/_rels/document.xml.rels','<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+relationships.join('')+'</Relationships>');
  zip.file('word/document.xml','<?xml version="1.0" encoding="UTF-8"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><w:body>'+parts.join('')+'<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="850" w:bottom="850" w:left="850" w:right="850"/></w:sectPr></w:body></w:document>');
  const blob=await zip.generateAsync({type:'blob',mimeType:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'});
  saveFile(blob,(activeDraft?.document_no||'GP-Document')+'.docx');setMsg('Editable Word file ready.');
 }
 el('docWord').onclick=async()=>{try{el('docWord').disabled=true;await createWord()}catch(e){alert('Word export: '+e.message)}finally{el('docWord').disabled=false}};

 drawLines();preview();
 if(cached?.doc&&sessionStorage.getItem('gp-doc-active')==='1'){setTimeout(()=>el('docRestoreUnsaved')?.click(),0)}
}
