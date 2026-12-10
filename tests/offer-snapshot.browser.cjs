const assert=require("node:assert/strict"),fs=require("node:fs/promises");
const { chromium,webkit }=require("playwright");

(async()=>{
 const browser=process.env.CC_WEBKIT?await webkit.launch():await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
 try{
  const page=await browser.newPage({viewport:{width:320,height:780},isMobile:true,hasTouch:true,locale:"de-DE"});
  const errors=[];page.on("pageerror",error=>errors.push(error.message));page.setDefaultTimeout(5000);
  await page.route("https://cdn.jsdelivr.net/**",route=>route.abort());
  await page.addInitScript(()=>{window.print=()=>{window.printCalled=(window.printCalled??0)+1}});
  await page.goto(process.env.CC_URL||"http://localhost:8000");
  const $=s=>page.locator(s), name="Hochzeit Küchengarten";
  const nav=n=>$('nav [data-p='+n+']').click(),sub=n=>$('[data-s='+n+']').click();
  const card=n=>$("#eventCards .mini").filter({has:page.getByText(n,{exact:true})});
  const shortcut=async(n,label)=>{await nav("events");await card(n).getByRole("button",{name:label,exact:true}).click()};
  const checkText=async(s,pattern)=>assert.match(await $(s).innerText(),pattern);
  const close=()=>$("#eventQuoteClose").click();
  const openVersion=n=>$("#offerHistory").getByRole("button",{name:"Stand "+n+" öffnen",exact:true}).click();
  const readBackup=async()=>{
    await nav("more");await sub("backup");
    const [download]=await Promise.all([page.waitForEvent("download"),$("#exportBtn").click()]);
    return fs.readFile(await download.path());
  };
  const upload=async(data)=>{
    await nav("more");await sub("backup");
    await $("#importFile").setInputFiles({name:"angebot-test.json",mimeType:"application/json",buffer:data});
    await $("#applyBackup").click();await page.getByText("Backup übernommen.",{exact:true}).waitFor();
  };
  const date=new Date(Date.now()+86400000*7).toISOString().slice(0,10);
  const state={r:[{id:"r",n:"Geheimes Basisrezept",st:"Entremetier",u:"kg",y:1,pd:1,a:[{n:"Kartoffeln",a:1,u:"kg"}]}],
    d:[{id:"d",n:"Ofenkartoffeln & Kräuter",c:[{id:"r",q:.2,u:"kg"}]}],e:[
      {id:"a",n:name,date,p:85,ds:["d"],meta:{teamNotes:"INTERN_TEAM",contact:"INTERN_KONTAKT",allergies:"INTERN_SONDERKOST"}}
    ],prices:[{name:"Kartoffeln",quantity:1,unit:"kg",cents:100}],stock:[],x:[],shop:[]};
  await $("#stats .stat").first().waitFor();
  await upload(Buffer.from(JSON.stringify(state)));
  await shortcut(name,"Kalkulation");assert.equal(await $("#offerSave").isEnabled(),false);
  await $("#quoteHours").fill("0");await $("#quoteFixed").fill("0");
  assert.equal(await $("#offerSave").isEnabled(),false);
  await $("#quoteMarkup").fill("25");assert.equal(await $("#offerSave").isEnabled(),true);
  await $("#offerNote").fill("Service ab 18 Uhr\n<em>Menü nach Absprache</em>");
  await $("#eventQuoteSave").click();await page.getByText("Kalkulation gespeichert.",{exact:true}).waitFor();
  await $("#offerSave").click();await page.getByText("Stand 1 gespeichert.",{exact:true}).waitFor();
  await checkText("#offerPreviewBody",/Stand 1.*85 Gäste.*Ofenkartoffeln & Kräuter.*0,25.*21,25/s);
  await checkText("#offerPreviewBody",/<em>Menü nach Absprache<\/em>/);
  assert.equal(await $("#offerPreviewBody em").count(),0);
  assert.doesNotMatch(await $("#offerPreviewBody").innerText(),/INTERN|Basisrezept|Selbstkosten/);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),320);
  await $("#offerPrint").click();
  assert.equal(await page.evaluate(()=>window.printCalled),1);
  await page.emulateMedia({media:"print"});
  assert.equal(await $("#offerPrintSheet").isVisible(),true);assert.equal(await $(".app").isVisible(),false);
  if(process.env.OFFER_PDF&&!process.env.CC_WEBKIT)await page.pdf({path:process.env.OFFER_PDF,preferCSSPageSize:true});
  await page.evaluate(()=>window.dispatchEvent(new Event("afterprint")));
  await page.emulateMedia({media:"screen"});assert.equal(await $("#offerPrintSheet").isVisible(),false);
  assert.equal(await $("#offerPreview").isVisible(),true);
  await close();

  await shortcut(name,"Einkauf");await $("#priceEditor summary").click();
  await $("#priceOut").getByRole("button",{name:"Entfernen",exact:true}).click();
  await shortcut(name,"Kalkulation");assert.equal(await $("#offerSave").isEnabled(),false);
  await openVersion(1);await checkText("#offerPreviewBody",/21,25/);await close();
  await shortcut(name,"Einkauf");
  if(!(await $("#priceEditor").evaluate(node=>node.open)))await $("#priceEditor summary").click();
  await $("#priceName").fill("Kartoffeln");await $("#priceQuantity").fill("1");await $("#priceUnit").selectOption("kg");await $("#priceAmount").fill("2");
  await $("#savePrice").click();
  await shortcut(name,"Bearbeiten");await $("#ep").fill("100");await $("#saveEvent").click();
  await card(name).getByText("100 Pax",{exact:true}).waitFor();
  await shortcut(name,"Kalkulation");await checkText("#quoteTotals",/50,00/);
  await $("#offerSave").click();await page.getByText("Stand 2 gespeichert.",{exact:true}).waitFor();
  await checkText("#offerPreviewBody",/Stand 2.*100 Gäste.*0,50.*50,00/s);
  await openVersion(1);await checkText("#offerPreviewBody",/Stand 1.*85 Gäste.*0,25.*21,25/s);await close();

  const exported=await readBackup(),snapshot=JSON.parse(exported).e[0].offers;
  assert.equal(snapshot.length,2);assert.equal(snapshot[0].totalCents,2125);
  assert.equal(snapshot[1].totalCents,5000);
  await upload(Buffer.from(JSON.stringify({...state,e:[]})));await upload(exported);
  await page.reload();await $("#stats .stat").first().waitFor();
  await shortcut(name,"Kalkulation");await openVersion(1);await checkText("#offerPreviewBody",/21,25/);await close();
  await shortcut(name,"Duplizieren");await $("#cancelEvent").click();
  await shortcut(name+" – Kopie","Kalkulation");await checkText("#offerHistory",/Noch kein Angebotsstand/);
  assert.deepEqual(errors,[]);
  console.log("Offer snapshots passed: incomplete-price guard, frozen prices/pax, two versions, persisted backup, no duplicate inheritance and isolated PDF.");
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
