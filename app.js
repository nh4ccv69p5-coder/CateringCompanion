const $=id=>document.getElementById(id),$$=s=>[...document.querySelectorAll(s)],uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2),fmt=n=>Number(n).toLocaleString("de-DE",{maximumFractionDigits:2}),esc=s=>String(s||"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const {cleanIngredientName,normalizeUnit:normUnit,normalizeAmount:norm,canonicalIngredient:canon,aggregateIngredients,calculatePurchase,normalizeStock,deductStock}=CCShopping;
let S={r:[],d:[],e:[],x:[],shop:[],prepDone:[],stock:[],useStock:false,prices:[]},editR=null,editD=null,editE=null;
async function db(){return new Promise((a,b)=>{let q=indexedDB.open("CC",1);q.onupgradeneeded=()=>{if(!q.result.objectStoreNames.contains("s"))q.result.createObjectStore("s")};q.onsuccess=()=>a(q.result);q.onerror=()=>b(q.error)})}
function normalizeShopKey(key){
  const parts=String(key||"").split("|");
  if(parts.length<4)return"";
  const amount=Number(String(parts[3]).replace(",","."));
  if(!Number.isFinite(amount))return"";
  const normalized=norm(amount,parts[2]);
  return`${parts[0]}|${canon(parts[1])}|${normalized.u}|${normalized.a.toFixed(3)}`;
}
function normalizeState(next=S){
  const source=next&&typeof next==="object"?next:{};
  const state={...source,
    r:Array.isArray(source.r)?source.r:[],d:Array.isArray(source.d)?source.d:[],
    e:Array.isArray(source.e)?source.e:[],x:Array.isArray(source.x)?source.x:[],
    shop:Array.isArray(source.shop)?source.shop:[],
    stock:normalizeStock(source.stock),useStock:source.useStock===true,
    prices:CCShoppingPrices.normalizePrices(source.prices),
    prepDone:Array.isArray(source.prepDone)?[...new Set(source.prepDone.filter(k=>typeof k==="string"))]:[]
  };
  state.e.forEach(e=>{e.ds=Array.isArray(e.ds)?[...new Set(e.ds)]:[];});
  state.r.forEach(r=>{
    r.prep=normalizePrepSteps(r.prep);
    r.buf=Number(r.buf||0);r.waste=Number(r.waste||0);r.active=Number(r.active??r.pm??0);
    r.passive=Number(r.passive||0);r.roundBatch=!!r.roundBatch;r.u=normUnit(r.u);
    r.a=Array.isArray(r.a)?r.a:[];
    r.a.forEach(i=>{
      i.n=cleanIngredientName(i.n);i.a=Number(i.a)||0;i.u=normUnit(i.u);
      i.pack=Number(i.pack||0);i.packUnit=normUnit(i.packUnit||i.u);
    });
  });
  state.d.forEach(d=>{d.c=Array.isArray(d.c)?d.c:[];d.c.forEach(c=>c.u=normUnit(c.u))});
  state.shop=[...new Set(state.shop.map(normalizeShopKey).filter(Boolean))];
  return state;
}
async function readSaved(key){
  const conn=await db();
  try{
    return await new Promise((resolve,reject)=>{
      const request=conn.transaction("s").objectStore("s").get(key);
      request.onsuccess=()=>resolve(request.result);
      request.onerror=()=>reject(request.error);
    });
  }finally{conn.close();}
}
async function load(){
  const saved=await readSaved("m");
  lastSavedJSON=JSON.stringify(saved);
  S=normalizeState(saved??S);
  return !!saved;
}

function seedPlaceholderRecipes(){
  if(S.r.length)return;
  S.r=[
    {id:uid(),n:"Kartoffelpüree · Demo",st:"Entremetier",y:10,u:"kg",p:50,pd:1,active:35,passive:20,buf:5,waste:8,roundBatch:true,a:[
      {n:"Kartoffeln",a:8,u:"kg",c:"Gemüse & Obst",pack:10,packUnit:"kg"},
      {n:"Butter",a:0.8,u:"kg",c:"Molkerei",pack:2.5,packUnit:"kg"},
      {n:"Milch",a:2.5,u:"l",c:"Molkerei",pack:1,packUnit:"l"},
      {n:"Salz",a:0.12,u:"kg",c:"Trockenlager",pack:1,packUnit:"kg"}
    ]},
    {id:uid(),n:"Kalbsjus · Demo",st:"Saucier",y:10,u:"l",p:125,pd:2,active:60,passive:240,buf:10,waste:5,roundBatch:true,a:[
      {n:"Kalbsknochen",a:12,u:"kg",c:"Fleisch & Fisch",pack:5,packUnit:"kg"},
      {n:"Röstgemüse",a:3,u:"kg",c:"Gemüse & Obst",pack:0,packUnit:"kg"},
      {n:"Rotwein",a:3,u:"l",c:"Trockenlager",pack:0.75,packUnit:"l"},
      {n:"Kalbsfond",a:8,u:"l",c:"Trockenlager",pack:1,packUnit:"l"}
    ]},
    {id:uid(),n:"Glasierte Karotten · Demo",st:"Entremetier",y:10,u:"kg",p:100,pd:1,active:30,passive:15,buf:5,waste:10,roundBatch:true,a:[
      {n:"Karotten",a:10,u:"kg",c:"Gemüse & Obst",pack:5,packUnit:"kg"},
      {n:"Butter",a:0.5,u:"kg",c:"Molkerei",pack:2.5,packUnit:"kg"},
      {n:"Zucker",a:0.15,u:"kg",c:"Trockenlager",pack:1,packUnit:"kg"}
    ]},
    {id:uid(),n:"Crème brûlée · Demo",st:"Patisserie",y:20,u:"stk",p:20,pd:1,active:25,passive:50,buf:5,waste:0,roundBatch:true,a:[
      {n:"Sahne",a:2,u:"l",c:"Molkerei",pack:1,packUnit:"l"},
      {n:"Eigelb",a:20,u:"stk",c:"Molkerei",pack:0,packUnit:"stk"},
      {n:"Zucker",a:0.3,u:"kg",c:"Trockenlager",pack:1,packUnit:"kg"},
      {n:"Vanille",a:2,u:"stk",c:"Trockenlager",pack:0,packUnit:"stk"}
    ]},
    {id:uid(),n:"Tomaten-Vinaigrette · Demo",st:"Gardemanger",y:5,u:"l",p:100,pd:1,active:20,passive:0,buf:5,waste:0,roundBatch:false,a:[
      {n:"Tomaten",a:2,u:"kg",c:"Gemüse & Obst",pack:0,packUnit:"kg"},
      {n:"Olivenöl",a:2.5,u:"l",c:"Trockenlager",pack:1,packUnit:"l"},
      {n:"Essig",a:0.7,u:"l",c:"Trockenlager",pack:1,packUnit:"l"},
      {n:"Senf",a:0.2,u:"kg",c:"Trockenlager",pack:1,packUnit:"kg"}
    ]}
  ];
}
let dbWriteQueue=Promise.resolve();
// Compare and replace in a single transaction: an older tab must not silently
// overwrite offers, checkmarks or a backup imported in a newer tab.
let lastSavedJSON,storageStale=false;
class StorageConflict extends Error {}
function flagStorageConflict(){
  storageStale=true;
  const dialog=$("storageConflict");
  if(!dialog.open)dialog.showModal();
}
$("reloadAfterConflict").onclick=()=>location.reload();
$("storageConflict").addEventListener("cancel",event=>event.preventDefault());
window.addEventListener("unhandledrejection",event=>{
  if(event.reason instanceof StorageConflict)event.preventDefault(); // already explained in the dialog
});
async function writeSavedNow(entries){
  if(storageStale)throw new StorageConflict();
  const conn=await db();
  try{
    await new Promise((resolve,reject)=>{
      const tx=conn.transaction("s","readwrite"),store=tx.objectStore("s");
      const current=store.get("m");
      let serialized,conflict=false;
      tx.oncomplete=()=>{lastSavedJSON=serialized;resolve();};
      tx.onabort=()=>{
        if(conflict){flagStorageConflict();reject(new StorageConflict());}
        else reject(tx.error||new Error("Speichern fehlgeschlagen."));
      };
      current.onsuccess=()=>{
        try{
          if(JSON.stringify(current.result)!==lastSavedJSON){conflict=true;tx.abort();return;}
          for(const [key,value] of entries){
            if(key==="m")serialized=JSON.stringify(value);
            store.put(value,key);
          }
        }catch(error){tx.abort();reject(error);}
      };
    });
  }finally{conn.close();}
}
function writeSaved(entries){
  const operation=dbWriteQueue.then(()=>writeSavedNow(entries));
  dbWriteQueue=operation.catch(()=>{});
  return operation;
}
async function save(){
  if(backupBusy)throw new Error("Ein Backup wird gerade übernommen.");
  return writeSaved([["m",S]]);
}
const localISO=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`,todayISO=()=>localISO(new Date());
function addDays(s,n){let d=new Date(s+"T12:00:00");d.setDate(d.getDate()+n);return localISO(d)}function dayLabel(s){let t=todayISO();if(s===t)return"Heute";if(s===addDays(t,1))return"Morgen";return new Date(s+"T12:00:00").toLocaleDateString("de-DE",{weekday:"short",day:"2-digit",month:"2-digit"})}
let pendingRecipeImport=[];
function resetQuickRecipeImport(){
  pendingRecipeImport=[];
  $("recipeImportText").value="";
  $("applyRecipeImport").disabled=true;
  $("recipeImportOut").replaceChildren();
  $("recipeQuickImport").open=false;
}
$("recipeImportText").oninput=()=>{
  pendingRecipeImport=[];
  $("applyRecipeImport").disabled=true;
  $("recipeImportOut").replaceChildren();
};
$("reviewRecipeImport").onclick=()=>{
  const {items,skipped}=CCRecipeImport.parse($("recipeImportText").value);
  pendingRecipeImport=items;
  $("applyRecipeImport").disabled=!items.length;
  $("recipeImportOut").innerHTML=
    (items.length?`<p class="ok">${items.length} erkannt. Vor dem Anhängen prüfen:</p><ul>${items.map(row=>`<li>${esc(row.name)} · ${esc(row.amount.toLocaleString("de-DE",{maximumFractionDigits:8}))} ${esc(row.unit)}</li>`).join("")}</ul>`:'<p class="help">Keine eindeutigen Zutaten erkannt.</p>')+
    (skipped.length?`<p class="warn">Nicht übernommen, bitte bei Bedarf von Hand ergänzen:</p><ul>${skipped.map(line=>`<li>${esc(line)}</li>`).join("")}</ul>`:"");
};
$("applyRecipeImport").onclick=()=>{
  if(!pendingRecipeImport.length)return;
  const output=$("ring"),rows=pendingRecipeImport.map(row=>`${row.name} | ${row.amount} | ${row.unit}`);
  output.value=[output.value.trimEnd(),...rows].filter(Boolean).join("\n");
  $("recipeImportText").value="";
  pendingRecipeImport=[];
  $("applyRecipeImport").disabled=true;
  const feedback=document.createElement("p");
  feedback.className="ok";
  feedback.textContent=`${rows.length} Zutaten angehängt. Rezept danach speichern.`;
  $("recipeImportOut").prepend(feedback);
  output.focus({preventScroll:true});
};

function editorNumber(input){
  const value=String(input??"").trim();
  return /^\d+(?:[.,]\d+)?(?:e[+-]?\d+)?$/iu.test(value)?Number(value.replace(",",".")):NaN;
}
function readIngredients(text){
  const rows=[],invalid=[];
  String(text).split(/\r?\n/).forEach((line,index)=>{
    if(!line.trim())return;
    const [name,amount,unit,category,quantity,packUnit,...extra]=line.split("|").map(x=>x.trim());
    const a=editorNumber(amount),pack=quantity?editorNumber(quantity):0;
    if(!name||!unit||!(a>0&&Number.isFinite(a))||!Number.isFinite(pack)||extra.length){
      invalid.push(index+1);return;
    }
    rows.push({n:name,a,u:normUnit(unit),c:category||"",pack,packUnit:normUnit(packUnit||unit)});
  });
  return {rows,invalid};
}
function factor(r,target,u){
  const basis=Number(r.y);
  if(!Number.isFinite(target)||target<=0||!Number.isFinite(basis)||basis<=0||!r.u||!u)return null;
  let value=null;
  if(u===r.u)value=target/basis;
  else if(u==="pax"&&Number.isFinite(Number(r.p))&&Number(r.p)>0)value=target/r.p;
  else{
    const from=norm(target,u),to=norm(basis,r.u);
    if(from.u===to.u&&to.a>0)value=from.a/to.a;
  }
  return Number.isFinite(value)&&value>0?value:null;
}
const validPax=p=>Number.isSafeInteger(p)&&p>0;
const paxError="Bitte eine ganze Gästezahl größer als 0 eingeben.";
function eventTasks(e){
  if(!validPax(Number(e.p)))return [];
  const grouped=new Map();
  [...new Set(e.ds)].forEach(di=>{
    const d=S.d.find(x=>x.id===di);
    d?.c.forEach(c=>{
      const r=S.r.find(x=>x.id===c.id);
      if(!r||!Number.isFinite(Number(c.q))||c.q<=0)return;
      const key=JSON.stringify([r.id,c.u]);
      if(!grouped.has(key))grouped.set(key,{r,target:0,u:c.u});
      grouped.get(key).target+=c.q*e.p;
    });
  });
  return [...grouped.values()].map(z=>{
    const f=factor(z.r,z.target,z.u), pf=f==null?null:plannedFactor({...z,f});
    return {...z,f,pf,due:addDays(e.date,-(z.r.pd||0)),mins:pf==null?0:Math.round(pf*(z.r.active??z.r.pm??0)),passive:pf==null?0:Math.round(pf*(z.r.passive||0))};
  });
}
function plannedFactor(t){let f=t.f;if(f==null)return null;let mult=1+(Number(t.r.buf||0)+Number(t.r.waste||0))/100;f*=mult;if(t.r.roundBatch)f=ceilStable(f);return f}
function taskKey(e,t){return e.id+"_"+t.r.id+"_"+t.u}
function productionSnapshot(events){
  const signatures=new Map();
  if(!S.x.length)return signatures;
  const done=new Set(S.x),recipeSignatures=new Map();
  for(const event of events)for(const task of eventTasks(event)){
    const key=taskKey(event,task),r=task.r;
    if(!done.has(key))continue;
    if(!recipeSignatures.has(r.id)){
      const ingredients=r.a.map(i=>{
        const {a,u}=norm(Number(i.a),i.u);
        return JSON.stringify([canon(i.n),a,u]);
      }).sort();
      recipeSignatures.set(r.id,[station(r),Number(r.y),r.u,Number(r.active??r.pm??0),Number(r.passive||0),
        Number(r.buf||0),Number(r.waste||0),!!r.roundBatch,ingredients]);
    }
    signatures.set(key,JSON.stringify([task.due,task.target,task.f,recipeSignatures.get(r.id)]));
  }
  return signatures;
}
function resetChangedProduction(before,events){
  if(!before.size)return;
  const after=productionSnapshot(events);
  S.x=S.x.filter(key=>!before.has(key)||before.get(key)===after.get(key));
}
function eventsWithRecipe(recipeId){
  const dishes=new Set(S.d.filter(d=>d.c.some(c=>c.id===recipeId)).map(d=>d.id));
  return S.e.filter(e=>e.ds.some(id=>dishes.has(id)));
}
function ceilStable(value){
  const near=Math.round(value);
  return near>0&&Math.abs(value-near)<=Math.max(1,Math.abs(value))*8*Number.EPSILON?near:Math.ceil(value);
}
function roundDisplayAmount(a,u){return u==="stk"?ceilStable(a):a}
function combinedBatchPlan(rawFactor,r){
  if(rawFactor==null)return null;
  let wasteFactor=1+(Number(r.waste||0)/100);
  let afterWaste=rawFactor*wasteFactor;
  let afterBuffer=afterWaste*(1+(Number(r.buf||0)/100));
  let finalFactor=r.roundBatch?ceilStable(afterBuffer):afterBuffer;
  return {rawFactor,afterWaste,afterBuffer,finalFactor};
}

function groupedTasks(events,opts={}){
  const {stationFilter="",dueFrom="",dueTo=""}=opts,grouped=new Map();
  events.forEach(e=>eventTasks(e).forEach(t=>{
    const st=station(t.r);
    if(t.f==null||(stationFilter&&st!==stationFilter)||(dueFrom&&t.due<dueFrom)||(dueTo&&t.due>dueTo))return;
    // Pool demands on the same recipe basis and prep date before rounding.
    // Keep original task keys so old checkmarks still work.
    const key=JSON.stringify([st,t.due,t.r.id]);
    if(!grouped.has(key))grouped.set(key,{st,due:t.due,r:t.r,targets:new Map(),rawFactor:0,events:new Map(),keys:[]});
    const group=grouped.get(key);
    group.targets.set(t.u,(group.targets.get(t.u)||0)+t.target);
    group.rawFactor+=t.f;
    group.events.set(e.id,{id:e.id,n:e.n,p:e.p});
    group.keys.push(taskKey(e,t));
  }));
  return [...grouped.values()].map(({targets,events,...x})=>{
    const plan=combinedBatchPlan(x.rawFactor,x.r),productionUnit=x.r.u;
    const [u,rawTarget]=targets.size===1?[...targets][0]:[productionUnit,x.rawFactor*x.r.y];
    const production=roundDisplayAmount(plan.finalFactor*x.r.y,productionUnit);
    return {...x,u,rawTarget,events:[...events.values()],plan,production,productionUnit,
      active:Math.round(plan.finalFactor*(x.r.active||0)),
      passive:Math.round(plan.finalFactor*(x.r.passive||0)),
      done:x.keys.every(k=>S.x.includes(k))
    };
  });
}
function station(r){return(r.st||"").trim()||"Ohne Posten"}function inRange(date,range){let t=todayISO();return date>=t&&(range==="all"||date<=addDays(t,+range))}function future(range="all"){return S.e.filter(e=>inRange(e.date,range))}
function cat(n,c){if(c)return c;n=n.toLowerCase();if(/butter|milch|sahne|rahm|joghurt|quark|käse|parmesan/.test(n))return"Molkerei";if(/rind|kalb|schwein|huhn|ente|lamm|fleisch|fisch|lachs|zander/.test(n))return"Fleisch & Fisch";if(/kartoff|zwiebel|karott|tomat|paprika|pilz|salat|gurke|apfel|zitr|kräuter/.test(n))return"Gemüse & Obst";if(/mehl|zucker|reis|nudel|öl|essig|salz|pfeffer|fond|senf/.test(n))return"Trockenlager";return"Sonstiges"}

function eventScope(id){return "event:"+encodeURIComponent(id)}
function renderEventFilter(prefix){
  const select=$(prefix+"Event"),selected=select.value;
  const events=S.e.slice().sort((a,b)=>a.date.localeCompare(b.date)||a.n.localeCompare(b.n));
  select.replaceChildren(new Option("Alle Events",""),...events.map(e=>{
    const date=new Date(e.date+"T12:00:00").toLocaleDateString("de-DE");
    const archive=e.date<todayISO()?" · Archiv":"";
    return new Option(e.n+" · "+date+archive,e.id);
  }));
  const event=events.find(e=>e.id===selected);
  select.value=event?event.id:"";
  const range=$(prefix+"Range");
  range.disabled=!!event;
  return {events:event?[event]:future(range.value),scope:event?eventScope(event.id):range.value};
}
function openEventList(page,id,openPrep=false){
  const prefix=page==="production"?"prod":"shop";
  $(prefix+"Event").value=id;
  if(page==="production"){
    $("prodStation").value="";
    renderProduction();
  }else renderShopping();
  nav(page);
  if(openPrep){
    $("prepPlan").open=true;
    $("prepSummary").focus({preventScroll:true});
    $("prepPlan").scrollIntoView({block:"start"});
  }
}

const prepPhases=[
  {id:"day-before",label:"Vortag",offset:-1},
  {id:"event-day",label:"Eventtag",offset:0},
  {id:"before-service",label:"Kurz vor Service",offset:0}
];

function normalizePrepSteps(value){
  const ids=new Set();
  return (Array.isArray(value)?value:[]).flatMap(step=>{
    const text=typeof step?.text==="string"?step.text.trim().slice(0,140):"";
    if(!text||!prepPhases.some(phase=>phase.id===step.phase))return [];
    let id=typeof step.id==="string"&&step.id&&!ids.has(step.id)?step.id:uid();
    ids.add(id);
    return [{id,text,phase:step.phase}];
  });
}

function appendPrepRow(step={}){
  const row=document.createElement("div");
  row.className="prep-edit-row";
  row.dataset.id=step.id||uid();
  row.innerHTML=`<label>Schritt<input class="prep-text" maxlength="140" placeholder="z. B. Obst schneiden"></label>
    <label>Wann?<select class="prep-phase">${prepPhases.map(p=>`<option value="${p.id}">${p.label}</option>`).join("")}</select></label>
    <button class="small" type="button" aria-label="Prep-Schritt entfernen">Entfernen</button>`;
  row.querySelector(".prep-text").value=step.text||"";
  row.querySelector(".prep-phase").value=step.phase||"day-before";
  row.querySelector("button").onclick=()=>{
    row.remove();
    $("addRecipePrep").focus();
  };
  $("recipePrepRows").append(row);
  return row.querySelector(".prep-text");
}
function setPrepRows(steps=[]){
  $("recipePrepRows").replaceChildren();
  steps.forEach(appendPrepRow);
}
function readPrepRows(){
  return normalizePrepSteps([...$("recipePrepRows").children].map(row=>({
    id:row.dataset.id,text:row.querySelector(".prep-text").value,phase:row.querySelector(".prep-phase").value
  })));
}
$("addRecipePrep").onclick=()=>appendPrepRow().focus();

function prepForEvent(event,stationFilter=""){
  const recipes=[...new Set(eventTasks(event).map(task=>task.r))];
  return recipes.filter(r=>!stationFilter||station(r)===stationFilter).flatMap(r=>
    (r.prep||[]).map(step=>({
      r,step,key:JSON.stringify([event.id,event.date,Number(event.p),r.id,step.id,step.phase,step.text])
    }))
  );
}
function prunePrepDone(){
  if(!S.prepDone.length)return;
  const valid=new Set(S.e.flatMap(e=>prepForEvent(e).map(x=>x.key)));
  S.prepDone=S.prepDone.filter(k=>valid.has(k));
}
const prepTodayGroups=[
  {id:"overdue",label:"Überfällig"},
  {id:"today",label:"Heute"},
  {id:"service",label:"Kurz vor Service"}
];
let prepOnlyOpen=false;
try{prepOnlyOpen=localStorage.getItem("cc-prep-only-open")==="1";}catch{}
const prepOpenFilters=[$("todayPrepOpen"),$("planPrepOpen")];

function renderPrepViews(){
  renderTodayPrep();
  const {events}=renderEventFilter("prod");
  renderPrepPlan(events,$("prodStation").value);
}
prepOpenFilters.forEach(filter=>filter.onchange=()=>{
  prepOnlyOpen=filter.checked;
  try{localStorage.setItem("cc-prep-only-open",prepOnlyOpen?"1":"0");}catch{}
  renderPrepViews();
});

function prepCheckbox(task,done,context){
  const {r,step,key}=task;
  return `<label class="task"><input class="prep-check" type="checkbox" data-key="${esc(key)}" ${done.has(key)?"checked":""}>
    <span><b>${esc(step.text)}</b><span class="help prep-recipe">${esc(r.n)} · ${esc(station(r))}${context?" · "+esc(context):""}</span></span></label>`;
}
function attachPrepChecks(output,filter){
  output.querySelectorAll(".prep-check").forEach(box=>box.onchange=async()=>{
    const key=box.dataset.key;
    const hadFocus=document.activeElement===box;
    S.prepDone=box.checked?[...new Set([...S.prepDone,key])]:S.prepDone.filter(k=>k!==key);
    renderPrepViews();
    if(hadFocus){
      const next=[...output.querySelectorAll(".prep-check")].find(input=>input.dataset.key===key)
        ||output.querySelector(".prep-check")||filter;
      next.focus({preventScroll:true});
    }
    await save();
  });
}

function serviceClock(value){
  const match=String(value??"").trim().match(/^([01]?\d|2[0-3]):([0-5]\d)(?:\s*Uhr)?$/i);
  return match?match[1].padStart(2,"0")+":"+match[2]:"";
}
function renderTodayPrep(now=new Date()){
  const today=localISO(now),clock=String(now.getHours()).padStart(2,"0")+":"+String(now.getMinutes()).padStart(2,"0");
  const done=new Set(S.prepDone),output=$("todayPrepOut");
  $("todayPrepOpen").checked=prepOnlyOpen;
  // Past events belong in the archive, not on the active shift dashboard.
  const tasks=S.e.filter(event=>event.date>=today).flatMap(event=>
    prepForEvent(event).flatMap(task=>{
      const phase=prepPhases.find(x=>x.id===task.step.phase);
      const due=addDays(event.date,phase.offset);
      if(due>today)return [];
      const beforeService=phase.id==="before-service",time=serviceClock(event.meta?.service);
      const late=due<today||(beforeService&&time&&time<clock);
      return [{...task,event,due,time,beforeService,group:late?"overdue":beforeService?"service":"today"}];
    })
  ).sort((a,b)=>a.due.localeCompare(b.due)||(a.time||"99:99").localeCompare(b.time||"99:99")||a.event.n.localeCompare(b.event.n));
  const open=tasks.filter(task=>!done.has(task.key));
  $("todayPrepCount").textContent=tasks.length?`${open.length} offen`:"";
  const visible=prepOnlyOpen?open:tasks;
  if(!visible.length){
    output.innerHTML='<p class="help">'+(tasks.length?"Alle fälligen Prep-Schritte sind erledigt.":"Heute keine fälligen Prep-Schritte.")+'</p>';
    return;
  }
  output.innerHTML=prepTodayGroups.map(({id,label})=>{
    const rows=visible.filter(task=>task.group===id);
    return rows.length?`<div class="due prep-phase-group" data-prep-group="${id}"><h4>${label}</h4>
      ${rows.map(task=>{
        const service=task.event.meta?.service;
        const context=task.event.n+(task.due<today?" · fällig "+dayLabel(task.due):"")
          +(task.beforeService?(service?" · Service "+service:" · keine Servicezeit"):"");
        return prepCheckbox(task,done,context);
      }).join("")}</div>`:"";
  }).join("");
  attachPrepChecks(output,$("todayPrepOpen"));
}

function renderPrepPlan(events,stationFilter){
  const output=$("prepOut"),done=new Set(S.prepDone);
  $("planPrepOpen").checked=prepOnlyOpen;
  const eventPlans=events.slice().sort((a,b)=>a.date.localeCompare(b.date)||a.n.localeCompare(b.n))
    .map(event=>({event,steps:prepForEvent(event,stationFilter)})).filter(plan=>plan.steps.length);
  const keys=eventPlans.flatMap(plan=>plan.steps.map(x=>x.key));
  const completed=keys.filter(k=>done.has(k)).length;
  $("prepCount").textContent=keys.length?`${completed}/${keys.length} erledigt`:"";
  if(!keys.length){output.innerHTML='<p class="help">Keine Prep-Schritte für diese Auswahl. Du kannst sie beim Rezept hinterlegen.</p>';return;}
  if(prepOnlyOpen&&completed===keys.length){output.innerHTML='<p class="help">Alle Prep-Schritte für diese Auswahl sind erledigt.</p>';return;}
  output.innerHTML=eventPlans.map(({event,steps})=>{
    const visible=prepOnlyOpen?steps.filter(task=>!done.has(task.key)):steps;
    if(!visible.length)return "";
    return `<div class="prep-event"><h3>${esc(event.n)} <span class="badge">${esc(event.p)} Pax</span></h3>
      ${prepPhases.map(phase=>{
        const list=visible.filter(x=>x.step.phase===phase.id);
        if(!list.length)return "";
        const date=addDays(event.date,phase.offset);
        const service=phase.id==="before-service"&&event.meta?.service?` · Service ${esc(event.meta.service)}`:"";
        return `<div class="due prep-phase-group"><h4>${phase.label} <span class="help">${dayLabel(date)} · ${esc(date)}${service}</span></h4>
          ${list.map(task=>prepCheckbox(task,done)).join("")}
        </div>`;
      }).join("")}
    </div>`;
  }).join("");
  attachPrepChecks(output,$("planPrepOpen"));
}

function nav(p,scroll=true){if(p==="today")renderToday();$$("nav button").forEach(b=>b.classList.toggle("on",b.dataset.p===p));$$(".page").forEach(x=>x.classList.toggle("on",x.id===p));if(scroll)window.scrollTo({top:0,behavior:"smooth"})}$$("nav button").forEach(b=>b.onclick=()=>nav(b.dataset.p));
function focusEditor(id){
  const heading=$(id);
  const banner=heading.previousElementSibling;
  const anchor=banner?.matches(".banner.on")?banner:heading;
  anchor.scrollIntoView({block:"start",behavior:"auto"});
  heading.focus({preventScroll:true});
}
function sub(p){$$(".subnav button").forEach(b=>b.classList.toggle("on",b.dataset.s===p));$$(".sub").forEach(x=>x.classList.toggle("on",x.id==="sub-"+p))}$$(".subnav button").forEach(b=>b.onclick=()=>sub(b.dataset.s));

function renderToday(){
  renderTodayPrep();
  let t=todayISO(),items=groupedTasks(S.e,{dueFrom:t,dueTo:t}).filter(x=>!x.done);
  let mins=items.reduce((n,x)=>n+x.active,0),sts=[...new Set(items.map(x=>x.st))];
  $("todayTitle").textContent="Heute · "+new Date().toLocaleDateString("de-DE",{weekday:"long",day:"2-digit",month:"long"});
  $("stats").innerHTML=`<div class=stat><small>Offen</small><b>${items.length}</b></div><div class=stat><small>Aktive Zeit</small><b>${Math.floor(mins/60)}h ${mins%60}m</b></div><div class=stat><small>Posten</small><b>${sts.length}</b></div><div class=stat><small>Events</small><b>${S.e.filter(e=>e.date>=t).length}</b></div>`;
  if(!items.length){$("todayOut").innerHTML="<div class=ok>Heute nichts offen.</div>";return}
  let by={};items.forEach(x=>(by[x.st]??=[]).push(x));
  $("todayOut").innerHTML=Object.entries(by).map(([st,v])=>`<div><div class=stationHead><h3>${esc(st)}</h3><span class=badge>${v.length} offen</span></div>${v.map(x=>{
    let enc=x.keys.map(encodeURIComponent).join(",");
    return`<label class=task><input class=tcheck data-k="${enc}" type=checkbox><span><b>${esc(x.r.n)}</b><div class=help>Bedarf ${fmt(roundDisplayAmount(x.rawTarget,x.u))} ${esc(x.u)} → Produktion ${fmt(roundDisplayAmount(x.production,x.productionUnit))} ${esc(x.productionUnit)} · ${x.events.map(e=>esc(e.n)).join(", ")} · aktiv ca. ${x.active} Min.${x.passive?` · Gar/Wartezeit ca. ${x.passive} Min.`:""}</div></span></label>`;
  }).join("")}</div>`).join("");
  $$(".tcheck").forEach(c=>c.onchange=async()=>{
    let keys=c.dataset.k.split(",").filter(Boolean).map(decodeURIComponent);
    if(c.checked)keys.forEach(k=>{if(!S.x.includes(k))S.x.push(k)});
    await save();renderAll()
  })
}

function pendingDishes(e){
  return Array.isArray(e.meta?.unassignedDishes)
    ?[...new Set(e.meta.unassignedDishes.filter(name=>typeof name==="string"&&name.trim()))]:[];
}
function eventWarnings(e){
  const issues=pendingDishes(e).map(name=>`„${name}“ ist noch keinem Gericht zugeordnet.`);
  if(!validPax(Number(e.p)))issues.push("Gästezahl fehlt oder ist ungültig.");
  if(!e.ds.length&&!issues.length)issues.push("Es ist noch kein Gericht eingeplant.");
  for(const id of new Set(e.ds)){
    const dish=S.d.find(d=>d.id===id);
    if(!dish){issues.push("Ein eingeplantes Gericht ist nicht mehr vorhanden.");continue;}
    if(!dish.c.length)issues.push(`„${dish.n}“ hat keine Rezeptkomponenten.`);
    for(const c of dish.c){
      const r=S.r.find(r=>r.id===c.id);
      if(!r){issues.push(`„${dish.n}“ verweist auf ein fehlendes Rezept.`);continue;}
      const label=`„${dish.n}“ / „${r.n}“`;
      if(!Number.isFinite(Number(r.y))||Number(r.y)<=0){issues.push(`${label}: Die Rezeptausbeute ist ungültig.`);continue;}
      if(!Number.isFinite(Number(c.q))||c.q<=0){issues.push(`${label}: Menge pro Gast fehlt oder ist ungültig.`);continue;}
      if(factor(r,Number(c.q),c.u)==null){
        const note=c.u==="pax"&&r.u!=="pax"&&!Number(r.p)?"Pax-Basis fehlt":`Einheit ${c.u||"fehlt"} passt nicht zur Rezeptbasis (${r.u||"fehlt"})`;
        issues.push(`${label}: ${note}.`);
        continue;
      }
      if(!r.a.length||r.a.some(i=>!usableIngredient(i)))issues.push(`${label}: Mindestens eine Zutatenmenge oder Einheit fehlt oder ist ungültig.`);
    }
  }
  return [...new Set(issues)];
}
function usableIngredient(i){return !!i.n&&!!i.u&&Number.isFinite(Number(i.a))&&i.a>0;}
function renderEventWarnings(host,events){
  const out=$(host),needsReview=events.map(event=>({event,issues:eventWarnings(event)})).filter(x=>x.issues.length);
  out.hidden=!needsReview.length;
  out.innerHTML=needsReview.length?`<div class="card plan-warning"><h3>Event-Check: Einkauf und Produktion prüfen</h3>
    <p>Die Listen zeigen nur berechenbare Mengen. Offene Positionen fehlen.</p>
    ${needsReview.map(({event,issues})=>`<div class="event-issue"><b>${esc(event.n)}</b><ul>${issues.map(issue=>`<li>${esc(issue)}</li>`).join("")}</ul>
      <button class="small audit-edit" data-id="${esc(event.id)}">Event bearbeiten</button></div>`).join("")}</div>`:"";
  out.querySelectorAll(".audit-edit").forEach(button=>button.onclick=()=>startEventEdit(button.dataset.id));
}
function renderPendingDishes(names){
  const out=$("eventUnassigned");
  out.hidden=!names.length;
  out.innerHTML=names.length?`<div class="warn"><b>Noch nicht zugeordnete Importgerichte</b>
    <p>Wähle ein vorhandenes Gericht oder lass die Position bewusst weg.</p>
    ${names.map(name=>`<label class="unassigned-row">${esc(name)}
      <select class="unassigned-select" data-name="${esc(name)}">
        <option value="">Offen lassen</option><option value="skip:">Nicht einplanen</option>
        ${S.d.map(d=>`<option value="${esc("dish:"+d.id)}">${esc(d.n)}</option>`).join("")}
      </select></label>`).join("")}</div>`:"";
}
function eventPlanSnapshot(event){
  const production=groupedTasks([event]).map(x=>({
    id:x.r.id,label:x.r.n,unit:x.productionUnit,amount:roundDisplayAmount(x.production,x.productionUnit)
  }));
  const purchase=purchaseRows([event]).map(i=>{
    const row=purchaseRowAmount(i);
    return {id:i.canonical,label:i.name,unit:row.primaryUnit,amount:row.primaryAmount};
  });
  return {production,purchase,partial:eventWarnings(event).length>0};
}
function compareEventPlans(before,after){
  const a=eventPlanSnapshot(before),b=eventPlanSnapshot(after);
  return {fromPax:before.p,toPax:after.p,partial:a.partial||b.partial,
    production:CCPlanDelta.compareRows(a.production,b.production),
    purchase:CCPlanDelta.compareRows(a.purchase,b.purchase)};
}
const deltaFormat=new Intl.NumberFormat("de-DE",{maximumFractionDigits:3});
function renderPlanDiff(change,heading="Änderungen gegenüber dem gespeicherten Stand"){
  if(!change||!Array.isArray(change.production)||!Array.isArray(change.purchase))return "";
  function section(rows,label){
    if(!rows.length)return "";
    return `<div><h4>${label}</h4><ul>${rows.filter(row=>row&&Number.isFinite(row.delta)).map(row=>{
      const abs=Math.abs(row.delta),qty=abs<0.001?"<0,001":deltaFormat.format(abs);
      return `<li><strong>${esc(row.label)}</strong><span>${row.delta>0?"+":"−"}${esc(qty)} ${esc(row.unit)}
        <small>${deltaFormat.format(row.before)} → ${deltaFormat.format(row.after)}</small></span></li>`;
    }).join("")}</ul></div>`;
  }
  const pax=Number(change.fromPax)!==Number(change.toPax)?` · ${esc(change.fromPax)} → ${esc(change.toPax)} Pax`:"";
  return `<div class="plan-comparison"><b>${esc(heading)}${pax}</b>
    ${change.partial?'<p class="warn">Teilplan: Nicht berechenbare Mengen sind im Vergleich nicht enthalten.</p>':""}
    ${section(change.production,"Produktion")}${section(change.purchase,"Einkauf")}
    ${!change.production.length&&!change.purchase.length?'<p class="help">Keine Mengenänderungen.</p>':""}</div>`;
}
function eventDraft(old){
  const ds=$$(".dishPick:checked").map(x=>x.value),unassignedDishes=[];
  for(const select of $$(".unassigned-select")){
    if(select.value.startsWith("dish:"))ds.push(select.value.slice(5));
    else if(!select.value)unassignedDishes.push(select.dataset.name);
  }
  const service=$("eservice").value||legacyEventService;
  return {n:$("en").value.trim(),date:$("ed").value,p:+$("ep").value,ds:[...new Set(ds)],
    meta:{...old?.meta,service,unassignedDishes,
      location:$("eventLocation").value.trim(),allergies:$("eventDietary").value.trim(),teamNotes:$("eventTeamNotes").value.trim()}};
}
$("previewEventChanges").onclick=()=>{
  const old=S.e.find(e=>e.id===editE),candidate=eventDraft(old),out=$("eventChangePreview");
  out.hidden=false;
  out.innerHTML=old&&candidate.date&&validPax(candidate.p)
    ?renderPlanDiff(compareEventPlans(old,{...old,...candidate}))
    :'<p class="err">Für die Vorschau ein Datum und eine gültige Gästezahl angeben.</p>';
};
$("eventChoices").onchange=$("eventUnassigned").onchange=$("ep").oninput=$("ed").oninput=()=>{
  $("eventChangePreview").hidden=true;
};

const printCss=document.createElement("style");
printCss.textContent=CCPrint.styles+CCPrint.styles.split("@media print")[0].replaceAll("#eventPrintSheet","#eventPrintPreview");
document.head.append(printCss);
let printEventId=null;
function openEventPrint(id){
  const event=S.e.find(e=>e.id===id);
  if(!event)return;
  printEventId=id;
  const stations=[...new Set([...eventTasks(event).filter(x=>x.f!=null).map(x=>station(x.r)),...prepForEvent(event).map(x=>station(x.r))])].sort((a,b)=>a.localeCompare(b,"de"));
  const picker=$("eventPrintStation"),current=$("prodStation").value;
  picker.replaceChildren(...(stations.length?stations.map(st=>new Option(st,st)):[new Option("Kein Posten verfügbar","")]));
  if(stations.includes(current))picker.value=current;
  picker.disabled=!stations.length;
  renderEventPrint();
  $("eventPrintDialog").showModal();
}
function renderEventPrint(){
  const event=S.e.find(e=>e.id===printEventId);
  if(!event)return;
  const st=$("eventPrintStation").value,done=new Set(S.prepDone);
  const production=st?groupedTasks([event],{stationFilter:st}).sort((a,b)=>a.due.localeCompare(b.due)).map(x=>({
    label:x.r.n,quantity:`${fmt(roundDisplayAmount(x.production,x.productionUnit))} ${x.productionUnit}`,date:x.due,done:x.done
  })):[];
  const prep=st?prepPhases.flatMap(phase=>prepForEvent(event,st).filter(x=>x.step.phase===phase.id).map(x=>({
    label:x.step.text,phase:phase.label,date:addDays(event.date,phase.offset),recipe:x.r.n,done:done.has(x.key)
  }))):[];
  const warnings=eventWarnings(event);
  const html=CCPrint.renderSheet({title:event.n,date:event.date,service:event.meta?.service,pax:event.p,station:st,production,prep,warnings});
  $("eventPrintPreview").innerHTML=html;
  $("eventPrintSheet").innerHTML=html;
}
$("eventPrintStation").onchange=renderEventPrint;
$("eventPrintClose").onclick=()=>$("eventPrintDialog").close();
$("eventPrintDialog").addEventListener("close",()=>document.body.classList.remove("print-event-sheet"));
window.addEventListener("afterprint",()=>document.body.classList.remove("print-event-sheet"));
$("eventPrintGo").onclick=()=>{
  renderEventPrint();
  document.body.classList.add("print-event-sheet");
  window.print();
};

let quoteEventId=null;
const quoteFields=[
  {id:"quoteHours",key:"hours",currency:false},
  {id:"quoteRate",key:"rateCents",currency:true},
  {id:"quoteFixed",key:"fixedCents",currency:true},
  {id:"quoteMarkup",key:"markup",currency:false}
];
function readQuote(){
  const input={};
  let valid=true;
  for(const field of quoteFields){
    const raw=$(field.id).value.trim();
    const parsed=raw?decimal(raw,2):null;
    if(raw&&!Number.isFinite(parsed))valid=false;
    input[field.key]=parsed===null?null:field.currency?decimalCents(raw):parsed;
  }
  const normalized=CCEventQuote.normalizeInputs(input);
  if(quoteFields.some(field=>input[field.key]!==normalized[field.key]))valid=false;
  return {input:normalized,valid};
}
function calculateQuote(event,input){
  return CCEventQuote.calculate({ingredients:purchaseRows([event]),prices:S.prices,pax:Number(event.p),
    inputs:input,planWarning:eventWarnings(event).length>0});
}
function captureOffer(event,result){
  const menu=offerMenu(event);
  return CCOfferSnapshot.create({history:event.offers,title:event.n,date:event.date,savedOn:todayISO(),
    pax:Number(event.p),menu,note:$("offerNote").value,calculation:result});
}
function refreshQuote(){
  const event=S.e.find(e=>e.id===quoteEventId);
  if(!event)return;
  const {input,valid}=readQuote();
  const result=calculateQuote(event,input);
  const canSaveOffer=valid&&result.complete&&result.offerTotalCents!==null;
  $("offerSave").disabled=offerBusy||!canSaveOffer;
  $("offerSaveHint").hidden=canSaveOffer;
  $("offerSaveHint").textContent=valid&&result.complete&&input.markup!==null
    ?"Der berechnete Angebotspreis ist zu groß. Bitte prüfe Kosten und Aufschlag."
    :"Zum Speichern muss der Preisvorschlag vollständig sein. Aufschlag bei Bedarf auf 0 setzen.";
  const display=value=>value===null?"Offen":esc(moneyText(value));
  const parts=[
    [result.rows.some(row=>row.cents===null)?"Bekannter Zutatenverbrauch":"Zutatenverbrauch",result.ingredientsCents],["Arbeitszeit",result.laborCents],["Pauschalen",result.fixedCents],
    [result.complete&&valid?"Selbstkosten gesamt":"Bekannte Teilsumme",result.totalCents]
  ];
  if(result.complete&&valid){
    parts.push(["Selbstkosten pro Pax",result.costPerPax]);
    if(result.offerPerPax!==null)parts.push(["Vorschlag pro Pax (aufgerundet)",result.offerPerPax],["Angebotssumme",result.offerTotalCents]);
  }
  $("quoteTotals").innerHTML=
    `<dl>${parts.map(([label,amount])=>`<div><dt>${esc(label)}</dt><dd>${display(amount)}</dd></div>`).join("")}</dl>`+
    (valid&&result.missing.length?`<p class="warn">${result.missing.map(esc).join(" · ")}. Noch kein vollständiger Preis pro Gast.</p>`:"")+
    (!valid?'<p class="err">Nur positive Werte oder 0 mit höchstens zwei Nachkommastellen eingeben.</p>':"");
  $("eventQuoteSave").disabled=offerBusy||!valid;
  $("quoteIngredients").innerHTML=result.rows.length?`<ul>${result.rows.map(row=>`<li><span>${esc(row.name)} · ${esc(stockFmt(row.a))} ${esc(row.u)}</span>
    <strong>${row.cents===null?"Preis fehlt":display(row.cents)}</strong></li>`).join("")}</ul>`:"<p class=help>Keine berechenbaren Zutaten.</p>";
}
function openEventQuote(id){
  const event=S.e.find(e=>e.id===id);
  if(!event)return;
  quoteEventId=id;
  const data=CCEventQuote.normalizeInputs(event.quote);
  for(const field of quoteFields){
    const value=data[field.key];
    $(field.id).value=value===null?"":field.currency?centsInputText(value):String(value).replace(".",",");
  }
  $("eventQuoteContext").textContent=`${event.n} · ${event.p} Pax`;
  $("eventQuoteStatus").textContent="";
  $("offerNote").value="";
  $("offerStatus").textContent="";
  clearOfferPreview();
  renderOfferHistory(event);
  refreshQuote();
  $("eventQuoteDialog").showModal();
}
quoteFields.forEach(field=>$(field.id).oninput=()=>{
  $("eventQuoteStatus").textContent="";
  refreshQuote();
});
$("eventQuoteClose").onclick=()=>$("eventQuoteDialog").close();
$("eventQuoteSave").onclick=async()=>{
  const {input,valid}=readQuote(),id=quoteEventId,event=S.e.find(e=>e.id===id);
  if(!valid||!event)return;
  const previous=event.quote;
  event.quote=input;
  $("eventQuoteSave").disabled=true;
  try{
    await save();
    if(id===quoteEventId&&$("eventQuoteDialog").open)$("eventQuoteStatus").textContent="Kalkulation gespeichert.";
  }catch(error){
    if(event.quote===input)event.quote=previous;
    if(!(error instanceof StorageConflict)&&id===quoteEventId&&$("eventQuoteDialog").open)
      $("eventQuoteStatus").textContent="Kalkulation konnte nicht gespeichert werden.";
  }finally{if(id===quoteEventId)refreshQuote();}
};

let offerBusy=false;
const offerDate=value=>value.split("-").reverse().join(".");
const offerMenu=event=>event.ds.map(id=>S.d.find(d=>d.id===id)?.n).filter(Boolean);
const offerDecisions=event=>CCOfferSnapshot.decisions(event.offerDecisions,event.offers);
let previewOfferVersion=null;
function agreementMarkup(event){
  const current=offerDecisions(event).at(-1);
  if(current?.version==null)return "";
  const offer=CCOfferSnapshot.list(event.offers).find(entry=>entry.version===current.version);
  if(!offer)return "";
  const diff=CCOfferSnapshot.comparison(offer,{pax:Number(event.p),date:event.date,menu:offerMenu(event),pending:pendingDishes(event)});
  const line=(label,items)=>items.length?`<li><strong>${label}:</strong> ${items.map(esc).join(", ")}</li>`:"";
  const changes=[
    diff.pax?`<li><strong>Gäste:</strong> ${fmt(diff.pax.from)} zugesagt → ${fmt(diff.pax.to)} geplant</li>`:"",
    diff.date?`<li><strong>Datum:</strong> ${offerDate(diff.date.from)} zugesagt → ${offerDate(diff.date.to)} geplant</li>`:"",
    line("Menü neu",diff.added),line("Menü fehlt",diff.removed),line("Noch nicht zugeordnet",diff.pending)
  ].filter(Boolean);
  return `<div class="offer-agreement ${changes.length?"warn":"ok"}"><strong>Stand ${offer.version} zugesagt</strong>
    <span> · ${fmt(offer.pax)} Gäste · ${esc(moneyText(offer.totalCents))}</span>
    ${changes.length?`<p><b>Planung weicht von der Zusage ab</b></p><ul>${changes.join("")}</ul>`:"<p>Gästezahl, Datum und Menü stimmen mit der Zusage überein.</p>"}</div>`;
}
function refreshOfferDecision(event){
  const version=offerDecisions(event).at(-1)?.version??null;
  $("offerDecision").textContent=version===previewOfferVersion?"Zusage aufheben":"Als zugesagt markieren";
}
function closeDecisionPrompt(){
  $("offerDecisionPrompt").hidden=true;
}
$("offerDecision").onclick=()=>{
  const event=S.e.find(e=>e.id===quoteEventId);
  if(!event||previewOfferVersion===null||offerBusy)return;
  const current=offerDecisions(event).at(-1)?.version??null;
  const clear=current===previewOfferVersion;
  $("offerDecisionText").textContent=clear
    ?`Zusage für Stand ${current} aufheben? Das Angebot und der Verlauf bleiben gespeichert.`
    :current===null
      ?`Stand ${previewOfferVersion} als zugesagt markieren? Es wird nichts verschickt.`
      :`Zusage von Stand ${current} auf Stand ${previewOfferVersion} ändern? Beide Angebote bleiben gespeichert.`;
  $("offerDecisionConfirm").textContent=clear?"Zusage aufheben bestätigen":"Zusage bestätigen";
  $("offerDecisionStatus").textContent="";
  $("offerDecisionPrompt").hidden=false;
  $("offerDecisionCancel").focus();
};
$("offerDecisionCancel").onclick=()=>{closeDecisionPrompt();$("offerDecision").focus();};
$("offerDecisionConfirm").onclick=async()=>{
  const event=S.e.find(e=>e.id===quoteEventId),version=previewOfferVersion;
  if(!event||version===null||offerBusy||$("offerDecisionPrompt").hidden||
      !CCOfferSnapshot.list(event.offers).some(offer=>offer.version===version))return;
  const history=offerDecisions(event),previous=event.offerDecisions;
  const next=history.at(-1)?.version===version?null:version;
  offerBusy=true;
  const controls=["offerDecision","offerDecisionConfirm","offerDecisionCancel","offerSave","eventQuoteSave","eventQuoteClose"];
  for(const id of controls)$(id).disabled=true;
  event.offerDecisions=[...history,{version:next,on:todayISO()}];
  try{
    await save();
    closeDecisionPrompt();
    renderOfferHistory(event);
    refreshOfferDecision(event);
    renderEventCards();
    $("offerDecisionStatus").textContent=next===null?"Zusage aufgehoben.":`Stand ${next} als zugesagt gespeichert.`;
  }catch(error){
    event.offerDecisions=previous;
    if(!(error instanceof StorageConflict))$("offerDecisionStatus").textContent="Zusage konnte nicht gespeichert werden. Bitte erneut versuchen.";
  }finally{
    offerBusy=false;
    for(const id of controls)$(id).disabled=false;
    refreshQuote();
    if(!storageStale)$($("offerDecisionPrompt").hidden?"offerDecision":"offerDecisionConfirm").focus();
  }
};
function offerMarkup(offer){
  return `<header><div><p>Angebotsentwurf · Stand ${offer.version}</p><h2>${esc(offer.title)}</h2></div></header>
    <p>Event am ${offerDate(offer.date)} · ${fmt(offer.pax)} Gäste</p>
    <p class="offer-saved-on">Preisstand vom ${offerDate(offer.savedOn)}</p>
    <h3>Menü / Leistungen</h3><ul>${offer.menu.map(name=>`<li>${esc(name)}</li>`).join("")}</ul>
    <dl><div><dt>Preis pro Gast</dt><dd>${esc(moneyText(offer.perPaxCents))}</dd></div>
    <div><dt>Gesamtpreis</dt><dd>${esc(moneyText(offer.totalCents))}</dd></div></dl>
    ${offer.note?`<h3>Hinweis</h3><p class="offer-note">${esc(offer.note)}</p>`:""}`;
}
function clearOfferPreview(){
  previewOfferVersion=null;
  closeDecisionPrompt();
  $("offerPreview").hidden=true;
  $("offerPreviewBody").replaceChildren();
  $("offerPrintSheet").replaceChildren();
  $("offerPrintSheet").hidden=true;
  document.body.classList.remove("print-offer-sheet");
}
function showOfferPreview(offer){
  previewOfferVersion=offer.version;
  closeDecisionPrompt();
  $("offerDecisionStatus").textContent="";
  const event=S.e.find(e=>e.id===quoteEventId);
  if(event)refreshOfferDecision(event);
  const html=offerMarkup(offer);
  $("offerPreviewBody").innerHTML=html;
  $("offerPrintSheet").innerHTML=html;
  $("offerPreview").hidden=false;
  $("offerPreview").focus();
}
function renderOfferHistory(event){
  $("offerAgreement").innerHTML=agreementMarkup(event);
  const target=$("offerHistory"),list=CCOfferSnapshot.list(event.offers).reverse();
  const decisions=offerDecisions(event),current=decisions.at(-1)?.version;
  const previous=new Set(decisions.map(entry=>entry.version));
  $("offerDecisionHistory").innerHTML=decisions.length?`<details><summary>Zusage-Verlauf</summary><ol reversed>${[...decisions].reverse().map(({version,on})=>
    `<li>${offerDate(on)} · ${version===null?"Zusage aufgehoben":`Stand ${version} zugesagt`}</li>`).join("")}</ol></details>`:"";
  if(!list.length){target.innerHTML='<p class="help">Noch kein Angebotsstand gespeichert.</p>';return;}
  target.innerHTML=`<ul>${list.map(offer=>`<li><span><strong>Stand ${offer.version}</strong> · ${offerDate(offer.savedOn)}<br>${fmt(offer.pax)} Gäste · ${esc(moneyText(offer.totalCents))}${current===offer.version?"<br><b>Aktuelle Zusage</b>":previous.has(offer.version)?"<br><small>Frühere Zusage</small>":""}</span><button type="button" class="small" data-offer="${offer.version}" aria-label="Stand ${offer.version} öffnen">Vorschau</button></li>`).join("")}</ul>`;
  target.querySelectorAll("button").forEach(button=>button.onclick=()=>{
    const offer=list.find(entry=>entry.version===Number(button.dataset.offer));
    if(offer&&!offerBusy)showOfferPreview(offer);
  });
}
$("offerSave").onclick=async()=>{
  const id=quoteEventId,event=S.e.find(e=>e.id===id),{valid,input}=readQuote();
  if(!event||!valid||offerBusy)return;
  const offer=captureOffer(event,calculateQuote(event,input));
  if(!offer)return;
  offerBusy=true;
  $("offerSave").disabled=true;
  $("eventQuoteSave").disabled=true;
  $("eventQuoteClose").disabled=true;
  const history=event.offers,previousQuote=event.quote;
  event.quote=input;
  event.offers=[...CCOfferSnapshot.list(history),offer];
  try{
    await save();
    $("offerNote").value="";
    renderOfferHistory(event);
    showOfferPreview(offer);
    $("offerStatus").textContent=`Stand ${offer.version} gespeichert.`;
  }catch(error){
    event.offers=history;
    event.quote=previousQuote;
    if(!(error instanceof StorageConflict))$("offerStatus").textContent="Angebotsstand konnte nicht gespeichert werden. Bitte erneut versuchen.";
  }finally{
    offerBusy=false;
    $("eventQuoteClose").disabled=false;
    refreshQuote();
  }
};
$("eventQuoteDialog").addEventListener("cancel",e=>{if(offerBusy)e.preventDefault()});
$("eventQuoteDialog").addEventListener("close",clearOfferPreview);
const endOfferPrint=()=>{
  document.body.classList.remove("print-offer-sheet");
  $("offerPrintSheet").hidden=true;
};
window.addEventListener("afterprint",endOfferPrint);
$("offerPrint").onclick=()=>{
  if($("offerPreview").hidden)return;
  $("offerPrintSheet").hidden=false;
  document.body.classList.add("print-offer-sheet");
  window.print();
};

let reviewEventId=null,reviewBusy=false,reviewBaselineAvailable=false;
const reviewFields={goods:"reviewGoods",hours:"reviewHours",rate:"reviewRate",extras:"reviewExtras",purchase:"reviewPurchase"};
function readActualReview(){
  const actual={note:$("reviewNote").value.slice(0,1200)};
  let valid=true;
  for(const [key,id] of Object.entries(reviewFields)){
    const raw=$(id).value.trim();
    const value=!raw?null:key==="hours"?decimal(raw,2):decimalCents(raw);
    if(raw&&(!Number.isFinite(value)||(key==="hours"&&!CCCostReview.hours(value))))valid=false;
    actual[key]=value;
  }
  return {actual:CCCostReview.cleanActual(actual),valid};
}
function reviewBaselineCandidate(event){
  const input=CCEventQuote.normalizeInputs(event.quote);
  return CCCostReview.createBaseline(calculateQuote(event,input),input,{on:todayISO(),pax:Number(event.p)});
}
function refreshReview(){
  const event=S.e.find(e=>e.id===reviewEventId);
  if(!event)return;
  const baseline=CCCostReview.cleanBaseline(event.costReview?.baseline);
  const {actual,valid}=readActualReview();
  const result=CCCostReview.compare(baseline,actual);
  const canSet=reviewBaselineAvailable;
  $("reviewBaseline").textContent=baseline
    ?`Soll-Stand vom ${offerDate(baseline.on)} · ${fmt(baseline.pax)} Gäste · ${fmt(baseline.hours)} geplante Std.`+
      (baseline.pax!==Number(event.p)?" Die aktuelle Gästezahl weicht vom Soll-Stand ab.":"")+
      (!canSet?" Für einen neuen Soll-Stand zuerst die Kalkulation vervollständigen.":"")
    :canSet?"Noch kein Soll-Stand. Übernimm die Zahlen aus der gespeicherten Kalkulation, damit der Vergleich fest bleibt."
      :"Noch kein Soll-Stand. Erst die Event-Kalkulation vervollständigen und speichern; Ist-Werte kannst du schon eintragen.";
  $("reviewSetBaseline").textContent=baseline?"Soll neu übernehmen":"Soll übernehmen";
  $("reviewSetBaseline").disabled=reviewBusy||!canSet;
  const display=cents=>cents===null?"Offen":esc(moneyText(cents));
  const delta=cents=>cents===null?"Offen":cents===0?display(0):`${cents>0?"+":"−"}${display(Math.abs(cents))}`;
  $("reviewTotals").innerHTML=result.rows.map(row=>`<section class="review-row" data-review-row="${row.id}">
    <h4>${row.label}</h4>
    <dl class="review-values"><div><dt>Soll</dt><dd>${display(row.plan)}</dd></div>
      <div><dt>Ist</dt><dd>${valid?display(row.actual):"Offen"}</dd></div>
      <div><dt>Ist − Soll</dt><dd class="${row.diff>0?"review-over":row.diff<0?"review-under":""}">${valid?delta(row.diff):"Offen"}</dd></div></dl>
    </section>`).join("")+(valid&&result.purchase!==null?`<p class="hint">Einkauf separat bezahlt: ${display(result.purchase)} (nicht im Ist-Gesamt)</p>`:"");
  $("reviewValidation").hidden=valid&&!result.overflow;
  $("reviewValidation").textContent=!valid?"Nur Beträge oder Stunden ab 0 mit höchstens zwei Nachkommastellen eintragen."
    :result.overflow?"Kostenbetrag ist zu groß. Bitte prüfe die Eingaben.":"";
  $("reviewSave").disabled=reviewBusy||!valid||result.overflow;
}
function openCostReview(id){
  const event=S.e.find(e=>e.id===id);
  if(!event)return;
  reviewEventId=id;
  reviewBaselineAvailable=!!reviewBaselineCandidate(event);
  const existing=event.costReview?.actual,actual=CCCostReview.cleanActual(existing);
  if(!existing)actual.rate=CCCostReview.cleanBaseline(event.costReview?.baseline)?.rate??null;
  for(const [key,input] of Object.entries(reviewFields)){
    const value=actual[key];
    $(input).value=value===null?"":key==="hours"?String(value).replace(".",","):centsInputText(value);
  }
  $("reviewNote").value=actual.note;
  $("reviewStatus").textContent="";
  $("reviewContext").textContent=`${event.n} · ${event.p} Pax`;
  refreshReview();
  $("costReviewDialog").showModal();
}
async function persistReview(event,next,onSuccess){
  if(reviewBusy)return;
  reviewBusy=true;
  const previous=event.costReview;
  event.costReview=next;
  for(const id of [...Object.values(reviewFields),"reviewNote","reviewClose"])$(id).disabled=true;
  $("reviewSave").disabled=true;
  $("reviewSetBaseline").disabled=true;
  try{
    await save();
    onSuccess();
  }catch(error){
    event.costReview=previous;
    if(!(error instanceof StorageConflict))$("reviewStatus").textContent="Nicht gespeichert. Die Eingaben bleiben zum erneuten Versuch geöffnet.";
  }finally{
    reviewBusy=false;
    for(const id of [...Object.values(reviewFields),"reviewNote","reviewClose"])$(id).disabled=false;
    refreshReview();
  }
}
$("reviewSetBaseline").onclick=async()=>{
  const event=S.e.find(e=>e.id===reviewEventId);
  if(!event||reviewBusy)return;
  const baseline=reviewBaselineCandidate(event);
  if(!baseline)return;
  if(event.costReview?.baseline&&!confirm("Den bisherigen Soll-Stand durch die aktuelle Kalkulation ersetzen? Gespeicherte Ist-Werte bleiben unverändert."))return;
  const previousActual=event.costReview?.actual??null;
  await persistReview(event,{baseline,actual:previousActual},()=>{
    if(!previousActual&&!$("reviewRate").value&&baseline.rate!==null)$("reviewRate").value=centsInputText(baseline.rate);
    $("reviewStatus").textContent="Soll-Stand gespeichert. Neue Ist-Eingaben separat speichern.";
  });
};
$("reviewSave").onclick=async()=>{
  const event=S.e.find(e=>e.id===reviewEventId),{actual,valid}=readActualReview();
  if(!event||reviewBusy||!valid||CCCostReview.compare(event.costReview?.baseline,actual).overflow)return;
  await persistReview(event,{baseline:event.costReview?.baseline??null,actual},()=>{
    $("reviewStatus").textContent="Ist-Werte gespeichert.";
  });
};
for(const id of [...Object.values(reviewFields),"reviewNote"])$(id).oninput=()=>{
  $("reviewStatus").textContent="Ungespeicherte Ist-Eingaben.";
  refreshReview();
};
$("reviewClose").onclick=()=>$("costReviewDialog").close();
$("costReviewDialog").addEventListener("cancel",e=>{if(reviewBusy)e.preventDefault()});

let briefEventId=null;
function refreshEventBrief(){
  const event=S.e.find(e=>e.id===briefEventId);
  if(!event)return;
  const prep=prepForEvent(event),done=new Set(S.prepDone);
  $("eventBriefText").value=CCEventBrief.compose({
    name:event.n,date:new Date(event.date+"T12:00:00").toLocaleDateString("de-DE",{day:"2-digit",month:"2-digit",year:"numeric"}),
    pax:event.p,service:event.meta?.service,location:event.meta?.location,dietary:event.meta?.allergies,teamNotes:event.meta?.teamNotes,
    dishes:event.ds.map(id=>S.d.find(d=>d.id===id)?.n).filter(Boolean),
    openCount:eventWarnings(event).length,prepDone:prep.filter(x=>done.has(x.key)).length,prepTotal:prep.length
  },$("eventBriefDietary").checked);
  $("eventBriefFeedback").textContent="";
}
function openEventBrief(id){
  const event=S.e.find(e=>e.id===id);
  if(!event)return;
  briefEventId=id;
  $("eventBriefDietary").checked=false;
  $("eventBriefDietaryLabel").hidden=!event.meta?.allergies;
  refreshEventBrief();
  $("eventBriefDialog").showModal();
}
$("eventBriefDietary").onchange=refreshEventBrief;
$("eventBriefClose").onclick=()=>$("eventBriefDialog").close();
$("eventBriefCopy").onclick=async()=>{
  const area=$("eventBriefText"),id=briefEventId;
  try{
    await navigator.clipboard.writeText(area.value);
    if(id===briefEventId&&$("eventBriefDialog").open)$("eventBriefFeedback").textContent="Text kopiert.";
  }catch{
    if(id!==briefEventId||!$("eventBriefDialog").open)return;
    area.focus();area.select();area.setSelectionRange(0,area.value.length);
    $("eventBriefFeedback").textContent="Text markiert. Du kannst ihn jetzt manuell kopieren.";
  }
};
function fillEventDetails(meta={}){
  $("eventLocation").value=meta?.location||"";
  $("eventDietary").value=meta?.allergies||"";
  $("eventTeamNotes").value=meta?.teamNotes||"";
  $("eventExtra").open=false;
}

function renderEvents(){
  const checked=new Set($$(".dishPick:checked").map(input=>input.value));
  $("eventChoices").innerHTML=S.d.length?S.d.map(d=>`<div class="event-dish-row"><label class=task><input class=dishPick type=checkbox value="${esc(d.id)}"><span><b>${esc(d.n)}</b><span class=help>${d.c.length} Komponenten</span></span></label>
    <button class="small edit-event-dish" type="button" data-id="${esc(d.id)}" aria-label="Gericht ${esc(d.n)} bearbeiten">Gericht bearbeiten</button></div>`).join("") :"<div class=warn>Erst ein Gericht anlegen.</div>";
  $$(".dishPick").forEach(input=>input.checked=checked.has(input.value));
  $$(".edit-event-dish").forEach(button=>button.onclick=()=>startDish(button.dataset.id,true));
  renderEventCards();
}
function renderEventCards(){
  const view=$("eventView").value,t=todayISO(),query=$("eventSearch").value.trim();
  const eventList=S.e.filter(e=>(view==="all"||(view==="upcoming"?e.date>=t:e.date<t))&&CCEventBrief.matches(e,query));
  $("eventCards").innerHTML=eventList.length?eventList.slice().sort((a,b)=>view==="archived"?b.date.localeCompare(a.date):a.date.localeCompare(b.date)).map(e=>`<div class=mini><div class=row><div><b>${esc(e.n)}</b><div class=help>${dayLabel(e.date)} · ${e.date}${e.meta?.service?` · Service ${esc(e.meta.service)}`:""}${e.meta?.location?` · ${esc(e.meta.location)}`:""}</div></div><b>${e.p} Pax</b></div><div class=toolbar><button class="elist" data-page="production" data-id="${esc(e.id)}">Produktion</button><button class="elist" data-page="production" data-prep="1" data-id="${esc(e.id)}">Prep-Plan</button><button class="elist" data-page="shopping" data-id="${esc(e.id)}">Einkauf</button><button class=eprint data-id="${esc(e.id)}">Prep-Zettel</button><button class=ebrief data-id="${esc(e.id)}">Briefing</button><button class=equote data-id="${esc(e.id)}">Kalkulation</button><button class=ereview data-id="${esc(e.id)}">Soll-Ist</button><button class=eedit data-id="${e.id}">Bearbeiten</button><button class=edup data-id="${e.id}">Duplizieren</button><button class="edel danger" data-id="${e.id}">Löschen</button></div>
${agreementMarkup(e)}
${eventWarnings(e).length?`<p class="warn event-check-tag">Event-Check: ${eventWarnings(e).length} offene Hinweise</p>`:""}
${e.planChange?`<details class="event-changes"><summary>Letzte Mengenänderung</summary>${renderPlanDiff(e.planChange,"Vorher → nachher")}</details>`:""}
</div>`).join("") :`<div class=card>${query?"Keine passenden Events. Prüfe Suche und Eventanzeige.":"Keine Events in dieser Ansicht."}</div>`;$$(".elist").forEach(b=>b.onclick=()=>openEventList(b.dataset.page,b.dataset.id,!!b.dataset.prep));$$(".eprint").forEach(b=>b.onclick=()=>openEventPrint(b.dataset.id));$$(".ebrief").forEach(b=>b.onclick=()=>openEventBrief(b.dataset.id));$$(".equote").forEach(b=>b.onclick=()=>openEventQuote(b.dataset.id));$$(".ereview").forEach(b=>b.onclick=()=>openCostReview(b.dataset.id));$$(".eedit").forEach(b=>b.onclick=()=>startEventEdit(b.dataset.id));$$(".edup").forEach(b=>b.onclick=()=>dupEvent(b.dataset.id));$$(".edel").forEach(b=>b.onclick=()=>delEvent(b.dataset.id))}
let legacyEventService="";
function fillEventService(value){
  const raw=typeof value==="string"?value:"";
  const clock=serviceClock(raw);
  legacyEventService=clock?"":raw;
  $("eservice").value=clock;
  $("eventServiceHint").textContent=legacyEventService?"Importiert: "+legacyEventService:"";
  $("eventServiceHint").hidden=!legacyEventService;
  $("clearEventService").hidden=!(clock||legacyEventService);
}
$("eservice").oninput=()=>{
  legacyEventService="";
  $("eventServiceHint").hidden=true;
  $("clearEventService").hidden=!$("eservice").value;
};
$("clearEventService").onclick=()=>{fillEventService("");$("eservice").focus();};

function startEventEdit(id){let e=S.e.find(x=>x.id===id);if(!e)return;editE=id;$("en").value=e.n;$("ed").value=e.date;$("ep").value=e.p;fillEventService(e.meta?.service);fillEventDetails(e.meta);renderPendingDishes(pendingDishes(e));$("previewEventChanges").hidden=false;$("eventChangePreview").hidden=true;$$(".dishPick").forEach(x=>x.checked=e.ds.includes(x.value));$("eventTitle").textContent="Event bearbeiten";$("eventBannerText").textContent="Bearbeitungsmodus: "+e.n;$("eventBanner").classList.add("on");$("saveEvent").textContent="Änderungen speichern";nav("events",false);focusEditor("eventTitle")}
function cancelEvent(){editE=null;$("eventStatus").textContent="";$("en").value="";$("ed").value="";$("ep").value=100;fillEventService("");fillEventDetails();renderPendingDishes([]);$("previewEventChanges").hidden=true;$("eventChangePreview").hidden=true;$$(".dishPick").forEach(x=>x.checked=false);$("eventTitle").textContent="Neues Event";$("eventBanner").classList.remove("on");$("saveEvent").textContent="Event speichern"}$("cancelEvent").onclick=cancelEvent;
$("saveEvent").onclick=async()=>{
  if($("saveEvent").disabled)return;
  const index=S.e.findIndex(e=>e.id===editE),old=S.e[index],candidate=eventDraft(old);
  const {n,date,p,ds}=candidate,previousEvents=S.e,previousChecks=S.x;
  if(!validPax(p)){$("eventStatus").innerHTML=`<div class=err>${paxError}</div>`;return;}
  if(!n||!date||(!old&&!ds.length)){$("eventStatus").innerHTML="<div class=err>Bitte alle Pflichtfelder ausfüllen.</div>";return;}
  if(old){
    const changedPlan=old.p!==p||old.ds.length!==ds.length||old.ds.some(id=>!ds.includes(id));
    const updated={...old,...candidate};
    if(changedPlan){
      const change=compareEventPlans(old,updated);
      updated.planChange=(change.production.length||change.purchase.length||old.p!==p)?change:undefined;
    }
    const before=changedPlan||old.date!==date?productionSnapshot([old]):null;
    S.e=S.e.map(e=>e.id===old.id?updated:e);
    if(before)resetChangedProduction(before,[updated]);
  }else S.e=[...S.e,{id:uid(),...candidate}];
  $("saveEvent").disabled=true;$("cancelEvent").disabled=true;
  try{await save();}
  catch(error){
    S.e=previousEvents;S.x=previousChecks;
    if(!(error instanceof StorageConflict))$("eventStatus").textContent="Event wurde nicht gespeichert. Deine Eingaben sind noch da.";
    return;
  }finally{$("saveEvent").disabled=false;$("cancelEvent").disabled=false;}
  cancelEvent();renderAll();$("eventStatus").textContent=`„${n}“ gespeichert.`;
};
async function dupEvent(id){let e=S.e.find(x=>x.id===id);if(!e)return;let c={...e,id:uid(),n:e.n+" – Kopie",planChange:undefined};delete c.offers;delete c.offerDecisions;delete c.costReview;S.e.push(c);await save();renderAll();startEventEdit(c.id)}
async function delEvent(id){let e=S.e.find(x=>x.id===id);if(!e||!confirm(`Event „${e.n}“ löschen?${e.offers?.length?" Seine Angebotsstände werden ebenfalls gelöscht.":""}${e.costReview?" Seine Soll-Ist-Kosten werden ebenfalls gelöscht.":""}`))return;S.e=S.e.filter(x=>x.id!==id);S.x=S.x.filter(x=>!x.startsWith(id+"_"));S.shop=S.shop.filter(k=>!k.startsWith(eventScope(id)+"|")&&!k.startsWith("stock:"+eventScope(id)+"|"));await save();renderAll()}

function renderProduction(){
  const {events}=renderEventFilter("prod");
  let sts=[...new Set(S.r.map(station))].sort(),old=$("prodStation").value;
  $("prodStation").innerHTML='<option value="">Alle Posten</option>'+sts.map(x=>`<option>${esc(x)}</option>`).join("");
  if(sts.includes(old))$("prodStation").value=old;

  renderPrepPlan(events,$("prodStation").value);
  renderEventWarnings("productionCheck",events);
  let a=groupedTasks(events,{stationFilter:$("prodStation").value})
    .sort((x,y)=>x.due.localeCompare(y.due)||x.st.localeCompare(y.st)||x.r.n.localeCompare(y.r.n));

  if(!a.length){$("productionOut").innerHTML="<div class=card>Keine Produktion.</div>";return}
  let by={};a.forEach(x=>(by[x.st]??=[]).push(x));
  $("productionOut").innerHTML=Object.entries(by).map(([st,v])=>`<div class=card><div class=stationHead><h3>${esc(st)}</h3><span class=badge>${v.length} Positionen</span></div>${v.map(x=>{
    let enc=x.keys.map(encodeURIComponent).join(","),reserve=x.u===x.productionUnit?Math.max(0,x.production-x.rawTarget):0;
    return`<div class=due><div class=dueTitle>${dayLabel(x.due)} · ${x.due}</div><label class=task><input class=pcheck data-k="${enc}" type=checkbox ${x.done?"checked":""}><span><b>${esc(x.r.n)} · Produktion ${fmt(roundDisplayAmount(x.production,x.productionUnit))} ${esc(x.productionUnit)}</b><div class=help>Bedarf ${fmt(roundDisplayAmount(x.rawTarget,x.u))} ${esc(x.u)}${x.r.waste?` · Verschnitt ${x.r.waste}%`:""}${x.r.buf?` · Puffer ${x.r.buf}%`:""}${x.r.roundBatch?` · volle Chargen`:""}${reserve?` · Reserve ${fmt(roundDisplayAmount(reserve,x.u))} ${esc(x.u)}`:""} · aktiv ca. ${x.active} Min.${x.passive?` · Gar/Wartezeit ca. ${x.passive} Min.`:""} · ${x.events.map(e=>esc(e.n)).join(", ")}</div></span></label></div>`;
  }).join("")}</div>`).join("");
  $$(".pcheck").forEach(c=>c.onchange=async()=>{
    let ks=c.dataset.k.split(",").filter(Boolean).map(decodeURIComponent);
    if(c.checked)ks.forEach(k=>{if(!S.x.includes(k))S.x.push(k)});
    else S.x=S.x.filter(k=>!ks.includes(k));
    await save();renderAll()
  })
}

function purchaseRows(events){
  // Use the production plan's grouping and rounding. Work on different prep
  // dates cannot share a batch, but the ingredient order can still be combined.
  const contributions=groupedTasks(events).flatMap(({r,plan})=>
    plan?r.a.filter(usableIngredient).map(i=>({
      name:i.n,amount:i.a*plan.finalFactor,unit:i.u,category:i.c,
      pack:i.pack||0,packUnit:i.packUnit||i.u
    })):[]
  );
  return aggregateIngredients(contributions).map(i=>({...i,cat:cat(i.name,i.category)}));
}
let editingStockKey=null;
const stockKey=row=>JSON.stringify([row.canonical,row.unit]);
const stockFmt=n=>Number(n).toLocaleString("de-DE",{maximumFractionDigits:6});
function stockScope(scope){return S.useStock?"stock:"+scope:scope;}
function renderStock(){
  $("useStock").checked=S.useStock;
  const out=$("stockOut");
  out.innerHTML=S.stock.length?S.stock.map((row,index)=>`<div class="stock-row"><b>${esc(row.name)}</b><span>${esc(stockFmt(row.amount))} ${esc(row.unit)}</span>
    <button class="small stock-edit" type="button" data-index="${index}">Bearbeiten</button>
    <button class="small stock-remove" type="button" data-index="${index}">Entfernen</button></div>`).join(""):'<p class="help">Kein Vorrat eingetragen.</p>';
  out.querySelectorAll(".stock-edit").forEach(button=>button.onclick=()=>{
    const row=S.stock[Number(button.dataset.index)];if(!row)return;
    editingStockKey=stockKey(row);
    $("stockName").value=row.name;$("stockAmount").value=row.amount;$("stockUnit").value=row.unit;
    $("stockAmount").focus();
  });
  out.querySelectorAll(".stock-remove").forEach(button=>button.onclick=async()=>{
    const index=Number(button.dataset.index),row=S.stock[index];
    if(row&&stockKey(row)===editingStockKey){
      editingStockKey=null;$("stockName").value="";$("stockAmount").value="";
    }
    S.stock=S.stock.filter((_,i)=>i!==index);
    $("stockStatus").textContent="";
    renderShopping();await save();
  });
}
$("saveStock").onclick=async()=>{
  const text=$("stockAmount").value.trim();
  const amount=/^\d+(?:[.,]\d+)?$/u.test(text)?Number(text.replace(",",".")):NaN;
  const [row]=normalizeStock([{name:$("stockName").value,amount,unit:$("stockUnit").value}]);
  if(!row){$("stockStatus").innerHTML='<p class="err">Zutat und eine positive Menge eingeben; Stück nur ganzzahlig.</p>';return;}
  S.stock=normalizeStock([...S.stock.filter(item=>stockKey(item)!==editingStockKey),row]);
  editingStockKey=null;
  $("stockName").value="";$("stockAmount").value="";
  $("stockStatus").textContent="Vorrat gespeichert.";
  renderShopping();await save();
};
$("useStock").onchange=async()=>{
  S.useStock=$("useStock").checked;
  renderShopping();await save();
};

function purchaseRowAmount(i){
  const amount=roundDisplayAmount(i.a,i.u),purchase=calculatePurchase(amount,i.u,i.packOptions);
  return {amount,purchase,primaryAmount:purchase.kind==="packed"?purchase.ordered:amount,
    primaryUnit:purchase.kind==="packed"?purchase.need.u:i.u};
}
let editingPrice=null;
const money=new Intl.NumberFormat("de-DE",{style:"currency",currency:"EUR"});
function moneyText(cents){
  const value=BigInt(cents);
  const fraction=(value%100n).toString().padStart(2,"0");
  return money.formatToParts(value/100n).map(part=>part.type==="fraction"?fraction:part.value).join("");
}
function centsInputText(cents){
  const value=BigInt(cents);
  return value%100n?`${value/100n},${(value%100n).toString().padStart(2,"0").replace(/0$/u,"")}`:String(value/100n);
}
function decimalCents(text){
  if(!/^\d+(?:[.,]\d{1,2})?$/u.test(text))return NaN;
  const [whole,fraction=""]=text.split(/[.,]/u);
  const value=Number(whole+fraction.padEnd(2,"0"));
  return Number.isSafeInteger(value)?value:NaN;
}
function decimal(text,precision=8){
  const value=text.trim(),match=new RegExp("^\\d+(?:[.,]\\d{1,"+precision+"})?$").test(value);
  return match?Number(value.replace(",",".")):NaN;
}
function resetPriceForm(){
  editingPrice=null;
  $("priceName").value="";$("priceAmount").value="";$("priceQuantity").value="";
  $("priceStatus").textContent="";$("cancelPrice").hidden=true;
}
$("cancelPrice").onclick=resetPriceForm;
function renderPrices(){
  const out=$("priceOut");
  out.innerHTML=S.prices.length?S.prices.map((row,index)=>`<div class="stock-row"><b>${esc(row.name)}</b><span>${esc(moneyText(row.cents))} / ${esc(stockFmt(row.quantity))} ${esc(row.unit)}</span>
    <button class="small price-edit" type="button" data-index="${index}">Bearbeiten</button>
    <button class="small price-remove" type="button" data-index="${index}">Entfernen</button></div>`).join(""):'<p class="help">Noch keine Gebindepreise hinterlegt.</p>';
  out.querySelectorAll(".price-edit").forEach(button=>button.onclick=()=>{
    const row=S.prices[Number(button.dataset.index)];if(!row)return;
    editingPrice=CCShoppingPrices.priceKey(row);
    $("priceName").value=row.name;$("priceAmount").value=centsInputText(row.cents);
    $("priceQuantity").value=row.quantity;$("priceUnit").value=row.unit;
    $("priceStatus").textContent="";$("cancelPrice").hidden=false;$("priceAmount").focus();
  });
  out.querySelectorAll(".price-remove").forEach(button=>button.onclick=async()=>{
    const index=Number(button.dataset.index),row=S.prices[index];if(!row)return;
    if(editingPrice===CCShoppingPrices.priceKey(row))resetPriceForm();
    S.prices=S.prices.filter((_,i)=>i!==index);
    renderShopping();await save();
  });
}
$("savePrice").onclick=async()=>{
  const cents=decimalCents($("priceAmount").value.trim());
  const [row]=CCShoppingPrices.normalizePrices([{name:$("priceName").value,quantity:decimal($("priceQuantity").value),unit:$("priceUnit").value,cents}]);
  if(!row){$("priceStatus").innerHTML='<p class="err">Zutat, positive Menge und einen gültigen Preis (maximal zwei Nachkommastellen) eingeben.</p>';return;}
  S.prices=CCShoppingPrices.normalizePrices([...S.prices.filter(item=>CCShoppingPrices.priceKey(item)!==editingPrice),row]);
  resetPriceForm();$("priceStatus").textContent="Preis gespeichert.";
  renderShopping();await save();
};
function renderBudget(items,scope,events){
  const budget=$("shoppingBudget");
  budget.hidden=!items.length;
  if(!items.length){budget.replaceChildren();return;}
  const values=items.map(i=>CCShoppingPrices.estimate(i,shopRowPlan(i,scope),S.prices));
  const missing=values.filter(x=>x.cents===null).length;
  const total=values.reduce((sum,x)=>sum+(x.cents??0),0);
  const warnings=events.some(e=>eventWarnings(e).length);
  const partial=missing||warnings;
  budget.innerHTML=`<div class="stationHead"><h3>${partial?"Bekannte Einkaufskosten":"Geschätzte Einkaufskosten"}</h3>
    <strong>${values.length===missing?"Noch keine Summe":Number.isSafeInteger(total)?esc(moneyText(total)):"Summe prüfen"}</strong></div>
    ${missing?`<p class="help">${missing===1?"1 Position ohne passenden Preis":missing+" Positionen ohne passenden Preis"}. Offene Beträge sind nicht in der Summe.</p>`:""}
    ${warnings?'<p class="help">Unvollständiger Event-Plan: offene Positionen können weitere Kosten verursachen.</p>':""}
    <p class="help">Schätzung für die gewählte Liste; Häkchen ändern die Summe nicht.</p>`;
}

function shopRowPlan(i,scope){
  const gross=roundDisplayAmount(i.a,i.u);
  const {used,rest}=S.useStock?deductStock({...i,a:gross},S.stock):{used:0,rest:gross};
  const covered=gross>0&&rest===0&&used>0;
  const {amount,purchase,primaryAmount,primaryUnit}=purchaseRowAmount({...i,a:rest});
  const key=`${scope}|${i.canonical}|${primaryUnit}|${Number(primaryAmount).toFixed(3)}`;
  return {gross,used,covered,amount,purchase,primaryAmount,primaryUnit,key,checked:S.shop.includes(key)};
}
function stockShoppingView(){
  const {events,scope:defaultScope}=renderEventFilter("shop"),scope=stockScope(defaultScope);
  const items=purchaseRows(events);
  if($("shopSort").value==="alpha")items.sort((x,y)=>x.name.localeCompare(y.name));
  else items.sort((x,y)=>x.cat.localeCompare(y.cat)||x.name.localeCompare(y.name));
  return {events,scope,items};
}
$("exportShopping").onclick=()=>{
  const {events,scope,items}=stockShoppingView();
  if(!items.length)return;
  const event=S.e.find(e=>e.id===$("shopEvent").value),range=$("shopRange").selectedOptions[0]?.textContent;
  const label=event?`${event.n} · ${event.date}`:`Sammelliste · ${range}`;
  const warning=events.some(e=>eventWarnings(e).length)?"Teilplan: Event-Check prüfen.":"";
  const rows=items.map(i=>{
    const row=shopRowPlan(i,scope);
    const conflict=!row.covered&&row.purchase.kind==="conflict";
    const cost=CCShoppingPrices.estimate(i,row,S.prices);
    const note=[warning,conflict?"Gebinde prüfen.":"",(!row.covered&&row.purchase.kind==="packed")?`${row.purchase.packs} × ${stockFmt(row.purchase.pack.amount)} ${row.purchase.pack.unit}`:""].filter(Boolean).join(" ");
    return {scope:label,name:i.name,amount:row.primaryAmount,unit:row.primaryUnit,
      action:row.covered?"Im Vorrat":conflict?"Gebinde prüfen":row.purchase.kind==="packed"?"Bestellen":"Bedarf",
      category:i.cat,gross:row.gross,stock:row.used,checked:row.covered?"":row.checked?"Ja":"Nein",note,cost:cost.cents==null?"":cost.cents/100};
  });
  const url=URL.createObjectURL(new Blob([CCShoppingCSV.serialize(rows)],{type:"text/csv;charset=utf-8"}));
  const link=document.createElement("a");
  const slug=(event?.n??"Sammelliste").replace(/[^\p{L}\p{N}-]+/gu,"-").slice(0,55)||"Event";
  link.href=url;link.download=`Einkauf-${slug}-${event?.date??todayISO()}.csv`;
  document.body.append(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),4000);
};

function renderShopping(){
  const {events,scope,items:a}=stockShoppingView();
  renderEventWarnings("shoppingCheck",events);renderStock();renderPrices();renderBudget(a,scope,events);
  $("exportShopping").disabled=!a.length;
  if(!a.length){$("shoppingOut").innerHTML="Kein Einkaufsbedarf.";S.shop=S.shop.filter(k=>!k.startsWith(`${scope}|`));save();return}
  const activeKeys=[];
  const groupedByCategory=$("shopSort").value!=="alpha";
  let line=i=>{
    const {gross,used,covered,amount,purchase,primaryAmount,primaryUnit,key,checked}=shopRowPlan(i,scope);
    let action="Bedarf",details=[],warning=false;
    if(!groupedByCategory)details.push(i.cat);
    if(used>0)details.push(`Gesamtbedarf ${stockFmt(gross)} ${i.u} · aus Vorrat ${stockFmt(used)} ${i.u}`);
    if(covered)action="Im Vorrat";
    else if(purchase.kind==="packed"){
      action="bestellen";
      if(purchase.over)details.push(`Bedarf ${fmt(amount)} ${i.u}`);
      details.push(`${purchase.packs} × ${fmt(purchase.pack.amount)} ${purchase.pack.unit}`);
      if(purchase.over)details.push(`Überhang ${fmt(purchase.over)} ${purchase.need.u}`);
    }else if(purchase.kind==="conflict"){
      warning=true;
      details.push(`Gebinde prüfen: ${purchase.options.map(option=>`${fmt(option.amount)} ${option.unit}`).join(" / ")}`);
    }
    if(!covered)activeKeys.push(key);
    const indicator=covered?'<span class="stock-covered" aria-label="Vorrat reicht">✓</span>':`<input class=scheck data-k="${esc(key)}" type=checkbox ${checked?"checked":""}>`;
    const cost=CCShoppingPrices.estimate(i,{covered,purchase,primaryAmount,primaryUnit},S.prices);
    return`<label class="shopline${warning?" shopline-warning":""}">${indicator}<span class=shopbody><b>${esc(i.name)}</b>${details.length?`<span class="help shopmeta">${details.map(esc).join(" · ")}</span>`:""}</span><span class=shopqty><b>${fmt(primaryAmount)} ${esc(primaryUnit)}</b><small>${action}</small><small class="shopcost">${cost.cents===null?esc(cost.reason):esc(moneyText(cost.cents))}</small></span></label>`;
  };
  if($("shopSort").value==="alpha")$("shoppingOut").innerHTML=a.map(line).join("");
  else{let by={};a.forEach(i=>(by[i.cat]??=[]).push(i));$("shoppingOut").innerHTML=Object.entries(by).map(([c,v])=>`<div class=category><h3>${esc(c)}</h3>${v.map(line).join("")}</div>`).join("")}
  S.shop=S.shop.filter(k=>!k.startsWith(`${scope}|`)||activeKeys.includes(k));save();
  $$(".scheck").forEach(c=>c.onchange=async()=>{let k=c.dataset.k;if(c.checked&&!S.shop.includes(k))S.shop.push(k);if(!c.checked)S.shop=S.shop.filter(x=>x!==k);await save()})
}

function renderRecipes(){let q=($("recipeSearch")?.value||"").toLowerCase(),list=S.r.filter(r=>!q||r.n.toLowerCase().includes(q)||station(r).toLowerCase().includes(q));$("recipeCards").innerHTML=list.length?list.map(r=>`<div class=mini><div class=row><div><b>${esc(r.n)}</b><div class=help>${station(r)} · ${fmt(r.y)} ${esc(r.u)}</div></div><span class=badge>${r.a.length} Zutaten</span></div><div class=toolbar><button class=redit data-id="${r.id}">Bearbeiten</button><button class=rdup data-id="${r.id}">Duplizieren</button><button class="rdel danger" data-id="${r.id}">Löschen</button></div></div>`).join(""):"Noch keine Rezepte." ;$$(".redit").forEach(b=>b.onclick=()=>startRecipe(b.dataset.id));$$(".rdup").forEach(b=>b.onclick=()=>dupRecipe(b.dataset.id));$$(".rdel").forEach(b=>b.onclick=()=>delRecipe(b.dataset.id))}
const editorUnits={kg:"kg",g:"g",l:"Liter",ml:"ml",cl:"cl",dl:"dl",stk:"Stück",pax:"Pax"};
function unitLabel(unit){return Object.hasOwn(editorUnits,unit)?editorUnits[unit]:unit;}
function recipeUnitSelect(value="kg"){
  $("ru").replaceChildren(...[...new Set([...Object.keys(editorUnits),value])].filter(Boolean).map(unit=>new Option(unitLabel(unit),unit)));
  $("ru").value=value;
}
function startRecipe(id){
  const r=S.r.find(x=>x.id===id);if(!r)return;
  editR=id;
  const affected=new Set(S.d.filter(d=>d.c.some(c=>c.id===id)).map(d=>d.id));
  const count=S.e.filter(e=>e.ds.some(id=>affected.has(id))).length;
  $("recipeUsage").hidden=!count;
  $("recipeUsage").textContent=count?`Gemeinsames Rezept für ${count} Event(s). Änderungen gelten überall, wo es verwendet wird.`:"";
  for(const [field,value] of Object.entries({rn:r.n,rst:r.st||"",ry:r.y,rp:r.p||"",rpd:r.pd||0,
    ractive:r.active??r.pm??0,rpassive:r.passive||0,rbuf:r.buf||0,rwaste:r.waste||0}))$(field).value=value;
  recipeUnitSelect(r.u||"kg");$("rround").checked=!!r.roundBatch;
  $("ring").value=r.a.map(i=>`${i.n} | ${i.a} | ${i.u}${i.c||i.pack?` | ${i.c||""}`:""}${i.pack?` | ${i.pack} | ${i.packUnit||i.u}`:""}`).join("\n");
  $("recipeTitle").textContent="Rezept bearbeiten";
  $("recipeBannerText").textContent="Bearbeitungsmodus: "+r.n;$("recipeBanner").classList.add("on");
  $("saveRecipe").textContent="Änderungen speichern";$("recipeStatus").textContent="";
  nav("more",false);sub("recipes");focusEditor("recipeTitle");
}
function cancelRecipe(){
  editR=null;
  for(const [field,value] of Object.entries({rn:"",rst:"",ry:10,rp:"",rpd:1,ractive:30,rpassive:0,rbuf:0,rwaste:0,ring:""}))$(field).value=value;
  recipeUnitSelect();$("rround").checked=false;
  $("recipeTitle").textContent="Neues Rezept";$("recipeBanner").classList.remove("on");
  $("recipeUsage").hidden=true;$("recipeStatus").textContent="";$("saveRecipe").textContent="Rezept speichern";
}
$("cancelRecipe").onclick=cancelRecipe;
recipeUnitSelect();
async function dupRecipe(id){let r=S.r.find(x=>x.id===id);if(!r)return;let c={...r,id:uid(),n:r.n+" – Kopie",a:r.a.map(x=>({...x}))};S.r.push(c);await save();renderAll();startRecipe(c.id)}
async function delRecipe(id){
  let r=S.r.find(x=>x.id===id);if(!r)return;
  if(S.d.some(d=>d.c.some(c=>c.id===id)))return alert("Rezept wird noch in mindestens einem Gericht verwendet.");
  if(confirm(`Rezept „${r.n}“ löschen?`)){S.r=S.r.filter(x=>x.id!==id);await save();renderAll()}
}

let dishReturnToEvent=false,dishSaving=false;
function componentDraft(){
  return [...$("dishComponents").querySelectorAll(".componentRow")].map(row=>({
    id:row.querySelector(".cc").value,checked:row.querySelector(".cc").checked,
    amount:row.querySelector(".cq").value,u:row.querySelector(".cu").value
  }));
}
function renderDishComponents(draft){
  const prior=draft??componentDraft();
  const recipeIds=new Set(prior.map(row=>row.id));
  const rows=[...prior.filter(row=>row.checked||S.r.some(recipe=>recipe.id===row.id)),...S.r.filter(r=>!recipeIds.has(r.id))
    .map(r=>({id:r.id,checked:false,amount:"",u:r.u||"kg"}))];
  $("dishComponents").innerHTML=rows.length?rows.map(row=>{
    const r=S.r.find(x=>x.id===row.id),name=r?.n||"Fehlendes Rezept",basis=r?.u||"";
    const compatible=Object.keys(editorUnits).filter(unit=>r&&factor(r,1,unit)!=null);
    const units=[...new Set([...compatible,basis,row.u].filter(Boolean))];
    return `<div class="componentRow"><input class=cc type=checkbox value="${esc(row.id)}" aria-label="${esc(name)} auswählen" ${row.checked?"checked":""}>
      <div class="component-name"><b>${esc(name)}</b><div class="help">${r?`${esc(station(r))} · Basis ${esc(unitLabel(basis))}`:"Abwählen und ein vorhandenes Rezept auswählen."}</div></div>
      <input class=cq inputmode=decimal placeholder="0,18" aria-label="Menge pro Gast: ${esc(name)}" value="${esc(row.amount)}">
      <select class=cu aria-label="Einheit: ${esc(name)}">${units.map(unit=>
        `<option value="${esc(unit)}" ${unit===row.u?"selected":""}>${esc(unitLabel(unit))}</option>`).join("")}</select></div>`;
  }).join(""):'<div class="warn">Erst ein Rezept anlegen.</div>';
  for(const row of $("dishComponents").querySelectorAll(".componentRow")){
    const qty=row.querySelector(".cq"),box=row.querySelector(".cc"),unit=row.querySelector(".cu");
    qty.oninput=()=>{if(qty.value.trim())box.checked=true;qty.removeAttribute("aria-invalid");$("dishStatus").textContent="";};
    box.onchange=unit.onchange=()=>{qty.removeAttribute("aria-invalid");$("dishStatus").textContent="";};
  }
}
function renderDishCards(){
  const q=$("dishSearch").value.trim().toLowerCase(),list=S.d.filter(d=>d.n.toLowerCase().includes(q));
  $("dishCards").innerHTML=list.length?list.map(d=>`<div class=mini><div class=row><b>${esc(d.n)}</b><span class=badge>${d.demoKey?"Demo · ":""}${d.c.length} Komponenten</span></div>
    <div class=toolbar><button class=dedit data-id="${esc(d.id)}">Bearbeiten</button><button class=ddup data-id="${esc(d.id)}">Duplizieren</button><button class="ddel danger" data-id="${esc(d.id)}">Löschen</button></div></div>`).join(""):"Keine passenden Gerichte.";
  $$(".dedit").forEach(b=>b.onclick=()=>startDish(b.dataset.id));
  $$(".ddup").forEach(b=>b.onclick=()=>dupDish(b.dataset.id));
  $$(".ddel").forEach(b=>b.onclick=()=>delDish(b.dataset.id));
}
$("addDemoDishes").onclick=async()=>{
  const button=$("addDemoDishes"),status=$("demoDishStatus");
  if(button.disabled)return;
  const next=CCDemoMenu.addDemo(S);
  if(!next.addedDishes){status.textContent="Die drei Demo-Gerichte sind bereits vorhanden.";return;}
  const oldR=S.r,oldD=S.d;
  S.r=next.r;S.d=next.d;button.disabled=true;
  try{await save();}
  catch(error){
    S.r=oldR;S.d=oldD;
    if(!(error instanceof StorageConflict))status.textContent="Demo-Gerichte wurden nicht gespeichert. Bitte erneut versuchen.";
    return;
  }finally{button.disabled=false;}
  $("dishSearch").value="";
  renderAll();
  status.textContent=`${next.addedDishes} Demo-Gericht${next.addedDishes===1?"":"e"} hinzugefügt.`;
};
function renderDishes(){renderDishComponents();renderDishCards();}
function startDish(id,fromEvent=false){
  const d=S.d.find(x=>x.id===id);if(!d)return;
  editD=id;dishReturnToEvent=fromEvent;
  const count=S.e.filter(e=>e.ds.includes(id)).length;
  $("dishUsage").hidden=!count;
  $("dishUsage").textContent=count?`Gemeinsames Gericht für ${count} Event(s). Änderungen gelten überall. Nur für ein Event? Gericht duplizieren und dort die Kopie wählen.`:"";
  $("dn").value=d.n;
  renderDishComponents(d.c.map(c=>({id:c.id,checked:true,amount:String(c.q??"").replace(".",","),u:c.u})));
  $("dishTitle").textContent="Gericht bearbeiten";$("dishBannerText").textContent="Bearbeitungsmodus: "+d.n;
  $("dishBanner").classList.add("on");$("cancelDish").textContent=fromEvent?"Zurück zum Event":"Abbrechen";
  $("saveDish").textContent="Änderungen speichern";$("dishStatus").textContent="";
  nav("more",false);sub("dishes");focusEditor("dishTitle");
}
function cancelDish(){
  editD=null;dishReturnToEvent=false;$("dn").value="";
  renderDishComponents([]);$("dishTitle").textContent="Gericht bauen";
  $("dishBanner").classList.remove("on");$("dishUsage").hidden=true;$("dishStatus").textContent="";
  $("saveDish").textContent="Gericht speichern";$("cancelDish").textContent="Abbrechen";
}
function finishDishEditor(returnToEvent,message=""){
  cancelDish();
  if(returnToEvent){
    nav("events",false);focusEditor("eventTitle");
    if(message)$("eventStatus").textContent=message;
  }else if(message){
    $("dishStatus").textContent=message;
    focusEditor("dishTitle");
  }
}
$("cancelDish").onclick=()=>finishDishEditor(dishReturnToEvent);
$("newDish").onclick=()=>{cancelDish();focusEditor("dishTitle")};
$("saveDish").onclick=async()=>{
  if(dishSaving)return;
  const n=$("dn").value.trim(),c=[],status=$("dishStatus");
  const error=text=>{status.innerHTML=`<p class="err">${esc(text)}</p>`};
  if(!n){error("Bitte einen Gerichtnamen eingeben.");$("dn").focus();return;}
  for(const row of $("dishComponents").querySelectorAll(".componentRow")){
    const box=row.querySelector(".cc"),qty=row.querySelector(".cq"),unit=row.querySelector(".cu");
    if(!box.checked)continue;
    const r=S.r.find(r=>r.id===box.value),q=editorNumber(qty.value),u=unit.value;
    if(!r){error("Ein Rezept fehlt. Bitte die Komponente abwählen oder ersetzen.");box.focus();return;}
    if(!(Number.isFinite(q)&&q>0)){error(`${r.n}: Bitte eine Menge pro Gast größer als 0 eintragen.`);qty.setAttribute("aria-invalid","true");qty.focus();return;}
    if(factor(r,q,u)==null){error(`${r.n}: Einheit oder Rezeptbasis passt nicht. Bitte korrigieren.`);unit.focus();return;}
    c.push({id:r.id,q,u});
  }
  if(!c.length){error("Bitte mindestens eine Rezeptkomponente auswählen.");return;}
  const existing=S.d.find(d=>d.id===editD),prevD=S.d,prevX=S.x,back=dishReturnToEvent;
  const next=existing?{...existing,n,c}:{id:uid(),n,c};
  const affected=existing?S.e.filter(e=>e.ds.includes(next.id)):[];
  const before=productionSnapshot(affected);
  S.d=existing?S.d.map(d=>d.id===next.id?next:d):[...S.d,next];
  resetChangedProduction(before,affected);
  dishSaving=true;$("saveDish").disabled=true;$("cancelDish").disabled=true;
  try{await save();}
  catch(e){S.d=prevD;S.x=prevX;if(!(e instanceof StorageConflict))error("Gericht wurde nicht gespeichert. Deine Eingaben sind noch da.");return;}
  finally{dishSaving=false;$("saveDish").disabled=false;$("cancelDish").disabled=false;}
  finishDishEditor(back,`„${n}“ gespeichert.`);renderAll();
};
async function dupDish(id){let d=S.d.find(x=>x.id===id);if(!d)return;let c={...d,id:uid(),n:d.n+" – Kopie",c:d.c.map(x=>({...x}))};delete c.demoKey;S.d.push(c);await save();renderAll();startDish(c.id)}
let dishToDelete=null,dishDeleteBusy=false;
const linkedDishEvents=id=>S.e.filter(event=>event.ds.includes(id))
  .sort((a,b)=>a.date.localeCompare(b.date)||a.n.localeCompare(b.n,"de"));
function delDish(id){
  const dish=S.d.find(d=>d.id===id);
  if(!dish||dishSaving||dishDeleteBusy)return;
  dishToDelete=id;
  const linked=linkedDishEvents(id),today=todayISO();
  $("dishDeleteMessage").textContent=linked.length
    ?`„${dish.n}“ wird noch verwendet. Du kannst es aus den unten genannten Events entfernen und dann löschen. Die Rezepte bleiben erhalten.`
    :`„${dish.n}“ ist mit keinem Event verknüpft. Beim Löschen bleiben die Rezepte erhalten.`;
  $("dishDeleteEvents").replaceChildren(...linked.map(event=>{
    const li=document.createElement("li");
    li.textContent=`${event.n} · ${offerDate(event.date)}${event.date<today?" · Archiv":""}`;
    return li;
  }));
  $("dishDeleteLinked").hidden=!linked.length;
  $("dishDeleteDetach").checked=false;
  $("dishDeleteConfirm").disabled=!!linked.length;
  $("dishDeleteConfirm").textContent=linked.length?"Entfernen und löschen":"Gericht löschen";
  $("dishDeleteStatus").textContent="";
  $("dishDeleteDialog").showModal();
}
$("dishDeleteDetach").onchange=()=>{
  $("dishDeleteConfirm").disabled=dishDeleteBusy||!$("dishDeleteDetach").checked;
};
$("dishDeleteCancel").onclick=()=>$("dishDeleteDialog").close();
$("dishDeleteDialog").addEventListener("cancel",event=>{if(dishDeleteBusy)event.preventDefault();});
$("dishDeleteDialog").addEventListener("close",()=>{if(!$("dishDeleteDialog").open)dishToDelete=null;});
$("dishDeleteConfirm").onclick=async()=>{
  if(dishDeleteBusy||!$("dishDeleteDialog").open)return;
  const id=dishToDelete,dish=S.d.find(d=>d.id===id);
  if(!dish)return;
  const linked=linkedDishEvents(id);
  if(linked.length&&!$("dishDeleteDetach").checked)return;
  const previous={d:S.d,e:S.e,x:S.x,prepDone:S.prepDone};
  if(linked.length){
    const checked=productionSnapshot(linked),oldPrep=new Set(linked.flatMap(event=>prepForEvent(event).map(task=>task.key)));
    const updated=linked.map(event=>{
      const next={...event,ds:event.ds.filter(value=>value!==id)};
      const change=compareEventPlans(event,next);
      if(change.production.length||change.purchase.length)next.planChange=change;
      return next;
    });
    const revisions=new Map(updated.map(event=>[event.id,event]));
    S.e=S.e.map(event=>revisions.get(event.id)||event);
    resetChangedProduction(checked,updated);
    const newPrep=new Set(updated.flatMap(event=>prepForEvent(event).map(task=>task.key)));
    S.prepDone=S.prepDone.filter(key=>!oldPrep.has(key)||newPrep.has(key));
  }
  S.d=S.d.filter(d=>d.id!==id);
  dishDeleteBusy=true;
  const controls=["dishDeleteConfirm","dishDeleteCancel","dishDeleteDetach"];
  controls.forEach(id=>$(id).disabled=true);
  try{await save();}
  catch(error){
    Object.assign(S,previous);
    if(!(error instanceof StorageConflict))$("dishDeleteStatus").textContent="Gericht wurde nicht gelöscht. Bitte erneut versuchen.";
    return;
  }finally{
    dishDeleteBusy=false;
    controls.forEach(id=>$(id).disabled=false);
    $("dishDeleteConfirm").disabled=linked.length>0&&!$("dishDeleteDetach").checked;
  }
  $("dishDeleteDialog").close();
  if(editD===id)cancelDish();
  renderAll();
  $("dishListStatus").textContent=`„${dish.n}“ gelöscht.`;
  focusEditor("dishListTitle");
};

function renderStations(){
  let sts=[...new Set(S.r.map(station))].sort(),old=$("stationFilter").value;
  $("stationFilter").innerHTML='<option value="">Alle</option>'+sts.map(x=>`<option>${esc(x)}</option>`).join("");
  if(sts.includes(old))$("stationFilter").value=old;
  let f=$("stationFilter").value,r=$("stationRange").value,t=todayISO(),from=t,to=t;
  if(r==="tomorrow")from=to=addDays(t,1);
  if(r==="week")to=addDays(t,6);
  let a=groupedTasks(S.e,{stationFilter:f,dueFrom:from,dueTo:to})
    .sort((x,y)=>x.due.localeCompare(y.due)||x.st.localeCompare(y.st)||x.r.n.localeCompare(y.r.n));
  $("stationOut").innerHTML=a.length?a.map(x=>{
    let enc=x.keys.map(encodeURIComponent).join(",");
    return`<label class=task><input class=stcheck data-k="${enc}" type=checkbox ${x.done?"checked":""}><span><b>${esc(x.r.n)}</b><div class=help>${x.st} · Bedarf ${fmt(roundDisplayAmount(x.rawTarget,x.u))} ${esc(x.u)} → Produktion ${fmt(roundDisplayAmount(x.production,x.productionUnit))} ${esc(x.productionUnit)} · ${x.events.map(e=>esc(e.n)).join(", ")} · ${dayLabel(x.due)}</div></span></label>`;
  }).join(""):"Keine Aufgaben.";
  $$(".stcheck").forEach(c=>c.onchange=async()=>{
    let ks=c.dataset.k.split(",").filter(Boolean).map(decodeURIComponent);
    if(c.checked)ks.forEach(k=>{if(!S.x.includes(k))S.x.push(k)});
    else S.x=S.x.filter(k=>!ks.includes(k));
    await save();renderAll()
  })
}


function normalizeTextLine(s){return String(s||"").replace(/\s+/g," ").trim()}
function parseDateValue(v){
  v=normalizeTextLine(v);
  let m=v.match(/(\d{4})[-\/](\d{1,2})[-\/](\d{1,2})/);
  if(m)return `${m[1]}-${m[2].padStart(2,"0")}-${m[3].padStart(2,"0")}`;
  m=v.match(/(\d{1,2})[.\-\/](\d{1,2})[.\-\/](\d{2,4})/);
  if(m){let y=m[3].length===2?"20"+m[3]:m[3];return `${y}-${m[2].padStart(2,"0")}-${m[1].padStart(2,"0")}`}
  return "";
}
function splitMenu(v){return String(v||"").split(/[;|\n•]+/).map(normalizeTextLine).filter(Boolean)}
function parseFunction(t){
  let o={n:"",date:"",p:null,d:[],service:"",location:"",contact:"",allergies:"",notes:""};
  let lines=String(t||"").split(/\r?\n/).map(normalizeTextLine).filter(Boolean);
  let noteLines=[],sawPaxLabel=false;
  lines.forEach((l,idx)=>{
    let m;
    if(!o.n&&(m=l.match(/^(?:event|function|veranstaltung|veranstaltungsname|anlass|booking)\s*[:\-]\s*(.+)$/i)))o.n=m[1].trim();
    if(!o.date&&(m=l.match(/^(?:datum|date|veranstaltungsdatum)\s*[:\-]\s*(.+)$/i)))o.date=parseDateValue(m[1]);
    if(!sawPaxLabel&&(m=l.match(/^(?:pax|gäste|gaeste|personen|teilnehmer|anzahl)\s*[:\-]\s*(.*)$/i))){
      sawPaxLabel=true;
      const number=m[1].match(/^[+-]?\d+(?:[.,]\d+)?(?=\s|$|(?:pax|personen|gäste|gaeste)\b)/i)?.[0];
      const p=number?Number(number.replace(",",".")):NaN;
      if(validPax(p))o.p=p;
    }
    if(!o.service&&(m=l.match(/^(?:service|essen|essenszeit|dinner|lunch|start|beginn)\s*[:\-]\s*(.+)$/i)))o.service=m[1].trim();
    if(!o.location&&(m=l.match(/^(?:ort|location|raum|venue)\s*[:\-]\s*(.+)$/i)))o.location=m[1].trim();
    if(!o.contact&&(m=l.match(/^(?:ansprechpartner|kontakt|contact|kunde)\s*[:\-]\s*(.+)$/i)))o.contact=m[1].trim();
    if(!o.allergies&&(m=l.match(/^(?:allergien|allergene|sonderkost|dietary|unverträglichkeiten|unvertraeglichkeiten)\s*[:\-]\s*(.+)$/i)))o.allergies=m[1].trim();
    if((m=l.match(/^(?:menü|menu|gerichte?|speisen|food)\s*[:\-]\s*(.+)$/i)))o.d.push(...splitMenu(m[1]));
    if((m=l.match(/^(?:notiz|notizen|bemerkung|bemerkungen|hinweis|hinweise|info)\s*[:\-]\s*(.+)$/i)))noteLines.push(m[1].trim());
  });
  if(!o.date){let all=lines.join(" ");let m=all.match(/\b(\d{1,2}[.\-\/]\d{1,2}[.\-\/]\d{2,4})\b/);if(m)o.date=parseDateValue(m[1])}
  if(!sawPaxLabel){
    const number=lines.join(" ").match(/([+-]?\d+(?:[.,]\d+)?)\s*(?:pax|personen|gäste|gaeste)\b/i)?.[1];
    const p=number?Number(number.replace(",",".")):NaN;
    if(validPax(p))o.p=p;
  }
  o.d=[...new Set(o.d)];
  o.notes=noteLines.join("\n");
  return o;
}
function normalizeDishName(s){
  return String(s||"").toLowerCase()
    .normalize("NFD").replace(/[\u0300-\u036f]/g,"")
    .replace(/&/g," und ").replace(/[^a-z0-9äöüß ]/g," ")
    .replace(/\b(mit|und|vom|von|der|die|das|an|auf|im|in)\b/g," ")
    .replace(/\s+/g," ").trim();
}
function dishSimilarity(a,b){
  a=normalizeDishName(a);b=normalizeDishName(b);
  if(!a||!b)return 0;
  if(a===b)return 1;
  if(a.includes(b)||b.includes(a))return .86;
  let A=new Set(a.split(" ").filter(x=>x.length>2)),B=new Set(b.split(" ").filter(x=>x.length>2));
  let inter=[...A].filter(x=>B.has(x)).length,union=new Set([...A,...B]).size;
  return union?inter/union:0;
}
function bestDishMatch(name){
  let scored=S.d.map(d=>({d,score:dishSimilarity(name,d.n)})).sort((a,b)=>b.score-a.score);
  return scored[0]||null;
}
function renderFunctionReview(o){
  $("functionReview").style.display="block";
  $("functionCreateStatus").textContent="";
  $("frName").value=o.n||"";
  $("frDate").value=o.date||"";
  $("frPax").value=o.p||"";
  $("frService").value=o.service||"";
  $("frLocation").value=o.location||"";
  $("frContact").value=o.contact||"";
  $("frAllergies").value=o.allergies||"";
  $("frNotes").value=o.notes||"";
  let menu=o.d||[];
  $("functionDishReview").innerHTML=menu.length?menu.map((name,i)=>{
    let best=bestDishMatch(name),score=best?.score||0,cls=score>=1?"ok":score>=.45?"warn":"err";
    let opts=['<option value="">Nicht zugeordnet</option>',...S.d.map(d=>`<option value="${d.id}" ${best&&best.d.id===d.id&&score===1?"selected":""}>${esc(d.n)}</option>`)].join("");
    return `<div class="mini functionDishRow" data-source="${esc(name)}"><div class=row><div><b>${esc(name)}</b><div class=help>${score===1?"Sicher erkannt":score>=.45?`Vorschlag: ${esc(best.d.n)}. Bitte manuell auswählen.`:"Kein passendes Gericht gefunden"}</div></div><span class="${cls}">${Math.round(score*100)}%</span></div><select class=functionDishSelect data-i="${i}">${opts}</select></div>`;
  }).join(""):'<div class=warn>Kein Menü erkannt. Du kannst das Event trotzdem anlegen und Gerichte später ergänzen.</div>';
  $("functionResult").innerHTML=`<div class=ok>Analyse fertig: ${o.d.length} Menüposition(en) gefunden. Bitte kurz prüfen.</div>`;
}
async function extractFunctionFile(file,report){
  if(file.type.startsWith("text/")||/\.(txt|csv)$/i.test(file.name))return await file.text();
  if(file.type.startsWith("image/")){
    if(typeof Tesseract==="undefined")throw new Error("OCR konnte nicht geladen werden.");
    report("Bild wird erkannt …");
    let worker,timer,finished=false,rejectWorker;
    const failure=new Promise((_,reject)=>{rejectWorker=reject;});
    const deadline=new Promise((_,reject)=>{
      timer=setTimeout(()=>reject(new Error("Die Bilderkennung hat nicht geantwortet. Bitte Verbindung prüfen oder den Text manuell einfügen.")),45000);
    });
    try{
      const boot=Tesseract.createWorker("deu+eng",1,{
        logger:m=>{if(m.status==="recognizing text")report(`Bild wird erkannt … ${Math.round((m.progress||0)*100)} %`);},
        errorHandler:error=>rejectWorker(new Error(String(error?.message||error||"Bilderkennung fehlgeschlagen.")))
      });
      boot.then(created=>{if(finished)created.terminate().catch(()=>{});},()=>{});
      worker=await Promise.race([boot,failure,deadline]);
      const result=await Promise.race([worker.recognize(file),failure,deadline]);
      return result?.data?.text||"";
    }finally{
      finished=true;clearTimeout(timer);
      if(worker)worker.terminate().catch(()=>{});
    }
  }
  if(file.type==="application/pdf"||/\.pdf$/i.test(file.name)){
    report("PDF wird gelesen …");
    const pdfjs=await import("https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.10.38/pdf.min.mjs");
    pdfjs.GlobalWorkerOptions.workerSrc="https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.10.38/pdf.worker.min.mjs";
    let pdf=await pdfjs.getDocument({data:await file.arrayBuffer()}).promise,text="";
    try{
      for(let p=1;p<=pdf.numPages;p++){
        const page=await pdf.getPage(p),content=await page.getTextContent();
        text+=CCPdfText.lines(content.items)+"\n";
        report(`PDF wird gelesen … ${p}/${pdf.numPages}`);
      }
    }finally{await pdf.destroy();}
    if(!text.trim())throw new Error("Kein Text im PDF gefunden. Bei einem Scan die Seite als Bild importieren.");
    return text;
  }
  throw new Error("Dateiformat wird noch nicht unterstützt.");
}
let functionImportGeneration=0;
$("functionFile").onchange=async e=>{
  const file=e.target.files?.[0];
  if(!file)return;
  const generation=++functionImportGeneration;
  $("functionReview").style.display="none";$("functionResult").textContent="";$("functionText").value="";
  const report=message=>{if(generation===functionImportGeneration)$("functionFileStatus").textContent=message;};
  report(`${file.name} · ${Math.round(file.size/1024)} KB`);
  try{
    const text=await extractFunctionFile(file,report);
    if(generation!==functionImportGeneration)return;
    if(!text.trim())throw new Error("Kein Text gefunden. Bitte die Datei prüfen oder den Text manuell einfügen.");
    $("functionText").value=text;
    report(`✓ ${file.name} gelesen`);
    renderFunctionReview(parseFunction(text));
  }catch(err){
    if(generation===functionImportGeneration)$("functionFileStatus").innerHTML=`<span class=err>${esc(err.message||String(err))}</span>`;
  }
};
$("functionText").oninput=()=>{
  ++functionImportGeneration;
  $("functionFileStatus").textContent="";
  $("functionReview").style.display="none";$("functionResult").textContent="";
};
$("parseFunction").onclick=()=>{
  ++functionImportGeneration;
  $("functionFileStatus").textContent="";
  renderFunctionReview(parseFunction($("functionText").value));
};
$("createFunctionEvent").onclick=async()=>{
  let n=$("frName").value.trim(),date=$("frDate").value,p=+$("frPax").value;
  if(!validPax(p)){$("functionCreateStatus").innerHTML=`<div class=err>${paxError}</div>`;return}
  if(!n||!date){$("functionCreateStatus").innerHTML='<div class=err>Name und Datum müssen vorhanden sein.</div>';return}
  const choices=$$(".functionDishSelect");
  const ds=[...new Set(choices.map(x=>x.value).filter(Boolean))];
  const unassignedDishes=choices.filter(x=>!x.value).map(x=>x.closest(".functionDishRow").dataset.source);
  let meta={
    service:$("frService").value.trim(),
    location:$("frLocation").value.trim(),
    contact:$("frContact").value.trim(),
    allergies:$("frAllergies").value.trim(),
    notes:$("frNotes").value.trim(),unassignedDishes
  };
  S.e.push({id:uid(),n,date,p,ds,meta});
  await save();renderAll();
  $("functionCreateStatus").innerHTML='<div class=ok>✓ Event angelegt.</div>';
  nav("events");
};
$("exportBtn").onclick=()=>{let b=new Blob([JSON.stringify(S,null,2)],{type:"application/json"}),a=document.createElement("a");a.href=URL.createObjectURL(b);a.download="CateringCompanion_Backup.json";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),500)}
let pendingBackup=null,backupGeneration=0,backupBusy=false;
function closeBackupPreview(){
  pendingBackup=null;$("backupPreview").hidden=true;$("importFile").value="";
}
function backupStatus(message,failed=false){
  const p=document.createElement("p");p.className=failed?"err":"ok";p.textContent=message;
  $("backupStatus").replaceChildren(p);
}
function stageBackup(data,label){
  const message=CCBackupCheck.validate(data);
  if(message){backupStatus(message+" Deine Daten wurden nicht geändert.",true);return;}
  pendingBackup=normalizeState(data);
  const count=(length,one,many)=>`${length} ${length===1?one:many}`;
  $("backupSummary").textContent=`${label}: ${count(data.r.length,"Rezept","Rezepte")}, ${count(data.d.length,"Gericht","Gerichte")}, ${count(data.e.length,"Event","Events")}.`;
  $("backupStatus").replaceChildren();
  $("backupPreview").hidden=false;
}
$("importFile").onchange=async e=>{
  if(backupBusy)return;
  const file=e.target.files?.[0],generation=++backupGeneration;
  closeBackupPreview();
  if(!file)return;
  try{
    const text=await file.text();
    if(generation!==backupGeneration)return;
    stageBackup(JSON.parse(text),file.name);
  }catch{
    if(generation===backupGeneration)backupStatus("Das Backup konnte nicht gelesen werden. Deine Daten wurden nicht geändert.",true);
  }
};
$("cancelBackup").onclick=()=>{
  if(backupBusy)return;
  ++backupGeneration;closeBackupPreview();backupStatus("Abgebrochen. Deine Daten wurden nicht geändert.");
};
$("applyBackup").onclick=async()=>{
  if(!pendingBackup||backupBusy)return;
  const replacement=pendingBackup,previous=S;
  backupBusy=true;document.querySelector(".app").inert=true;$("applyBackup").disabled=true;$("cancelBackup").disabled=true;$("importFile").disabled=true;
  try{
    await writeSaved([["m",replacement],["before-restore",previous]]);
  }catch{
    backupStatus("Das Backup konnte nicht gespeichert werden. Deine Daten wurden nicht geändert.",true);
    return;
  }finally{
    backupBusy=false;document.querySelector(".app").inert=false;$("applyBackup").disabled=false;$("cancelBackup").disabled=false;$("importFile").disabled=false;
  }
  S=replacement;
  closeBackupPreview();cancelEvent();cancelRecipe();cancelDish();resetPriceForm();
  editingStockKey=null;$("stockName").value="";$("stockAmount").value="";$("stockStatus").textContent="";
  $("eventSearch").value="";$("eventView").value="upcoming";
  $("prodEvent").value="";$("shopEvent").value="";
  $("undoBackup").hidden=false;
  renderAll();backupStatus("Backup übernommen.");
};
$("undoBackup").onclick=async()=>{
  if(backupBusy)return;
  const generation=++backupGeneration;
  closeBackupPreview();
  try{
    const previous=await readSaved("before-restore");
    if(generation!==backupGeneration)return;
    if(previous)stageBackup(previous,"Vorheriger Stand");
    else backupStatus("Kein älterer Stand auf diesem Gerät vorhanden.",true);
  }catch{
    if(generation===backupGeneration)backupStatus("Der vorherige Stand konnte nicht gelesen werden.",true);
  }
};
$("prodEvent").onchange=renderProduction;$("shopEvent").onchange=renderShopping;$("prodRange").onchange=renderProduction;$("prodStation").onchange=renderProduction;$("shopRange").onchange=renderShopping;$("shopSort").onchange=renderShopping;$("stationFilter").onchange=renderStations;$("stationRange").onchange=renderStations;
function renderAll(){prunePrepDone();renderToday();renderEvents();renderProduction();renderShopping();renderRecipes();renderDishes();renderStations()}(async()=>{
  try{
    const restored=await load();
    if(!restored){seedPlaceholderRecipes();await save();}
    $("undoBackup").hidden=!await readSaved("before-restore");
  }catch{backupStatus("Der Gerätespeicher ist nicht verfügbar. Änderungen werden möglicherweise nicht gespeichert.",true);}
  renderAll();
})();
$("recipeSearch").oninput=renderRecipes;$("dishSearch").oninput=renderDishCards;$("eventView").onchange=renderEventCards;$("eventSearch").oninput=renderEventCards;
