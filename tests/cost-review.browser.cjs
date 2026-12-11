const assert=require("node:assert/strict"),fs=require("node:fs/promises");
const { chromium,webkit }=require("playwright");
(async()=>{
 const browser=process.env.CC_WEBKIT?await webkit.launch():await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
 try{
  const page=await browser.newPage({viewport:{width:320,height:780},isMobile:true,hasTouch:true,locale:"de-DE",timezoneId:"Europe/Berlin"});
  page.setDefaultTimeout(7500);const errors=[];page.on("pageerror",error=>errors.push(error.message));
  await page.route("https://cdn.jsdelivr.net/**",r=>r.abort());
  await page.goto(process.env.CC_URL||"http://localhost:8000");
  const $=s=>page.locator(s), name="Sommerfest Test", other="Geburtstag Test";
  const nav=n=>$('nav [data-p='+n+']').click(),sub=n=>$('[data-s='+n+']').click();
  const card=n=>$("#eventCards .mini").filter({has:page.getByText(n,{exact:true})});
  const short=async(n,label)=>{await nav("events");await card(n).getByRole("button",{name:label,exact:true}).click()};
  const review=n=>short(n||name,"Soll-Ist");
  const close=()=>$("#reviewClose").click();
  const checkText=async(loc,pattern)=>assert.match(await loc.innerText(),pattern);
  const row=name=>$('[data-review-row='+name+']');
  const msg=text=>page.getByText(text,{exact:true}).waitFor();
  const capture=async()=>{await $("#reviewSetBaseline").click();await msg("Soll-Stand gespeichert. Neue Ist-Eingaben separat speichern.")};
  const save=async()=>{await $("#reviewSave").click();await msg("Ist-Werte gespeichert.")};
  const upload=async(data,apply=true)=>{
    await nav("more");await sub("backup");
    await $("#importFile").setInputFiles({name:"kosten-test.json",mimeType:"application/json",buffer:data});
    if(apply){await $("#applyBackup").click();await msg("Backup übernommen.");}
  };
  const download=async()=>{
    await nav("more");await sub("backup");
    const [file]=await Promise.all([page.waitForEvent("download"),$("#exportBtn").click()]);
    return fs.readFile(await file.path());
  };
  const date=new Date(Date.now()+7*86400000).toISOString().slice(0,10);
  const state={r:[{id:"r",n:"Kartoffeln",st:"Entremetier",u:"kg",y:1,pd:1,a:[{n:"Kartoffeln",a:1,u:"kg"}]}],
    d:[{id:"d",n:"Kartoffelbeilage",c:[{id:"r",q:.2,u:"kg"}]}],
    e:[{id:"e",n:name,date,p:30,ds:["d"],quote:{hours:2.5,rateCents:1800,fixedCents:1000,markup:25}},{id:"e2",n:other,date,p:20,ds:["d"]}],
    prices:[{name:"Kartoffeln",quantity:10,unit:"kg",cents:890}]};
  await $("#stats .stat").first().waitFor();await upload(Buffer.from(JSON.stringify(state)));
  await review(other);assert.equal(await $("#reviewSetBaseline").isEnabled(),false);
  await $("#reviewGoods").fill("0");await save();await close();
  await review();await capture();await checkText(row("total"),/60,34.*Offen/s);
  assert.equal(await $("#reviewRate").inputValue(),"18");
  await $("#reviewGoods").fill("7,30");await $("#reviewHours").fill("3");
  await $("#reviewPurchase").fill("21,40");await checkText(row("total"),/60,34.*Offen/s);
  await $("#reviewExtras").fill("-8");assert.equal(await $("#reviewSave").isEnabled(),false);
  await $("#reviewExtras").fill("8");await $("#reviewNote").fill("2 kg Kartoffeln übrig.");
  await checkText(row("total"),/60,34.*69,30.*\+8,96/s);
  await checkText(row("extras"),/10,00.*8,00.*−2,00/s);
  await checkText($("#reviewTotals"),/Einkauf separat bezahlt: 21,40.*nicht im Ist-Gesamt/s);
  assert.equal(await $("#costReviewDialog").evaluate(x=>x.scrollWidth===x.clientWidth),true);
  await save();await close();

  await short(name,"Einkauf");await $("#priceEditor summary").click();
  await $("#priceOut").getByRole("button",{name:"Bearbeiten",exact:true}).click();
  await $("#priceAmount").fill("20");await $("#savePrice").click();
  await short(name,"Bearbeiten");await $("#ep").fill("40");await $("#saveEvent").click();
  await card(name).getByText("40 Pax",{exact:true}).waitFor();await review();
  await checkText($("#reviewBaseline"),/30 Gäste.*aktuelle Gästezahl weicht/s);
  await checkText(row("total"),/60,34.*69,30.*\+8,96/s);
  page.once("dialog",d=>d.dismiss());await $("#reviewSetBaseline").click();
  await checkText(row("total"),/60,34.*69,30/s);
  page.once("dialog",d=>d.accept());await capture();await checkText(row("total"),/71,00.*69,30.*−1,70/s);
  assert.equal(await $("#reviewNote").inputValue(),"2 kg Kartoffeln übrig.");await close();

  const exported=await download(),data=JSON.parse(exported),cost=data.e.find(e=>e.id==="e").costReview;
  assert.equal(cost.actual.purchase,2140);assert.equal(cost.baseline.pax,40);assert.equal(cost.actual.goods,730);
  const invalid=JSON.parse(exported);invalid.e[0].costReview.actual.extras=-1;
  await upload(Buffer.from(JSON.stringify(invalid)),false);await $("#backupStatus").getByText(/Soll-Ist-Kostenstand im Backup ist ungültig/).waitFor();
  await upload(Buffer.from(JSON.stringify({...state,e:[]})));await upload(exported);
  await page.reload();await $("#stats .stat").first().waitFor();await review();
  await checkText(row("total"),/71,00.*69,30.*−1,70/s);
  await close();await short(name,"Duplizieren");await $("#cancelEvent").click();
  await review(name+" – Kopie");assert.equal(await $("#reviewGoods").inputValue(),"");
  await checkText($("#reviewBaseline"),/Noch kein Soll-Stand/);await close();
  await review(other);assert.equal(await $("#reviewGoods").inputValue(),"0");
  assert.deepEqual(errors,[]);
  console.log("Soll-Ist passed: frozen baseline, partial zero/invalid inputs, cash purchases isolated, variance, explicit rebaseline, reload, backups, isolated clone & 320px.");
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1;});
