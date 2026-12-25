import fs from 'node:fs';
import assert from 'node:assert/strict';
// ESM source loaded from a data URL because the Pages repository also publishes
// browser JS modules without requiring package.json "type":"module".
const src=fs.readFileSync('assets/gp-doc-excel.js','utf8');
const x=await import('data:text/javascript;charset=utf-8,'+encodeURIComponent(src));
const matrix=[
 ['GP LUBRICANTS — PROFORMA INVOICE'],
 [],
 ['Customer','Some name','Date','2026-12-25'],
 ['HS Code','Description','Unit','Brand','Origin','QTY','Rate','Amount USD'],
 ['27101960','Engine oil 15w40','CTN','GP','UAE',300,12,3600],
 ['27101960','Gear oil 140','JR','GP','UAE','1,000','14.50','14,500.00'],
 ['', 'TOTAL','','','',1300,'','18,100.00'],
];
let head=x.findExcelHeader(matrix);
assert.equal(head.row,3,'finds real column header after title and customer');
assert.equal(head.columns.description,1);
assert.equal(head.columns.qty,5);
assert.equal(head.columns.price,6);
let parsed=x.parseExcelMatrix(matrix,head.row,head.columns);
assert.equal(parsed.items.length,2);
assert.equal(parsed.items[0].brand,'GP');
assert.equal(parsed.items[1].qty,1000);
assert.equal(parsed.items[1].price,14.5);
assert.equal(parsed.ignored,1,'ignores TOTAL row');
const unusual=[
 ['Product Name','Quantity','Unit Price','Country of Origin','UOM'],
 ['15W40 25L',12,'4,500','Ethiopia','PAIL'],
 ['SAE140 25L',5,3200,'UAE','PAIL']
];
head=x.findExcelHeader(unusual);
assert.equal(head.columns.description,0);
assert.equal(head.columns.qty,1);
assert.equal(head.columns.price,2);
assert.equal(head.columns.origin,3);
assert.equal(head.columns.unit,4);
parsed=x.parseExcelMatrix(unusual,head.row,head.columns);
assert.equal(parsed.items.length,2);
assert.equal(parsed.items[0].price,4500);
assert.equal(parsed.items[1].qty,5);
const book={SheetNames:['Cover','Items'],Sheets:{Cover:{type:'cover'},Items:{type:'items'}}};
const XLSX={utils:{sheet_to_json:(sheet)=>sheet.type==='items'?matrix:[['Welcome']] }};
const rank=x.inspectWorkbook(book,XLSX);
assert.equal(rank[0].sheetName,'Items','finds item sheet rather than first cover page');
assert.throws(()=>x.parseExcelMatrix(matrix,3,{description:1}),/Map Description and Quantity/);
assert.ok(x.detectColumns(['HS Code','Description','Unit','Brand','Origin','QTY','Rate']).brand===3);
console.log('PASS: Excel parser detects title rows, alternate headers, correct sheet, large quantities, original 8 fields and total rows');
