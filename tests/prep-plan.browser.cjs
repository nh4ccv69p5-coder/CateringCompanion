const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const fixture = require("./fixtures/shopping-import.json");

function dateIn(days){
  const d=new Date();d.setHours(12,0,0,0);d.setDate(d.getDate()+days);
  return [d.getFullYear(),d.getMonth()+1,d.getDate()].map(x=>String(x).padStart(2,"0")).join("-");
}

(async()=>{
  const browser=await chromium.launch({
    ...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})
  });
  try {
    const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,locale:"de-DE"});
    page.setDefaultTimeout(5000);
    const errors=[];
    page.on("pageerror",error=>errors.push(error.message));
    page.on("dialog",dialog=>dialog.accept());
    await page.route("https://cdn.jsdelivr.net/**",route=>route.abort());
    await page.goto(process.env.CC_URL||"http://localhost:8000");
    const $=s=>page.locator(s);
    const nav=pageName=>$('nav [data-p='+pageName+']').click();
    const card=name=>$("#eventCards .mini").filter({has:page.getByText(name,{exact:true})});
    const rows=$("#recipePrepRows .prep-edit-row");
    const steps=$("#prepOut .prep-check");
    const prepStatus=$("#prepCount");
    const names=["Kartoffeln schälen","Töpfe bereitstellen","Püree abschmecken"];
    const check=name=>$("#prepOut").getByRole("checkbox",{name:new RegExp(name)});
    const open=async name=>{
      await nav("events");
      await card(name).getByRole("button",{name:"Prep-Plan",exact:true}).click();
      assert.equal(await $("#prepPlan").evaluate(x=>x.open),true);
    };
    const editRecipe=async()=>{
      await nav("more");
      await $('[data-s=recipes]').click();
      await $("#recipeCards .mini").filter({hasText:"Kartoffel-Test A"}).getByRole("button",{name:"Bearbeiten",exact:true}).click();
    };
    const saveRecipe=async()=>{
      await $("#saveRecipe").click();
      await page.getByRole("heading",{name:"Neues Rezept",exact:true}).waitFor();
    };
    const makeEvent=async(name,days)=>{
      await nav("events");
      await $("#en").fill(name);
      await $("#ed").fill(dateIn(days));
      await $("#ep").fill("25");
      await $(".dishPick").first().check();
      await $(".dishPick").nth(1).check();
      await $("#saveEvent").click();
      await card(name).waitFor();
    };

    // Import a V11.2 backup without any prep fields. Use real UI to set steps.
    await $("#stats .stat").first().waitFor();
    await nav("more");
    const event=fixture.e[0];
    const state={...fixture,r:fixture.r.map((r,i)=>i?{...r,st:"Saucier"}:r),d:[...fixture.d,{id:"dish-2",n:"Zweite Beilage",c:[{id:"recipe-a",q:1,u:"pax"}]}],e:[
      {...event,id:"a",n:"Probe A",date:dateIn(2),meta:{service:"19:00"}},
      {...event,id:"b",n:"Probe B",date:dateIn(3)}
    ]};
    await page.locator('[data-s=backup]').click();
    await $("#importFile").setInputFiles({name:"v112.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(state))});
    await page.locator("#applyBackup").click();
    await page.locator("#backupStatus").getByText("Backup übernommen.", {exact:true}).waitFor();
    await page.locator('[data-s=recipes]').click();
    await open("Probe A");
    assert.match(await $("#prepOut").innerText(),/Keine Prep-Schritte/);
    await editRecipe();
    assert.equal(await rows.count(),0);
    for(const [i,phase] of ["day-before","event-day","before-service"].entries()){
      await $("#addRecipePrep").click();
      await rows.nth(i).locator(".prep-text").fill(names[i]);
      await rows.nth(i).locator(".prep-phase").selectOption(phase);
    }
    await $("#addRecipePrep").click(); // optional empty row is ignored
    await saveRecipe();
    await open("Probe A");
    assert.equal(await steps.count(),3);
    const headers=await $("#prepOut h4").allTextContents();
    assert.match(headers[0],new RegExp("Vortag.*"+dateIn(1)));
    assert.match(headers[1],new RegExp("Eventtag.*"+dateIn(2)));
    assert.match(headers[2],new RegExp("Kurz vor Service.*"+dateIn(2)+".*19:00"));
    assert.doesNotMatch(await $("#prepOut").innerText(),/Probe B/);
    await check(names[0]).check();
    await check(names[1]).check();
    assert.equal(await prepStatus.innerText(),"2/3 erledigt");
    await open("Probe B");
    assert.equal(await prepStatus.innerText(),"0/3 erledigt");
    await check(names[2]).check();
    await makeEvent("Neu mit zwei Gerichten",5);
    await open("Neu mit zwei Gerichten");
    assert.equal(await steps.count(),3); // recipe reused by two dishes, only one checklist
    assert.equal(await prepStatus.innerText(),"0/3 erledigt");

    await page.reload();await $("#stats .stat").first().waitFor();
    await open("Probe A");
    assert.equal(await check(names[0]).isChecked(),true);
    assert.equal(await check(names[1]).isChecked(),true);
    await open("Probe B");
    assert.equal(await check(names[2]).isChecked(),true);
    await editRecipe();
    assert.equal(await rows.count(),3);
    await rows.first().locator("input").fill("Kartoffeln schneiden");
    await saveRecipe();
    await open("Probe A");
    assert.equal(await check("Kartoffeln schneiden").isChecked(),false);
    assert.equal(await check(names[1]).isChecked(),true);
    await open("Probe B");
    assert.equal(await check(names[2]).isChecked(),true);
    await nav("events");await card("Probe B").getByRole("button",{name:"Bearbeiten",exact:true}).click();
    await $("#ed").fill(dateIn(4));await $("#saveEvent").click();await card("Probe B").getByText(new RegExp(dateIn(4))).waitFor();
    await open("Probe B");
    assert.equal(await check(names[2]).isChecked(),false);
    assert.match(await $("#prepOut h4").first().innerText(),new RegExp(dateIn(3)));

    await page.locator("#prodEvent").selectOption("");
    assert.equal(await steps.count(),9);
    await page.locator("#prodStation").selectOption("Entremetier");
    assert.equal(await steps.count(),9);
    await page.locator("#prodStation").selectOption("Saucier");
    assert.equal(await steps.count(),0);
    await editRecipe();
    await rows.last().getByRole("button",{name:"Prep-Schritt entfernen",exact:true}).click();
    await saveRecipe();
    await open("Probe A");
    assert.equal(await steps.count(),2);
    assert.equal(await check(names[1]).isChecked(),true);

    const view=await page.evaluate(()=>({w:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));
    assert.equal(view.w,390);assert.equal(view.scroll,view.w);
    assert.deepEqual(errors,[]);
    console.log("Prep plan passed: older backup, editor, phases/service, multiple dishes, check state, edits, dates and mobile layout.");
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
