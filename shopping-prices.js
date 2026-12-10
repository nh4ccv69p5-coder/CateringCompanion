(function(root,factory){
  if(typeof module!=="undefined"&&module.exports)module.exports=factory(require("./shopping-core"));
  else root.CCShoppingPrices=factory(root.CCShopping);
})(typeof globalThis!=="undefined"?globalThis:this,function(shopping){
  function priceKey(row){return JSON.stringify([row.canonical,row.unit]);}
  function normalizePrices(rows){
    const unique=new Map();
    for(const entry of Array.isArray(rows)?rows:[]){
      const name=shopping.cleanIngredientName(entry?.name);
      const canonical=shopping.canonicalIngredient(name);
      const {a:quantity,u:unit}=shopping.normalizeAmount(entry?.quantity,entry?.unit);
      const cents=entry?.cents;
      if(!canonical||!Number.isFinite(quantity)||quantity<=0||!["kg","l","stk"].includes(unit)||
        (unit==="stk"&&!Number.isSafeInteger(quantity))||!Number.isSafeInteger(cents)||cents<0)continue;
      const row={name,canonical,quantity,unit,cents};
      unique.set(priceKey(row),row);
    }
    return [...unique.values()];
  }
  function estimate(row,order,prices){
    if(order.covered)return {cents:0,reason:""};
    if(order.purchase.kind==="conflict")return {cents:null,reason:"Gebinde klären"};
    const price=prices.find(item=>item.canonical===row.canonical&&item.unit===order.primaryUnit);
    if(!price)return {cents:null,reason:"Preis fehlt"};
    let cents;
    if(order.purchase.kind==="packed"){
      if(Math.abs(price.quantity-order.purchase.pack.normalizedAmount)>1e-9)return {cents:null,reason:"Preis für anderes Gebinde"};
      cents=order.purchase.packs*price.cents;
    }else{
      cents=Math.round(order.primaryAmount/price.quantity*price.cents);
    }
    return Number.isSafeInteger(cents)&&cents>=0?{cents,reason:""}:{cents:null,reason:"Preis prüfen"};
  }
  return {priceKey,normalizePrices,estimate};
});
