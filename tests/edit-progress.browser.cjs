const assert=require("node:assert/strict");
const { chromium,webkit }=require("playwright");
(async()=>{
 const browser=process.env.CC_WEBKIT?await webkit.launch():await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
 try{
  const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,locale:"de-DE"});
  const errors=[];p.setDefaultTimeout(7500);p.on("pageerror",error=>errors.push(error.message));
  await p.route("https://cdn.jsdelivr.net/**",r=>r.abort());await p.goto(process.env.CC_URL||"http://localhost:8000");
  const $=s=>p.locator(s),nav=n=>$('nav [data-p='+n+']').click(),sub=n=>$('[data-s='+n+']').click();
  const ready=()=>$("#stats .stat").first().waitFor();
  const button=(container,name)=>container.getByRole("button",{name,exact:true}).click();
  const card=(prefix,name)=>$(prefix+" .mini").filter({has:p.getByText(name,{exact:true})});
  const msg=text=>p.getByText(text,{exact:true}).waitFor();
  const name="Probe mit Häkchen",date=(new Date(Date.now()+7*86400000)).toISOString().slice(0,10);
  const recipes=[
    {id:"r_a",n:"Püree",st:"Entremetier",u:"kg",y:1,pd:1,active:30,catg:"Beilage",fav:false,a:[{n:"Kartoffeln",a:1,u:"kg"}]},
    {id:"r_ab",n:"Jus",st:"Saucier",u:"l",y:1,pd:1,active:30,catg:"Sauce",fav:false,a:[{n:"Fond",a:1,u:"l"}]}
  ];
  const state={r:recipes,d:[{id:"d",n:"Menü",c:[{id:"r_a",q:.2,u:"kg"},{id:"r_ab",q:.08,u:"l"}]},
    {id:"side",n:"Extra Püree",c:[{id:"r_a",q:.1,u:"kg"}]}],e:[{id:"e",n:name,date,p:10,ds:["d"]}],
    x:["e_r_a_kg","e_r_ab_l"]};
  await ready();await nav("more");await sub("backup");
  await $("#importFile").setInputFiles({name:"haekchen.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(state))});
  await $("#applyBackup").click();await msg("Backup übernommen.");
  const verify=async(a,b)=>{
    await p.reload();await ready();await nav("events");await button(card("#eventCards",name),"Produktion");
    for(const [text,checked] of [["Püree",a],["Jus",b]]){
      const input=$("#productionOut .task").filter({hasText:new RegExp("^"+text+" ·")}).locator(".pcheck");
      await input.waitFor();assert.equal(await input.isChecked(),checked,text);
    }
  };
  const openRecipe=async()=>{await nav("more");await sub("recipes");await button(card("#recipeCards","Püree"),"Bearbeiten");};
  const saveRecipe=async()=>{await $("#saveRecipe").click();await msg("„Püree“ gespeichert.");};
  const openDish=async()=>{await nav("more");await sub("dishes");await button(card("#dishCards","Menü"),"Bearbeiten");};
  const saveDish=async()=>{await $("#saveDish").click();await msg("„Menü“ gespeichert.");};
  const checkPuree=async()=>{await $("#productionOut .task").filter({hasText:/^Püree ·/}).locator(".pcheck").check();};
  await verify(true,true);
  await openRecipe();await saveRecipe();await verify(true,true);
  await openRecipe();await $("#rcat").selectOption("Basis");await saveRecipe();await verify(true,true);
  await openRecipe();await $("#ring").fill("Kartoffeln | 1,2 | kg");await saveRecipe();await verify(false,true);
  await checkPuree();await openDish();await saveDish();await verify(true,true);
  await openDish();await $("#dishComponents .componentRow").filter({has:$('.cc[value=r_a]')}).locator(".cq").fill("0,25");
  await saveDish();await verify(false,true);
  await checkPuree();await nav("events");await button(card("#eventCards",name),"Bearbeiten");
  await $('.dishPick[value=side]').check();await $("#saveEvent").click();await msg("„"+name+"“ gespeichert.");await verify(false,true);
  assert.deepEqual(errors,[]);
  console.log("Editing progress passed: unchanged/category-only saves keep both ticks; real recipe/dish/event edits reset only affected production.");
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1;});
