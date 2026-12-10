const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const fixture = require("./fixtures/shopping-import.json");

(async()=>{
  const browser=await chromium.launch({
    ...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})
  });
  try {
    const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,locale:"de-DE",timezoneId:"Europe/Berlin"});
    page.setDefaultTimeout(5000);
    const errors=[];
    page.on("pageerror",error=>errors.push(error.message));
    await page.route("https://cdn.jsdelivr.net/**",route=>route.abort());
    await page.clock.setFixedTime(new Date("2026-12-10T12:00:00+01:00"));
    await page.goto(process.env.CC_URL||"http://localhost:8000");
    const $=s=>page.locator(s);
    const nav=name=>$('nav [data-p='+name+']').click();
    const card=name=>$("#eventCards .mini").filter({has:page.getByText(name,{exact:true})});
    const group=id=>$('#todayPrepOut [data-prep-group='+id+']');
    const textOf=(id,name)=>group(id).getByRole("checkbox",{name:new RegExp(name)});
    const open=async(name)=>{
      await nav("events");
      await card(name).getByRole("button",{name:"Prep-Plan",exact:true}).click();
    };
    const edit=async(name)=>{
      await nav("events");
      await card(name).getByRole("button",{name:"Bearbeiten",exact:true}).click();
    };
    const saveEvent=async()=>{
      await $("#saveEvent").click();
      await page.getByRole("heading",{name:"Neues Event",exact:true}).waitFor();
    };
    const day="2026-12-10", base=fixture.e[0];
    const state={...fixture,r:fixture.r.map((r,i)=>i?r:{...r,prep:[
      {id:"wash",text:"Kartoffeln waschen",phase:"day-before"},
      {id:"set",text:"Töpfe bereitstellen",phase:"event-day"},
      {id:"taste",text:"Püree abschmecken",phase:"before-service"}
    ]}),e:[
      {...base,id:"breakfast",n:"Frühstück",date:day,p:25,meta:{service:"09:00 Uhr",location:"Wintergarten"}},
      {...base,id:"lunch",n:"Firmenlunch",date:day,p:60,meta:{service:"13:00"}},
      {...base,id:"wedding",n:"Hochzeit",date:"2026-12-11",p:85,meta:{service:"nach Absprache",allergies:"2x glutenfrei",location:"Saal"}},
      {...base,id:"crew",n:"Crew-Essen",date:"2026-12-09",p:15},
      {...base,id:"gala",n:"Gala",date:"2026-12-28",p:110}
    ]};
    await $("#stats .stat").first().waitFor();
    await nav("more");
    await page.locator('[data-s=backup]').click();
    await $("#importFile").setInputFiles({name:"five-prep.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(state))});
    await page.locator("#applyBackup").click();
    await page.locator("#backupStatus").getByText("Backup übernommen.", {exact:true}).waitFor();
    await page.locator('[data-s=recipes]').click();
    await nav("today");
    await group("overdue").waitFor();
    assert.deepEqual(await $("#todayPrepOut h4").allTextContents(),["Überfällig","Heute","Kurz vor Service"]);
    assert.equal(await group("overdue").getByRole("checkbox").count(),3);
    await textOf("overdue","Püree abschmecken.*Frühstück").waitFor();
    await textOf("today","Kartoffeln waschen.*Hochzeit").waitFor();
    await textOf("service","Püree abschmecken.*Firmenlunch.*13:00").waitFor();
    assert.doesNotMatch(await $("#todayPrepOut").innerText(),/Crew-Essen|Gala/);

    await $("#todayPrepOpen").check();
    await textOf("overdue","Kartoffeln waschen.*Frühstück").click();
    assert.equal(await textOf("overdue","Kartoffeln waschen.*Frühstück").count(),0);
    assert.equal(await $("#todayPrepCount").innerText(),"6 offen");
    await open("Frühstück");
    assert.equal(await $("#planPrepOpen").isChecked(),true);
    assert.equal(await $("#prepOut").getByRole("checkbox",{name:/Kartoffeln waschen/}).count(),0);
    await $("#planPrepOpen").uncheck();
    assert.equal(await $("#prepOut").getByRole("checkbox",{name:/Kartoffeln waschen/}).isChecked(),true);
    await open("Firmenlunch");
    assert.equal(await $("#prepOut").getByRole("checkbox",{name:/Kartoffeln waschen/}).isChecked(),false);
    await $("#prepOut").getByRole("checkbox",{name:/Töpfe bereitstellen/}).check();
    await nav("today");
    assert.equal(await textOf("today","Töpfe bereitstellen.*Firmenlunch").isChecked(),true);

    await edit("Frühstück");
    assert.equal(await $("#eservice").inputValue(),"09:00");
    await $("#eservice").fill("14:30");
    await saveEvent();
    await card("Frühstück").getByText(/14:30.*Wintergarten/).waitFor();
    await nav("today");
    await textOf("service","Püree abschmecken.*Frühstück.*14:30").waitFor();
    assert.equal(await textOf("overdue","Kartoffeln waschen.*Frühstück").isChecked(),true);
    await page.clock.setFixedTime(new Date("2026-12-10T14:00:00+01:00"));
    await nav("today");
    await textOf("overdue","Püree abschmecken.*Firmenlunch.*13:00").waitFor();
    await edit("Firmenlunch");
    await $("#clearEventService").click();
    assert.equal(await $("#eservice").inputValue(),"");
    await saveEvent();
    await nav("today");
    await textOf("service","Püree abschmecken.*Firmenlunch.*keine Servicezeit").waitFor();

    await edit("Hochzeit");
    assert.equal(await $("#eservice").inputValue(),"");
    assert.match(await $("#eventServiceHint").innerText(),/nach Absprache/);
    await saveEvent();
    await card("Hochzeit").getByText(/nach Absprache.*Saal/).waitFor();

    // A manually created event can also carry a service time, without an import.
    await $("#en").fill("Kurztest Servicezeit");
    await $("#ed").fill(day);
    await $("#ep").fill("20");
    await $("#eservice").fill("18:15");
    await $(".dishPick").first().check();
    await saveEvent();
    await card("Kurztest Servicezeit").getByText(/Service 18:15/).waitFor();
    page.once("dialog",dialog=>dialog.accept());
    await card("Kurztest Servicezeit").getByRole("button",{name:"Löschen",exact:true}).click();
    await card("Kurztest Servicezeit").waitFor({state:"detached"});

    await nav("today");await $("#todayPrepOpen").check();
    await page.reload();
    await group("overdue").waitFor();
    assert.equal(await $("#todayPrepOpen").isChecked(),true);
    assert.equal(await textOf("overdue","Kartoffeln waschen.*Frühstück").count(),0);
    assert.equal(await textOf("today","Töpfe bereitstellen.*Firmenlunch").count(),0);
    await textOf("service","Püree abschmecken.*Frühstück.*14:30").waitFor();
    const view=await page.evaluate(()=>({w:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));
    assert.equal(view.w,390);assert.equal(view.scroll,view.w);
    assert.deepEqual(errors,[]);
    console.log("Today prep passed: five events, buckets and deadlines, archive, shared open filter, saved checks, manual service time and legacy imports.");
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
