const assert=require("node:assert/strict"),fs=require("node:fs/promises");
const { chromium,webkit }=require("playwright");
(async()=>{
 const browser=process.env.CC_WEBKIT?await webkit.launch():await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
 try{
  const page=await browser.newPage({viewport:{width:320,height:780},isMobile:true,hasTouch:true,locale:"de-DE",timezoneId:"Europe/Berlin"});
  page.setDefaultTimeout(7500);const errors=[];page.on("pageerror",error=>errors.push(error.message));
  await page.route("https://cdn.jsdelivr.net/**",r=>r.abort());
  await page.goto(process.env.CC_URL||"http://localhost:8000");
  const $=s=>page.locator(s), name="Bankett zum Test";
  const nav=n=>$('nav [data-p='+n+']').click(),sub=n=>$('[data-s='+n+']').click();
  const event=n=>$("#eventCards .mini").filter({has:page.getByText(n,{exact:true})});
  const dish=n=>$("#dishCards .mini").filter({has:page.getByText(n,{exact:true})});
  const recipe=n=>$("#recipeCards .mini").filter({has:page.getByText(n,{exact:true})});
  const component=id=>$("#dishComponents .componentRow").filter({has:$('.cc[value='+id+']')});
  const action=(card,thing)=>card.getByRole("button",{name:thing,exact:true}).click();
  const visibleEditor=async id=>assert.ok(await page.evaluate(id=>{const e=document.getElementById(id),r=e.getBoundingClientRect();return document.activeElement===e&&r.top>0&&r.bottom<innerHeight},id));
  const checkQty=async pattern=>assert.match(await $("#shoppingOut").innerText(),pattern);
  const title="Menüteller",date=new Date(Date.now()+7*86400000).toISOString().slice(0,10);
  const potatoes={id:"r",n:"Püree",st:"Entremetier",u:"kg",y:1,pd:1,a:[{n:"Kartoffeln",a:1,u:"kg"}]};
  const sauce={id:"s",n:"Jus",st:"Saucier",u:"l",y:1,pd:1,a:[{n:"Fond",a:1,u:"l"}]};
  const data={r:[potatoes,sauce,...Array.from({length:12},(_,i)=>({...potatoes,id:"f"+i,n:"Beilage "+i}))],
   d:[{id:"d",n:title,c:[{id:"r",q:200,u:"g"},{id:"r",q:.05,u:"kg"},{id:"s",q:80,u:"ml"}]},
     ...Array.from({length:8},(_,i)=>({id:"other"+i,n:"Probe "+i,c:[{id:"r",q:.1,u:"kg"}]}))],e:[{id:"e",n:name,date,p:10,ds:["d"]}]};
  await $("#stats .stat").first().waitFor();await nav("more");await sub("backup");
  await $("#importFile").setInputFiles({name:"alte-gerichte.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(data))});
  await $("#applyBackup").click();await page.getByText("Backup übernommen.",{exact:true}).waitFor();await sub("dishes");

  await action(dish(title),"Bearbeiten");await visibleEditor("dishTitle");
  assert.equal(await component("r").count(),2);
  assert.equal(await component("r").first().locator(".cu").inputValue(),"g");
  assert.equal(await component("s").locator(".cu").inputValue(),"ml");
  await component("r").first().locator(".cq").fill("250,5");
  await $("#dishSearch").fill("Menü");
  assert.equal(await component("r").first().locator(".cq").inputValue(),"250,5");
  assert.equal(await component("r").first().locator(".cc").isChecked(),true);
  await component("s").locator(".cq").fill("ungültig");
  await $("#saveDish").click();await $("#dishStatus").getByText(/Jus: Bitte eine Menge/).waitFor();
  assert.equal(await component("r").first().locator(".cq").inputValue(),"250,5");
  await component("s").locator(".cq").fill("100");
  await $("#dn").fill("Menüteller neu");
  await page.evaluate(()=>{
    const put=IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put=function(){
      IDBObjectStore.prototype.put=put;
      throw new DOMException("Test failure","QuotaExceededError");
    };
  });
  await $("#saveDish").click();await $("#dishStatus").getByText(/Gericht wurde nicht gespeichert/).waitFor();
  assert.equal(await $("#dn").inputValue(),"Menüteller neu");
  assert.equal(await component("r").first().locator(".cq").inputValue(),"250,5");
  await $("#saveDish").click();
  await $("#dishStatus").getByText("„Menüteller neu“ gespeichert.",{exact:true}).waitFor();
  await nav("events");await action(event(name),"Einkauf");
  await checkQty(/Kartoffeln[\s\S]*3,01 kg/);await checkQty(/Fond[\s\S]*1 l/);

  await nav("events");await action(event(name),"Bearbeiten");await visibleEditor("eventTitle");
  await $("#ep").fill("12");await $("#eservice").fill("19:30");
  await page.getByRole("button",{name:"Gericht Menüteller neu bearbeiten",exact:true}).click();await visibleEditor("dishTitle");
  await $("#dishUsage").getByText(/Gemeinsames Gericht/).waitFor();
  await component("s").locator(".cc").uncheck();await $("#saveDish").click();
  await $("#eventStatus").getByText("„Menüteller neu“ gespeichert.",{exact:true}).waitFor();
  assert.equal(await $("#ep").inputValue(),"12");assert.equal(await $("#eservice").inputValue(),"19:30");
  assert.equal(await $('.dishPick[value=d]').isChecked(),true);
  await $("#saveEvent").click();await event(name).getByText("12 Pax",{exact:true}).waitFor();

  await nav("more");await sub("recipes");await action(recipe("Püree"),"Bearbeiten");await visibleEditor("recipeTitle");
  await $("#ring").fill("Kartoffeln | 1 | kg\nButter | kaputt | g");
  await $("#saveRecipe").click();await $("#recipeStatus").getByText(/Zutatenzeile\(n\) 2/).waitFor();
  await $("#ry").fill("1,0");await $("#rn").fill("Kartoffelpüree neu");await $("#ring").fill("Kartoffeln | 1 | kg\nButter | 50 | g");
  await $("#saveRecipe").click();await $("#recipeStatus").getByText("„Kartoffelpüree neu“ gespeichert.",{exact:true}).waitFor();
  await page.reload();await $("#stats .stat").first().waitFor();await nav("events");await action(event(name),"Einkauf");
  await checkQty(/Kartoffeln[\s\S]*3,61 kg/);await checkQty(/Butter[\s\S]*0,18 kg/);
  assert.doesNotMatch(await $("#shoppingOut").innerText(),/Fond/);
  await nav("more");await sub("backup");
  const [backup]=await Promise.all([page.waitForEvent("download"),$("#exportBtn").click()]);
  const saved=JSON.parse(await fs.readFile(await backup.path(),"utf8"));
  assert.deepEqual(saved.d[0].c,[{id:"r",q:250.5,u:"g"},{id:"r",q:.05,u:"kg"}]);
  assert.equal(saved.e[0].p,12);assert.equal(saved.e[0].meta.service,"19:30");assert.deepEqual(errors,[]);
  console.log("Editing passed: mobile focus, old g/ml, duplicate components, draft-safe search, valid quantities, event return, recipe line validation, persisted values.");
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1;});
