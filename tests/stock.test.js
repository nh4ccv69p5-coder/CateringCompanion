const assert=require("node:assert/strict");
const test=require("node:test");
const {normalizeStock,deductStock,calculatePurchase}=require("../shopping-core");
test("matches canonical ingredient and converts g/kg before order rounding",()=>{
 const stock=normalizeStock([{name:"Kartoffel",amount:6000,unit:"g"}]);
 const row={canonical:"kartoffeln",u:"kg",a:12};
 assert.deepEqual(deductStock(row,stock),{used:6,rest:6});
 assert.equal(calculatePurchase(deductStock(row,stock).rest,"kg",[{amount:10,unit:"kg"}]).ordered,10);
 assert.deepEqual(deductStock({...row,u:"l"},stock),{used:0,rest:12});
});
test("stock is set, never added or consumed; malformed amounts are ignored",()=>{
 const stock=normalizeStock([{name:"Eier",amount:5,unit:"stk"},{name:"Ei",amount:10,unit:"Stück"},
  {name:"Tomaten",amount:-1,unit:"kg"},{name:"Zwiebeln",amount:1.5,unit:"stk"}]);
 assert.equal(stock.length,1);
 const row={canonical:"eier",a:8,u:"stk"};
 assert.deepEqual(deductStock(row,stock),{used:8,rest:0});
 assert.deepEqual(deductStock(row,stock),{used:8,rest:0});
});
