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
 el('docBack').onclick=props.onBack;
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
 el('docSave').onclick=()=>saveFile(new Blob([JSON.stringify({format:'gp-document-draft-v1',fields:model(),items:rows},null,2)],{type:'application/json'}),'GP-document-'+(model().docNumber||'draft').replace(/[^A-Za-z0-9_-]/g,'-')+'.json');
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
