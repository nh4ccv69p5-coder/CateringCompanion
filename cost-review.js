(function(root,factory){
  const api=factory();
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  else root.CCCostReview=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
  const cash=value=>Number.isSafeInteger(value)&&value>=0;
  const hours=value=>typeof value==="number"&&Number.isFinite(value)&&value>=0&&value<=1e9&&
    Math.round(value*100)/100===value;
  const currencyKeys=["goods","rate","extras","purchase"];
  const day=value=>typeof value==="string"&&/^\d{4}-\d{2}-\d{2}$/u.test(value)&&
    Number.isFinite(Date.parse(value))&&new Date(value).toISOString().slice(0,10)===value;
  const record=value=>!!value&&typeof value==="object"&&!Array.isArray(value);
  function cleanActual(value){
    const actual={hours:hours(value?.hours)?value.hours:null,note:typeof value?.note==="string"?value.note.trim():""};
    for(const key of currencyKeys)actual[key]=cash(value?.[key])?value[key]:null;
    return actual;
  }
  function cleanBaseline(value){
    if(!value||!day(value.on)||!Number.isSafeInteger(value.pax)||value.pax<=0||
      !hours(value.hours)||!(value.rate===null||cash(value.rate))||
      ![value.goods,value.labor,value.extras,value.goods+value.labor+value.extras].every(cash))return null;
    return {on:value.on,pax:value.pax,hours:value.hours,rate:value.rate,goods:value.goods,labor:value.labor,extras:value.extras};
  }
  function createBaseline(quote,inputs,{on,pax}){
    if(!quote?.complete)return null;
    return cleanBaseline({on,pax,hours:inputs.hours,rate:inputs.rateCents,
      goods:quote.ingredientsCents,labor:quote.laborCents,extras:quote.fixedCents});
  }
  function validate(value){
    if(!record(value)||!(value.baseline==null||cleanBaseline(value.baseline)))return false;
    const a=value.actual;
    return a==null||(record(a)&&(a.hours==null||hours(a.hours))&&
      currencyKeys.every(key=>a[key]==null||cash(a[key]))&&(a.note==null||(typeof a.note==="string"&&a.note.length<=1200)));
  }
  function compare(rawBaseline,rawActual){
    const b=cleanBaseline(rawBaseline),a=cleanActual(rawActual);
    let labor=null,overflow=false;
    if(a.hours===0)labor=0;
    else if(a.hours!==null&&a.rate!==null){
      const amount=(BigInt(Math.round(a.hours*100))*BigInt(a.rate)+50n)/100n;
      if(amount<=BigInt(Number.MAX_SAFE_INTEGER))labor=Number(amount);
      else overflow=true;
    }
    const sum=a.goods===null||labor===null||a.extras===null?null:a.goods+labor+a.extras;
    if(sum!==null&&!cash(sum))overflow=true;
    const row=(id,label,plan,actual)=>({id,label,plan,actual,diff:plan===null||actual===null?null:actual-plan});
    return {
      overflow,purchase:a.purchase,
      rows:[
        row("goods","Verbrauchte Ware",b?.goods??null,a.goods),
        row("labor","Arbeit",b?.labor??null,labor),
        row("extras","Zusatzkosten",b?.extras??null,a.extras),
        row("total","Gesamt",b?b.goods+b.labor+b.extras:null,!overflow?sum:null)
      ]
    };
  }
  return {cleanActual,cleanBaseline,createBaseline,validate,compare,hours};
});
