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
    const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,locale:"de-DE"});
    page.setDefaultTimeout(5000);
    const errors=[];
    page.on("pageerror",error=>errors.push(error.message));
    await page.route("https://cdn.jsdelivr.net/**",route=>route.abort());
    await page.goto(process.env.CC_URL||"http://localhost:8000");
    const $=s=>page.locator(s);
    const nav=name=>$('nav [data-p='+name+']').click();
    const card=name=>$("#eventCards .mini").filter({has:page.getByText(name,{exact:true})});
    const line=name=>$("#shoppingOut .shopline").filter({has:page.getByText(name,{exact:true})});
    const open=async(name)=>{
      await nav("events");
      await card(name).getByRole("button",{name:"Einkauf",exact:true}).click();
    };
    const download=async()=>{
      const [file]=await Promise.all([page.waitForEvent("download"),$("#exportShopping").click()]);
      return {name:file.suggestedFilename(),content:await fs.readFile(await file.path(),"utf8")};
    };
    const recipe=(id,n,ingredient)=>({id,n,st:"Entremetier",u:"kg",y:1,pd:1,a:[ingredient]});
    const data={r:[
      recipe("pot","Kartoffelbeilage",{n:"Kartoffeln",a:12,u:"kg",pack:10,packUnit:"kg"}),
      recipe("sauce","Jus",{n:"Rotwein",a:2,u:"l"})
    ],d:[
      {id:"duo",n:"Beilage",c:[{id:"pot",q:1,u:"kg"}]},
      {id:"later",n:"Rotweinjus",c:[{id:"sauce",q:1,u:"kg"}]}
    ],e:[
      {id:"a",n:"Hochzeit",date:dayIn(1),p:1,ds:["duo"]},
      {id:"b",n:"Firmenlunch",date:dayIn(2),p:1,ds:["duo"]},
      {id:"c",n:"Gala",date:dayIn(20),p:1,ds:["later"]}
    ],x:[],shop:[]};
    await $("#stats .stat").first().waitFor();
    await nav("more");
    await page.locator('[data-s=backup]').click();
    await $("#importFile").setInputFiles({name:"old.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(data))});
    await page.locator("#applyBackup").click();
    await page.locator("#backupStatus").getByText("Backup übernommen.", {exact:true}).waitFor();
    await page.locator('[data-s=recipes]').click();
    await nav("events");await card("Hochzeit").waitFor();
    await nav("more");
    await $("#rn").fill("Madeleines mit Zesten");
    await $("#ring").fill("Salz | 1 | g");
    await $("#recipeQuickImport summary").click();
    await $("#recipeImportText").fill("125 g Butter\nMehl 250 g\n4 Eier\n½ TL Zitronenzesten\nEtwas Vanille");
    await $("#reviewRecipeImport").click();
    assert.match(await $("#recipeImportOut").innerText(),/4 erkannt/);
    assert.match(await $("#recipeImportOut").innerText(),/Nicht übernommen.*Etwas Vanille/s);
    assert.equal(await $("#ring").inputValue(),"Salz | 1 | g");
    await $("#applyRecipeImport").click();
    assert.equal(await $("#ring").inputValue(),"Salz | 1 | g\nButter | 125 | g\nMehl | 250 | g\nEier | 4 | stk\nZitronenzesten | 0.5 | TL");
    assert.equal(await $("#applyRecipeImport").isEnabled(),false);
    await $("#saveRecipe").click();
    await $("#recipeCards").getByText("Madeleines mit Zesten",{exact:true}).waitFor();

    await open("Hochzeit");
    assert.equal(await $("#useStock").isChecked(),false);
    assert.equal(await line("Kartoffeln").locator(".shopqty b").innerText(),"20 kg");
    await $(".stock-card summary").click();
    await $("#stockName").fill("Kartoffel");
    await $("#stockAmount").fill("6000");
    await $("#stockUnit").selectOption("g");
    await $("#saveStock").click();
    assert.match(await $("#stockOut").innerText(),/Kartoffeln.*6 kg/s);
    assert.equal(await line("Kartoffeln").locator(".shopqty b").innerText(),"20 kg");
    await $("#useStock").check();
    assert.equal(await line("Kartoffeln").locator(".shopqty b").innerText(),"10 kg");
    assert.match(await line("Kartoffeln").innerText(),/aus Vorrat 6 kg/);
    const file=await download();
    assert.match(file.name,/^Einkauf-Hochzeit-/);
    assert.match(file.content,/"Kartoffeln";"10";"kg";"Bestellen";"Gemüse & Obst";"12";"6";"Nein"/);
    await $("#shopEvent").selectOption("");
    assert.equal(await line("Kartoffeln").locator(".shopqty b").innerText(),"20 kg");
    assert.match(await line("Kartoffeln").innerText(),/Gesamtbedarf 24 kg · aus Vorrat 6 kg/);
    await line("Kartoffeln").getByRole("checkbox").check();
    const combined=await download();
    assert.match(combined.name,/^Einkauf-Sammelliste-/);
    assert.match(combined.content,/"Sammelliste · 7 Tage";"Kartoffeln";"20";"kg"/);
    assert.match(combined.content,/"24";"6";"Ja"/);
    assert.doesNotMatch(combined.content,/Rotwein|Gala/);

    await open("Hochzeit");
    assert.equal(await line("Kartoffeln").getByRole("checkbox").isChecked(),false);
    await $("#stockOut").getByRole("button",{name:"Bearbeiten",exact:true}).click();
    await $("#stockAmount").fill("12");
    await $("#saveStock").click();
    assert.equal(await $("#stockOut .stock-row").count(),1);
    assert.match(await line("Kartoffeln").innerText(),/Im Vorrat/i);
    assert.equal(await line("Kartoffeln").getByRole("checkbox").count(),0);
    const covered=await download();
    assert.match(covered.content,/"Kartoffeln";"0";"kg";"Im Vorrat"/);

    await page.reload();await $("#stats .stat").first().waitFor();
    await open("Hochzeit");
    assert.equal(await $("#useStock").isChecked(),true);
    assert.match(await line("Kartoffeln").innerText(),/Im Vorrat/i);
    await $("#useStock").uncheck();
    assert.equal(await line("Kartoffeln").locator(".shopqty b").innerText(),"20 kg");
    assert.equal(await line("Kartoffeln").getByRole("checkbox").isChecked(),false);
    const size=await page.evaluate(()=>({w:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));
    assert.equal(size.w,390);assert.equal(size.scroll,size.w);
    assert.deepEqual(errors,[]);
    console.log("Kitchen updates passed: reviewed recipe import, unit-aware stock in a combined order, separate saved state and real CSV downloads.");
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
