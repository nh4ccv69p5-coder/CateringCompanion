const assert=require("node:assert/strict");
const test=require("node:test");
const {normalizePrices,estimate}=require("../shopping-prices");

const price=(quantity,unit,cents)=>normalizePrices([{name:"Kartoffel",quantity,unit,cents}]);
const row={canonical:"kartoffeln"};
const order={covered:false,primaryUnit:"kg",primaryAmount:10,purchase:{kind:"packed",packs:1,pack:{normalizedAmount:10}}};
test("budgets the packed amount instead of a six-kilo recipe requirement",()=>{
 assert.equal(estimate(row,order,price(10000,"g",890)).cents,890);
 assert.equal(estimate(row,{...order,purchase:{...order.purchase,packs:2}},price(10,"kg",890)).cents,1780);
});
test("mismatched and conflicting packs do not become zero-cost purchases",()=>{
 assert.deepEqual(estimate(row,order,price(1,"kg",89)),{cents:null,reason:"Preis für anderes Gebinde"});
 assert.deepEqual(estimate(row,{...order,purchase:{kind:"conflict"}},[]),{cents:null,reason:"Gebinde klären"});
});
test("loose product is proportional and covered stock costs zero",()=>{
 assert.equal(estimate(row,{...order,primaryAmount:0.65,purchase:{kind:"loose"}},price(1,"kg",199)).cents,129);
 assert.equal(estimate(row,{...order,covered:true},[]).cents,0);
 assert.equal(estimate(row,order,[]).cents,null);
});
