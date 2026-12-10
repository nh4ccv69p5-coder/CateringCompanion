const assert=require("node:assert/strict");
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
    const shortcut=async(name,button)=>{
      await nav("events");
      await card(name).getByRole("button",{name:button,exact:true}).click();
    };
    const quote=()=>$("#quoteTotals").innerText();
    const state={r:[{id:"r",n:"Kartoffelbeilage",st:"Entremetier",u:"kg",y:1,pd:1,a:[
      {n:"Kartoffeln",a:1,u:"kg",pack:10,packUnit:"kg"}
    ]}],d:[{id:"d",n:"Beilage",c:[{id:"r",q:.2,u:"kg"}]}],e:[
      {id:"a",n:"Hochzeit",date:dayIn(1),p:30,ds:["d"]},
      {id:"b",n:"Firmenlunch",date:dayIn(2),p:25,ds:["d"]}
    ],prices:[{name:"Kartoffel",quantity:10,unit:"kg",cents:890}],stock:[{name:"Kartoffeln",amount:6,unit:"kg"}],useStock:true,x:[],shop:[]};
    await $("#stats .stat").first().waitFor();
    await nav("more");
    await page.locator('[data-s=backup]').click();
    await $("#importFile").setInputFiles({name:"v119.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(state))});
    await page.locator("#applyBackup").click();
    await page.locator("#backupStatus").getByText("Backup übernommen.", {exact:true}).waitFor();
    await page.locator('[data-s=recipes]').click();
    await nav("events");await card("Hochzeit").waitFor();
    await shortcut("Hochzeit","Einkauf");
    assert.match(await $("#shoppingBudget").innerText(),/0,00\s*€/);
    await shortcut("Hochzeit","Kalkulation");
    assert.match(await quote(),/Zutatenverbrauch\s*5,34\s*€/);
    assert.match(await quote(),/Bekannte Teilsumme/);
    assert.doesNotMatch(await quote(),/Selbstkosten pro Pax|Angebotssumme/);
    await $("#quoteHours").fill("2,5");await $("#quoteRate").fill("18,00");
    await $("#quoteFixed").fill("-10");
    assert.equal(await $("#eventQuoteSave").isEnabled(),false);
    assert.doesNotMatch(await quote(),/Angebotssumme/);
    await $("#quoteFixed").fill("10");await $("#quoteMarkup").fill("25");
    assert.match(await quote(),/Arbeitszeit\s*45,00.*Pauschalen\s*10,00/s);
    assert.match(await quote(),/Selbstkosten gesamt\s*60,34.*Selbstkosten pro Pax\s*2,01/s);
    assert.match(await quote(),/Vorschlag pro Pax \(aufgerundet\)\s*2,52.*Angebotssumme\s*75,60/s);
    await $("#eventQuoteSave").click();
    await $("#eventQuoteStatus").getByText("Kalkulation gespeichert.",{exact:true}).waitFor();
    await $("#eventQuoteClose").click();
    await shortcut("Firmenlunch","Kalkulation");
    assert.equal(await $("#quoteHours").inputValue(),"");
    await $("#eventQuoteClose").click();

    await page.reload();await $("#stats .stat").first().waitFor();
    await shortcut("Hochzeit","Kalkulation");
    assert.equal(await $("#quoteHours").inputValue(),"2,5");
    assert.match(await quote(),/75,60/);
    await $("#eventQuoteClose").click();
    await shortcut("Hochzeit","Bearbeiten");
    await $("#ep").fill("40");await $("#saveEvent").click();
    await card("Hochzeit").getByText("40 Pax",{exact:true}).waitFor();
    await shortcut("Hochzeit","Kalkulation");
    assert.match(await quote(),/Zutatenverbrauch\s*7,12.*Selbstkosten gesamt\s*62,12.*78,00/s);
    await $("#eventQuoteClose").click();

    await shortcut("Hochzeit","Einkauf");
    await $("#priceEditor summary").click();
    await $("#priceOut").getByRole("button",{name:"Entfernen",exact:true}).click();
    await shortcut("Hochzeit","Kalkulation");
    assert.match(await quote(),/1 Zutat ohne Preis/);
    assert.doesNotMatch(await quote(),/Vorschlag pro Pax|Angebotssumme/);
    const size=await page.evaluate(()=>({w:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));
    assert.equal(size.w,390);assert.equal(size.scroll,size.w);
    assert.deepEqual(errors,[]);
    console.log("Event quote passed: ingredient consumption despite full stock, labor and fees, rounded per-pax quote, incomplete prices, persistence, pax changes and mobile layout.");
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
