const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const recipe=(id,n,st,y,u,pd,a,extra={})=>({id,n,st,y,u,pd,a,active:20,passive:10,...extra});
const ing=(n,a,u,pack=0,packUnit=u)=>({n,a,u,pack,packUnit});
const dish=(id,n,...c)=>({id,n,c:c.map(([id,q,u])=>({id,q,u}))});
const fixture={r:[
  recipe('eg','Rührei','Frühstück',20,'stk',0,[ing('Ei',20,'stk',10)]),
  recipe('fruit','Obstsalat','Gardemanger',2,'kg',1,[ing('Apfel',1,'kg'),ing('Birne',1000,'g')]),
  recipe('ris','Pilzrisotto','Entremetier',2,'kg',1,[ing('Risottoreis',600,'g'),ing('Gemüsefond',1.8,'l')]),
  recipe('sauce','Pilzrahm','Saucier',1,'l',2,[ing('Rahm',750,'ml'),ing('Gemüsefond',250,'ml')]),
  recipe('dessert','Crème brûlée','Patisserie',20,'stk',1,[ing('Sahne',2,'l'),ing('Eigelb',20,'stk')],{roundBatch:true}),
  recipe('pot','Kartoffelstock','Entremetier',5,'kg',1,[ing('Kartoffeln',4,'kg'),ing('Rahm',1000,'ml')]),
  recipe('beef','Rinderbacke','Saucier',5,'kg',2,[ing('Rinderbacke',6,'kg')])
],d:[
  dish('break','Frühstücksbuffet',['eg',2,'stk'],['fruit',.12,'kg']),
  dish('riso','Pilzrisotto',['ris',.2,'kg'],['sauce',.08,'l']),
  dish('main','Rinderbacke mit Kartoffelstock',['beef',.16,'kg'],['pot',.2,'kg'],['sauce',.08,'l']),
  dish('sweet','Crème brûlée',['dessert',1,'stk']),
  dish('veg','Kartoffelstock',['pot',.25,'kg'])
],e:[],x:[],shop:[]};
function dateOf(days){
  const d=new Date();d.setHours(12,0,0,0);d.setDate(d.getDate()+days);
  return [d.getFullYear(),d.getMonth()+1,d.getDate()].map(x=>String(x).padStart(2,'0')).join('-');
}
(async()=>{
  const browser=await chromium.launch({
    ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {})
  });
  try {
    const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,locale:'de-DE'});
    page.setDefaultTimeout(4500);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('https://cdn.jsdelivr.net/**',r=>r.abort());
    await page.goto(process.env.CC_URL||'http://localhost:8000');
    const $=s=>page.locator(s);
    const nav=async name=>$('nav [data-p='+name+']').click();
    const card=name=>$('#eventCards .mini').filter({has:page.getByText(name,{exact:true})});
    const prod=$('#productionOut'), shop=$('#shoppingOut');
    const row=name=>shop.locator('.shopline').filter({has:page.getByText(name,{exact:true})});
    const qty=async name=>row(name).locator('.shopqty b').innerText();
    const check=name=>row(name).getByRole('checkbox');
    const show=async(name,id)=>{
      await nav('events');await card(name).getByRole('button',{name:id,exact:true}).click();
    };
    const manual=async(name,days,pax,ds)=>{
      await nav('events');await $('#en').fill(name);await $('#ed').fill(dateOf(days));await $('#ep').fill(String(pax));
      for(const d of ds)await $('.dishPick[value='+d+']').check();
      await $('#saveEvent').click();await card(name).waitFor();
    };
    await $('#stats .stat').first().waitFor();
    await nav('more');
    await page.locator('[data-s=backup]').click();
    await $('#importFile').setInputFiles({name:'sim.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(fixture))});
    await page.locator("#applyBackup").click();
    await page.locator("#backupStatus").getByText("Backup übernommen.", {exact:true}).waitFor();
    await page.locator('[data-s=recipes]').click();
    await nav('events');await $('#eventView').selectOption('all');
    await $('.dishPick[value=break]').waitFor();
    const breakfast='Hotel-Frühstück', lunch='Firmenlunch', wedding='Hochzeit', archived='Crew-Essen', gala='Gala-Dinner';
    console.log('Testevents werden angelegt: Frühstück, Firmenlunch, Hochzeit, Crew-Essen und Gala.');
    await manual(breakfast,1,25,['break']);
    await manual(lunch,1,60,['riso']);
    await manual(wedding,3,80,['main','sweet']);
    await manual(archived,-2,15,['veg']);
    console.log('Importiere: Gala-Dinner (110 Gäste, Function Sheet).');
    // Fifth event through a plain-text Function Sheet.
    await nav('more');await $('[data-s=function]').click();
    await $('#functionFile').setInputFiles({name:'gala.txt',mimeType:'text/plain',buffer:Buffer.from(['Event: '+gala,'Datum: '+dateOf(18),'Pax: 110','Service: 19:00','Ort: Saal Nord','Menü: Rinderbacke mit Kartoffelstock; Crème brûlée','Allergien: 2x glutenfrei'].join('\n'))});
    await $('#functionReview').waitFor();
    assert.equal(await $('#frPax').inputValue(),'110');
    assert.equal(await $('#frAllergies').inputValue(),'2x glutenfrei');
    assert.deepEqual(await $('.functionDishSelect').evaluateAll(xs=>xs.map(x=>x.value)),['main','sweet']);
    const validText=await $('#functionText').inputValue();
    for(const text of ['Pax: -50', 'Pax: 2,5', '-50 Pax']){
      await $('#functionText').fill(validText.replace('Pax: 110',text));
      await $('#parseFunction').click();
      assert.equal(await $('#frPax').inputValue(),'');
      await $('#createFunctionEvent').click();
      assert.match(await $('#functionCreateStatus').innerText(),/ganze Gästezahl/);
      assert.equal(await card(gala).count(),0);
    }
    await $('#functionText').fill(validText);
    await $('#parseFunction').click();
    for(const pax of ['-5','0','2.5']){
      await $('#frPax').fill(pax);
      await $('#createFunctionEvent').click();
      assert.match(await $('#functionCreateStatus').innerText(),/ganze Gästezahl/);
      assert.equal(await card(gala).count(),0);
    }
    await $('#frPax').fill('110');
    await $('#createFunctionEvent').click();await card(gala).waitFor();
    assert.match(await card(gala).innerText(),/19:00.*Saal Nord/);
    assert.equal(await $('#eventCards .mini').count(),5);

    console.log('Prüfe: Frühstück (25 Gäste).');
    await show(breakfast,'Produktion');
    assert.match(await prod.innerText(),/Rührei · Produktion 50 stk/);
    assert.match(await prod.innerText(),/Obstsalat · Produktion 3 kg/);
    const eggTask=prod.locator('.due').filter({hasText:'Rührei'});
    assert.match(await eggTask.locator('.dueTitle').innerText(),new RegExp(dateOf(1)));
    assert.match(await prod.locator('.due').filter({hasText:'Obstsalat'}).locator('.dueTitle').innerText(),new RegExp(dateOf(0)));
    await eggTask.getByRole('checkbox').check();
    await show(breakfast,'Einkauf');
    assert.equal(await qty('Eier'),'50 stk');assert.equal(await qty('Birne'),'1,5 kg');
    await check('Eier').check();
    console.log('Frühstück 25: 50 Eier, 3 kg Obstsalat, Prep-Daten korrekt.');
    console.log('Prüfe: Firmenlunch (60 Gäste).');
    await show(lunch,'Produktion');
    assert.match(await prod.innerText(),/Pilzrisotto · Produktion 12 kg/);
    assert.doesNotMatch(await prod.innerText(),/Rührei|Hochzeit/);
    await $('#prodStation').selectOption('Saucier');
    assert.deepEqual(await prod.locator('h3').allTextContents(),['Saucier']);
    await show(lunch,'Einkauf');
    assert.equal(await qty('Risottoreis'),'3,6 kg');assert.equal(await qty('Gemüsefond'),'12 l');assert.equal(await qty('Rahm'),'3,6 l');
    console.log('Firmenlunch 60: 12 kg Risotto; Fond aus ml und l korrekt summiert.');
    console.log('Prüfe: Hochzeit (80 Gäste).');
    await show(wedding,'Produktion');
    assert.match(await prod.innerText(),/Kartoffelstock · Produktion 16 kg/);
    assert.match(await prod.innerText(),/Crème brûlée · Produktion 80 stk/);
    await show(wedding,'Einkauf');assert.equal(await qty('Sahne'),'8 l');
    await check('Sahne').check();
    console.log('Hochzeit 80: 16 kg Kartoffelstock; 8 l Sahne fürs Dessert.');
    console.log('Prüfe: Crew-Essen (15 Gäste, Archiv).');
    await nav('events');await $('#eventView').selectOption('archived');
    assert.equal(await $('#eventCards .mini').count(),1);
    await card(archived).getByRole('button',{name:'Einkauf',exact:true}).click();
    assert.equal(await qty('Kartoffeln'),'3 kg');
    console.log('Crew-Essen 15 (Archiv): einzeln abrufbar, 3 kg Kartoffeln.');
    await nav('events');await $('#eventView').selectOption('upcoming');
    console.log('Prüfe: Gala-Dinner (110 Gäste, Function Sheet).');
    await show(gala,'Produktion');
    assert.match(await prod.innerText(),/Crème brûlée · Produktion 120 stk/);
    await show(gala,'Einkauf');assert.equal(await qty('Sahne'),'12 l');assert.equal(await check('Sahne').isChecked(),false);
    console.log('Gala 110 (+18 Tage, Textimport): 120 Desserts, separates Einkaufs-Häkchen.');

    console.log('Prüfe: Mengenänderung und Chargen für Hochzeit und Gala.');
    // Distinct dates and partial batches: revise wedding count so both require
    // rounding. Aggregate must cover both separately scheduled full batches.
    await nav('events');await card(wedding).getByRole('button',{name:'Bearbeiten'}).click();
    await $('#ep').fill('85');await $('#saveEvent').click();await card(wedding).getByText('85 Pax',{exact:true}).waitFor();
    await show(wedding,'Einkauf');assert.equal(await qty('Sahne'),'10 l');assert.equal(await check('Sahne').isChecked(),false);
    await $('#shopEvent').selectOption('');assert.equal(await $('#shopRange').isEnabled(),true);
    assert.equal(await qty('Sahne'),'10 l'); // +18-day gala is out of the default 7-day range
    await $('#shopRange').selectOption('30');const total=await qty('Sahne');
    assert.equal(total,'22 l');
    await nav('production');await $('#prodEvent').selectOption('');await $('#prodRange').selectOption('30');
    const desserts=await prod.locator('.due').filter({hasText:'Crème brûlée'}).locator('b').allTextContents();
    assert.deepEqual(desserts,['Crème brûlée · Produktion 100 stk','Crème brûlée · Produktion 120 stk']);

    // On the same production date the events still share one batch plan.
    async function moveGala(days){
      await nav('events');await card(gala).getByRole('button',{name:'Bearbeiten'}).click();
      await $('#ed').fill(dateOf(days));await $('#saveEvent').click();
      await card(gala).getByText(new RegExp(dateOf(days))).waitFor();
    }
    await moveGala(3);
    await nav('shopping');
    assert.equal(await qty('Sahne'),'20 l');
    await moveGala(18);
    await nav('shopping');
    assert.equal(await qty('Sahne'),'22 l');

    await nav('events');await card(lunch).getByRole('button',{name:'Bearbeiten'}).click();
    for(const pax of ['-5','0','2.5']){
      await $('#ep').fill(pax);await $('#saveEvent').click();
      assert.match(await $('#eventStatus').innerText(),/ganze Gästezahl/);
      assert.match(await card(lunch).innerText(),/60 Pax/);
    }
    await $('#cancelEvent').click();
    await show(lunch,'Einkauf');
    assert.equal(await qty('Risottoreis'),'3,6 kg');
    await page.reload();await $('#stats .stat').first().waitFor();
    await show(breakfast,'Produktion');assert.equal(await eggTask.getByRole('checkbox').isChecked(),true);
    await show(breakfast,'Einkauf');assert.equal(await check('Eier').isChecked(),true);
    await show(wedding,'Einkauf');assert.equal(await check('Sahne').isChecked(),false);
    assert.deepEqual(errors,[]);
    const view=await page.evaluate(()=>({w:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));
    assert.equal(view.w,390);assert.equal(view.scroll,view.w);
    console.log('Bestanden: Speichern/Neuladen, Archiv, Event- und Postenfilter, 7/30 Tage, Neuberechnung, keine JS-Abstürze, kein horizontaler Überlauf.');
    console.log('Regressionen bestanden: Chargen am gleichen/getrennten Tag; ganzzahlige Pax > 0 in beiden Formularen.');
  } finally {await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
