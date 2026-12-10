const assert=require("node:assert/strict");
const { chromium,webkit }=require("playwright");
(async()=>{
 const browser=process.env.CC_WEBKIT?await webkit.launch():await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
 try{
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,locale:"de-DE"});
  await context.route("https://cdn.jsdelivr.net/**",route=>route.abort());
  const url=process.env.CC_URL||"http://localhost:8000";
  const a=await context.newPage(),b=await context.newPage();
  const errors=[];for(const p of [a,b]){p.setDefaultTimeout(5000);p.on("pageerror",error=>errors.push(error.message));}
  const init=async p=>{await p.goto(url);await p.locator("#stats .stat").first().waitFor()};
  const nav=(p,n)=>p.locator('nav [data-p='+n+']').click();
  const offer=async p=>{
   await nav(p,"events");
   await p.locator("#eventCards .mini").filter({has:p.getByText("Hochzeit",{exact:true})})
    .getByRole("button",{name:"Kalkulation",exact:true}).click();
  };
  const upload=async(p,state,apply=true)=>{
   await nav(p,"more");await p.locator('[data-s=backup]').click();
   await p.locator("#importFile").setInputFiles({name:"dummy.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(state))});
   await p.locator("#backupPreview").waitFor();
   if(apply){await p.locator("#applyBackup").click();await p.getByText("Backup übernommen.",{exact:true}).waitFor();}
  };
  const date=new Date(Date.now()+7*86400000).toISOString().slice(0,10);
  const state={r:[{id:"r",n:"Kartoffeln",st:"Entremetier",u:"kg",y:1,pd:1,a:[{n:"Kartoffeln",a:1,u:"kg"}]}],
   d:[{id:"d",n:"Beilage",c:[{id:"r",q:.2,u:"kg"}]}],
   e:[{id:"a",n:"Hochzeit",date,p:85,ds:["d"],quote:{hours:0,fixedCents:0,markup:0}}],
   prices:[{name:"Kartoffeln",quantity:1,unit:"kg",cents:100}]};
  const saveOffer=async(p,note)=>{await p.locator("#offerNote").fill(note);await p.locator("#offerSave").click()};
  await init(a);await upload(a,state);await offer(a);await init(b);await offer(b);
  // A transient write failure must not report a saved offer or clear the entered note.
  await a.evaluate(()=>{
   const put=IDBObjectStore.prototype.put;
   IDBObjectStore.prototype.put=function(...args){
    IDBObjectStore.prototype.put=put;
    throw new DOMException("Test failure","QuotaExceededError");
   };
  });
  await saveOffer(a,"Erster Stand");
  await a.getByText(/Angebotsstand konnte nicht gespeichert werden/).waitFor();
  assert.equal(await a.locator("#offerNote").inputValue(),"Erster Stand");
  assert.doesNotMatch(await a.locator("#offerHistory").innerText(),/Stand 1/);
  await a.locator("#quoteMarkup").fill("25");
  await saveOffer(a,"Erster Stand");await a.getByText("Stand 1 gespeichert.",{exact:true}).waitFor();
  await saveOffer(b,"Veralteter Versuch");
  await b.locator("#storageConflict").waitFor();
  await b.keyboard.press("Escape");assert.equal(await b.locator("#storageConflict").isVisible(),true);
  await b.locator("#reloadAfterConflict").click();await b.locator("#stats .stat").first().waitFor();
  await offer(b);assert.equal(await b.locator("#quoteMarkup").inputValue(),"25");
  await b.getByRole("button",{name:"Stand 1 öffnen"}).click();
  assert.match(await b.locator("#offerPreviewBody").innerText(),/Erster Stand/);
  await saveOffer(b,"Zweiter Stand");await b.getByText("Stand 2 gespeichert.",{exact:true}).waitFor();
  await a.locator("#eventQuoteClose").click();
  await upload(a,{r:[],d:[],e:[]},false);
  await a.locator("#applyBackup").click();await a.locator("#storageConflict").waitFor();
  await b.reload();await b.locator("#stats .stat").first().waitFor();await offer(b);
  await b.getByRole("button",{name:"Stand 1 öffnen"}).click();
  assert.match(await b.locator("#offerPreviewBody").innerText(),/Erster Stand/);
  await b.getByRole("button",{name:"Stand 2 öffnen"}).click();
  assert.match(await b.locator("#offerPreviewBody").innerText(),/Zweiter Stand/);
  assert.doesNotMatch(await b.locator("#offerPreviewBody").innerText(),/Veralteter Versuch/);
  assert.deepEqual(errors,[]);
  console.log("Storage conflict passed: older tab cannot overwrite a saved offer or replace newer data with a backup; recalculation input and snapshots survive reload.");
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1;});
