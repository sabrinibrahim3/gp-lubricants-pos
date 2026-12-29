export const demo = Object.freeze({
 products:[
 {id:1,grade:'15W40',pack:'4×4L carton',unit:'ctn',price:9600,per:4,stock:{'Shop 1':32,'Shop 2':8,'Warehouse 1':300,'Warehouse 2':120,'Warehouse 3':65}},
 {id:2,grade:'15W40',pack:'25L pail',unit:'pail',price:14500,per:1,stock:{'Shop 1':12,'Shop 2':18,'Warehouse 1':260,'Warehouse 2':90,'Warehouse 3':40}},
 {id:3,grade:'SAE140',pack:'25L pail',unit:'pail',price:14000,per:1,stock:{'Shop 1':17,'Shop 2':11,'Warehouse 1':300,'Warehouse 2':100,'Warehouse 3':38}},
 {id:4,grade:'SAE90',pack:'4×4L carton',unit:'ctn',price:8500,per:4,stock:{'Shop 1':21,'Shop 2':25,'Warehouse 1':250,'Warehouse 2':80,'Warehouse 3':30}},
 {id:5,grade:'SAE40',pack:'25L pail',unit:'pail',price:13000,per:1,stock:{'Shop 1':10,'Shop 2':15,'Warehouse 1':160,'Warehouse 2':100,'Warehouse 3':28}}
 ],
 accounts:[
 {name:'Shop 1 Sales Cash',type:'shop_cash',balance:82500,shop:'Shop 1'},
 {name:'Shop 2 Sales Cash',type:'shop_cash',balance:46300,shop:'Shop 2'},
 {name:'Shop 1 Petty Cash',type:'petty_cash',balance:2400,shop:'Shop 1'},
 {name:'Shop 2 Petty Cash',type:'petty_cash',balance:1250,shop:'Shop 2'},
 {name:'CBE — Main',type:'bank',balance:220000,shop:'All'},
 {name:'Awash',type:'bank',balance:115000,shop:'All'},
 {name:'Abyssinia',type:'bank',balance:74000,shop:'All'},
 {name:'Dashen',type:'bank',balance:46000,shop:'All'}
 ],
 customers:[
 {name:'Demo Customer A',debt:52000,advance:0,limit:250000,phone:'—'},
 {name:'Sample Trading',debt:80000,advance:20000,limit:200000,phone:'—'},
 {name:'Example Garage',debt:0,advance:13000,limit:100000,phone:'—'}
 ],
 money:[
 {date:'2026-12-28',account:'Shop 1 Sales Cash',type:'Customer payment',ref:'S1-2026-0021',in:9600,out:0,info:'Cash collected for invoice'},
 {date:'2026-12-28',account:'Shop 1 Sales Cash',type:'Deposit to bank',ref:'DP-2026-0005',in:0,out:25000,info:'In transit to CBE'},
 {date:'2026-12-28',account:'CBE — Main',type:'Bank transfer sale',ref:'S1-2026-0022',in:28800,out:0,info:'Received by bank'},
 {date:'2026-12-27',account:'Shop 1 Petty Cash',type:'Expense',ref:'PC-2026-0003',in:0,out:500,info:'Shop supplies'},
 {date:'2026-12-27',account:'Awash',type:'Customer receipt',ref:'RC-2026-0012',in:15000,out:0,info:'Old invoice repayment'},
 {date:'2026-12-26',account:'Shop 2 Sales Cash',type:'Customer payment',ref:'S2-2026-0006',in:19200,out:0,info:'Cash collected for invoice'}
 ],
 pending:[
 {ref:'TR-S1-0017',customer:'Demo Customer A',product:'15W40 (25L pail)',qty:'20 pails',location:'Warehouse 1',status:'Reserved'},
 {ref:'TR-S2-0009',customer:'Example Garage',product:'SAE140 (25L pail)',qty:'12 pails',location:'Warehouse 2',status:'Awaiting dispatch'},
 {ref:'TR-S1-0018',customer:'Sample Trading',product:'15W40 (4×4L carton)',qty:'30 ctn',location:'Warehouse 1',status:'Reserved'}
 ],
 exceptions:[
 {severity:'Needs review',title:'Unconfirmed deposit',detail:'Example DP-2026-0005 · Shop 1 → CBE · 25,000 ETB'},
 {severity:'Needs review',title:'Physical stock count not approved',detail:'Example Warehouse 2 · 15W40 25L'},
 {severity:'Information',title:'Unapplied customer advance',detail:'Example Example Garage · 13,000 ETB'}
 ],
 metrics:{sales:200000,collections:250000,oldDebt:50000,stock:1824}
});