(function(root,factory){
  const api=factory();
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  else root.CCShoppingCSV=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
  const numeric=new Intl.NumberFormat("de-DE",{useGrouping:false,maximumFractionDigits:8});
  const headers=["Auswahl","Zutat","Menge","Einheit","Aktion","Kategorie","Gesamtbedarf","Aus Vorrat","Erledigt","Hinweis","Kosten (EUR)"];
  function cell(raw){
    let text=typeof raw==="number"?(Number.isFinite(raw)?numeric.format(raw):""):String(raw??"");
    // Prevent user-entered names or notes from becoming spreadsheet formulas.
    if(typeof raw!=="number"&&/^[\s\uFEFF\u200B]*[=+@-]|^[\t\r\n]/u.test(text))text="'"+text;
    return '"'+text.replace(/"/gu,'""')+'"';
  }
  function serialize(rows){
    return "\uFEFF"+[headers,...rows.map(row=>[
      row.scope,row.name,row.amount,row.unit,row.action,row.category,row.gross,row.stock,row.checked,row.note,row.cost
    ])].map(row=>row.map(cell).join(";")).join("\r\n")+"\r\n";
  }
  return {serialize};
});
