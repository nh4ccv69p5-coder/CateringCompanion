(function(root,factory){
  const api=factory(typeof module!=="undefined"&&module.exports?require("./offer-snapshot.js"):root.CCOfferSnapshot,
    typeof module!=="undefined"&&module.exports?require("./cost-review.js"):root.CCCostReview);
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  else root.CCBackupCheck=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(offers,review){
  const record=value=>!!value&&typeof value==="object"&&!Array.isArray(value);
  const text=value=>typeof value==="string"&&!!value.trim();
  const number=value=>(typeof value==="number"||(typeof value==="string"&&!!value.trim()))&&Number.isFinite(Number(value));
  const optionalText=value=>value==null||typeof value==="string";
  function day(value){
    if(typeof value!=="string"||!/^\d{4}-\d{2}-\d{2}$/u.test(value))return false;
    const d=new Date(value+"T00:00:00Z");
    return !Number.isNaN(d.getTime())&&d.toISOString().slice(0,10)===value;
  }
  function validate(state){
    if(!record(state))return "Die Datei enthält kein CateringCompanion-Backup.";
    for(const [key,label] of [["r","Rezepte"],["d","Gerichte"],["e","Events"]]){
      if(!Array.isArray(state[key]))return "Im Backup fehlt die Liste: "+label+".";
      const ids=new Set();
      for(const row of state[key]){
        if(!record(row)||!text(row.id)||!text(row.n)||ids.has(row.id))return label+": Mindestens ein Eintrag ist ungültig oder doppelt.";
        ids.add(row.id);
      }
    }
    for(const r of state.r){
      if(!number(r.y)||!text(r.u)||!optionalText(r.st)||!Array.isArray(r.a)||
        r.a.some(i=>!record(i)||!text(i.n)||!number(i.a)||!text(i.u)||!optionalText(i.c)))return "Mindestens ein Rezept enthält ungültige Zutaten oder Einheiten.";
    }
    for(const d of state.d){
      if(!Array.isArray(d.c)||d.c.some(c=>!record(c)||!text(c.id)||!number(c.q)||!text(c.u)))return "Mindestens ein Gericht enthält ungültige Rezeptkomponenten.";
    }
    for(const e of state.e){
      if(!day(e.date)||!number(e.p)||!Array.isArray(e.ds)||e.ds.some(id=>!text(id))||
        (e.meta!=null&&!record(e.meta)))return "Mindestens ein Event enthält ein ungültiges Datum, eine Gästezahl oder Gerichtsdaten.";
      if(e.offers!=null&&(!Array.isArray(e.offers)||e.offers.some(offer=>!offers.clean(offer))||
        new Set(e.offers.map(offer=>offer.version)).size!==e.offers.length))return "Mindestens ein Angebotsstand im Backup ist ungültig oder doppelt.";
      if(e.offerDecisions!=null&&(!Array.isArray(e.offerDecisions)||
        offers.decisions(e.offerDecisions,e.offers).length!==e.offerDecisions.length))return "Der Zusage-Verlauf im Backup ist ungültig.";
      if(e.costReview!=null&&!review.validate(e.costReview))return "Ein Soll-Ist-Kostenstand im Backup ist ungültig.";
    }
    for(const key of ["x","shop","prepDone","stock","prices"]){
      if(state[key]!=null&&!Array.isArray(state[key]))return "Zusatzdaten im Backup sind ungültig.";
    }
    for(const key of ["x","shop","prepDone"]){
      if(state[key]?.some(value=>typeof value!=="string"))return "Erledigt-Markierungen im Backup sind ungültig.";
    }
    return "";
  }
  return {validate};
});
