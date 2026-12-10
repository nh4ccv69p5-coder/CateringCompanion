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
    page.on("dialog",dialog=>dialog.accept());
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
    const recipe=(id,n,st,y,u,a,prep=[],options={})=>({id,n,st,y,u,a,prep,pd:1,active:20,...options});
    const ing=(n,a,u)=>({n,a,u});
    const component=(id,q,u)=>({id,q,u});
    const events=[
      {id:"breakfast",n:"Frühstück",date:dayIn(1),p:25,ds:["fruit-dish"]},
      {id:"lunch",n:"Firmenlunch",date:dayIn(2),p:60,ds:["fruit-dish"]},
      {id:"wedding",n:"Hochzeit",date:dayIn(3),p:80,ds:["dessert-dish","fruit-dish","bad-dish"],meta:{service:"19:30"}},
      {id:"archive",n:"Crew-Essen",date:dayIn(-3),p:15,ds:["pax-dish"]}
    ];
    const data={r:[
      recipe("creme","Crème brûlée","Patisserie",20,"stk",[ing("Sahne",2,"l")],
        [{id:"cream",text:"Crème abflämmen",phase:"before-service"}],{roundBatch:true}),
      recipe("fruit","Obstsalat","Gardemanger",2,"kg",[ing("Apfel",2,"kg")],
        [{id:"fruit",text:"Obst schneiden",phase:"day-before"}],{p:20}),
      recipe("wrong","Püree","Entremetier",5,"kg",[ing("Kartoffeln",4,"kg")])
    ],d:[
      {id:"dessert-dish",n:"Crème brûlée",c:[component("creme",1,"stk")]},
      {id:"fruit-dish",n:"Frischer Obstsalat",c:[component("fruit",0.1,"kg")]},
      {id:"bad-dish",n:"Beilage mit falscher Einheit",c:[component("wrong",0.2,"l")]},
      {id:"pax-dish",n:"Obstsalat pro Gast",c:[component("fruit",1,"pax")]}
    ],e:events,x:[],shop:[]};
    await $("#stats .stat").first().waitFor();
    await nav("more");
    await page.locator('[data-s=backup]').click();
    await $("#importFile").setInputFiles({name:"four-events.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(data))});
    await page.locator("#applyBackup").click();
    await page.locator("#backupStatus").getByText("Backup übernommen.", {exact:true}).waitFor();
    await page.locator('[data-s=recipes]').click();
    await nav("events");await card("Hochzeit").waitFor();
    await shortcut("Hochzeit","Einkauf");
    assert.match(await $("#shoppingCheck").innerText(),/Einheit l passt nicht zur Rezeptbasis \(kg\)/);
    assert.doesNotMatch(await $("#shoppingOut").innerText(),/Kartoffeln|0 kg/);
    await shortcut("Hochzeit","Produktion");
    assert.match(await $("#productionCheck").innerText(),/Beilage mit falscher Einheit/);
    assert.doesNotMatch(await $("#productionOut").innerText(),/Produktion 0|Püree/);

    await nav("events");
    await card("Hochzeit").getByRole("button",{name:"Bearbeiten",exact:true}).click();
    await $("#ep").fill("85");
    await $("#previewEventChanges").click();
    let preview=await $("#eventChangePreview").innerText();
    assert.match(preview,/80 → 85 Pax/);
    assert.match(preview,/Crème brûlée\s*\+20 stk\s*80 → 100/);
    assert.match(preview,/Sahne\s*\+2 l\s*8 → 10/);
    assert.match(preview,/Teilplan/);
    assert.match(await card("Hochzeit").innerText(),/80 Pax/);
    await $("#saveEvent").click();
    await card("Hochzeit").getByText("85 Pax",{exact:true}).waitFor();
    await card("Hochzeit").getByText("Letzte Mengenänderung",{exact:true}).click();
    assert.match(await card("Hochzeit").locator(".event-changes").innerText(),/\+20 stk/);
    await shortcut("Hochzeit","Einkauf");
    assert.match(await $("#shoppingOut").innerText(),/Sahne\s*10 l/);

    // Fifth event, created through the Function importer: unknown and merely
    // similar dishes remain open rather than silently disappearing.
    await nav("more");
    await $('[data-s=function]').click();
    await $("#functionText").fill(["Event: Gala","Datum: "+dayIn(18),"Pax: 110","Service: 20:15",
      "Menü: Crème brûlée; Frischer Obstsalat Special; Unbekanntes Gericht"].join("\n"));
    await $("#parseFunction").click();
    assert.deepEqual(await $(".functionDishSelect").evaluateAll(xs=>xs.map(x=>x.value)),["dessert-dish","",""]);
    await $("#createFunctionEvent").click();await card("Gala").waitFor();
    await shortcut("Gala","Einkauf");
    assert.match(await $("#shoppingCheck").innerText(),/Unbekanntes Gericht.*noch keinem Gericht zugeordnet/);
    await page.reload();await $("#stats .stat").first().waitFor();
    await shortcut("Gala","Einkauf");
    await $("#shoppingCheck").getByRole("button",{name:"Event bearbeiten",exact:true}).click();
    assert.equal(await $(".unassigned-select").count(),2);
    await $(".unassigned-select").first().selectOption("dish:fruit-dish");
    await $(".unassigned-select").nth(1).selectOption("skip:");
    await $("#saveEvent").click();await $("#eventTitle").getByText("Neues Event").waitFor();
    await shortcut("Gala","Einkauf");
    assert.equal(await $("#shoppingCheck").isVisible(),false);
    assert.match(await $("#shoppingOut").innerText(),/Apfel/);
    assert.match(await $("#shoppingOut").innerText(),/Sahne\s*12 l/);
    assert.match(await card("Gala").innerText(),/20:15/);

    await shortcut("Hochzeit","Prep-Plan");
    await $("#prepOut").getByRole("checkbox",{name:/Crème abflämmen/}).check();
    await shortcut("Hochzeit","Prep-Zettel");
    const dialog=$("#eventPrintDialog"),sheet=$("#eventPrintPreview");
    await dialog.waitFor();
    await $("#eventPrintStation").selectOption("Patisserie");
    assert.match(await sheet.innerText(),/Hochzeit.*Patisserie.*85.*19:30/s);
    assert.match(await sheet.innerText(),/100 stk/);
    assert.doesNotMatch(await sheet.innerText(),/Obst schneiden/);
    assert.equal(await sheet.getByRole("img",{name:"Erledigt",exact:true}).count(),1);
    assert.match(await sheet.innerText(),/Vor der Produktion prüfen/);
    await $("#eventPrintStation").selectOption("Gardemanger");
    assert.match(await sheet.innerText(),/Obst schneiden/);
    assert.doesNotMatch(await sheet.innerText(),/Crème abflämmen/);
    await page.evaluate(()=>{window.print=()=>{window.printInvoked=true;};});
    assert.equal(await $("#eventPrintSheet").isVisible(),false);
    await $("#eventPrintGo").click();
    assert.equal(await page.evaluate(()=>window.printInvoked),true);
    await page.emulateMedia({media:"print"});
    assert.equal(await $(".app").isVisible(),false);
    assert.match(await $("#eventPrintSheet").innerText(),/Gardemanger/);
    assert.equal(await $("#eventPrintSheet").isVisible(),true);
    await page.emulateMedia({media:"screen"});
    await page.evaluate(()=>window.dispatchEvent(new Event("afterprint")));
    await $("#eventPrintClose").click();

    await nav("events");await $("#eventView").selectOption("archived");
    await card("Crew-Essen").getByRole("button",{name:"Produktion",exact:true}).click();
    assert.match(await $("#productionOut").innerText(),/Produktion 1,5 kg/);
    assert.match(await $("#productionOut").innerText(),/Bedarf 15 pax/);
    assert.equal(await $("#productionCheck").isVisible(),false);

    const view=await page.evaluate(()=>({w:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));
    assert.equal(view.w,390);assert.equal(view.scroll,view.w);
    assert.deepEqual(errors,[]);
    console.log("Event enhancements: five events, invalid units, resolved import, 80 → 85 pax delta, isolated print layout, mobile and no browser errors.");
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
