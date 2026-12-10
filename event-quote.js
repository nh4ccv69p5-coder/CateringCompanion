(function(root,factory){
  const api=factory();
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  else root.CCEventQuote=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
  const safeCents=value=>Number.isSafeInteger(value)&&value>=0;
  const rounded=value=>Math.round(value+Math.abs(value)*Number.EPSILON);
  const number=value=>typeof value==="number"&&Number.isFinite(value)&&value>=0&&value<=1e9?value:null;
  function normalizeInputs(raw){
    return {hours:number(raw?.hours),rateCents:safeCents(raw?.rateCents)?raw.rateCents:null,
      fixedCents:safeCents(raw?.fixedCents)?raw.fixedCents:null,markup:number(raw?.markup)};
  }
  function calculate({ingredients=[],prices=[],pax,inputs,planWarning=false}={}){
    const rules=normalizeInputs(inputs),missing=[];
    const rows=ingredients.map(row=>{
      const price=prices.find(p=>p.canonical===row.canonical&&p.unit===row.u);
      const cost=price&&price.quantity>0?rounded(row.a/price.quantity*price.cents):null;
      return {...row,cents:safeCents(cost)?cost:null};
    });
    const unpriced=rows.filter(row=>row.cents===null).length;
    if(unpriced)missing.push(unpriced===1?"1 Zutat ohne Preis":unpriced+" Zutaten ohne Preis");
    if(planWarning||!rows.length)missing.push("Event-Check prüfen");
    const ingredientsCents=rows.reduce((sum,row)=>sum+(row.cents??0),0);
    const rawLabor=rules.hours===0?0:rules.hours===null||rules.rateCents===null?null:rounded(rules.hours*rules.rateCents);
    const laborCents=safeCents(rawLabor)?rawLabor:null;
    if(laborCents===null)missing.push("Arbeitszeit oder Stundenkosten fehlen");
    if(rules.fixedCents===null)missing.push("Pauschalen fehlen");
    const known=ingredientsCents+(laborCents??0)+(rules.fixedCents??0);
    const totalCents=safeCents(known)?known:null;
    if(totalCents===null)missing.push("Summe zu groß");
    const validPax=Number.isSafeInteger(pax)&&pax>0;
    if(!validPax)missing.push("Gästezahl fehlt");
    const complete=!missing.length;
    const costPerPax=complete?rounded(totalCents/pax):null;
    let offerPerPax=null,offerTotalCents=null;
    if(complete&&rules.markup!==null){
      const target=totalCents*(1+rules.markup/100)/pax;
      const price=Math.ceil(target-Math.abs(target)*4*Number.EPSILON);
      if(safeCents(price)&&safeCents(price*pax)){offerPerPax=price;offerTotalCents=price*pax;}
    }
    return {rows,ingredientsCents:safeCents(ingredientsCents)?ingredientsCents:null,laborCents,
      fixedCents:rules.fixedCents,totalCents,complete,missing,costPerPax,offerPerPax,offerTotalCents};
  }
  return {normalizeInputs,calculate};
});
