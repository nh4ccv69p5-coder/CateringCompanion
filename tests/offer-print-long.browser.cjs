const assert=require("node:assert/strict");
const { chromium,webkit }=require("playwright");
(async()=>{
 const browser=process.env.CC_WEBKIT?await webkit.launch():await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
 try{
  const page=await browser.newPage({viewport:{width:320,height:780},isMobile:true,hasTouch:true,locale:"de-DE"});
  const errors=[];page.on("pageerror",error=>errors.push(error.message));page.setDefaultTimeout(8000);
  await page.route("https://cdn.jsdelivr.net/**",route=>route.abort());
  await page.addInitScript(()=>{window.print=()=>{window.printCalled=(window.printCalled??0)+1}});
  await page.goto(process.env.CC_URL||"http://localhost:8000");
  const $=s=>page.locator(s);
  const date=new Date(Date.now()+7*86400000).toISOString().slice(0,10);
  const title="Sommerfest – "+("UngewöhnlichLangeBezeichnung".repeat(16))+" TITELENDE";
  const menu=Array.from({length:90},(_,i)=>`Menüposition ${String(i+1).padStart(3,"0")} · Geschmortes Gemüse & Kräuter vom Garten`);
  const note="Erste Zeile\n"+("Ein langer Text für die Freigabe. ".repeat(28))+" HINWEISENDE";
  const state={r:[],d:[],e:[{id:"a",n:"Event mit langem Menü",date,p:85,ds:[],meta:{teamNotes:"INTERN_NICHT_EXPORTIEREN"},
   offers:[{title,menu,note,date,savedOn:date,version:1,pax:85,perPaxCents:2540,totalCents:215900}]}]};
  await $("#stats .stat").first().waitFor();
  await $('nav [data-p=more]').click();await $('[data-s=backup]').click();
  await $("#importFile").setInputFiles({name:"lange-angebotsliste.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(state))});
  await $("#applyBackup").click();await page.getByText("Backup übernommen.",{exact:true}).waitFor();
  await $('nav [data-p=events]').click();
  await $("#eventCards").getByRole("button",{name:"Kalkulation",exact:true}).click();
  await page.getByRole("button",{name:"Stand 1 öffnen"}).click();
  assert.equal(await page.evaluate(()=>document.activeElement.id),"offerPreview");
  assert.equal(await $("#offerPreviewBody h2").textContent(),title);
  assert.equal(await $("#offerPreviewBody li").count(),90);
  assert.equal(await $("#offerPreviewBody .offer-note").textContent(),note);
  const size=await $("#eventQuoteDialog").evaluate(el=>({width:el.clientWidth,scroll:el.scrollWidth}));
  assert.equal(size.width,size.scroll);
  await $("#offerPrint").click();
  assert.equal(await page.evaluate(()=>window.printCalled),1);
  await page.emulateMedia({media:"print"});
  assert.equal(await $("#offerPrintSheet").isVisible(),true);assert.equal(await $(".app").isVisible(),false);
  if(process.env.LONG_PDF&&!process.env.CC_WEBKIT)await page.pdf({path:process.env.LONG_PDF,preferCSSPageSize:true});
  await page.evaluate(()=>window.dispatchEvent(new Event("afterprint")));
  await page.emulateMedia({media:"screen"});assert.equal(await $("#offerPrintSheet").isVisible(),false);
  assert.deepEqual(errors,[]);
  console.log("Long offer print passed: intact long title, 90 menu entries, intact notes and 320px no overflow.");
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1;});
