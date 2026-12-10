const assert=require("node:assert/strict");
const { chromium }=require("playwright");
const fixture=require("./fixtures/shopping-import.json");

function dayIn(days){
  const date=new Date();date.setHours(12,0,0,0);date.setDate(date.getDate()+days);
  return [date.getFullYear(),date.getMonth()+1,date.getDate()].map(x=>String(x).padStart(2,"0")).join("-");
}

(async()=>{
  const browser=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
  try{
    const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,locale:"de-DE"});
    const page=await context.newPage();
    const url=process.env.CC_URL||"http://localhost:8000";
    await context.grantPermissions(["clipboard-read","clipboard-write"],{origin:new URL(url).origin});
    page.setDefaultTimeout(5000);
    const errors=[];
    page.on("pageerror",error=>errors.push(error.message));
    await page.route("https://cdn.jsdelivr.net/**",route=>route.abort());
    await page.goto(url);
    const $=s=>page.locator(s);
    const nav=name=>$('nav [data-p='+name+']').click();
    const card=name=>$("#eventCards .mini").filter({has:page.getByText(name,{exact:true})});
    const save=async()=>{await $("#saveEvent").click();await page.getByRole("heading",{name:"Neues Event",exact:true}).waitFor();};
    const open=async(name)=>{await card(name).getByRole("button",{name:"Briefing",exact:true}).click();await $("#eventBriefDialog").waitFor();};
    const close=()=>$("button#eventBriefClose").click();
    const text=()=>$("#eventBriefText").inputValue();
    const base=fixture.e[0],name="Frühstück Müller";
    const state={...fixture,e:[
      {...base,id:"current",n:name,date:dayIn(1),meta:{service:"19:30",location:"Wintergarten",contact:"Privatkontakt Test",notes:"Interne Importnotiz Test",allergies:"2x glutenfrei",unassignedDishes:["Offenes Gericht"]}},
      {...base,id:"archive",n:"Frühstück archiviert",date:dayIn(-3),meta:{location:"Altbau"}}
    ]};
    await $("#stats .stat").first().waitFor();
    await nav("more");
    await page.locator('[data-s=backup]').click();
    await $("#importFile").setInputFiles({name:"old.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(state))});
    await page.locator("#applyBackup").click();
    await page.locator("#backupStatus").getByText("Backup übernommen.", {exact:true}).waitFor();
    await page.locator('[data-s=recipes]').click();
    await nav("events");await card(name).waitFor();
    await $("#eventSearch").fill("mueller wintergarten");
    assert.equal(await $("#eventCards .mini").count(),1);
    await $("#eventSearch").fill("privatkontakt");
    assert.match(await $("#eventCards").innerText(),/Keine passenden Events/);
    await $("#eventSearch").fill("Altbau");
    assert.equal(await $("#eventCards .mini").count(),0);
    await $("#eventView").selectOption("archived");
    await card("Frühstück archiviert").waitFor();
    await $("#eventView").selectOption("upcoming");
    await $("#eventSearch").fill("");

    await card(name).getByRole("button",{name:"Bearbeiten",exact:true}).click();
    await $("#eventExtra summary").click();
    assert.equal(await $("#eventDietary").inputValue(),"2x glutenfrei");
    await $("#eventLocation").fill("Großer Saal");
    await $("#eventTeamNotes").fill("Buffet ab 16 Uhr\nKühlbox links");
    await $("#eventSearch").fill("nicht vorhanden");
    assert.equal(await $(".dishPick").first().isChecked(),true);
    await $("#eventSearch").fill("");
    await save();await card(name).getByText(/Großer Saal/).waitFor();

    await open(name);
    assert.match(await text(),/Frühstück Müller.*19:30.*Großer Saal.*Kartoffel-Testgericht.*1 offener Hinweis.*Buffet ab 16 Uhr\nKühlbox links/s);
    assert.doesNotMatch(await text(),/glutenfrei|Privatkontakt|Interne Importnotiz/);
    await $("#eventBriefDietary").check();
    assert.match(await text(),/Sonderkost \(eingetragen, nicht überprüft\):\n2x glutenfrei/);
    await $("#eventBriefCopy").click();
    await $("#eventBriefFeedback").getByText("Text kopiert.",{exact:true}).waitFor();
    assert.equal(await page.evaluate(()=>navigator.clipboard.readText()),await text());
    await close();
    await open(name);
    assert.equal(await $("#eventBriefDietary").isChecked(),false);
    assert.doesNotMatch(await text(),/glutenfrei/);
    await page.evaluate(()=>{Object.defineProperty(navigator.clipboard,"writeText",{configurable:true,value:()=>Promise.reject(new Error("blocked"))});});
    await $("#eventBriefCopy").click();
    await $("#eventBriefFeedback").getByText(/manuell kopieren/).waitFor();
    assert.equal(await $("#eventBriefText").evaluate(e=>e.selectionEnd-e.selectionStart), (await text()).length);
    await close();

    // Newly created events can use the same event details without importing.
    await $("#en").fill("Manuelles Buffet");
    await $("#ed").fill(dayIn(4));await $("#ep").fill("25");
    await $("#eventExtra summary").click();
    await $("#eventLocation").fill("Terrasse");
    await $("#eventTeamNotes").fill("Tische aufstellen");
    await $(".dishPick").first().check();
    await save();await card("Manuelles Buffet").waitFor();
    await page.reload();await $("#stats .stat").first().waitFor();await nav("events");
    await $("#eventSearch").fill("Terrasse");
    await open("Manuelles Buffet");
    assert.match(await text(),/25 Pax.*Terrasse.*Tische aufstellen/s);
    assert.equal(await $("#eventBriefDietaryLabel").isVisible(),false);
    const size=await page.evaluate(()=>({w:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));
    assert.equal(size.w,390);assert.equal(size.scroll,size.w);
    assert.deepEqual(errors,[]);
    console.log("Event briefing passed: search across active/archive, manual and imported fields, opt-in dietary copy, clipboard fallback and mobile layout.");
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
