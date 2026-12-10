(function(root,factory){
  const api=factory();
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  else root.CCPlanDelta=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
  const natural=new Intl.Collator("de",{numeric:true,sensitivity:"base"});
  const compareText=(a,b)=>natural.compare(a,b)||(a<b?-1:a>b?1:0);
  // One billionth of the source unit is below useful kitchen precision.
  const clean=amount=>Number(amount.toFixed(9))||0;

  function indexRows(rows){
    const map=new Map();
    for(const row of Array.isArray(rows)?rows:[]){
      if(row?.id==null||!Number.isFinite(row.amount))continue;
      const id=row.id,unit=String(row.unit??""),label=String(row.label??id);
      const key=JSON.stringify([id,unit]),previous=map.get(key);
      map.set(key,{id,label:previous?.label??label,unit,amount:(previous?.amount??0)+row.amount});
    }
    return map;
  }

  function compareRows(before,after){
    const old=indexRows(before),next=indexRows(after),changes=[];
    for(const key of new Set([...old.keys(),...next.keys()])){
      const former=old.get(key),current=next.get(key);
      const previousAmount=former?.amount??0,currentAmount=current?.amount??0;
      if(!Number.isFinite(previousAmount)||!Number.isFinite(currentAmount))continue;
      const rawDelta=currentAmount-previousAmount;
      if(!Number.isFinite(rawDelta))continue;
      const delta=clean(rawDelta);
      const tolerance=Number.EPSILON*Math.max(1,Math.abs(previousAmount),Math.abs(currentAmount))*4;
      if(delta===0||Math.abs(rawDelta)<=tolerance)continue;
      const {id,label,unit}=current??former;
      changes.push({id,label,unit,before:clean(previousAmount),after:clean(currentAmount),delta});
    }
    return changes.sort((a,b)=>compareText(a.label,b.label)||compareText(a.unit,b.unit)||compareText(String(a.id),String(b.id)));
  }

  return {compareRows};
});
