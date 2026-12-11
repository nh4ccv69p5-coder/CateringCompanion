const assert=require("node:assert/strict"),test=require("node:test");
const {addDemo}=require("../demo-menu");
const {validate}=require("../backup-check");
test("demo dishes are optional additions, never overwrite even a colliding ID",()=>{
 const original={id:"ccdemo-v124-r-risotto",n:"Eigenes Rezept",a:[],u:"kg",y:1};
 const current={r:[original],d:[],e:[]},result=addDemo(current);
 assert.equal(result.addedDishes,3);assert.equal(result.addedRecipes,7);
 assert.deepEqual(current,{r:[original],d:[],e:[]});assert.equal(result.r[0],original);
 assert.equal(new Set(result.r.map(r=>r.id)).size,8);
 assert.notEqual(result.d[0].c[0].id,original.id);
 assert.equal(validate({r:result.r,d:result.d,e:[]}),"");
});
test("adding again preserves edited examples and only restores specifically missing examples",()=>{
 const one=addDemo({r:[],d:[]});
 one.d[0]={...one.d[0],n:"Mein Risotto"};
 const repeat=addDemo(one);assert.equal(repeat.addedDishes,0);assert.equal(repeat.addedRecipes,0);
 assert.equal(repeat.d[0].n,"Mein Risotto");
 const partial={r:repeat.r,d:repeat.d.slice(0,2)}, restored=addDemo(partial);
 assert.equal(restored.addedDishes,1);assert.equal(restored.addedRecipes,0);
 assert.equal(restored.d[0].n,"Mein Risotto");
});
