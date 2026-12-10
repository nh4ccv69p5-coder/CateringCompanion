const assert=require("node:assert/strict");
const test=require("node:test");
const {calculate}=require("../event-quote");
const inputs={hours:2.5,rateCents:1800,fixedCents:1000,markup:25};
const ingredients=[{name:"Kartoffeln",canonical:"kartoffeln",a:6,u:"kg"}];
const prices=[{canonical:"kartoffeln",quantity:10,unit:"kg",cents:890}];
test("consumption, labor and travel keep purchase packaging out of self cost",()=>{
 const r=calculate({ingredients,prices,pax:30,inputs});
 assert.equal(r.ingredientsCents,534);
 assert.equal(r.laborCents,4500);
 assert.equal(r.totalCents,6034);
 assert.equal(r.costPerPax,201);
 assert.equal(r.offerPerPax,252);
 assert.equal(r.offerTotalCents,7560);
});
test("no quote while prices, labor or event plan are incomplete",()=>{
 const a=calculate({ingredients,pax:30,inputs:{fixedCents:1000,markup:25}});
 assert.equal(a.complete,false);assert.equal(a.totalCents,1000);
 assert.equal(a.costPerPax,null);assert.equal(a.offerPerPax,null);
 const b=calculate({ingredients,prices,pax:30,inputs,planWarning:true});
 assert.equal(b.complete,false);assert.equal(b.offerPerPax,null);
});
test("explicit zero costs are valid and no markup is required",()=>{
 const r=calculate({ingredients,prices,pax:30,inputs:{hours:0,fixedCents:0}});
 assert.equal(r.complete,true);assert.equal(r.totalCents,534);assert.equal(r.offerPerPax,null);
});
