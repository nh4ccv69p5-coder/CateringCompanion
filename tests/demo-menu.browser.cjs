const assert=require("node:assert/strict");
const { chromium,webkit }=require("playwright");
(async()=>{
 const browser=process.env.CC_WEBKIT?await webkit.launch():await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
 try{
  const p=await browser.newPage({viewport:{width:320,height:780},isMobile:true,hasTouch:true,locale:"de-DE"});
  const errors=[];p.setDefaultTimeout(7500);p.on("pageerror",error=>errors.push(error.message));
  await p.route("https://cdn.jsdelivr.net/**",r=>r.abort());await p.goto(process.env.CC_URL||"http://localhost:8000");
  const $=s=>p.locator(s),nav=n=>$('nav [data-p='+n+']').click(),sub=n=>$('[data-s='+n+']').click();
  const ready=()=>$("#stats .stat").first().waitFor();
  const button=(container,name)=>container.getByRole("button",{name,exact:true}).click();
  const card=(prefix,name)=>$(prefix+" .mini").filter({has:p.getByText(name,{exact:true})});
  const msg=text=>p.getByText(text,{exact:true}).waitFor();
  const dinner=(new Date(Date.now()+7*86400000)).toISOString().slice(0,10);
  const old={r:[{id:"old-r",n:"Eigenes Rezept",st:"Küche",y:1,u:"kg",a:[{n:"Tomaten",a:1,u:"kg"}]}],
   d:[{id:"old-d",n:"Eigenes Gericht",c:[{id:"old-r",q:.1,u:"kg"}]}],
   e:[{id:"old-event",n:"Eigenes Event",date:dinner,p:10,ds:["old-d"]}]};
  await ready();await nav("more");await sub("backup");
  await $("#importFile").setInputFiles({name:"eigene-daten.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(old))});
  await $("#applyBackup").click();await msg("Backup übernommen.");
  await sub("dishes");await $("#addDemoDishes").click();await msg("3 Demo-Gerichte hinzugefügt.");
  assert.equal(await $("#dishCards .mini").count(),4);
  assert.equal(await $("#dishCards .badge").filter({hasText:"Demo"}).count(),3);
  assert.equal(await card("#dishCards","Eigenes Gericht").count(),1);
  await $("#addDemoDishes").click();await msg("Die drei Demo-Gerichte sind bereits vorhanden.");
  await nav("events");assert.equal(await $("#eventCards .mini").count(),1);await msg("Eigenes Event");
  for(const sample of [
    {suffix:"risotto-teller",title:"Risotto-Probe",pax:25,prod:/Zitronen-Risotto · Produktion 4,5 kg/,shop:/Risottoreis/},
    {suffix:"rinderbacke-teller",title:"Rinderbacken-Probe",pax:32,prod:/Rotweinjus · Produktion 1,92 l/,shop:/Rinderbacke/},
    {suffix:"panna-dessert",title:"Dessert-Probe",pax:24,prod:/Vanille-Panna-cotta · Produktion 32 stk/,shop:/Sahne/},
  ]){
    await nav("events");await $("#en").fill(sample.title);await $("#ed").fill(dinner);await $("#ep").fill(String(sample.pax));
    await $(`.dishPick[value=ccdemo-v124-d-${sample.suffix}]`).check();await $("#saveEvent").click();
    await msg("„"+sample.title+"“ gespeichert.");
    await button(card("#eventCards",sample.title),"Produktion");
    assert.match(await $("#productionOut").innerText(),sample.prod);
    await nav("events");await button(card("#eventCards",sample.title),"Einkauf");
    assert.match(await $("#shoppingOut").innerText(),sample.shop);
  }
  await nav("more");await sub("dishes");await button(card("#dishCards","Zitronen-Risotto mit Ofengemüse"),"Bearbeiten");
  await $("#dn").fill("Mein Demo-Risotto");await $("#saveDish").click();await msg("„Mein Demo-Risotto“ gespeichert.");
  await p.reload();await ready();await nav("more");await sub("dishes");
  await $("#addDemoDishes").click();await msg("Die drei Demo-Gerichte sind bereits vorhanden.");
  assert.equal(await card("#dishCards","Mein Demo-Risotto").count(),1);
  assert.equal(await $("#dishCards .mini").count(),4);
  assert.deepEqual(errors,[]);
  console.log("Demo menus passed: optional/idempotent install, existing data unchanged, all three production and shopping plans calculate, edits survive reload.");
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1;});
