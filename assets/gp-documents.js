// GP POS: clean three-company document builder. No sales, cash or inventory postings.
export function showDocumentBuilder(root,{db,onBack,logoUrl}){
 const companies={semira:{name:'Semira Umer Importer',short:'Semira Umer (GP)'},nova:{name:'NOVA Energy Services PLC',short:'NOVA'},bahr:{name:'Bahr Al Ahmar General Trading L.L.C.',short:'Bahr Al Ahmar'}};
 const q=id=>root.querySelector('#'+id),esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;','\'':'&#39;'}[c]));
 const fmt=n=>Number(n||0).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
 const initial=()=>({company:'semira',kind:'PROFORMA INVOICE',customer:'',address:'',phone:'',ship:'',date:new Date().toISOString().slice(0,10),valid:'',currency:'USD',terms:'Partial shipment: Not Allowed\nDelivery Terms: FOB\nPort of Loading:\nPort of Discharge:',bank:'',useBank:false,stamp:false,note:'Thank you for your order.',discount:0,lines:[{description:'',hs:'27101960',unit:'CTN',origin:'UAE',brand:'GP',qty:1,price:0}]});
 let doc=initial(),branding={},banks=[],terms=[],nativePreview={},activeRender=0,sourceType='manual',issued=null;
 const CSS=String.raw`
 .dc{max-width:1350px;margin:auto;color:#203043;font:14px/1.45 system-ui,sans-serif}
 .dc *{box-sizing:border-box}
 .dc button,.dc input,.dc select,.dc textarea{font:inherit}
 .dc button{border:1px solid #c6d1de;border-radius:9px;padding:10px 13px;background:#fff;color:#1b3044;cursor:pointer;font-weight:650}
 .dc button.primary{background:#1d2d40;color:#fff;border-color:#1d2d40}
 .dc button:disabled{opacity:.55;cursor:wait}
 .dc .head{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin:0 0 14px}
 .dc h2{margin:0;font-size:21px}.dc h3{margin:0 0 12px;font-size:16px}
 .dc .choices{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-bottom:16px}
 .dc .company{min-height:72px;display:flex;align-items:center;justify-content:center;font-size:15px;border:2px solid #d8e1e9;background:#fff}
 .dc .company.active{border-color:#d7a22d;background:#fff8e7;color:#182e40}
 .dc .layout{display:grid;grid-template-columns:minmax(290px,360px) minmax(0,1fr);gap:15px;align-items:start}
 .dc .panel{background:#fff;border:1px solid #d9e1e9;border-radius:12px;padding:15px;min-width:0}
 .dc label{display:block;font-size:12px;font-weight:700;color:#495d70;margin:10px 0 4px}
 .dc input:not([type=checkbox]):not([type=file]),.dc select,.dc textarea{display:block;width:100%;min-width:0;border:1px solid #c1cfdb;border-radius:7px;padding:9px;background:#fff;color:#24364a}
 .dc textarea{resize:vertical;min-height:70px}
 .dc .split{display:grid;grid-template-columns:1fr 1fr;gap:9px}
 .dc .subtle{font-size:12px;color:#657789}
 .dc .actions{display:flex;gap:8px;flex-wrap:wrap;margin:12px 0}
 .dc .actions button{flex:1;min-width:110px}
 .dc .row-actions{display:flex;gap:8px;margin:10px 0;flex-wrap:wrap}
 .dc .row-actions button{flex:1}
 .dc .check{display:flex;align-items:center;gap:9px;margin:12px 0;cursor:pointer;font-weight:650}
 .dc .check input{appearance:auto;width:18px;height:18px;margin:0;flex:0 0 18px}
 .dc details{border:1px solid #dce5ef;border-radius:9px;margin:10px 0;padding:10px}
 .dc details summary{cursor:pointer;font-weight:700}
 .dc .inline{display:flex;gap:7px;align-items:center;margin:8px 0}
 .dc .inline>*{min-width:0}
 .dc .inline button{flex:0 0 auto}
 .dc #msg{border-radius:8px;background:#f1f5f9;padding:10px;font-size:13px;margin-top:10px;white-space:pre-wrap}
 .dc #fileExcel[hidden],.dc #excelPanel[hidden]{display:none!important}
 .dc .excelPanel{border:1px solid #d4dce6;background:#f8fafc;border-radius:9px;padding:12px;margin:12px 0}
 .dc .excelPanelHeading{display:flex;align-items:center;justify-content:space-between}
 .dc .excelPanelHeading button{padding:4px 8px;font-size:12px}
 .dc .excelMap{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
 .dc .excelMap label{display:block;margin:3px 0}
 .dc .excelMap select{width:100%}
 .dc .line-edit{border:1px solid #d9e2eb;border-radius:9px;padding:9px;margin:8px 0}
 .dc .line-edit .f{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px}
 .dc .line-edit label{margin:5px 0 2px}
 .dc .line-edit button{margin-top:8px}
 .dc .previewPanel{overflow:hidden;position:sticky;top:12px}
 .dc .previewPanel .note{font-weight:650;margin:0 0 10px}
 .dc #paperViewport{overflow:auto;max-width:100%;background:#e5eaf0;border-radius:7px;padding:8px}
 .dc #paperStack{width:794px;transform-origin:top left}
 .dc .sheet{position:relative;width:794px;height:1123px;padding:185px 45px 100px;background:#fff;color:#202b38;overflow:hidden;font:12px/1.35 Arial,sans-serif;margin-bottom:12px}
 .dc .sheet .stationery{position:absolute;inset:0;width:100%;height:100%;object-fit:fill;z-index:0}
 .dc .sheet .header-only{position:absolute;top:22px;left:35px;right:35px;width:calc(100% - 70px);height:105px;object-fit:contain;z-index:0}
 .dc .sheet .content{position:relative;z-index:1}
 .dc .sheet h2{text-align:center;font-size:17px;margin:0 0 20px;font-weight:800}
 .dc .sheet .meta{width:100%;border-collapse:collapse;margin-bottom:14px}
 .dc .sheet table{border-collapse:collapse;width:100%;table-layout:fixed}
 .dc .sheet td,.dc .sheet th{border:1px solid #b9c3cf;padding:5px 4px;vertical-align:top;word-break:break-word}
 .dc .sheet th{background:#f3f5f8;font-size:11px}
 .dc .sheet td.num{text-align:right;white-space:nowrap}
 .dc .sheet .totals td{padding:7px}
 .dc .sheet .bottom{position:absolute;left:45px;right:45px;bottom:108px;z-index:1}
 .dc .sheet .termsbox{border:1px solid #a7b2be;padding:10px;display:grid;grid-template-columns:1fr 1fr;gap:12px;min-height:92px}
 .dc .sheet .termsbox.only{grid-template-columns:1fr}
 .dc .sheet .termsbox>div{white-space:pre-wrap;overflow-wrap:anywhere}
 .dc .sheet .sigarea{display:flex;align-items:end;justify-content:space-between;margin-top:19px;min-height:72px}
 .dc .sheet .sigarea img{max-height:77px;max-width:150px;object-fit:contain}
 .dc .sheet [contenteditable=true]{outline:none;cursor:text;white-space:pre-wrap;min-width:15px;display:inline-block}
 .dc .sheet [contenteditable=true]:focus{box-shadow:0 0 0 2px #d6a332;background:#fff8e7}
 .dc .sheet .totals{margin-top:0}
 .dc .editHint{font-size:12px;color:#718096;margin-bottom:8px}
 @media(max-width:900px){.dc .layout{grid-template-columns:1fr}.dc .previewPanel{position:static}.dc .choices{grid-template-columns:1fr 1fr 1fr}.dc .panel{padding:12px}}
 @media(max-width:580px){.dc .choices{grid-template-columns:1fr}.dc .split{grid-template-columns:1fr}.dc .actions button{min-width:90px}}
 `;
 const proformaStyle=document.createElement('style');proformaStyle.textContent="\n/* Use the supplied classic proforma's crisp ruled table, not app-style grey cards. */\n.dc .sheet{font-family:Arial,Helvetica,sans-serif!important;color:#131b27!important;padding-top:178px!important}\n.dc .sheet h2{font-size:16px!important;font-weight:800!important;letter-spacing:.1px!important;margin-bottom:17px!important}\n.dc .sheet .meta{margin-bottom:12px!important}\n.dc .sheet td,.dc .sheet th{border:1px solid #424a53!important;padding:4px 5px!important;line-height:1.25!important;vertical-align:middle!important;font-size:11.5px!important;background:transparent!important}\n.dc .sheet th{text-align:left!important;font-weight:700!important}\n.dc .sheet table:not(.meta):not(.totals) th{text-align:center!important}\n.dc .sheet table:not(.meta):not(.totals) td{padding:5px 4px!important}\n.dc .sheet td.num{text-align:right!important;font-variant-numeric:tabular-nums!important}\n.dc .sheet .totals{margin-top:-1px!important}\n.dc .sheet .totals td:first-child{font-weight:600!important}\n.dc .sheet .totals tr:nth-last-child(2) td{font-weight:750!important}\n.dc .sheet .bottom{bottom:85px!important}\n.dc .sheet .termsbox{padding:0!important;gap:0!important;border:1px solid #424a53!important;min-height:125px!important}\n.dc .sheet .termsbox>div{padding:9px 10px!important;line-height:1.32!important;font-size:11.2px!important}\n.dc .sheet .termsbox>div+div{border-left:1px solid #424a53!important}\n.dc .sheet .sigarea{margin-top:12px!important}\n.dc #fileExcel{display:none!important}\n";root.appendChild(proformaStyle);
 const style=document.createElement('style');style.textContent=CSS+".dc #setupBar[hidden]{display:none!important}.dc #companySettings .setup-actions{display:flex;flex-wrap:wrap;align-items:center;gap:8px}.dc #companySettings .settings-file{border:1px solid #e0e7ef;background:#f8fafc;border-radius:9px;padding:8px}"+"\n .dc .setup{background:#fff;border:1px solid #d7e1e9;padding:12px 16px;border-radius:11px;margin:0 0 14px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px}\n .dc .setup.is-missing{border-color:#d7a22d;background:#fffaf0}\n .dc .setup p{margin:5px 0 0;color:#596b79;font-size:12px}\n .dc .setup-actions{display:flex;gap:9px;align-items:center;flex-wrap:wrap}\n .dc .setup input[type=file]{max-width:260px}\n .dc .company.ready::after{content:' ✓';color:#1f7a48}\n .dc .pending-head{position:absolute;top:24px;left:45px;right:45px;z-index:1;background:#fff8e6;border:1px dashed #c4a25d;text-align:center;color:#6b5630;padding:12px;font-size:13px}\n @media(max-width:680px){.dc .setup-actions{width:100%}.dc .setup-actions button{width:100%}}\n";root.appendChild(style);
 const markup=`
 <div class="dc">
  <div class="head"><button id="back" type="button">← Admin Home</button><h2>Generate Document</h2><span class="subtle">Choose a company. Edit the ready-made document. Export.</span></div>
  <div class="choices">
   <button type="button" class="company" data-company="semira">Semira Umer (GP)</button>
   <button type="button" class="company" data-company="nova">NOVA Energy Services</button>
   <button type="button" class="company" data-company="bahr">Bahr Al Ahmar</button>
  </div>
  <div class="setup" id="setupBar">
    <div><b id="setupTitle">Company letterhead</b><p id="letterheadStatus">Choose a company to upload its official letterhead once.</p></div>
    <div class="setup-actions"><input id="quickHeadFile" type="file" accept=".pdf,.png,.jpg,.jpeg,.webp,application/pdf,image/png,image/jpeg,image/webp"><button type="button" id="quickHeadSave" class="primary">Save letterhead</button></div>
  </div>
  <div class="layout">
   <section class="panel">
    <h3>Document details</h3>
    <div class="split"><div><label>Document type</label><select id="kind"><option>PROFORMA INVOICE</option><option>COMMERCIAL INVOICE</option><option>PERMIT SUPPORTING DRAFT</option><option>OTHER DOCUMENT</option></select></div>
    <div><label>Currency</label><select id="currency"><option>USD</option><option>ETB</option><option>AED</option><option>EUR</option></select></div></div>
    <label>Customer</label><input id="customer" placeholder="Customer name">
    <label>Ship to</label><input id="ship" placeholder="Destination">
    <div class="split"><div><label>Date</label><input id="date" type="date"></div><div><label>Valid until</label><input id="valid" type="date"></div></div>
    <div class="row-actions"><button type="button" id="importExcel" class="primary">Import Excel items</button><button type="button" id="manualItem">+ Enter items manually</button><input id="fileExcel" type="file" accept=".xlsx,.xls,.csv" hidden></div>
    <section id="excelPanel" class="excelPanel" hidden>
      <div class="excelPanelHeading"><b>Excel item import</b><button type="button" id="closeExcel">Close</button></div>
      <label>Worksheet</label><select id="excelSheet"></select>
      <label>Column headings are on row</label><input type="number" min="1" max="100" id="excelHeaderRow">
      <div id="excelMap" class="excelMap"></div>
      <div class="row-actions"><button type="button" id="applyExcel" class="primary">Import selected items</button></div>
      <p class="subtle" id="excelStatus" role="status"></p>
    </section>
    <details id="manualEditor"><summary>Manual item fields (optional)</summary><div id="lineEditor"></div></details>
    <label>Saved terms and conditions</label><select id="termsSelect"><option value="">Default terms</option></select>
    <details id="termsEditor"><summary>Edit / save terms for future</summary><textarea id="terms" rows="4"></textarea><div class="inline"><input id="termsName" placeholder="Preset name"><button type="button" id="saveTerms">Save terms</button></div></details>
    <label>Bank details</label><select id="bankSelect"><option value="">Do not include bank details</option></select>
    <details id="bankEditor"><summary>Add / edit bank details for future</summary><textarea id="bank" placeholder="Verified beneficiary, account, IBAN, Swift"></textarea><div class="inline"><input id="bankName" placeholder="Bank account label"><button type="button" id="saveBank">Save bank</button></div></details>
    <label class="check"><input type="checkbox" id="stamp"> Include saved company stamp</label><span id="stampInfo" class="subtle"></span>
    <details><summary>Other details (optional)</summary><label>Customer address</label><textarea id="address"></textarea><label>Customer phone</label><input id="phone"><label>Footer note</label><input id="note"><label>Discount</label><input id="discount" type="number" min="0" step=".01"></details>
    <div id="msg" role="status"></div>
    <details id="companySettings"><summary>Company settings — replace letterhead or approved stamp</summary>
      <div class="settings-file"><label>Replace company letterhead (A4 PDF or high-resolution image)</label><div id="settingsUploadAnchor"></div></div>
      <label>Approved company stamp (PNG/WebP)</label><input id="stampFile" type="file" accept="image/png,image/webp,image/jpeg"><button type="button" id="saveStamp">Save company stamp</button>
      <p class="subtle">Changes apply only to the selected company. Do not use another company's letterhead or seal.</p>
    </details>
    <button id="oldDocs" type="button">Open previous saved documents</button>
   </section>
   <section class="panel previewPanel">
    <div class="note" id="previewTitle">Semira Umer — live A4 preview</div>
    <p class="editHint">Click customer details, item descriptions, quantities or prices directly on the page to edit.</p>
    <div id="paperViewport"><div id="paperStack"></div></div>
    <div class="actions"><button type="button" id="saveDraft">Save Draft</button><button class="primary" type="button" id="savePDF">Save PDF</button><button type="button" id="printPDF">Print</button><button type="button" id="saveWord">Export Word</button></div>
   </section>
  </div>
 </div>`;
 root.insertAdjacentHTML('beforeend',markup);
 q('settingsUploadAnchor').append(q('setupBar').querySelector('.setup-actions'));
 q('setupBar').querySelector('#letterheadStatus').textContent='Choose a company to view its official letterhead.';
 function msg(t){q('msg').textContent=t}
 function state(){
  for(const name of ['customer','ship','address','phone','note','date','valid','currency','kind'])doc[name]=q(name).value;
  doc.discount=Math.max(0,Number(q('discount').value)||0);
  doc.stamp=q('stamp').checked;
 }
 function fill(){for(const name of ['customer','ship','address','phone','note','date','valid','currency','kind'])q(name).value=doc[name]||'';q('discount').value=doc.discount;q('stamp').checked=doc.stamp}
 function sum(){return doc.lines.reduce((a,r)=>a+(Number(r.qty)||0)*(Number(r.price)||0),0)}
 function net(){return Math.max(0,sum()-(Number(doc.discount)||0))}
 function xml(t){return String(t??'').replace(/[<>&"']/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&apos;'}[c]))}
 function cardinal(n){const ones=['zero','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve','thirteen','fourteen','fifteen','sixteen','seventeen','eighteen','nineteen'];const tens=['','','twenty','thirty','forty','fifty','sixty','seventy','eighty','ninety'];if(n<20)return ones[n];if(n<100)return tens[Math.floor(n/10)]+(n%10?'-'+ones[n%10]:'');if(n<1000)return ones[Math.floor(n/100)]+' hundred'+(n%100?' '+cardinal(n%100):'');for(const [v,w] of [[1e9,'billion'],[1e6,'million'],[1000,'thousand']])if(n>=v)return cardinal(Math.floor(n/v))+' '+w+(n%v?' '+cardinal(n%v):'');return 'zero'}
 function inWords(){const cents=Math.round(net()*100),whole=Math.floor(cents/100),part=cents%100;const names={USD:['US dollars','cents'],ETB:['Ethiopian birr','cents'],AED:['UAE dirhams','fils'],EUR:['euros','cents']}[doc.currency]||['units','cents'];return (cardinal(whole)+' '+names[0]+(part?' and '+cardinal(part)+' '+names[1]:' only')).replace(/^./,s=>s.toUpperCase())}
 const renderEdit=(v,field,row)=>'<span contenteditable="true" spellcheck="false" data-field="'+field+'" '+(row===undefined?'':'data-row="'+row+'"')+'>'+esc(v??'')+'</span>';
 function brandImg(){const b=branding[doc.company]||{};return nativePreview[doc.company]||b.header_image||''}
 function render(){
  const configured=Boolean(branding[doc.company]?.letterhead_pdf||branding[doc.company]?.header_image);
  q('setupTitle').textContent=companies[doc.company].name+' — Official letterhead';
  q('letterheadStatus').textContent=configured?'Letterhead installed. You can replace it using this upload control.':'No official letterhead installed yet. Upload its full-page A4 PDF or high-resolution image to activate PDF, Print and Word.';
  q('setupBar').hidden=configured;
  q('setupBar').classList.toggle('is-missing',!configured);
  for(const id of ['savePDF','printPDF','saveWord'])q(id).disabled=!configured;
  root.querySelectorAll('[data-company]').forEach(b=>{const key=b.dataset.company;const ready=Boolean(branding[key]?.letterhead_pdf||branding[key]?.header_image);b.setAttribute('aria-label',companies[key].name+(ready?', letterhead ready':', letterhead missing'));b.classList.toggle('ready',ready)});
  q('previewTitle').textContent=companies[doc.company].name+' — live A4 preview';
  root.querySelectorAll('[data-company]').forEach(b=>b.classList.toggle('active',b.dataset.company===doc.company));
  const b=branding[doc.company]||{};
  q('stamp').disabled=!b.stamp_image;q('stampInfo').textContent=b.stamp_image?'Saved stamp available. Tick to include it.':'No stamp saved for this company (optional).';
  const header=brandImg(),full=Boolean(header),pageList=[];
  const chunks=[];for(let i=0;i<doc.lines.length;i+=10)chunks.push(doc.lines.slice(i,i+10));if(!chunks.length)chunks.push([]);
  chunks.forEach((chunk,p)=>{
   const rows=chunk.map((r,index)=>{const i=p*10+index;return '<tr><td>'+renderEdit(r.hs,'hs',i)+'</td><td>'+renderEdit(r.description,'description',i)+'</td><td>'+renderEdit(r.unit,'unit',i)+'</td><td>'+renderEdit(r.brand,'brand',i)+'</td><td>'+renderEdit(r.origin,'origin',i)+'</td><td class="num">'+renderEdit(r.qty,'qty',i)+'</td><td class="num">'+renderEdit(r.price,'price',i)+'</td><td class="num">'+fmt((+r.qty||0)*(+r.price||0))+'</td></tr>'}).join('');
   const last=p===chunks.length-1;
   const background=header?'<img class="'+(full?'stationery':'header-only')+'" src="'+esc(header)+'">':'<div class="pending-head">Official letterhead not uploaded — '+esc(companies[doc.company].name)+'</div>';
   const parts=['<div class="sheet" data-page="'+p+'">'+background+'<div class="content"><h2>'+esc(doc.kind)+(chunks.length>1?' (Page '+(p+1)+')':'')+'</h2>'];
   if(p===0)parts.push('<table class="meta"><colgroup><col style="width:12%"><col style="width:21%"><col style="width:12%"><col style="width:21%"><col style="width:12%"><col style="width:22%"></colgroup><tr><th>Customer</th><td>'+renderEdit(doc.customer,'customer')+'</td><th>Ship To</th><td>'+renderEdit(doc.ship,'ship')+'</td><th>P.I. No.</th><td>'+esc(issued?.document_no||'—')+'</td></tr><tr><th>Address</th><td>'+renderEdit(doc.address,'address')+'</td><th>Phone</th><td>'+renderEdit(doc.phone,'phone')+'</td><th>Date</th><td>'+renderEdit(doc.date,'date')+'</td></tr><tr><th>Customer Ref.</th><td>&nbsp;</td><th>Delivery</th><td>'+renderEdit(doc.ship,'ship')+'</td><th>Valid Until</th><td>'+esc(doc.valid||'—')+'</td></tr></table>');
   parts.push('<table><colgroup><col style="width:11%"><col style="width:29%"><col style="width:8%"><col style="width:8%"><col style="width:8%"><col style="width:9%"><col style="width:12%"><col style="width:15%"></colgroup><tr><th>HS Code</th><th>Description</th><th>Unit</th><th>Brand</th><th>Origin</th><th>Qty</th><th>Rate</th><th>Amount '+esc(doc.currency)+'</th></tr>'+rows+'</table>');
   if(last)parts.push('<table class="totals"><tr><td>Subtotal</td><td class="num">'+fmt(sum())+' '+esc(doc.currency)+'</td></tr><tr><td>Discount</td><td class="num">'+fmt(doc.discount)+'</td></tr><tr><td><b>Net amount</b></td><td class="num"><b>'+fmt(net())+' '+esc(doc.currency)+'</b></td></tr><tr><td>Amount in words</td><td>'+esc(inWords())+'</td></tr></table>');
   parts.push('</div>');
   if(last)parts.push('<div class="bottom"><div class="termsbox'+(!doc.useBank?' only':'')+'"><div><b>Terms &amp; conditions</b>\n'+esc(doc.terms||'').replace(/\n/g,'<br>')+'</div>'+(doc.useBank?'<div><b>Bank details</b><br>'+esc(doc.bank||'').replace(/\n/g,'<br>')+'</div>':'')+'</div><div class="sigarea"><span>'+renderEdit(doc.note,'note')+'</span><div style="text-align:center">'+(doc.stamp&&b.stamp_image?'<img alt="Company stamp" src="'+b.stamp_image+'">':'')+'<p>For '+esc(companies[doc.company].name)+'</p></div></div></div>');
   pageList.push(parts.join('')+'</div>');
  });
  q('paperStack').innerHTML=pageList.join('');
  setTimeout(fit,0);
 }
 function fit(){const viewport=q('paperViewport'),stack=q('paperStack');if(!viewport?.isConnected)return;const w=Math.max(250,viewport.clientWidth-16),scale=Math.min(1,w/794);stack.style.transform='scale('+scale+')';stack.parentElement.style.minHeight=Math.ceil(stack.scrollHeight*scale)+16+'px';stack.parentElement.style.maxHeight='80vh';}
 const ro=typeof ResizeObserver==='function'?new ResizeObserver(fit):null;if(ro)ro.observe(q('paperViewport'));else window.addEventListener('resize',fit);
 function refreshLines(){q('lineEditor').innerHTML=doc.lines.map((r,i)=>'<div class="line-edit"><label>Item '+(i+1)+'</label><input data-i="'+i+'" data-k="description" placeholder="Description" value="'+esc(r.description)+'"><div class="f">'+[['qty','Qty'],['price','Price'],['unit','Unit'],['brand','Brand'],['hs','HS Code'],['origin','Origin']].map(([k,l])=>'<div><label>'+l+'</label><input data-i="'+i+'" data-k="'+k+'" value="'+esc(r[k])+'"></div>').join('')+'</div><button type="button" data-remove="'+i+'">Remove</button></div>').join('');q('lineEditor').querySelectorAll('[data-i]').forEach(e=>e.oninput=()=>{const i=+e.dataset.i,k=e.dataset.k;doc.lines[i][k]=k==='qty'||k==='price'?Number(e.value)||0:e.value;render()});q('lineEditor').querySelectorAll('[data-remove]').forEach(e=>e.onclick=()=>{doc.lines.splice(+e.dataset.remove,1);refreshLines();render()})}
 function bankErrors(){const other=Object.keys(companies).filter(c=>c!==doc.company).map(c=>companies[c].name.toLowerCase());const names={nova:['bahr al ahmar','semira umer'],semira:['bahr al ahmar','nova energy'],bahr:['semira umer','nova energy']}[doc.company];if(doc.useBank&&names.some(x=>doc.bank.toLowerCase().includes(x)))throw Error('Bank details belong to another company. Select a bank for '+companies[doc.company].name)}
 async function rpc(name,args){const {data,error}=await db.rpc(name,args);if(error)throw error;return data}
 async function loadLibraries(){const company=doc.company;const [bs,ts]=await Promise.all([rpc('pos_doc_bank_preset_list',{p_company:company}),rpc('pos_doc_term_presets',{p_action:'list',p_company:company})]);if(company!==doc.company)return;banks=bs||[];terms=ts||[];q('bankSelect').innerHTML='<option value="">Do not include bank details</option>'+banks.map(b=>'<option value="'+esc(b.id)+'">'+esc(b.preset_name)+'</option>').join('');q('termsSelect').innerHTML='<option value="">Default terms</option>'+terms.map(t=>'<option value="'+esc(t.id)+'">'+esc(t.preset_name)+'</option>').join('');const match=banks.find(b=>b.details===doc.bank);if(match){q('bankSelect').value=match.id;q('bankName').value=match.preset_name}else q('bankSelect').value='';q('bank').value=doc.bank;q('terms').value=doc.terms;const term=terms.find(t=>t.details===doc.terms);q('termsSelect').value=term?.id||'';msg(banks.length+' saved bank account(s), '+terms.length+' saved term(s) for '+companies[company].name)}
 async function refreshBrand(){const {data,error}=await db.from('pos_document_branding').select('*');if(error)throw error;for(const x of data||[])branding[x.issuer_company]=x;const dup=branding.nova?.letterhead_pdf&&branding.nova.letterhead_pdf===branding.semira?.letterhead_pdf;if(dup)branding.nova.letterhead_pdf=null;await Promise.all(Object.keys(companies).map(c=>previewPdf(c).catch(()=>{})));render();if(dup)msg('Nova had Semira’s PDF stored as its background. Showing Nova’s own letterhead instead; Admin may replace the Nova HD PDF once.')}
 async function previewPdf(company){const pdfData=branding[company]?.letterhead_pdf;if(!pdfData||!window.pdfjsLib)return;const bytes=Uint8Array.from(atob(pdfData.split(',')[1]),c=>c.charCodeAt(0));window.pdfjsLib.GlobalWorkerOptions.workerSrc='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';const pdf=await window.pdfjsLib.getDocument({data:bytes}).promise;try{const page=await pdf.getPage(1),vp0=page.getViewport({scale:1}),vp=page.getViewport({scale:794/vp0.width});const canvas=document.createElement('canvas');canvas.width=Math.round(vp.width);canvas.height=Math.round(vp.height);await page.render({canvasContext:canvas.getContext('2d'),viewport:vp}).promise;nativePreview[company]=canvas.toDataURL('image/png')}finally{await pdf.destroy()}}
 async function setCompany(company){if(!companies[company])return;issued=null;doc=initial();doc.company=company;sourceType='manual';fill();q('lineEditor').innerHTML='';render();msg('Loading '+companies[company].name+' stationery and saved details…');await loadLibraries().catch(e=>msg('Bank/terms list: '+e.message));render()}

 function documentPayload(){
  return {fields:{
   docCompany:doc.company,docType:doc.kind,docTitle:doc.kind,docCustomer:doc.customer,
   docAddress:doc.address,docPhone:doc.phone,docShip:doc.ship,docDate:doc.date,
   docValid:doc.valid,docCurrency:doc.currency,docDiscount:doc.discount,docTerms:doc.terms,
   docBank:doc.useBank?doc.bank:'',docBankOn:doc.useBank,docStampOn:doc.stamp,
   docFooter:doc.note,docSignatory:'For '+companies[doc.company].name,docWords:inWords()
  },items:doc.lines.map(x=>({...x}))};
 }
 async function commitDocument(){
  state();bankErrors();
  if(!doc.customer.trim())throw Error('Enter the customer name before saving or exporting.');
  if(doc.lines.some(x=>!x.description.trim()||!Number.isFinite(Number(x.qty))||Number(x.qty)<=0))throw Error('Complete the product descriptions and positive quantities before issuing.');
  const codes={'PROFORMA INVOICE':'proforma','COMMERCIAL INVOICE':'commercial','PERMIT SUPPORTING DRAFT':'permit','OTHER DOCUMENT':'custom'};
  const payload=documentPayload();
  let result;
  if(!issued)result=await rpc('pos_document_create',{p_type:codes[doc.kind]||'custom',p_payload:payload,p_company:doc.company});
  else result=await rpc('pos_document_save',{p_id:issued.id,p_version:issued.version,p_payload:payload,p_status:'draft'});
  if(!result?.document_no)throw Error('Server did not confirm the saved reference.');
  issued=result;render();return issued.document_no;
 }

 function nameFile(){return issued?.document_no||doc.company+'-'+doc.kind.toLowerCase().replace(/[^a-z0-9]+/g,'-')+'-'+doc.date}

 async function snapshot(sheet,transparent){
  const stack=q('paperStack'),previous=stack.style.transform;
  stack.style.transform='none';
  try{
   await document.fonts.ready;
   await Promise.all(Array.from(sheet.querySelectorAll('img')).map(im=>im.decode().catch(()=>{})));
   return await window.html2canvas(sheet,{
    scale:3,backgroundColor:transparent?null:'#fff',useCORS:true,logging:false,
    onclone:clone=>{
     if(!transparent)return;
     for(const page of clone.querySelectorAll('.sheet'))page.style.background='transparent';
     for(const im of clone.querySelectorAll('.sheet .stationery,.sheet .header-only'))im.style.visibility='hidden';
    }
   });
  }finally{stack.style.transform=previous}
 }

 async function pdfBlob(){state();bankErrors();if(!branding[doc.company]?.letterhead_pdf&&!branding[doc.company]?.header_image)throw Error('Upload the official '+companies[doc.company].name+' letterhead first.');if(!window.PDFLib)throw Error('PDF engine unavailable. Refresh while online.');const output=await window.PDFLib.PDFDocument.create(),native=branding[doc.company]?.letterhead_pdf;
  const nativeDoc=native?await window.PDFLib.PDFDocument.load(Uint8Array.from(atob(native.split(',')[1]),c=>c.charCodeAt(0))):null;
  for(const sheet of q('paperStack').querySelectorAll('.sheet')){
   if(nativeDoc){const [page]=await output.copyPages(nativeDoc,[0]);output.addPage(page);const bg=sheet.querySelector('.stationery,.header-only');if(bg)bg.dataset.native='1';const cv=await snapshot(sheet,true),png=await output.embedPng(cv.toDataURL('image/png'));page.drawImage(png,{x:0,y:0,width:page.getWidth(),height:page.getHeight()});}
   else{const cv=await snapshot(sheet,false),page=output.addPage([595.28,841.89]),png=await output.embedPng(cv.toDataURL('image/png'));page.drawImage(png,{x:0,y:0,width:595.28,height:841.89})}
  }
  output.setTitle(companies[doc.company].name+' - '+doc.kind);
  return new Blob([await output.save()],{type:'application/pdf'});
 }
 function download(blob,filename){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000)}
 function mediaFromData(data){const b64=data.split(',')[1],binary=atob(b64),out=new Uint8Array(binary.length);for(let i=0;i<binary.length;i++)out[i]=binary.charCodeAt(i);return out}
 async function wordBlob(){state();bankErrors();if(!branding[doc.company]?.letterhead_pdf&&!branding[doc.company]?.header_image)throw Error('Upload the official company letterhead before exporting Word.');if(!window.JSZip)throw Error('Word engine unavailable. Reload online.');
  const zip=new window.JSZip(),word=[],rels=[],types=['<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>','<Default Extension="xml" ContentType="application/xml"/>','<Default Extension="png" ContentType="image/png"/>'];
  let count=0;
  const para=(t,bold=false)=>'<w:p><w:r><w:rPr>'+(bold?'<w:b/>':'')+'</w:rPr><w:t xml:space="preserve">'+xml(t)+'</w:t></w:r></w:p>';
  const image=(data,w,h)=>{if(!data)return '';const id='rId'+(++count);zip.file('word/media/picture'+count+'.png',mediaFromData(data));rels.push('<Relationship Id="'+id+'" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/picture'+count+'.png"/>');return '<w:p><w:r><w:drawing><wp:inline xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"><wp:extent cx="'+w+'" cy="'+h+'"/><wp:docPr id="'+count+'" name="Letterhead"/><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="'+count+'" name="Letterhead"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="'+id+'"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="'+w+'" cy="'+h+'"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>'};
  let top=brandImg();if(top){const im=new Image();im.src=top;await im.decode();const cv=document.createElement('canvas');cv.width=im.naturalWidth;cv.height=Math.ceil(im.naturalHeight*(doc.company==='bahr'?.19:.15));cv.getContext('2d').drawImage(im,0,0,cv.width,cv.height,0,0,cv.width,cv.height);top=cv.toDataURL('image/png')}
  word.push(image(top,5300000,1120000),para(doc.kind,true),para('Customer: '+doc.customer),para('Ship to: '+doc.ship),para('Date: '+doc.date),para('Address: '+doc.address+'     Phone: '+doc.phone));
  const cell=x=>'<w:tc><w:tcPr><w:tcW w:w="2400" w:type="dxa"/></w:tcPr>'+para(x)+'</w:tc>';
  word.push('<w:tbl>'+[['HS','Description','Unit','Brand','Origin','Quantity','Price','Amount'],...doc.lines.map(r=>[r.hs,r.description,r.unit,r.brand,r.origin,r.qty,r.price,fmt((+r.qty||0)*(+r.price||0))])].map(row=>'<w:tr>'+row.map(cell).join('')+'</w:tr>').join('')+'</w:tbl>');
  word.push(para('Subtotal: '+fmt(sum())+' '+doc.currency),para('Discount: '+fmt(doc.discount)),para('Net amount: '+fmt(net())+' '+doc.currency,true),para('Amount in words: '+inWords()),para('Terms: '+doc.terms));if(doc.useBank)word.push(para('Bank details: '+doc.bank));word.push(para(doc.note));if(doc.stamp&&branding[doc.company]?.stamp_image){const im=new Image();im.src=branding[doc.company].stamp_image;await im.decode();const cv=document.createElement('canvas');cv.width=im.naturalWidth;cv.height=im.naturalHeight;cv.getContext('2d').drawImage(im,0,0);word.push(image(cv.toDataURL('image/png'),1400000,1400000))}word.push(para('For '+companies[doc.company].name));
  if(doc.company!=='bahr'){
   const backdrop=brandImg();
   if(backdrop){
    const img=new Image();img.src=backdrop;await img.decode();
    const h=Math.max(1,Math.round(img.naturalHeight*.075)),cv=document.createElement('canvas');
    cv.width=img.naturalWidth;cv.height=h;
    cv.getContext('2d').drawImage(img,0,img.naturalHeight-h,img.naturalWidth,h,0,0,cv.width,cv.height);
    word.push(image(cv.toDataURL('image/png'),5300000,430000));
   }
  }

  zip.file('[Content_Types].xml','<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'+types.join('')+'<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document"/></Types>');
  zip.file('_rels/.rels','<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rIdRoot" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');
  zip.file('word/_rels/document.xml.rels','<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+rels.join('')+'</Relationships>');
  zip.file('word/document.xml','<?xml version="1.0"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><w:body>'+word.join('')+'<w:sectPr><w:pgSz w:w="11906" w:h="16838"/></w:sectPr></w:body></w:document>');
  return zip.generateAsync({type:'blob',mimeType:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'});
 }
 async function savePdfLetter(file){if(!file||file.size>900000)throw Error('Use an A4 PDF smaller than 900 KB');const bytes=new Uint8Array(await file.arrayBuffer());if(String.fromCharCode(...bytes.slice(0,5))!=='%PDF-')throw Error('Invalid PDF');const original=await window.PDFLib.PDFDocument.load(bytes);if(original.getPageCount()!==1)throw Error('Letterhead must be one A4 page');const {width,height}=original.getPage(0).getSize();if(Math.abs(width/height-210/297)>.025)throw Error('Letterhead must be portrait A4');let binary='';for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.slice(i,i+8192));await rpc('pos_document_pdf_letterhead_save',{p_company:doc.company,p_pdf:'data:application/pdf;base64,'+btoa(binary)});branding[doc.company].letterhead_pdf='data:application/pdf;base64,'+btoa(binary);branding[doc.company].header_image=null;delete nativePreview[doc.company];await previewPdf(doc.company);render()}

 async function uploadOfficialLetterhead(file){
  if(!file)throw Error('Choose an official A4 letterhead first.');
  if(file.type==='application/pdf'||/\.pdf$/i.test(file.name)){
   await savePdfLetter(file);
  }else{
   if(!/image\/(png|jpeg|webp)/.test(file.type))throw Error('Use a PDF, PNG, JPG or WebP letterhead.');
   if(file.size>480000)throw Error('Image upload is limited to 480 KB. Prefer the original A4 PDF for best printing quality.');
   const url=URL.createObjectURL(file);
   try{
    const im=new Image();im.src=url;await im.decode();
    const ratio=im.naturalWidth/im.naturalHeight;
    if(Math.abs(ratio-210/297)>.08)throw Error('This looks like a cropped header, not a full A4 letterhead. Upload the full page.');
   }finally{URL.revokeObjectURL(url)}
   const content=await new Promise((resolve,reject)=>{const fr=new FileReader();fr.onload=()=>resolve(String(fr.result));fr.onerror=reject;fr.readAsDataURL(file)});
   const b=branding[doc.company]||{};
   const payload={header_image:content,stamp_image:b.stamp_image||'',signature_image:b.signature_image||'',english_name:b.english_name||companies[doc.company].name,english_address:b.english_address||'',arabic_details:b.arabic_details||'',authorized_signatory:b.authorized_signatory||'For '+companies[doc.company].name};
   const saved=await rpc('pos_document_branding_save',{p_company:doc.company,p_branding:payload});
   if(!saved||saved.issuer_company!==doc.company)throw Error('Database did not confirm letterhead save.');
   await rpc('pos_document_pdf_letterhead_save',{p_company:doc.company,p_pdf:null});
   branding[doc.company]={...saved,letterhead_pdf:null};delete nativePreview[doc.company];render();
  }
 }

 async function saveStamp(file){if(!file||file.size>400000)throw Error('Use approved stamp PNG/WebP under 400 KB');const asData=await new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(r.result);r.onerror=rej;r.readAsDataURL(file)});const b=branding[doc.company]||{},payload={header_image:b.header_image||'',stamp_image:asData,signature_image:b.signature_image||'',english_name:b.english_name||companies[doc.company].name,english_address:b.english_address||'',arabic_details:b.arabic_details||'',authorized_signatory:b.authorized_signatory||'For '+companies[doc.company].name};await rpc('pos_document_branding_save',{p_company:doc.company,p_branding:payload});branding[doc.company].stamp_image=asData;render()}
 q('back').onclick=()=>onBack?.();
 root.querySelectorAll('[data-company]').forEach(x=>x.onclick=()=>setCompany(x.dataset.company));
 for(const key of ['customer','address','phone','ship','date','valid','currency','kind','note','discount'])q(key).oninput=()=>{state();render()};
 q('stamp').onchange=()=>{state();render()};
 q('bankSelect').onchange=()=>{const b=banks.find(x=>x.id===q('bankSelect').value);doc.bank=b?.details||'';doc.useBank=Boolean(b);q('bank').value=doc.bank;q('bankName').value=b?.preset_name||'';render()};
 q('termsSelect').onchange=()=>{const t=terms.find(x=>x.id===q('termsSelect').value);if(t)doc.terms=t.details;q('terms').value=doc.terms;render()};
 q('terms').oninput=()=>{doc.terms=q('terms').value;render()};
 q('bank').oninput=()=>{doc.bank=q('bank').value;doc.useBank=Boolean(doc.bank.trim());render()};
 q('saveBank').onclick=async()=>{try{const label=q('bankName').value.trim(),details=q('bank').value.trim();if(!label||!details)throw Error('Enter a bank label and full verified details');await rpc('pos_doc_bank_preset_save',{p_company:doc.company,p_name:label,p_details:details});doc.bank=details;doc.useBank=true;await loadLibraries();render();msg('✓ Bank saved and available for future '+companies[doc.company].name+' documents.')}catch(e){msg('Bank save failed: '+e.message)}};
 q('saveTerms').onclick=async()=>{try{const name=q('termsName').value.trim(),details=q('terms').value.trim();if(!name||!details)throw Error('Enter a preset name and terms');await rpc('pos_doc_term_presets',{p_action:'save',p_company:doc.company,p_name:name,p_details:details});doc.terms=details;await loadLibraries();render();msg('✓ Terms saved for future documents.')}catch(e){msg(e.message)}};

 let excelWorksheets=[],excelColumns={};
 const excelFields=[['description','Description'],['hs','HS Code'],['unit','Unit'],['brand','Brand'],['origin','Origin'],['qty','Quantity'],['price','Rate / Price']];
 function showExcelMapping(candidate){
  if(!candidate)return;
  q('excelHeaderRow').value=candidate.row+1;
  excelColumns={...candidate.columns};
  const header=candidate.matrix[candidate.row]||[];
  const maxCols=Math.min(35,Math.max(header.length,...candidate.matrix.slice(0,20).map(r=>r.length)));
  q('excelMap').innerHTML=excelFields.map(([field,label])=>{
   const opts=['<option value="">— not included —</option>'];
   for(let i=0;i<maxCols;i++){
    const colName=String(header[i]||'Column '+(i+1)).trim();
    opts.push('<option value="'+i+'" '+(excelColumns[field]===i?'selected':'')+'>'+esc(String.fromCharCode(65+Math.floor(i/26)-((i>=26)?1:0)))+esc((i>=26)?String.fromCharCode(65+i%26):'')+' · '+esc(colName)+'</option>');
   }
   return '<div><label for="excel_'+field+'">'+label+'</label><select id="excel_'+field+'" data-excel-field="'+field+'">'+opts.join('')+'</select></div>';
  }).join('');
  q('excelStatus').textContent='Detected row '+(candidate.row+1)+' of "'+candidate.sheetName+'". Check the columns, then import.';
 }
 function chooseExcelCandidate(){
  const candidate=excelWorksheets.find(x=>x.sheetName===q('excelSheet').value);
  if(!candidate)return;
  showExcelMapping(candidate);
 }
 async function ensureExcelReader(){
  if(window.XLSX)return window.XLSX;
  const sources=[
   'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js',
   'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js'
  ];
  for(const src of sources){
   try{
    await new Promise((resolve,reject)=>{
     const script=document.createElement('script');script.src=src;script.async=true;
     script.onload=()=>resolve();script.onerror=()=>reject(new Error('Excel script unavailable'));
     document.head.append(script);
    });
    if(window.XLSX)return window.XLSX;
   }catch(e){}
  }
  throw Error('Excel reader could not load. Check internet access and try again. CSV can be imported after reconnecting.');
 }
 q('importExcel').onclick=()=>q('fileExcel').click();
 q('excelSheet').onchange=chooseExcelCandidate;
 q('excelHeaderRow').onchange=()=>{
  const candidate=excelWorksheets.find(x=>x.sheetName===q('excelSheet').value);
  if(!candidate)return;
  const row=Number(q('excelHeaderRow').value)-1;
  if(!Number.isInteger(row)||row<0||row>=candidate.matrix.length)return;
  const detected=window._gpExcelTools.detectColumns(candidate.matrix[row]||[]);
  showExcelMapping({...candidate,row,columns:detected});
 };
 q('closeExcel').onclick=()=>{q('excelPanel').hidden=true;q('excelStatus').textContent=''};
 async function loadExcelBook(file){
  const XLSX=await ensureExcelReader();
  const tools=await import('./gp-doc-excel.js?v=1');
  window._gpExcelTools=tools;
  const book=XLSX.read(await file.arrayBuffer(),{type:'array',cellDates:false});
  excelWorksheets=tools.inspectWorkbook(book,XLSX);
  if(!excelWorksheets.length)throw Error('No Excel worksheets found.');
  q('excelSheet').innerHTML=excelWorksheets.map(x=>'<option value="'+esc(x.sheetName)+'">'+esc(x.sheetName)+'</option>').join('');
  q('excelSheet').value=excelWorksheets[0].sheetName;
  q('excelPanel').hidden=false;
  showExcelMapping(excelWorksheets[0]);
  // Standard proforma sheets work immediately; unusual layouts expose a column mapper.
  if(excelWorksheets[0].valid&&excelWorksheets[0].score>=10){
   applyMappedExcel();
  }else{
   msg('Excel opened. Check the detected column headings, then select Import selected items.');
  }
 }
 function applyMappedExcel(){
  const candidate=excelWorksheets.find(x=>x.sheetName===q('excelSheet').value);
  if(!candidate)throw Error('Select an Excel worksheet.');
  const row=Number(q('excelHeaderRow').value)-1;
  if(!Number.isInteger(row)||row<0||row>=candidate.matrix.length)throw Error('Choose a valid headings row.');
  const columns={};
  for(const [key] of excelFields){
   const v=q('excel_'+key)?.value;
   if(v!==undefined&&v!=='')columns[key]=Number(v);
  }
  const result=window._gpExcelTools.parseExcelMatrix(candidate.matrix,row,columns);
  if(!result.items.length)throw Error('No valid product rows found. Check Description, Quantity, Rate and the headings row.');
  doc.lines=result.items;
  sourceType='excel';
  q('manualEditor').open=false;
  refreshLines();render();
  q('excelStatus').textContent='Imported '+result.items.length+' items from '+candidate.sheetName+'. Skipped '+result.ignored+' blank/invalid/total rows. '+result.warnings.slice(0,3).join('; ');
  msg('✓ Excel imported: '+result.items.length+' items. All eight columns appear in the live preview. '+(result.ignored?'Skipped '+result.ignored+' non-item rows.':''));
 }
 q('fileExcel').onchange=async()=>{
  const f=q('fileExcel').files?.[0];
  if(!f)return;
  try{await loadExcelBook(f)}
  catch(e){q('excelPanel').hidden=false;q('excelStatus').textContent='Import problem: '+e.message;msg('Excel import failed: '+e.message)}
  finally{q('fileExcel').value=''}
 };
 q('applyExcel').onclick=()=>{try{applyMappedExcel()}catch(e){q('excelStatus').textContent=e.message;msg(e.message)}};
 q('manualItem').onclick=()=>{q('manualEditor').open=true;doc.lines.push({description:'',hs:'27101960',unit:'CTN',origin:'UAE',brand:'GP',qty:1,price:0});refreshLines();render();q('lineEditor').scrollIntoView({behavior:'smooth',block:'nearest'})};
 q('paperStack').addEventListener('focusout',e=>{const el=e.target.closest('[data-field]');if(!el)return;const field=el.dataset.field,text=el.innerText.trim();if(el.dataset.row!==undefined){const row=doc.lines[Number(el.dataset.row)];if(!row)return;if(['qty','price'].includes(field)){const n=Number(text.replace(/,/g,''));if(!Number.isFinite(n)||n<0){msg('Invalid '+field);render();return}row[field]=n}else row[field]=text}else if(['customer','ship','date','address','phone','note'].includes(field)){doc[field]=text;q(field).value=text}refreshLines();render()});
 q('paperStack').addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.closest('[data-field]')){e.preventDefault();e.target.blur()}});
 async function exportAction(button,task){button.disabled=true;try{await task()}catch(e){msg(e.message)}finally{button.disabled=false}}
 q('saveDraft').onclick=()=>exportAction(q('saveDraft'),async()=>{const no=await commitDocument();msg('✓ Draft saved in Supabase as '+no+'.');});
 q('savePDF').onclick=()=>exportAction(q('savePDF'),async()=>{await commitDocument();const blob=await pdfBlob();download(blob,nameFile()+'.pdf');msg('✓ A4 PDF generated.')} );
 q('printPDF').onclick=()=>{const popup=window.open('about:blank','_blank');exportAction(q('printPDF'),async()=>{try{await commitDocument();const blob=await pdfBlob();const url=URL.createObjectURL(blob);if(popup){popup.location.href=url;msg('Print-ready PDF opened. Use the PDF viewer Print control.')}else{download(blob,nameFile()+'.pdf');msg('Popup blocked. PDF downloaded; open it and choose Print.')}}catch(e){popup?.close();throw e}})};
 q('saveWord').onclick=()=>exportAction(q('saveWord'),async()=>{await commitDocument();download(await wordBlob(),nameFile()+'.docx');msg('✓ Editable Word document exported.')} );
 q('quickHeadSave').onclick=()=>exportAction(q('quickHeadSave'),async()=>{
  const company=doc.company,file=q('quickHeadFile').files?.[0];if(!file)throw Error('Choose the original letterhead to upload.');
  if(!confirm('Replace '+companies[company].name+' letterhead with '+file.name+'?'))return;
  await uploadOfficialLetterhead(file);q('quickHeadFile').value='';
  msg('✓ Official letterhead saved for '+companies[company].name+'. Preview and exports are now available.');
 });
 q('saveStamp').onclick=()=>exportAction(q('saveStamp'),async()=>{if(!confirm('Save the approved stamp for '+companies[doc.company].name+'?'))return;await saveStamp(q('stampFile').files?.[0]);msg('✓ Company stamp saved. Tick Include stamp when needed.')});
 q('oldDocs').onclick=async()=>{try{const legacy=await import('./gp-documents-v8-legacy.js?v=archive1');root.innerHTML='';legacy.showDocumentBuilder(root,{db,onBack,logoUrl})}catch(e){msg('Unable to open older drafts: '+e.message)}};
 fill();render();refreshLines();refreshBrand().catch(e=>msg('Unable to load company branding: '+e.message));loadLibraries().catch(e=>msg('Unable to load saved banks and terms: '+e.message));
}
