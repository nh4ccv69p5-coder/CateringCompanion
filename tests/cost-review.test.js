const assert=require("node:assert/strict"),test=require("node:test");
const review=require("../cost-review"),backup=require("../backup-check");
const quote={complete:true,ingredientsCents:534,laborCents:4500,fixedCents:1000};
const inputs={hours:2.5,rateCents:1800};
const info={on:"2026-12-11",pax:30};
const actual={goods:730,hours:3,rate:1800,extras:800,purchase:2140,note:"2 kg übrig"};
const baseline=review.createBaseline(quote,inputs,info);
test("keeps the fixed baseline and paid purchases out of the consumption-based variance",()=>{
 const r=review.compare(baseline,actual);
 assert.deepEqual(r.rows.map(x=>[x.plan,x.actual,x.diff]),[[534,730,196],[4500,5400,900],[1000,800,-200],[6034,6930,896]]);
 assert.equal(r.purchase,2140);
 assert.equal(review.compare(baseline,{...actual,extras:null}).rows.at(-1).actual,null);
 assert.equal(review.compare(baseline,{...actual,hours:0,rate:null,extras:0}).rows.at(-1).actual,730);
 assert.equal(review.createBaseline({...quote,complete:false},inputs,info),null);
});
test("rounds exact half-cents and refuses monetary overflow",()=>{
 assert.equal(review.compare(null,{goods:0,hours:.01,rate:150,extras:0}).rows.at(-1).actual,2);
 const r=review.compare(null,{goods:0,hours:1e9,rate:Number.MAX_SAFE_INTEGER,extras:0});
 assert.equal(r.overflow,true);
 assert.equal(r.rows.at(-1).actual,null);
 assert.equal(review.compare(null,{goods:Number.MAX_SAFE_INTEGER,hours:0,extras:1}).overflow,true);
});
test("old backups remain accepted and invalid cost records are rejected",()=>{
 const event={id:"e",n:"Event",date:"2026-12-20",p:30,ds:[]},state={r:[],d:[],e:[event]};
 assert.equal(backup.validate(state),"");
 event.costReview={baseline,actual};assert.equal(backup.validate(state),"");
 event.costReview={baseline,actual:{...actual,goods:-1}};assert.match(backup.validate(state),/Soll-Ist/);
 event.costReview={baseline:{...baseline,on:"2026-04-31"},actual};assert.match(backup.validate(state),/Soll-Ist/);
});
