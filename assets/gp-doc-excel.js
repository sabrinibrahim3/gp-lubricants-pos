// GP Document Center: robust Excel/CSV table detection and import.
// Pure functions exported so they can be tested without a browser.
export const fields=['description','qty','price','hs','unit','brand','origin'];
const aliases={
 description:[/^description$/, /^product$/, /^products?name$/, /^productdescription$/, /^item$/, /^itemname$/, /^itemdescription$/, /^goods$/, /^commodity$/, /^grade$/, /^particulars$/, /^details$/, /^productgrade$/, /^descriptionofgoods$/],
 qty:[/^qty$/, /^quantity$/, /^quantities$/, /^qnty$/, /^qtty$/, /^orderqty$/, /^orderquantity$/, /^units?ordered$/, /^noofcartons$/, /^cartons$/, /^pieces$/, /^packs?$/, /^numberofunits$/],
 price:[/^rate$/, /^unitprice$/, /^price$/, /^priceperunit$/, /^unitrate$/, /^sellingprice$/, /^priceusd$/, /^unitcost$/, /^rateusd$/, /^priceetb$/],
 hs:[/^hs$/, /^hscode$/, /^hscodes$/, /^harmonizedcode$/, /^tariff$/, /^tariffcode$/],
 unit:[/^unit$/, /^uom$/, /^unitofmeasure$/, /^packingunit$/, /^package$/, /^packaging$/, /^pack$/, /^size$/, /^measurementunit$/],
 brand:[/^brand$/, /^make$/, /^manufacturer$/, /^brandname$/],
 origin:[/^origin$/, /^country$/, /^countryoforigin$/, /^madein$/]
};
const clean=x=>String(x??'').toLowerCase().replace(/[\u00a0\s\W_]+/g,'');
export function detectColumns(header){
 const found={};
 for(let i=0;i<header.length;i++){
  const value=clean(header[i]);if(!value)continue;
  for(const f of fields)if(found[f]===undefined&&aliases[f].some(re=>re.test(value))){found[f]=i;break}
 }
 return found;
}
const numeric=x=>{
 if(typeof x==='number')return Number.isFinite(x)?x:NaN;
 let t=String(x??'').trim();if(!t)return NaN;
 t=t.replace(/[,\s\u00a0]/g,'').replace(/^(USD|ETB|AED|EUR)/i,'').replace(/(USD|ETB|AED|EUR)$/i,'');
 return /^[-+]?\d+(\.\d+)?$/.test(t)?Number(t):NaN
};
export function findExcelHeader(matrix){
 let result={score:-1,row:0,columns:{}};
 for(let row=0;row<Math.min(35,matrix.length);row++){
  const columns=detectColumns(matrix[row]||[]);
  const score=Object.keys(columns).length+('description'in columns?4:0)+('qty'in columns?4:0);
  if(score>result.score)result={score,row,columns};
 }
 return result;
}
export function parseExcelMatrix(matrix,headerRow,columns){
 if(columns.description===undefined||columns.qty===undefined)throw Error('Map Description and Quantity columns to continue.');
 const items=[],warnings=[];let ignored=0;
 for(let i=headerRow+1;i<matrix.length;i++){
  const row=matrix[i]||[];
  const value=k=>columns[k]===undefined?'':row[columns[k]];
  const description=String(value('description')??'').trim();
  const qty=numeric(value('qty'));
  if(!description||/^(total|subtotal|net\s*amount|discount|amount\s*in\s*words|grand\s*total)\b/i.test(description)){ignored++;continue}
  if(!Number.isFinite(qty)||qty<=0){ignored++;warnings.push('Row '+(i+1)+' skipped: quantity invalid for '+description.slice(0,45));continue}
  const rawPrice=value('price'),price=rawPrice===''||rawPrice===undefined?0:numeric(rawPrice);
  if(!Number.isFinite(price)||price<0){ignored++;warnings.push('Row '+(i+1)+' skipped: price invalid for '+description.slice(0,45));continue}
  const str=(k,d='')=>String(value(k)??'').trim()||d;
  items.push({description,qty,price,hs:str('hs','27101960'),unit:str('unit','CTN'),brand:str('brand','GP'),origin:str('origin','UAE')});
  if(items.length>1500)throw Error('The file contains over 1,500 items. Split it into smaller documents.');
 }
 return {items,ignored,warnings};
}
export function inspectWorkbook(book,XLSX){
 const candidates=[];
 for(const sheetName of book.SheetNames){
  const matrix=XLSX.utils.sheet_to_json(book.Sheets[sheetName],{header:1,defval:'',blankrows:false,raw:true});
  const detected=findExcelHeader(matrix);
  candidates.push({sheetName,matrix,...detected,valid:detected.columns.description!==undefined&&detected.columns.qty!==undefined});
 }
 return candidates.sort((a,b)=>Number(b.valid)-Number(a.valid)||b.score-a.score);
}
