(function(root,factory){
  const api=factory();
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  else root.CCEventBrief=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
  function searchText(value){
    return String(value??"").toLocaleLowerCase("de-DE").normalize("NFC")
      .replace(/ä/gu,"ae").replace(/ö/gu,"oe").replace(/ü/gu,"ue").replace(/ß/gu,"ss")
      .normalize("NFD").replace(/\p{M}/gu,"").trim();
  }
  function matches(event,query){
    const words=searchText(query).split(/\s+/gu).filter(Boolean);
    const localDate=String(event.date??"").replace(/^(\d{4})-(\d{2})-(\d{2})$/u,"$3.$2.$1");
    const hay=searchText([event.n,event.meta?.location,event.date,localDate].filter(Boolean).join(" "));
    return words.every(word=>hay.includes(word));
  }
  function compose({name,date,pax,service,location,dishes,teamNotes,dietary,openCount,prepDone,prepTotal}={},includeDietary=false){
    const line=value=>String(value??"").trim();
    const lines=[
      "EVENT-BRIEFING: "+line(name),
      [line(date),pax?line(pax)+" Pax":"",service?"Service "+line(service):""].filter(Boolean).join(" · ")
    ];
    if(line(location))lines.push("Ort: "+line(location));
    if(Array.isArray(dishes)&&dishes.length)lines.push("", "Menü:",...dishes.map(n=>"• "+line(n)));
    if(prepTotal>0)lines.push("",`Prep: ${prepDone} von ${prepTotal} Schritten erledigt.`);
    if(openCount>0)lines.push("",`Event-Check: ${openCount===1?"1 offener Hinweis":openCount+" offene Hinweise"}. Vor dem Einkauf und der Produktion prüfen.`);
    if(line(teamNotes))lines.push("", "Aufbau & Übergabe:",line(teamNotes));
    if(includeDietary&&line(dietary))lines.push("", "Sonderkost (eingetragen, nicht überprüft):",line(dietary));
    return lines.join("\n").trim();
  }
  return {matches,compose};
});
