const assert=require("node:assert/strict");const test=require("node:test");
const {lines}=require("../pdf-text");
test("separates PDF heading rows even if the PDF gives only coordinates",()=>{
 const items=[
  {str:"Event:",transform:[1,0,0,1,25,100],height:12},
  {str:"Testbuffet",hasEOL:true,transform:[1,0,0,1,60,100],height:12},
  {str:"Datum: 12.12.2026",transform:[1,0,0,1,25,84],height:12},
  {str:"Pax: 32",transform:[1,0,0,1,25,68],height:12},
  {str:"",hasEOL:true},
  {str:"Ort: Probesaal",transform:[1,0,0,1,25,52],height:12}
 ];
 assert.equal(lines(items),"Event: Testbuffet\nDatum: 12.12.2026\nPax: 32\nOrt: Probesaal");
 assert.equal(lines([{str:"",hasEOL:true}]),"");
});
