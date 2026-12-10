const assert=require("node:assert/strict");
const test=require("node:test");
const {matches,compose}=require("../event-brief");
test("matches public event fields and German spellings, not private notes",()=>{
 const e={n:"Frühstück Müller",date:"2026-12-10",meta:{location:"Großer Saal",contact:"Person A",notes:"Geheim"}};
 assert.equal(matches(e,"mUeLler grosser"),true);
 assert.equal(matches(e,"2026-12"),true);
 assert.equal(matches(e,"10.12.2026"),true);
 assert.equal(matches(e,"Person A"),false);
 assert.equal(matches(e,"Geheim"),false);
});
test("briefing leaves sensitive notes out unless explicitly selected",()=>{
 const model={name:"Hochzeit",date:"10.12.2026",pax:85,service:"19:30",location:"Saal",dishes:["Dessert"],prepDone:1,prepTotal:3,
  openCount:2,teamNotes:"Buffet aufbauen",dietary:"2x glutenfrei",contact:"0170 000000",notes:"privat"};
 const preview=compose(model);
 assert.match(preview,/Hochzeit.*85 Pax · Service 19:30.*Ort: Saal.*Dessert.*1 von 3.*2 offene Hinweise.*Buffet aufbauen/s);
 assert.doesNotMatch(preview,/glutenfrei|0170|privat/);
 assert.match(compose(model,true),/eingetragen, nicht überprüft.*2x glutenfrei/s);
});
