const assert=require("node:assert/strict");
const test=require("node:test");
const offers=require("../offer-snapshot.js");
const backup=require("../backup-check.js");
const event={title:"Küchenparty",date:"2026-12-22",savedOn:"2026-12-10",pax:85,menu:["Brioche"],note:"Ab 18 Uhr",contact:"privat"};
const calculation={complete:true,offerPerPax:521,offerTotalCents:44285,totalCents:31000};
test("copies the public price stand without internal inputs or mutable menu references",()=>{
  const menu=[...event.menu],a=offers.create({...event,menu,calculation});
  menu.push("Dessert");
  const b=offers.create({...event,menu,pax:100,history:[a],calculation:{...calculation,offerTotalCents:52100}});
  assert.deepEqual(a,{version:1,title:"Küchenparty",date:"2026-12-22",savedOn:"2026-12-10",pax:85,
    perPaxCents:521,totalCents:44285,menu:["Brioche"],note:"Ab 18 Uhr"});
  assert.equal(b.version,2);assert.equal(b.pax,100);assert.equal(a.totalCents,44285);
});
test("rejects incomplete or inconsistent quotes, but accepts explicit zero prices",()=>{
  assert.equal(offers.create({...event,calculation:{...calculation,complete:false}}),null);
  assert.equal(offers.create({...event,calculation:{...calculation,offerTotalCents:null}}),null);
  assert.equal(offers.create({...event,calculation:{...calculation,offerTotalCents:1}}),null);
  assert.equal(offers.create({...event,date:"2026-02-30",calculation}),null);
  assert.equal(offers.create({...event,calculation:{...calculation,offerPerPax:0,offerTotalCents:0}}).totalCents,0);
});
test("validates optional version history during backup import",()=>{
  const a=offers.create({...event,calculation});
  const state={r:[],d:[],e:[{id:"e",n:event.title,date:event.date,p:event.pax,ds:[],offers:[a]}]};
  assert.equal(backup.validate(state),"");
  state.e[0].offers.push(a);
  assert.match(backup.validate(state),/Angebotsstand/);
  state.e[0].offers=[{...a,totalCents:1000}];
  assert.match(backup.validate(state),/Angebotsstand/);
});
