const assert=require("node:assert/strict");const {chromium}=require("playwright");
(async()=>{
 const browser=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true});
  await page.route("https://cdn.jsdelivr.net/**",route=>route.abort());
  await page.goto(process.env.CC_URL||"http://localhost:8000");
  const $=s=>page.locator(s);
  await $("#stats .stat").first().waitFor();
  await $('nav [data-p=more]').click();await $('[data-s=function]').click();
  const uploadText=async(name)=>$("#functionFile").setInputFiles({name:"sheet.txt",mimeType:"text/plain",buffer:Buffer.from("Event: "+name+"\nDatum: 12.12.2026\nPax: 32")});
  await uploadText("Erstes Event");await $("#functionReview").waitFor();
  assert.equal(await $("#frName").inputValue(),"Erstes Event");
  await page.evaluate(()=>{window.Tesseract={createWorker:()=>Promise.reject(new Error("OCR-Dienst nicht erreichbar"))};});
  await $("#functionFile").setInputFiles({name:"scan.png",mimeType:"image/png",buffer:Buffer.from("test data")});
  await $("#functionFileStatus").getByText("OCR-Dienst nicht erreichbar",{exact:true}).waitFor();
  assert.equal(await $("#functionReview").isVisible(),false);
  assert.equal(await $("#createFunctionEvent").isVisible(),false);
  assert.equal(await $("#functionText").inputValue(),"");
  await uploadText("Neuer Versuch");await $("#functionReview").waitFor();
  assert.equal(await $("#frName").inputValue(),"Neuer Versuch");
  console.log("File import error passed: failed OCR hides stale event and a subsequent text import works.");
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
