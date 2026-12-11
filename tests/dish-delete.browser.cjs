const assert=require("node:assert/strict"),fs=require("node:fs/promises");
const { chromium,webkit }=require("playwright");
(async()=>{
 const browser=process.env.CC_WEBKIT?await webkit.launch():await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
 try{
  const p=await browser.newPage({viewport:{width:320,height:780},isMobile:true,hasTouch:true,locale:"de-DE",timezoneId:"Europe/Berlin"});
  const errors=[],nativeDialogs=[];p.setDefaultTimeout(7500);p.on("pageerror",error=>errors.push(error.message));
  p.on("dialog",async dialog=>{nativeDialogs.push(dialog.type());await dialog.dismiss();});
  await p.route("https://cdn.jsdelivr.net/**",r=>r.abort());await p.goto(process.env.CC_URL||"http://localhost:8000");
  const $=s=>p.locator(s),nav=n=>$('nav [data-p='+n+']').click(),sub=n=>$('[data-s='+n+']').click();
  const ready=()=>$("#stats .stat").first().waitFor();
  const name="Archiv-Probe",linked="Altes Menü",free="Freies Gericht",keep="Beilage behalten";
  const dish=n=>$("#dishCards .mini").filter({has:p.getByText(n,{exact:true})});
  const deleteDish=async n=>dish(n).getByRole("button",{name:"Löschen",exact:true}).click();
  const goDishes=async()=>{await nav("more");await sub("dishes");};
  const upload=async(data)=>{
    await nav("more");await sub("backup");
    await $("#importFile").setInputFiles({name:"loeschen.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(data))});
    await $("#applyBackup").click();await p.getByText("Backup übernommen.",{exact:true}).waitFor();
  };
  const exportState=async()=>{
    await nav("more");await sub("backup");
    const [download]=await Promise.all([p.waitForEvent("download"),$("#exportBtn").click()]);
    return JSON.parse(await fs.readFile(await download.path(),"utf8"));
  };
  const r=(id,n,u)=>({id,n,st:"Küche",y:1,u,pd:0,a:[{n,a:1,u}]});
  const date="2026-01-03",offer={version:1,title:name,date,savedOn:date,pax:10,perPaxCents:1000,totalCents:10000,menu:[linked,keep],note:""};
  const state={r:[r("r","Püree","kg"),r("s","Jus","l")],d:[
    {id:"d",n:linked,c:[{id:"r",q:.2,u:"kg"}]},{id:"free",n:free,c:[{id:"r",q:.15,u:"kg"}]},
    {id:"keep",n:keep,c:[{id:"s",q:.05,u:"l"}]}
  ],e:[{id:"e",n:name,date,p:10,ds:["d","keep"],offers:[offer],offerDecisions:[{version:1,on:date}]}],x:["e_r_kg","e_s_l"]};
  await ready();await upload({...state,e:[],x:[]});await goDishes();
  await deleteDish(free);assert.equal(await $("#dishDeleteLinked").isVisible(),false);
  assert.match(await $("#dishDeleteMessage").innerText(),/mit keinem Event verknüpft/);
  await $("#dishDeleteCancel").click();assert.equal(await dish(free).count(),1);
  await deleteDish(free);await $("#dishDeleteConfirm").click();
  await p.getByText("„"+free+"“ gelöscht.",{exact:true}).waitFor();
  await p.reload();await ready();await goDishes();assert.equal(await dish(free).count(),0);
  assert.deepEqual((await exportState()).r.map(r=>r.id),["r","s"]);

  await upload(state);await nav("events");assert.equal(await $("#eventCards .mini").count(),0);
  await goDishes();await deleteDish(linked);
  assert.match(await $("#dishDeleteEvents").innerText(),/Archiv-Probe.*03\.01\.2026.*Archiv/);
  assert.equal(await $("#dishDeleteConfirm").isEnabled(),false);
  await p.keyboard.press("Escape");assert.equal(await $("#dishDeleteDialog").isVisible(),false);
  assert.equal(await dish(linked).count(),1);
  await deleteDish(linked);await $("#dishDeleteDetach").check();
  assert.ok(await $("#dishDeleteConfirm").isEnabled());
  assert.equal(await $("#dishDeleteDialog").evaluate(x=>x.scrollWidth===x.clientWidth),true);
  // A failed storage transaction must leave the dish, events and checkmarks unchanged.
  await p.evaluate(()=>{const put=IDBObjectStore.prototype.put;IDBObjectStore.prototype.put=function(){
    IDBObjectStore.prototype.put=put;throw new DOMException("Test failure","QuotaExceededError");
  };});
  await $("#dishDeleteConfirm").click();await p.getByText(/Gericht wurde nicht gelöscht/).waitFor();
  await $("#dishDeleteCancel").click();
  assert.deepEqual((await exportState()).e[0].ds,["d","keep"]);
  await goDishes();await deleteDish(linked);await $("#dishDeleteDetach").check();await $("#dishDeleteConfirm").click();
  await p.getByText("„"+linked+"“ gelöscht.",{exact:true}).waitFor();
  await p.reload();await ready();await goDishes();assert.equal(await dish(linked).count(),0);assert.equal(await dish(keep).count(),1);
  const saved=await exportState();assert.deepEqual(saved.e[0].ds,["keep"]);
  assert.deepEqual(saved.e[0].offers,[offer]);assert.deepEqual(saved.x,["e_s_l"]);
  assert.deepEqual(saved.r.map(r=>r.id),["r","s"]);
  await nav("events");await $("#eventView").selectOption("archived");
  assert.match(await $("#eventCards .offer-agreement").innerText(),/Menü fehlt: Altes Menü/);
  assert.deepEqual(errors,[]);assert.deepEqual(nativeDialogs,[]);
  console.log("Dish deletion passed: no-event deletion, mobile in-app confirm, hidden archive links, explicit detach, cancel, storage rollback, snapshots and unrelated ticks.");
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1;});
