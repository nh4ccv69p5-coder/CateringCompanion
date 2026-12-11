const assert=require("node:assert/strict");
const test=require("node:test");
const offers=require("../offer-snapshot");
const backup=require("../backup-check");
const date="2027-01-20";
const saved={version:1,title:"Event",date,savedOn:"2026-12-10",pax:85,perPaxCents:1000,totalCents:85000,
  menu:["Tarte","Tarte","Suppe"],note:""};
test("compares guests, dates and menu multiplicity without considering internal cost or menu order",()=>{
  assert.deepEqual(offers.comparison(saved,{date,pax:85,menu:["Suppe","Tarte","Tarte"],pending:[],price:123}),
    {pax:null,date:null,added:[],removed:[],pending:[]});
  assert.deepEqual(offers.comparison(saved,{date:"2027-01-22",pax:100,menu:["Suppe","Tarte","Birne"],pending:["Mousse"]}),
    {pax:{from:85,to:100},date:{from:date,to:"2027-01-22"},added:["Birne"],removed:["Tarte"],pending:["Mousse"]});
  assert.equal(offers.comparison(null,{}),null);
});
test("backups keep ordered acceptance history and reject missing versions or invalid dates",()=>{
  const history=[{version:1,on:"2026-12-11"},{version:null,on:"2026-12-11"},{version:2,on:"2026-12-12"}];
  const event={id:"e",n:"Event",date,p:85,ds:[],offers:[saved,{...saved,version:2}],offerDecisions:history};
  const data={r:[],d:[],e:[event]};
  assert.deepEqual(offers.decisions(history,event.offers),history);
  assert.equal(backup.validate(data),"");
  event.offerDecisions.push({version:3,on:"2026-12-12"});
  assert.match(backup.validate(data),/Zusage-Verlauf/);
  event.offerDecisions[3]={version:2,on:"2026-02-31"};
  assert.match(backup.validate(data),/Zusage-Verlauf/);
  delete event.offerDecisions;
  assert.equal(backup.validate(data),"");
});
