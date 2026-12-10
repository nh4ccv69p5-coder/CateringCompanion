(function(root,factory){
  const api=factory();
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  else root.CCOfferSnapshot=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
  const positive=value=>Number.isSafeInteger(value)&&value>0;
  const cents=value=>Number.isSafeInteger(value)&&value>=0;
  const text=(value,max=400)=>typeof value==="string"?value.trim().slice(0,max):"";
  function day(value){
    if(typeof value!=="string"||!/^\d{4}-\d{2}-\d{2}$/u.test(value))return false;
    const d=new Date(value+"T00:00:00Z");
    return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===value;
  }
  function clean(raw){
    if(!raw||!positive(raw.version)||!positive(raw.pax)||!cents(raw.perPaxCents)||!cents(raw.totalCents)||
      raw.perPaxCents*raw.pax!==raw.totalCents||!day(raw.date)||!day(raw.savedOn)||
      !text(raw.title)||!Array.isArray(raw.menu)||!raw.menu.length||raw.menu.some(name=>!text(name)))return null;
    return {version:raw.version,title:text(raw.title),date:raw.date,savedOn:raw.savedOn,
      pax:raw.pax,perPaxCents:raw.perPaxCents,totalCents:raw.totalCents,
      menu:raw.menu.map(name=>text(name)),note:text(raw.note,1200)};
  }
  function list(value){
    return Array.isArray(value)?value.map(clean).filter(Boolean).sort((a,b)=>a.version-b.version):[];
  }
  function create({history, title, date, savedOn, pax, menu, note, calculation}){
    if(!calculation?.complete)return null;
    const last=list(history).at(-1)?.version??0;
    return clean({version:last+1,title,date,savedOn,pax,menu,note,
      perPaxCents:calculation.offerPerPax,totalCents:calculation.offerTotalCents});
  }
  return {create,list,clean};
});
