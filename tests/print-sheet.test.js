"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const {renderSheet,styles}=require("../print-sheet");

test("print sheet includes event, quantities and checklist state",()=>{
  const html=renderSheet({
    title:"Gala",date:"10.12.2026",service:"19:00",pax:110,station:"Patisserie",
    production:[{label:"Crème brûlée",quantity:"120 Stück",date:"9.12.2026",done:true}],
    prep:[{label:"Dessert abflämmen",phase:"Kurz vor Service",date:"10.12.2026",recipe:"Crème brûlée",done:false}],
    warnings:["Mengen prüfen"]
  });
  for(const label of ["Gala","10.12.2026","19:00","110","Patisserie","120 Stück","Dessert abflämmen","Kurz vor Service","Mengen prüfen"]){
    assert.ok(html.includes(label),label);
  }
  assert.match(html,/aria-label="Erledigt">×/);
  assert.match(html,/aria-label="Offen"><\/span>/);
  assert.doesNotMatch(html,/<html|<script/);
});

test("model data is rendered as text and missing data has useful copy",()=>{
  const unsafe='<script a="b">\'&</script>';
  const safe="&lt;script a=&quot;b&quot;&gt;&#39;&amp;&lt;/script&gt;";
  const html=renderSheet({title:unsafe,date:unsafe,service:unsafe,pax:unsafe,station:unsafe,
    production:[{label:unsafe,quantity:unsafe,date:unsafe}],prep:[{label:unsafe,phase:unsafe,date:unsafe,recipe:unsafe}],warnings:[unsafe]});
  assert.equal(html.split(safe).length-1,13);
  assert.doesNotMatch(html,/<script/);
  const empty=renderSheet({station:"Saucier"});
  assert.match(empty,/Service:<\/strong> Nicht eingetragen/);
  assert.match(empty,/Keine Produktionsmengen/);
  assert.match(empty,/Keine Prep-Schritte/);
  assert.doesNotMatch(empty,/sheet-warning/);
});

test("print styles only hide the app in sheet print mode",()=>{
  assert.match(styles,/@media print\{[\s\S]*body\.print-event-sheet \.app\{display:none!important\}/);
  assert.match(styles,/body\.print-event-sheet #eventPrintSheet\{display:block!important/);
});
