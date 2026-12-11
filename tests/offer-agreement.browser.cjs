const assert=require("node:assert/strict"),fs=require("node:fs/promises");
const { chromium,webkit }=require("playwright");
(async()=>{
 const browser=process.env.CC_WEBKIT?await webkit.launch():await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
 try{
  const page=await browser.newPage({viewport:{width:320,height:780},isMobile:true,hasTouch:true,locale:"de-DE",timezoneId:"Europe/Berlin"});
  page.setDefaultTimeout(7500);const errors=[];page.on("pageerror",error=>errors.push(error.message));
  await page.route("https://cdn.jsdelivr.net/**",r=>r.abort());
  await page.addInitScript(()=>{window.print=()=>{}});
  await page.goto(process.env.CC_URL||"http://localhost:8000");
  const $=s=>page.locator(s), name="Hochzeit im Garten";
  const nav=n=>$('nav [data-p='+n+']').click(),sub=n=>$('[data-s='+n+']').click();
  const card=n=>$("#eventCards .mini").filter({has:page.getByText(n,{exact:true})});
  const short=async(n,label)=>{await nav("events");await card(n).getByRole("button",{name:label,exact:true}).click()};
  const checkText=async(loc,pattern)=>assert.match(await loc.innerText(),pattern);
  const close=()=>$("#eventQuoteClose").click();
  const version=n=>$("#offerHistory").getByRole("button",{name:"Stand "+n+" öffnen",exact:true}).click();
  const acknowledge=async n=>{
    await $("#offerDecision").click();await $("#offerDecisionConfirm").click();
    await page.getByText("Stand "+n+" als zugesagt gespeichert.",{exact:true}).waitFor();
  };
  const upload=async(data,apply=true)=>{
    await nav("more");await sub("backup");
    await $("#importFile").setInputFiles({name:"zusage-test.json",mimeType:"application/json",buffer:data});
    if(apply){await $("#applyBackup").click();await page.getByText("Backup übernommen.",{exact:true}).waitFor();}
  };
  const download=async()=>{
    await nav("more");await sub("backup");
    const [file]=await Promise.all([page.waitForEvent("download"),$("#exportBtn").click()]);
    return fs.readFile(await file.path());
  };
  const day=n=>new Date(Date.now()+n*86400000).toISOString().slice(0,10),date=day(7),next=day(8);
  const state={r:[{id:"r",n:"Grundrezept",st:"Entremetier",u:"kg",y:1,pd:1,a:[{n:"Kartoffeln",a:1,u:"kg"}]}],
    d:[{id:"a",n:"Salat mit Kartoffeln",c:[{id:"r",q:.2,u:"kg"}]},{id:"b",n:"Ofenkartoffeln",c:[{id:"r",q:.3,u:"kg"}]}],
    e:[{id:"e",n:name,date,p:85,ds:["a"],quote:{hours:0,fixedCents:0,markup:25}}],prices:[{name:"Kartoffeln",quantity:1,unit:"kg",cents:100}]};
  await $("#stats .stat").first().waitFor();await upload(Buffer.from(JSON.stringify(state)));
  await short(name,"Kalkulation");await $("#offerSave").click();await page.getByText("Stand 1 gespeichert.",{exact:true}).waitFor();
  await $("#offerDecision").click();await $("#offerDecisionCancel").click();assert.equal(await $("#offerAgreement").innerText(),"");
  await page.evaluate(()=>{
    const put=IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put=function(){
      IDBObjectStore.prototype.put=put;
      throw new DOMException("Test failure","QuotaExceededError");
    };
  });
  await $("#offerDecision").click();await $("#offerDecisionConfirm").click();
  await page.getByText(/Zusage konnte nicht gespeichert werden/).waitFor();
  assert.equal(await $("#offerAgreement").innerText(),"");
  await $("#offerDecisionCancel").click();
  await acknowledge(1);
  await checkText($("#offerAgreement"),/Stand 1 zugesagt.*85 Gäste.*21,25.*stimmen/s);
  await $("#offerPrint").click();await page.emulateMedia({media:"print"});
  assert.equal(await $("#offerPrintSheet").isVisible(),true);assert.equal(await $(".app").isVisible(),false);
  assert.doesNotMatch(await $("#offerPrintSheet").innerText(),/zugesagt|Zusage/);
  if(process.env.AGREEMENT_PDF&&!process.env.CC_WEBKIT)await page.pdf({path:process.env.AGREEMENT_PDF,preferCSSPageSize:true});
  await page.evaluate(()=>window.dispatchEvent(new Event("afterprint")));await page.emulateMedia({media:"screen"});
  await close();
  await checkText(card(name).locator(".offer-agreement"),/Stand 1 zugesagt/);
  // A new internal price alone must not trigger a difference against the agreed price.
  await short(name,"Einkauf");await $("#priceEditor summary").click();
  await $("#priceOut").getByRole("button",{name:"Bearbeiten",exact:true}).click();
  await $("#priceAmount").fill("2");await $("#savePrice").click();
  await nav("events");
  await checkText(card(name).locator(".offer-agreement"),/21,25.*stimmen/s);
  await short(name,"Bearbeiten");await $("#ep").fill("100");await $("#ed").fill(next);
  await $('.dishPick[value=a]').uncheck();await $('.dishPick[value=b]').check();await $("#saveEvent").click();
  await card(name).getByText("100 Pax",{exact:true}).waitFor();
  const agreement=card(name).locator(".offer-agreement");
  await checkText(agreement,/Stand 1 zugesagt.*85 Gäste.*21,25.*85 zugesagt → 100 geplant/s);
  await checkText(agreement,/Datum:.*zugesagt → .*geplant/);
  await checkText(agreement,/Menü neu: Ofenkartoffeln.*Menü fehlt: Salat mit Kartoffeln/s);
  await short(name,"Kalkulation");await $("#offerSave").click();await page.getByText("Stand 2 gespeichert.",{exact:true}).waitFor();
  await checkText($("#offerPreviewBody"),/100 Gäste.*75,00/s);
  await checkText($("#offerAgreement"),/Stand 1 zugesagt/);
  await $("#offerDecision").click();
  await checkText($("#offerDecisionText"),/Stand 1 auf Stand 2/);
  await $("#offerDecisionConfirm").click();await page.getByText("Stand 2 als zugesagt gespeichert.",{exact:true}).waitFor();
  await checkText($("#offerAgreement"),/Stand 2 zugesagt.*75,00.*stimmen/s);
  await checkText($("#offerHistory"),/Stand 2.*Aktuelle Zusage.*Stand 1.*Frühere Zusage/s);
  await version(1);await checkText($("#offerPreviewBody"),/85 Gäste.*Salat mit Kartoffeln.*21,25/s);await close();

  await page.reload();await $("#stats .stat").first().waitFor();await short(name,"Kalkulation");
  await checkText($("#offerAgreement"),/Stand 2 zugesagt/);
  await version(2);await $("#offerDecision").click();await $("#offerDecisionConfirm").click();
  await page.getByText("Zusage aufgehoben.",{exact:true}).waitFor();
  assert.equal(await $("#offerAgreement").innerText(),"");
  await $("#offerDecisionHistory summary").click();await checkText($("#offerDecisionHistory"),/Zusage aufgehoben.*Stand 2 zugesagt.*Stand 1 zugesagt/s);
  await acknowledge(2);await close();

  const exported=await download(),data=JSON.parse(exported);assert.deepEqual(data.e[0].offerDecisions.map(x=>x.version),[1,2,null,2]);
  const invalid=JSON.parse(exported);invalid.e[0].offerDecisions.push({version:99,on:date});
  await upload(Buffer.from(JSON.stringify(invalid)),false);await $("#backupStatus").getByText(/Zusage-Verlauf im Backup ist ungültig/).waitFor();
  await upload(Buffer.from(JSON.stringify({...state,e:[]})));await upload(exported);
  await short(name,"Kalkulation");await checkText($("#offerAgreement"),/Stand 2 zugesagt/);
  assert.equal(await $("#eventQuoteDialog").evaluate(x=>x.clientWidth===x.scrollWidth),true);
  await close();await short(name,"Duplizieren");await $("#cancelEvent").click();
  await short(name+" – Kopie","Kalkulation");assert.equal(await $("#offerAgreement").innerText(),"");
  await checkText($("#offerHistory"),/Noch kein Angebotsstand/);assert.deepEqual(errors,[]);
  console.log("Offer agreement passed: cancel, accept, plan/price differences, replace, revoke, preserve frozen PDF, restore, reject invalid backup, isolated clone & 320px.");
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1;});
