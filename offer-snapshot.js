(function(root,factory){
  const api=factory();
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  else root.CCOfferSnapshot=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
  const positive=value=>Number.isSafeInteger(value)&&value>0;
  const cents=value=>Number.isSafeInteger(value)&&value>=0;
  const text=value=>typeof value==="string"?value.trim():"";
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
      menu:raw.menu.map(name=>text(name)),note:text(raw.note)};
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
  function decisions(value,history){
    if(!Array.isArray(value))return [];
    const versions=new Set(list(history).map(entry=>entry.version));
    return value.filter(entry=>entry&&day(entry.on)&&(entry.version===null||versions.has(entry.version)))
      .map(({version,on})=>({version,on}));
  }
  function comparison(offer,plan){
    if(!offer)return null;
    const menuDiff=(before,after)=>{
      const counts=new Map();
      for(const name of after)counts.set(name,(counts.get(name)||0)+1);
      return before.filter(name=>{
        const count=counts.get(name)||0;
        if(!count)return true;
        counts.set(name,count-1);return false;
      });
    };
    const menu=plan.menu.map(text).filter(Boolean);
    return {
      pax:offer.pax===plan.pax?null:{from:offer.pax,to:plan.pax},
      date:offer.date===plan.date?null:{from:offer.date,to:plan.date},
      added:menuDiff(menu,offer.menu),removed:menuDiff(offer.menu,menu),
      pending:plan.pending.map(text).filter(Boolean)
    };
  }
  return {create,list,clean,decisions,comparison};
});
