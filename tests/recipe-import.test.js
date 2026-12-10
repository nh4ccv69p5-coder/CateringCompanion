const assert=require("node:assert/strict");
const test=require("node:test");
const {parse}=require("../recipe-import");
test("reads German amounts and kitchen fractions without overwriting",()=>{
  assert.deepEqual(parse("Zutaten:\n125g Butter\nMehl 250 g\n4 Eier\n½ TL Salz\n1 1/2 l Milch\n0,25 kg Zucker\n5 Päckchen Vanillezucker").items,[
    {name:"Butter",amount:125,unit:"g"},{name:"Mehl",amount:250,unit:"g"},
    {name:"Eier",amount:4,unit:"stk"},{name:"Salz",amount:.5,unit:"TL"},
    {name:"Milch",amount:1.5,unit:"l"},{name:"Zucker",amount:.25,unit:"kg"},
    {name:"Vanillezucker",amount:5,unit:"Pck"}
  ]);
});
test("leaves ambiguous counts and prose for explicit review",()=>{
  const lines=["1–2 Eier","Mehl 1 - 2 kg","2 min rühren","etwas Salz","0 g Zucker","1/0 TL Wasser","4 Eier + 1 Eigelb","Ei | 4 | stk","2 Tassen Mehl"];
  assert.deepEqual(parse(lines.join("\n")),{items:[],skipped:lines});
});
