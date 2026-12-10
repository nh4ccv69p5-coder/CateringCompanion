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
    const budget=$("#shoppingBudget");
    const open=async(name)=>{await nav("events");await card(name).getByRole("button",{name:"Einkauf",exact:true}).click();};
    const price=async(name,quantity,unit,amount)=>{
      await $("#priceName").fill(name);await $("#priceQuantity").fill(quantity);
      await $("#priceUnit").selectOption(unit);await $("#priceAmount").fill(amount);await $("#savePrice").click();
    };
    const state={r:[{id:"r",n:"Kartoffelbeilage",st:"Entremetier",u:"kg",y:1,pd:1,a:[
      {n:"Kartoffeln",a:6,u:"kg",pack:10,packUnit:"kg"},{n:"Milch",a:.75,u:"l"}
    ]}],d:[{id:"d",n:"Beilage",c:[{id:"r",q:1,u:"kg"}]}],e:[
      {id:"a",n:"Hochzeit",date:dayIn(1),p:1,ds:["d"]},
      {id:"b",n:"Firmenlunch",date:dayIn(2),p:1,ds:["d"]}
    ],x:[],shop:[]};
    await $("#stats .stat").first().waitFor();
    await nav("more");
    await page.locator('[data-s=backup]').click();
    await $("#importFile").setInputFiles({name:"v118.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(state))});
    await page.locator("#applyBackup").click();
    await page.locator("#backupStatus").getByText("Backup übernommen.", {exact:true}).waitFor();
    await page.locator('[data-s=recipes]').click();
    await nav("events");await card("Hochzeit").waitFor();
    await open("Hochzeit");
    assert.match(await budget.innerText(),/Noch keine Summe/);
    await $("#priceEditor summary").click();
    await price("Kartoffel","1","kg","0,89");
    assert.match(await line("Kartoffeln").innerText(),/Preis für anderes Gebinde/);
    assert.match(await budget.innerText(),/2 Positionen ohne passenden Preis/);
    await price("Kartoffeln","10000","g","8,90");
    assert.match(await line("Kartoffeln").innerText(),/10 kg.*8,90\s*€/s);
    assert.match(await budget.innerText(),/Bekannte Einkaufskosten.*8,90/s);
    assert.match(await budget.innerText(),/1 Position ohne passenden Preis/);
    await price("Milch","1","l","1,80");
    assert.match(await line("Milch").innerText(),/1,35\s*€/);
    assert.match(await budget.innerText(),/Geschätzte Einkaufskosten.*10,25/s);
    await line("Kartoffeln").getByRole("checkbox").check();
    assert.match(await budget.innerText(),/10,25/);

    await $("#shopEvent").selectOption("");
    assert.match(await line("Kartoffeln").innerText(),/20 kg.*17,80/s);
    assert.match(await budget.innerText(),/20,50/);
    await open("Hochzeit");
    await $(".stock-card").filter({has:page.getByText("Vorrat",{exact:true})}).locator("summary").click();
    await $("#stockName").fill("Kartoffel");await $("#stockAmount").fill("6");await $("#stockUnit").selectOption("kg");await $("#saveStock").click();
    await $("#useStock").check();
    assert.match(await budget.innerText(),/1,35/);
    assert.match(await line("Kartoffeln").innerText(),/Im Vorrat.*0,00/is);
    const [download]=await Promise.all([page.waitForEvent("download"),$("#exportShopping").click()]);
    const csv=await fs.readFile(await download.path(),"utf8");
    assert.match(csv,/"Kosten \(EUR\)"/);
    assert.match(csv,/"Milch";"0,75";"l";[^\r\n]*;"1,35"/);
    await page.reload();await $("#stats .stat").first().waitFor();
    await open("Hochzeit");
    assert.equal(await $("#useStock").isChecked(),true);
    assert.match(await budget.innerText(),/1,35/);
    await $("#useStock").uncheck();assert.match(await budget.innerText(),/10,25/);
    const size=await page.evaluate(()=>({w:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));
    assert.equal(size.w,390);assert.equal(size.scroll,size.w);
    assert.deepEqual(errors,[]);
    console.log("Price budget passed: pack mismatch, full packs, partial/complete totals, optional stock, verified CSV and mobile persistence.");
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
