(function(root,factory){
  const api=factory();
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  else root.CCRecipeImport=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
  const aliases={
    kg:"kg",kilogramm:"kg",kilo:"kg",g:"g",gr:"g",gramm:"g",
    l:"l",liter:"l",ml:"ml",milliliter:"ml",dl:"dl",deziliter:"dl",cl:"cl",
    st:"stk",stk:"stk",stück:"stk",stueck:"stk",
    el:"EL",esslöffel:"EL",essloeffel:"EL",tl:"TL",teelöffel:"TL",teeloeffel:"TL",
    prise:"Prise",prisen:"Prise",päckchen:"Pck",paeckchen:"Pck",pck:"Pck",packung:"Pck"
  };
  const quantity="(?:[0-9]+ +[0-9]+/[0-9]+|[0-9]+/[0-9]+|[0-9]+(?:[.,][0-9]+)?)";
  const units=Object.keys(aliases).sort((a,b)=>b.length-a.length).join("|");
  const prefix=new RegExp("^("+quantity+")\\s*("+units+")\\.?\\s+(.+)$","iu");
  const suffix=new RegExp("^(.+?)\\s*[:,]?\\s+("+quantity+")\\s*("+units+")\\.?$","iu");
  const count=new RegExp("^("+quantity+")\\s+(.+)$","iu");
  const countable=/^(?:Ei(?:er|gelb|weiß|weiss)?|Zitronen?|Limetten?|Orangen?|Äpfel|Apfel|Birnen?|Bananen?|Vanilleschoten?|Knoblauchzehen?|Zwiebeln?|Kardamomkapseln?|Lorbeerblätter)(?=\s|$|,)/iu;
  const fractions={"¼":"1/4","½":"1/2","¾":"3/4","⅓":"1/3","⅔":"2/3","⅛":"1/8","⅜":"3/8","⅝":"5/8","⅞":"7/8"};

  function readNumber(raw){
    const value=raw.replace(",",".");
    const ratio=value.match(/^(?:(\d+) )?(\d+)\/(\d+)$/);
    const number=ratio?Number(ratio[1]||0)+Number(ratio[2])/Number(ratio[3]):Number(value);
    return Number.isFinite(number)&&number>0?Number(number.toFixed(8)):0;
  }
  function parseLine(raw){
    let line=raw.trim().replace(/^[•*–-]\s+/u,"").replace(/\u2044/g,"/").replace(/\s+/gu," ");
    line=line.replace(/([0-9])(?=[¼½¾⅓⅔⅛⅜⅝⅞])/gu,"$1 ").replace(/[¼½¾⅓⅔⅛⅜⅝⅞]/gu,x=>fractions[x]);
    if(!line||/[|;+]/u.test(line))return null;
    let match=prefix.exec(line),name,rawAmount,unit;
    if(match){[,rawAmount,unit,name]=match;}
    else if((match=suffix.exec(line))){[,name,rawAmount,unit]=match;}
    else if((match=count.exec(line))&&countable.test(match[2])){[,rawAmount,name]=match;unit="stk";}
    else return null;
    const amount=readNumber(rawAmount);
    name=name.trim().replace(/[:,]$/u,"").trim();
    if(!amount||!name||!/^\p{L}/u.test(name)||/\d\s*[x×]/iu.test(name)||/\d\s*[-–—]$/u.test(name))return null;
    return {name,amount,unit:aliases[unit.toLowerCase()]};
  }
  function parse(text){
    const items=[],skipped=[];
    for(const input of String(text??"").split(/\r?\n/u)){
      const line=input.trim();
      if(!line||/^(zutaten|ingredients|zubereitung)\s*:?$/iu.test(line))continue;
      const item=parseLine(line);
      if(item)items.push(item);else skipped.push(line);
    }
    return {items,skipped};
  }
  return {parse};
});
