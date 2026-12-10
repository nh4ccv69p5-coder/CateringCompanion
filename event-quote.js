(function(root,factory){
  const api=factory();
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  else root.CCEventQuote=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
  const safeCents=value=>Number.isSafeInteger(value)&&value>=0;
  const roundHalfUp=(numerator,denominator)=>(2n*numerator+denominator)/(2n*denominator);
  const rounded=value=>{
    const floor=Math.floor(value),fraction=value-floor;
    // Correct only near the half-cent boundary, never increase a whole cent.
    return floor+(fraction>=.5-Math.min(1e-10,Math.abs(value)*Number.EPSILON)?1:0);
  };
  function ingredientCost(amount,price){
    if(!price||!Number.isFinite(amount)||amount<0||!Number.isFinite(price.quantity)||price.quantity<=0||!safeCents(price.cents))return null;
    return Number.isSafeInteger(amount)&&Number.isSafeInteger(price.quantity)
      ?Number(roundHalfUp(BigInt(amount)*BigInt(price.cents),BigInt(price.quantity)))
      :rounded(amount/price.quantity*price.cents);
  }
  const number=value=>typeof value==="number"&&Number.isFinite(value)&&value>=0&&value<=1e9?value:null;
  function normalizeInputs(raw){
    return {hours:number(raw?.hours),rateCents:safeCents(raw?.rateCents)?raw.rateCents:null,
      fixedCents:safeCents(raw?.fixedCents)?raw.fixedCents:null,markup:number(raw?.markup)};
  }
  function calculate({ingredients=[],prices=[],pax,inputs,planWarning=false}={}){
    const rules=normalizeInputs(inputs),missing=[];
    const priceIndex=new Map();
    for(const price of prices){
      const key=JSON.stringify([price.canonical,price.unit]);
      if(!priceIndex.has(key))priceIndex.set(key,price);
    }
    const rows=ingredients.map(row=>{
      const cost=ingredientCost(row.a,priceIndex.get(JSON.stringify([row.canonical,row.u])));
      return {...row,cents:safeCents(cost)?cost:null};
    });
    const unpriced=rows.filter(row=>row.cents===null).length;
    if(unpriced)missing.push(unpriced===1?"1 Zutat ohne Preis":unpriced+" Zutaten ohne Preis");
    if(planWarning||!rows.length)missing.push("Event-Check prüfen");
    const ingredientsCents=rows.reduce((sum,row)=>sum+(row.cents??0),0);
    const rawLabor=rules.hours===0?0:rules.hours===null||rules.rateCents===null?null:Number(roundHalfUp(BigInt(Math.round(rules.hours*100))*BigInt(rules.rateCents),100n));
    const laborCents=safeCents(rawLabor)?rawLabor:null;
    if(laborCents===null)missing.push("Arbeitszeit oder Stundenkosten fehlen");
    if(rules.fixedCents===null)missing.push("Pauschalen fehlen");
    const known=ingredientsCents+(laborCents??0)+(rules.fixedCents??0);
    const totalCents=safeCents(known)?known:null;
    if(totalCents===null)missing.push("Summe zu groß");
    const validPax=Number.isSafeInteger(pax)&&pax>0;
    if(!validPax)missing.push("Gästezahl fehlt");
    const complete=!missing.length;
    const costPerPax=complete?Number(roundHalfUp(BigInt(totalCents),BigInt(pax))):null;
    let offerPerPax=null,offerTotalCents=null;
    if(complete&&rules.markup!==null){
      // Markup uses hundredths of a percent. Round the exact fractional cent up once.
      const numerator=BigInt(totalCents)*(10000n+BigInt(Math.round(rules.markup*100)));
      const denominator=10000n*BigInt(pax);
      const price=(numerator+denominator-1n)/denominator, sum=price*BigInt(pax);
      if(sum<=BigInt(Number.MAX_SAFE_INTEGER)){offerPerPax=Number(price);offerTotalCents=Number(sum);}
    }
    return {rows,ingredientsCents:safeCents(ingredientsCents)?ingredientsCents:null,laborCents,
      fixedCents:rules.fixedCents,totalCents,complete,missing,costPerPax,offerPerPax,offerTotalCents};
  }
  return {normalizeInputs,calculate};
});
