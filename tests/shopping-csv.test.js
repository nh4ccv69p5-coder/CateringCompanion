const assert=require("node:assert/strict");
const test=require("node:test");
const {serialize}=require("../shopping-csv");
test("uses UTF-8 BOM, semicolons and decimal commas without losing quotes",()=>{
 const csv=serialize([{scope:"Hochzeit",name:'Crème "Spezial"; rosa',amount:2.5,unit:"kg",action:"Bestellen",
  category:"Molkerei",gross:3.5,stock:1,checked:"Nein",note:"Teilplan"}]);
 assert.equal(csv[0],"\uFEFF");
 assert.match(csv,/"Crème ""Spezial""; rosa";"2,5";"kg"/u);
 assert.ok(csv.endsWith("\r\n"));
});
test("neutralizes formula-like user text",()=>{
 for(const value of ["=1+1"," +SUM(A1)","\t@SUM(A1)","-Text"]){
  const csv=serialize([{name:value}]);
  assert.ok(csv.includes('"\''+value+'"'));
 }
});
