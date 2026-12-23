// GP Owner Document Builder: prepares draft documents only; never posts sales, stock, or cash.
export function showDocumentBuilder(root,props){
 const logo=props.logoUrl;
 const el=id=>root.querySelector('#'+id);
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const nums=n=>Number(n||0).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
 const presets={proforma:['PROFORMA INVOICE','Partial shipment: Not Allowed\nDelivery Terms: FOB\nPort of Loading:\nPort of Discharge:\nPayment Mode: Telegraphic Transfer (TT)'],permit:['PERMIT SUPPORTING DOCUMENT — DRAFT','Purpose:\nCountry of Origin:\nPort of Loading:\nPort of Discharge:\nSupporting references:'],commercial:['COMMERCIAL INVOICE','Delivery Terms:\nPayment Terms:\nPort of Loading:\nPort of Discharge:'],custom:['CUSTOM BUSINESS DOCUMENT','Terms and conditions:']};
 let rows=[{hs:'27101960',description:'',unit:'PAIL',origin:'UAE',qty:1,price:0}],workbook=null,sheetRows=[],headers=[],pdfBlobUrl=null;
 root.innerHTML='<section class="doc-welcome"><h2>📄 GP Document Builder</h2><p>Admin-only editable proforma, permit supporting document and custom templates. Your spreadsheet items are imported here without posting transactions to the POS.</p><button class="secondary" id="docBack">← Owner Home</button></section>'+
 '<div class="doc-toolstrip"><button id="docNew">New draft</button><button id="docSave" class="secondary">Save editable draft</button><label class="doc-filepick">Open saved draft<input id="docLoad" type="file" accept=".json" hidden></label><button id="docPDF">Create / Save PDF</button></div>'+
 '<div class="doc-layout"><section class="card doc-form"><h3>Template and references</h3><div class="row">'+
 '<div><label>Type</label><select id="docType"><option value="proforma">Proforma invoice</option><option value="permit">Permit supporting document</option><option value="commercial">Commercial invoice</option><option value="custom">Other / custom</option></select></div>'+
 '<div><label>Document title</label><input id="docTitle" value="PROFORMA INVOICE"></div><div><label>Document number</label><input id="docNumber" placeholder="GP-PI-001"></div>'+
 '<div><label>Document date</label><input id="docDate" type="date"></div><div><label>Valid until</label><input id="docValid" type="date"></div><div><label>Currency</label><select id="docCurrency"><option>USD</option><option>ETB</option><option>AED</option><option>EUR</option></select></div></div>'+
 '<h3>Editable header</h3><label>Issuer / company</label><input id="docIssuer" value="GP Lubricants"><label>Issuer address / phone</label><textarea id="docIssuerAddress" rows="2" placeholder="Enter verified issuer details"></textarea>'+
 '<label>Customer</label><input id="docCustomer" placeholder="Customer name"><label>Customer address</label><textarea id="docAddress" rows="2"></textarea><label>Ship to / destination</label><input id="docShip" placeholder="Addis Ababa, Ethiopia">'+
 '<h3>Excel items</h3><label class="doc-filepick">Pull items from Excel<input id="docExcel" type="file" accept=".xlsx,.xls,.csv" hidden></label>'+
 '<div id="docMapArea" hidden><label>Excel worksheet</label><select id="docSheet"></select><div id="docMap"></div><button id="docImport">Import selected worksheet lines</button><p id="docImportStatus"></p></div>'+
 '<div id="docLines"></div><button class="secondary" id="docAdd">+ Add item</button><label>Discount</label><input id="docDiscount" type="number" min="0" step="0.01" value="0"><label>Amount in words (optional)</label><input id="docWords">'+
 '<h3>Editable footer</h3><label>Terms and conditions</label><textarea id="docTerms" rows="6"></textarea><label>Beneficiary / bank details</label><textarea id="docBank" rows="5" placeholder="Fill with authorized bank details (sample bank details are intentionally not copied)"></textarea><label>Signature / footer</label><textarea id="docFooter" rows="3">Thank you for your order.</textarea><p class="doc-warning">Draft only. A permit supporting document is not an official permit. An editable proforma is not a posted POS invoice, and creating it will not affect stock or balances.</p></section>'+
 '<section class="card doc-preview-section"><h3>Live document preview</h3><div class="doc-paper" id="docPreview"></div><div class="doc-ready" id="docReady" hidden><p>PDF ready. On iPhone, open it then Share → Save to Files.</p><a id="docOpenPDF" target="_blank" rel="noopener" class="doc-filepick">Open PDF</a><a id="docDownloadPDF" class="doc-filepick" download>Download PDF</a></div></section></div>';

 const db=props.db;
 let activeDraft=null,stampImage='',signatureImage='',savingDraft=false;
 const currentType=()=>el('docType').value;
 const typeCodes={proforma:'PI',permit:'PM',commercial:'CI',custom:'OT'};
 const takeSnapshot=()=>({fields:model(),items:rows.map(x=>({...x})),stamp:stampImage,signature:signatureImage});
 const backupLocal=()=>{try{localStorage.setItem('gp-document-edit-cache',JSON.stringify({saved:activeDraft,doc:takeSnapshot(),at:Date.now()}))}catch(e){}};
 const setMsg=t=>{const elStatus=el('docStatus');if(elStatus)elStatus.textContent=t};
 const actions='<div class="doc-library card"><div class="doc-library-heading"><div><h2>📂 Saved GP documents</h2><p class="muted">Open, edit, duplicate or archive a previous draft. Only Admin can access these records.</p></div><button id="docOwnerHome" class="secondary">Owner Home</button></div><div class="doc-start-actions"><button data-doc-start="proforma">+ Proforma</button><button data-doc-start="permit">+ Permit supporting draft</button><button data-doc-start="commercial">+ Commercial invoice</button><button data-doc-start="custom">+ Other document</button></div><div class="doc-list-search"><input id="docSearchHistory" placeholder="Search number or customer"><button id="docReloadHistory" class="secondary">Refresh</button></div><div id="docHistory">Loading documents…</div><button id="docRestoreUnsaved" class="secondary" hidden>Restore unsaved draft from this device</button></div>';
 root.insertAdjacentHTML('afterbegin',actions);
 root.querySelector('.doc-welcome').hidden=true;
 root.querySelector('.doc-toolstrip').hidden=true;
 root.querySelector('.doc-layout').hidden=true;
 root.querySelector('.doc-toolstrip').insertAdjacentHTML('beforeend','<button id="docWord" class="secondary">Export Word (.docx)</button><button id="docPrint" class="secondary">Print</button><button id="docDuplicate" class="secondary">Duplicate</button><button id="docComplete" class="secondary">Mark Completed</button>');
 root.querySelector('.doc-welcome').insertAdjacentHTML('beforeend','<div id="docStatus" class="doc-warning">Changes are cached while editing. Use Save Draft to store a document for reopening on other devices.</div>');
 el('docNumber').readOnly=true;
 const revealEditor=()=>{root.querySelector('.doc-library').hidden=true;root.querySelector('.doc-welcome').hidden=false;root.querySelector('.doc-toolstrip').hidden=false;root.querySelector('.doc-layout').hidden=false};
 const revealLibrary=()=>{backupLocal();root.querySelector('.doc-library').hidden=false;root.querySelector('.doc-welcome').hidden=true;root.querySelector('.doc-toolstrip').hidden=true;root.querySelector('.doc-layout').hidden=true;loadHistory()};
 const loadDoc=(d)=>{
  activeDraft=d||null;
  const payload=d?.doc_payload;if(payload?.fields){
   for(const [k,v] of Object.entries(payload.fields))if(el(k))el(k).value=v;
   rows=payload.items||rows;stampImage=payload.stamp||'';signatureImage=payload.signature||'';
  }
  el('docNumber').value=d?.document_no||'Assigned when you save the draft';
  el('docType').disabled=!!d;
  revealEditor();drawLines();preview();backupLocal();
  setMsg(d?'Opened '+d.document_no+' — version '+d.version:'New document. Number is generated on first Save Draft.');
 };
 const newDoc=(type)=>{
  activeDraft=null;rows=[{hs:'27101960',description:'',unit:'CTN',origin:'UAE',qty:1,price:0}];stampImage='';signatureImage='';
  el('docType').disabled=false;el('docType').value=type;
  for(const id of fieldIds)if(!['docType','docCurrency','docDate','docIssuer'].includes(id)&&el(id))el(id).value='';
  el('docTitle').value=presets[type][0];el('docTerms').value=presets[type][1];el('docFooter').value='Thank you for your order.';
  el('docDiscount').value=0;loadDoc(null);
 };
 async function docRpc(name,args){const {data,error}=await db.rpc(name,args);if(error)throw error;return data}
 async function saveDocument(state='draft'){
  if(savingDraft)return; savingDraft=true;el('docSave').disabled=true;
  try{
   const payload=takeSnapshot();let result;
   if(activeDraft)result=await docRpc('pos_document_save',{p_id:activeDraft.id,p_version:activeDraft.version,p_payload:payload,p_status:state});
   else{result=await docRpc('pos_document_create',{p_type:currentType(),p_payload:payload});if(state==='completed')result=await docRpc('pos_document_save',{p_id:result.id,p_version:result.version,p_payload:payload,p_status:'completed'})}
   activeDraft=result;el('docNumber').value=result.document_no;el('docType').disabled=true;
   preview();backupLocal();setMsg('✓ '+result.document_no+' saved as '+result.status+'. Version '+result.version);return result;
  }finally{savingDraft=false;el('docSave').disabled=false}
 }
 let docList=[];
 async function loadHistory(){
  const holder=el('docHistory');holder.textContent='Loading saved documents…';
  try{const {data,error}=await db.from('pos_document_drafts').select('id,document_no,doc_type,status,version,updated_at,doc_payload').order('updated_at',{ascending:false}).limit(500);
   if(error)throw error;docList=data||[];renderHistory();
  }catch(e){holder.textContent='Unable to open drafts: '+e.message}
 }
 function renderHistory(){
  const q=String(el('docSearchHistory').value||'').toLowerCase();
  el('docHistory').innerHTML=docList.filter(d=>(d.document_no+' '+(d.doc_payload?.fields?.docCustomer||'')+' '+d.doc_type).toLowerCase().includes(q)).map(d=>
    '<div class="doc-history-row"><div><b>'+esc(d.document_no)+'</b><small>'+esc(d.doc_payload?.fields?.docCustomer||'No customer')+'</small></div><div>'+esc(d.doc_type)+'<small>'+esc(d.status)+'</small></div><div class="doc-history-buttons"><button data-doc-open="'+d.id+'">Open / Edit</button><button class="secondary" data-doc-copy="'+d.id+'">Duplicate</button><button class="secondary" data-doc-archive="'+d.id+'">Archive</button></div></div>'
   ).join('')||'<p>No saved documents match your search.</p>';
  root.querySelectorAll('[data-doc-open]').forEach(b=>b.onclick=()=>loadDoc(docList.find(d=>d.id===b.dataset.docOpen)));
  root.querySelectorAll('[data-doc-copy]').forEach(b=>b.onclick=()=>{const d=docList.find(x=>x.id===b.dataset.docCopy);newDoc(d.doc_type);for(const [k,v] of Object.entries(d.doc_payload.fields||{}))if(el(k))el(k).value=v;rows=d.doc_payload.items.map(x=>({...x}));stampImage=d.doc_payload.stamp||'';signatureImage=d.doc_payload.signature||'';drawLines();preview();backupLocal()});
  root.querySelectorAll('[data-doc-archive]').forEach(b=>b.onclick=async()=>{const d=docList.find(x=>x.id===b.dataset.docArchive);if(!confirm('Archive '+d.document_no+'? The record remains available.'))return;try{await docRpc('pos_document_save',{p_id:d.id,p_version:d.version,p_payload:d.doc_payload,p_status:'archived'});await loadHistory()}catch(e){alert(e.message)}});
 }
 root.querySelectorAll('[data-doc-start]').forEach(b=>b.onclick=()=>newDoc(b.dataset.docStart));
 el('docOwnerHome').onclick=props.onBack;
 el('docBack').onclick=revealLibrary;
 el('docReloadHistory').onclick=loadHistory;
 el('docSearchHistory').oninput=renderHistory;
 el('docSave').onclick=()=>saveDocument().catch(e=>alert('Save draft: '+e.message));
 el('docComplete').onclick=()=>saveDocument('completed').catch(e=>alert(e.message));
 el('docDuplicate').onclick=()=>{if(!activeDraft){alert('Save the original draft first');return}const d=activeDraft;activeDraft=null;el('docNumber').value='Assigned when you save';el('docType').disabled=false;preview();backupLocal();setMsg('Duplicate draft. Save to generate a new reference.')};
 const cached=(()=>{try{return JSON.parse(localStorage.getItem('gp-document-edit-cache')||'null')}catch{return null}})();
 if(cached?.doc&&Date.now()-cached.at<7*86400000){
  el('docRestoreUnsaved').hidden=false;el('docRestoreUnsaved').onclick=()=>{loadDoc(cached.saved);for(const [k,v] of Object.entries(cached.doc.fields||{}))if(el(k))el(k).value=v;rows=cached.doc.items||rows;stampImage=cached.doc.stamp||'';signatureImage=cached.doc.signature||'';drawLines();preview()};
 }
 // Local cache survives when the user switches browser tabs or navigates away.
 root.addEventListener('input',e=>{if(!e.target.closest('.doc-layout'))return;backupLocal()});
 root.addEventListener('change',e=>{if(!e.target.closest('.doc-layout'))return;backupLocal()});
 loadHistory();

 const fieldIds=['docType','docTitle','docNumber','docDate','docValid','docCurrency','docIssuer','docIssuerAddress','docCustomer','docAddress','docShip','docDiscount','docWords','docTerms','docBank','docFooter'];
 el('docDate').value=new Date().toLocaleDateString('en-CA',{timeZone:'Africa/Addis_Ababa'});
 el('docTerms').value=presets.proforma[1];
 const model=()=>Object.fromEntries(fieldIds.map(id=>[id,el(id).value]));
 const totals=()=>rows.reduce((sum,r)=>sum+Number(r.qty||0)*Number(r.price||0),0);
 const net=()=>Math.max(0,totals()-Number(el('docDiscount').value||0));
 function drawLines(){
  el('docLines').innerHTML=rows.map((r,i)=>'<div class="doc-line">'+
   '<div class="doc-line-main"><label>Item '+(i+1)+' description</label><input data-i="'+i+'" data-k="description" value="'+esc(r.description)+'"></div>'+
   [['hs','HS Code'],['unit','Unit'],['origin','Origin'],['qty','Quantity'],['price','Unit price']].map(([k,l])=>'<div><label>'+l+'</label><input '+(['qty','price'].includes(k)?'type="number" min="0" step="any" ':'')+'data-i="'+i+'" data-k="'+k+'" value="'+esc(r[k])+'"></div>').join('')+
   '<div><button class="secondary" data-delete="'+i+'" title="Remove row">×</button></div></div>').join('');
  el('docLines').querySelectorAll('[data-i]').forEach(input=>input.oninput=()=>{const k=input.dataset.k;rows[Number(input.dataset.i)][k]=['qty','price'].includes(k)?Number(input.value)||0:input.value;preview()});
  el('docLines').querySelectorAll('[data-delete]').forEach(button=>button.onclick=()=>{rows.splice(+button.dataset.delete,1);if(!rows.length)rows.push({hs:'',description:'',unit:'',origin:'',qty:1,price:0});drawLines();preview()});
 }
 function preview(){
  const m=model(),currency=m.docCurrency,breaks=s=>esc(s).replace(/\n/g,'<br>'),amount=x=>nums(x)+' '+currency;
  el('docPreview').innerHTML='<div class="doc-header"><img src="'+esc(logo)+'" alt="GP official logo"><div><b>'+esc(m.docIssuer)+'</b><p>'+breaks(m.docIssuerAddress)+'</p></div></div>'+
   '<h2>'+esc(m.docTitle)+'</h2><div class="doc-parties"><div><b>Customer:</b> '+esc(m.docCustomer)+'<p>'+breaks(m.docAddress)+'</p><b>Ship to:</b> '+esc(m.docShip)+'</div>'+
   '<div><b>Reference:</b> '+esc(m.docNumber)+'<p><b>Date:</b> '+esc(m.docDate)+'</p><b>Valid until:</b> '+esc(m.docValid)+'</div></div>'+
   '<div class="doc-table-scroll"><table><thead><tr><th>No.</th><th>HS Code</th><th>Description</th><th>Unit</th><th>Origin</th><th>Qty</th><th>Rate</th><th>Amount</th></tr></thead><tbody>'+
   rows.map((r,i)=>'<tr><td>'+(i+1)+'</td><td>'+esc(r.hs)+'</td><td>'+esc(r.description)+'</td><td>'+esc(r.unit)+'</td><td>'+esc(r.origin)+'</td><td>'+esc(r.qty)+'</td><td>'+nums(r.price)+'</td><td>'+nums(Number(r.qty)*Number(r.price))+'</td></tr>').join('')+
   '<tr><td colspan="7">Subtotal</td><td>'+amount(totals())+'</td></tr><tr><td colspan="7">Discount</td><td>'+amount(m.docDiscount)+'</td></tr><tr><td colspan="7"><b>NET AMOUNT</b></td><td><b>'+amount(net())+'</b></td></tr></tbody></table></div>'+
   (m.docWords?'<p><b>Amount in words:</b> '+esc(m.docWords)+'</p>':'')+
   '<div class="doc-bottom"><div><b>Terms & conditions</b><p>'+breaks(m.docTerms)+'</p></div><div><b>Beneficiary / bank details</b><p>'+breaks(m.docBank)+'</p></div></div><p class="doc-signature">'+breaks(m.docFooter)+'</p>';
 }
 fieldIds.forEach(id=>el(id).addEventListener(id==='docType'?'change':'input',()=>{if(id==='docType'){const p=presets[el('docType').value];el('docTitle').value=p[0];el('docTerms').value=p[1]}preview()}));
 el('docAdd').onclick=()=>{rows.push({hs:'27101960',description:'',unit:'CTN',origin:'UAE',qty:1,price:0});drawLines();preview()};
 el('docNew').onclick=()=>{if(!confirm('Clear this document and start a new draft?'))return;rows=[{hs:'',description:'',unit:'CTN',origin:'UAE',qty:1,price:0}];fieldIds.filter(x=>!['docType','docDate','docCurrency','docIssuer'].includes(x)).forEach(id=>el(id).value='');el('docTitle').value=presets[el('docType').value][0];el('docTerms').value=presets[el('docType').value][1];el('docDiscount').value=0;drawLines();preview()};
 function saveFile(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1500)}
 // Saved documents use the restricted Supabase drafts table; Word export is available below.
 el('docLoad').onchange=async()=>{try{const parsed=JSON.parse(await el('docLoad').files[0].text());if(parsed.format!=='gp-document-draft-v1'||!Array.isArray(parsed.items))throw Error('Not a GP document draft');fieldIds.forEach(id=>{if(parsed.fields[id]!==undefined)el(id).value=String(parsed.fields[id])});rows=parsed.items.slice(0,300);drawLines();preview()}catch(e){alert(e.message)}};
 const columnTypes=[['description','Description'],['hs','HS Code'],['unit','Unit'],['origin','Origin'],['qty','Quantity'],['price','Unit Price']];
 const synonyms={description:/description|product|item|goods/,hs:/hscode|tariff/,unit:/unit|pack|size/,origin:/origin|country/,qty:/qty|quantity|pieces|ctn/,price:/unitprice|price|rate/};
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
   workbook=window.XLSX.read(await file.arrayBuffer(),{type:'array'});el('docSheet').innerHTML=workbook.SheetNames.map(s=>'<option>'+esc(s)+'</option>').join('');el('docMapArea').hidden=false;parseSheet();
  }catch(e){alert('Excel import: '+e.message)}
 };
 el('docSheet').onchange=parseSheet;
 el('docImport').onclick=()=>{
  const index={};el('docMap').querySelectorAll('select[data-map]').forEach(e=>index[e.dataset.map]=Number(e.value));
  if(index.description<0||index.qty<0)return alert('Map Description and Quantity to import the items.');
  const val=(row,key)=>index[key]>=0?String(row[index[key]]??'').trim():'';
  const imported=sheetRows.map(x=>({hs:val(x,'hs'),description:val(x,'description'),unit:val(x,'unit'),origin:val(x,'origin'),qty:Number(val(x,'qty').replace(/,/g,''))||0,price:Number(val(x,'price').replace(/,/g,''))||0})).filter(r=>r.description&&!/^(total|subtotal|net amount)/i.test(r.description)&&r.qty>0);
  if(!imported.length)return alert('No valid rows: check the Excel columns and quantities.');
  rows=imported.slice(0,300);drawLines();preview();el('docImportStatus').textContent='Imported '+rows.length+' rows. Check units and prices before exporting.';
 };
 el('docPDF').onclick=async()=>{
  try{
   el('docPDF').disabled=true;
   const m=model(),doc=new window.jspdf.jsPDF({unit:'mm',format:'a4'});if(typeof doc.autoTable!=='function')throw Error('PDF table engine not loaded. Reload with internet.');
   try{const img=new Image();img.src=logo;await img.decode();const canvas=document.createElement('canvas');canvas.width=450;canvas.height=Math.round(450*img.height/img.width);canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);doc.addImage(canvas.toDataURL('image/jpeg',.86),'JPEG',12,9,50,29)}catch(err){/* logo still displays in screen preview */ }
   doc.setFont('helvetica','bold');doc.setFontSize(13);doc.text(m.docIssuer||'GP Lubricants',75,19);doc.setFont('helvetica','normal');doc.setFontSize(8);doc.text(doc.splitTextToSize(m.docIssuerAddress||'',115),75,25);
   doc.setFont('helvetica','bold');doc.setFontSize(14);doc.text(m.docTitle||'DOCUMENT',105,46,{align:'center'});
   doc.setFontSize(9);doc.setFont('helvetica','normal');let y=55;
   for(const [k,v] of [['Customer',m.docCustomer],['Customer address',m.docAddress],['Ship to',m.docShip],['Reference',m.docNumber],['Date',m.docDate],['Valid until',m.docValid]]){
    if(!v)continue;const lines=doc.splitTextToSize(k+': '+v.replace(/\n/g,' '),180);doc.text(lines,14,y);y+=Math.max(5,lines.length*4.5);
   }
   const body=rows.map((r,i)=>[String(i+1),String(r.hs),String(r.description),String(r.unit),String(r.origin),String(r.qty),nums(r.price),nums(Number(r.qty)*Number(r.price))]);
   doc.autoTable({startY:y+5,margin:{left:10,right:10},head:[['#','HS Code','Description','Unit','Origin','Qty','Rate','Amount']],body,styles:{fontSize:7.3,cellPadding:2},headStyles:{fillColor:[29,43,58]},columnStyles:{2:{cellWidth:54}}});
   y=doc.lastAutoTable.finalY+9;const add=(title,value)=>{if(!value)return;const lines=doc.splitTextToSize(title+': '+String(value).replace(/\n/g,'; '),180);if(y+lines.length*4.6>270){doc.addPage();y=18}doc.text(lines,14,y);y+=Math.max(6,lines.length*4.6+2)};
   add('Subtotal',nums(totals())+' '+m.docCurrency);add('Discount',nums(m.docDiscount)+' '+m.docCurrency);doc.setFont('helvetica','bold');add('NET AMOUNT',nums(net())+' '+m.docCurrency);doc.setFont('helvetica','normal');
   add('Amount in words',m.docWords);add('Terms and conditions',m.docTerms);add('Bank instructions',m.docBank);add('Footer',m.docFooter);
   if(pdfBlobUrl)URL.revokeObjectURL(pdfBlobUrl);pdfBlobUrl=URL.createObjectURL(doc.output('blob'));
   el('docOpenPDF').href=pdfBlobUrl;el('docDownloadPDF').href=pdfBlobUrl;el('docDownloadPDF').download=(m.docNumber||m.docTitle||'GP-document').replace(/[^A-Za-z0-9_-]+/g,'-')+'.pdf';el('docReady').hidden=false;
   if(!/iPad|iPhone|iPod/.test(navigator.userAgent))doc.save(el('docDownloadPDF').download);
  }catch(e){alert('PDF export: '+e.message)}finally{el('docPDF').disabled=false}
 };
 drawLines();preview();
}
