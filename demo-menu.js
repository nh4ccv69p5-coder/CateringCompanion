(function(root,factory){
  const api=factory();
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  else root.CCDemoMenu=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
  const recipe=(key,n,st,y,u,active,pd,ingredients,prep=[])=>({key,n,st,y,u,active,pd,ingredients,prep});
  const recipes=[
    recipe("risotto","Zitronen-Risotto","Entremetier",4,"kg",30,0,[["Risottoreis",1.3,"kg"],["Gemüsefond",3.3,"l"],["Butter",160,"g"],["Parmesan",240,"g"],["Zitrone",4,"stk"]],[["Zitronen abreiben","event-day"],["Risotto abschmecken","before-service"]]),
    recipe("gemuese","Ofengemüse","Entremetier",2,"kg",18,0,[["Karotten",800,"g"],["Zucchini",800,"g"],["Paprika",650,"g"],["Olivenöl",90,"ml"]],[["Gemüse schneiden","event-day"]]),
    recipe("backe","Geschmorte Rinderbacke","Saucier",3.2,"kg",45,1,[["Rinderbacke",4.4,"kg"],["Röstgemüse",1,"kg"],["Rotwein",1.2,"l"],["Kalbsfond",2,"l"]],[["Rinderbacken parieren","day-before"]]),
    recipe("pueree","Kartoffelpüree","Entremetier",4,"kg",35,0,[["Kartoffeln",3.9,"kg"],["Milch",550,"ml"],["Butter",260,"g"]],[["Kartoffeln schälen","event-day"]]),
    recipe("jus","Rotweinjus","Saucier",2,"l",25,1,[["Kalbsfond",3,"l"],["Rotwein",750,"ml"],["Schalotte",300,"g"],["Butter",80,"g"]]),
    recipe("panna","Vanille-Panna-cotta","Patisserie",16,"stk",20,1,[["Sahne",1.6,"l"],["Zucker",160,"g"],["Gelatine",18,"g"],["Vanilleschote",2,"stk"]],[["Gläser füllen und kalt stellen","day-before"]]),
    recipe("kompott","Beerenkompott","Patisserie",1.2,"kg",15,1,[["Beeren",1.1,"kg"],["Zucker",100,"g"],["Zitronensaft",30,"ml"]],[["Kompott aufs Dessert geben","before-service"]])
  ];
  const dishes=[
    ["risotto-teller","Zitronen-Risotto mit Ofengemüse",[["risotto",180,"g"],["gemuese",120,"g"]]],
    ["rinderbacke-teller","Rinderbacke mit Kartoffelpüree und Jus",[["backe",180,"g"],["pueree",180,"g"],["jus",60,"ml"]]],
    ["panna-dessert","Vanille-Panna-cotta mit Beerenkompott",[["panna",1,"stk"],["kompott",50,"g"]]]
  ];
  function addDemo(current){
    const r=[...current.r],d=[...current.d],idSet=new Set([...r,...d].map(x=>x.id));
    const rMap=new Map(r.filter(row=>row.demoKey).map(row=>[row.demoKey,row.id]));
    const dishKeys=new Set(d.map(row=>row.demoKey));
    const newId=(kind,key)=>{
      const base="ccdemo-v124-"+kind+"-"+key;
      let id=base,n=1;
      while(idSet.has(id))id=base+"-"+(++n);
      idSet.add(id);return id;
    };
    for(const [key,n,components] of dishes){
      const demoKey="v124-"+key;
      if(dishKeys.has(demoKey))continue;
      const c=components.map(([key,q,u])=>{
        const recipeKey="v124-"+key;
        let id=rMap.get(recipeKey);
        if(!id){
          const sample=recipes.find(recipe=>recipe.key===key);
          id=newId("r",key);rMap.set(recipeKey,id);
          r.push({id,demoKey:recipeKey,n:sample.n,st:sample.st,y:sample.y,u:sample.u,pd:sample.pd,
            active:sample.active,passive:key==="backe"?180:0,roundBatch:key==="panna",fav:false,catg:key==="panna"||key==="kompott"?"Dessert":key==="jus"?"Sauce":key==="backe"?"Hauptgang":"Beilage",
            a:sample.ingredients.map(([n,a,u])=>({n,a,u,c:"",pack:0,packUnit:u})),
            prep:sample.prep.map(([text,phase],i)=>({id:id+"-prep-"+(i+1),text,phase}))});
        }
        return {id,q,u};
      });
      d.push({id:newId("d",key),demoKey,n,c});
    }
    return {r,d,addedDishes:d.length-current.d.length,addedRecipes:r.length-current.r.length};
  }
  return {addDemo};
});
