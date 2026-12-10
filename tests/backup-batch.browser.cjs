const assert=require("node:assert/strict");
const fs=require("node:fs/promises");
const { chromium }=require("playwright");
function dayIn(days){
  const date=new Date();date.setHours(12,0,0,0);date.setDate(date.getDate()+days);
  return [date.getFullYear(),date.getMonth()+1,date.getDate()].map(x=>String(x).padStart(2,"0")).join("-");
}

(async()=>{
  const browser=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
  try{
    const page=await browser.newPage({viewport:{width:320,height:780},isMobile:true,hasTouch:true,locale:"de-DE"});
    page.setDefaultTimeout(5000);
    const errors=[];
    page.on("pageerror",error=>errors.push(error.message));
    await page.route("https://cdn.jsdelivr.net/**",route=>route.abort());
    await page.goto(process.env.CC_URL||"http://localhost:8000");
    const $=s=>page.locator(s);
    const nav=name=>$('nav [data-p='+name+']').click();
    const card=name=>$("#eventCards .mini").filter({has:page.getByText(name,{exact:true})});
    const shortcut=async(name,button)=>{
      await nav("events");await card(name).getByRole("button",{name:button,exact:true}).click();
    };
    const transfer=async data=>{
      await nav("more");await $('[data-s=backup]').click();await $("#importFile").setInputFiles({name:"testsicherung.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(data))});
    };
    const apply=async()=>{
      await $("#applyBackup").click();
      await $("#backupStatus").getByText("Backup übernommen.",{exact:true}).waitFor();
    };
    const exportState=async()=>{
      await nav("more");await $('[data-s=backup]').click();
      const [download]=await Promise.all([page.waitForEvent("download"),$("#exportBtn").click()]);
      return JSON.parse(await fs.readFile(await download.path(),"utf8"));
    };

    const name="Audit-Dinner";
    const state={r:[{id:"r",n:"Dessert",st:"Patisserie",u:"stk",y:20,p:20,pd:1,roundBatch:true,a:[{n:"Sahne",a:2,u:"l"}]}],
      d:[{id:"a",n:"Stückvariante",c:[{id:"r",q:1,u:"stk"}]},{id:"b",n:"Paxvariante",c:[{id:"r",q:1,u:"pax"}]}],
      e:[{id:"e",n:name,date:dayIn(1),p:10,ds:["a","b"],quote:{hours:0,fixedCents:0,markup:0}}],
      x:["e_r_stk","e_r_pax"],shop:[],prices:[{name:"Sahne",quantity:1,unit:"l",cents:200}],stock:[],prepDone:[]};
    await $("#stats .stat").first().waitFor();
    await transfer(state);
    await $("#backupPreview").waitFor();
    assert.match(await $("#backupSummary").innerText(),/1 Rezept, 2 Gerichte, 1 Event/);
    await nav("events");assert.equal(await card(name).count(),0);
    await nav("more");await apply();
    await shortcut(name,"Produktion");
    assert.equal(await $("#productionOut .pcheck").count(),1);
    assert.equal(await $("#productionOut .pcheck").isChecked(),true);
    assert.match(await $("#productionOut").innerText(),/Produktion 20 stk.*Bedarf 20 stk/s);
    await shortcut(name,"Einkauf");
    assert.equal(await $("#shoppingOut .shopqty b").innerText(),"2 l");
    assert.match(await $("#shoppingBudget").innerText(),/4,00\s*€/);
    await shortcut(name,"Kalkulation");
    assert.match(await $("#quoteTotals").innerText(),/Zutatenverbrauch\s*4,00.*Selbstkosten pro Pax\s*0,40/s);
    await $("#eventQuoteClose").click();

    // Unrelated JSON is rejected, and cancelling a valid preview leaves the same data.
    await transfer({});
    await $("#backupStatus").getByText(/Deine Daten wurden nicht geändert/).waitFor();
    assert.equal(await $("#backupPreview").isVisible(),false);
    await nav("events");await card(name).waitFor();
    await transfer({r:[],d:[],e:[]});
    await $("#cancelBackup").click();
    await nav("events");await card(name).waitFor();

    const exported=await exportState();
    assert.equal(exported.e[0].quote.fixedCents,0);
    assert.equal(exported.prices[0].cents,200);
    assert.deepEqual(exported.x,["e_r_stk","e_r_pax"]);
    await transfer({r:[],d:[],e:[]});await apply();
    await page.reload();await $("#stats .stat").first().waitFor();
    await nav("events");assert.equal(await card(name).count(),0);
    await nav("more");
    assert.equal(await $("#recipeCards .mini").count(),0);
    await $('[data-s=backup]').click();await $("#undoBackup").click();
    await $("#backupPreview").waitFor();
    assert.match(await $("#backupSummary").innerText(),/Vorheriger Stand/);
    await apply();
    await shortcut(name,"Einkauf");
    assert.equal(await $("#shoppingOut .shopqty b").innerText(),"2 l");
    for(const viewport of [{width:320,height:780},{width:1280,height:840}]){
      await page.setViewportSize(viewport);
      for(const tab of ["today","events","production","shopping","more"]){
        await nav(tab);
        const size=await page.evaluate(()=>({w:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));
        assert.equal(size.w,viewport.width);
        assert.equal(size.scroll,size.w,tab+" at "+viewport.width+"px");
      }
    }
    assert.deepEqual(errors,[]);
    console.log("Backup and batch audit passed: invalid/cancelled backups preserve data, confirmed restore persists and can be undone after reload, mixed-unit batch is shared, old checks and quote values survive, 320px and desktop.");
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
