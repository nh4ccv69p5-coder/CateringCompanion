(function(root,factory){
  const api=factory();
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  else root.CCPrint=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
  "use strict";

  function escapeText(value){
    const entities={"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"};
    return String(value??"").replace(/[&<>"']/g,char=>entities[char]);
  }

  function checkMark(done){
    return `<span class="sheet-box" role="img" aria-label="${done?"Erledigt":"Offen"}">${done?"×":""}</span>`;
  }

  function rows(entries,kind){
    if(!Array.isArray(entries)||!entries.length){
      return `<p class="sheet-empty">Keine ${kind==="production"?"Produktionsmengen":"Prep-Schritte"} für diesen Posten.</p>`;
    }
    return `<ul class="sheet-rows">${entries.map(entry=>{
      const e=entry??{};
      const detail=kind==="production"?[e.date]:[e.phase,e.date,e.recipe];
      return `<li>${checkMark(e.done)}<div class="sheet-text">
        <strong>${escapeText(e.label)}</strong>
        ${detail.some(Boolean)?`<small>${detail.filter(Boolean).map(escapeText).join(" · ")}</small>`:""}
      </div>${kind==="production"?`<strong class="sheet-quantity">${escapeText(e.quantity)}</strong>`:""}</li>`;
    }).join("")}</ul>`;
  }

  function renderSheet(model={}){
    const {title,date,service,pax,station,production,prep,warnings}=model;
    const checks=Array.isArray(warnings)?warnings.filter(Boolean):[];
    return `<header class="sheet-heading">
      <p class="sheet-eyebrow">CateringCompanion · Prep-Zettel</p>
      <h1>${escapeText(title||"Event")}</h1>
      <p class="sheet-meta"><strong>Posten:</strong> ${escapeText(station||"Alle Posten")}
       · <strong>Datum:</strong> ${escapeText(date||"Nicht eingetragen")}
       · <strong>Pax:</strong> ${escapeText(pax??"Nicht eingetragen")}
       · <strong>Service:</strong> ${escapeText(service||"Nicht eingetragen")}</p>
    </header>
    ${checks.length?`<section class="sheet-warning"><h2>Vor der Produktion prüfen</h2><ul>${checks.map(w=>`<li>${escapeText(w)}</li>`).join("")}</ul></section>`:""}
    <section><h2>Produktionsmengen</h2>${rows(production,"production")}</section>
    <section><h2>Prep-Schritte</h2>${rows(prep,"prep")}</section>`;
  }

  const styles=`
#eventPrintSheet .sheet-heading{display:block;border-bottom:1px solid currentColor;padding-bottom:.65em}
#eventPrintSheet .sheet-eyebrow,#eventPrintSheet .sheet-meta{margin:.25em 0;overflow-wrap:anywhere}
#eventPrintSheet .sheet-eyebrow{font-size:.85em}
#eventPrintSheet h1{font-size:1.55em;margin:.25em 0;overflow-wrap:anywhere}
#eventPrintSheet h2{font-size:1.16em;margin:1.05em 0 .35em}
#eventPrintSheet .sheet-rows{padding:0;margin:0;list-style:none}
#eventPrintSheet .sheet-rows li{display:flex;align-items:flex-start;gap:.55em;padding:.35em 0;border-bottom:1px solid #999}
#eventPrintSheet .sheet-box{display:inline-flex;justify-content:center;align-items:center;flex:0 0 1.05em;height:1.05em;border:1px solid currentColor;margin:.13em 0 0;line-height:1;font-weight:700}
#eventPrintSheet .sheet-text{flex:1;min-width:0;overflow-wrap:anywhere}
#eventPrintSheet .sheet-text small{display:block}
#eventPrintSheet .sheet-quantity{flex:0 1 auto;text-align:right;overflow-wrap:anywhere;max-width:45%}
#eventPrintSheet .sheet-warning{overflow-wrap:anywhere}
#eventPrintSheet .sheet-warning ul{margin:.25em 0;padding-inline-start:1.4em}
#eventPrintSheet .sheet-empty{margin:.3em 0}
@page cateringPrepSheet{size:A4;margin:12mm}
@media print{
  body.print-event-sheet{background:#fff!important;color:#000!important;margin:0!important}
  body.print-event-sheet .app{display:none!important}
  body.print-event-sheet #eventPrintSheet{display:block!important;page:cateringPrepSheet;box-sizing:border-box;width:auto!important;max-width:none!important;margin:0!important;padding:0!important;border:0!important;background:#fff!important;color:#000!important;font:11pt/1.35 Arial,sans-serif}
  body.print-event-sheet #eventPrintSheet .sheet-heading,
  body.print-event-sheet #eventPrintSheet .sheet-rows li,
  body.print-event-sheet #eventPrintSheet .sheet-warning li{break-inside:avoid;page-break-inside:avoid}
  body.print-event-sheet #eventPrintSheet h2{break-after:avoid;page-break-after:avoid}
  body.print-event-sheet #eventPrintSheet .sheet-warning{border:1px solid #333;padding:0 .6em .4em;margin-top:.7em}
}
`;

  return {renderSheet,styles};
});
