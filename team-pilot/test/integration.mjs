import assert from 'node:assert/strict';
import { createClient } from '@supabase/supabase-js';
import { chromium } from 'playwright';

const {SUPABASE_URL:url, SUPABASE_PUBLISHABLE_KEY:key, SUPABASE_SERVICE_ROLE_KEY:secret, TEAM_SITE_URL:site, TEAM_MAIL_URL:mail, CHROMIUM_PATH, TEAM_REQUIRE_REALTIME} = process.env;
assert(url && key && secret && site && mail, 'Local Supabase, app and Mailpit required');
for (const value of [url, site, mail]) assert(['localhost','127.0.0.1'].includes(new URL(value).hostname), 'Integration tests use only disposable localhost services');
const auth = {autoRefreshToken:false,persistSession:false,detectSessionInUrl:false};
const admin = createClient(url, secret, {auth});
const ok = async call => {
  const {data,error} = await call;
  if (error) throw Error(error.message, {cause:error});
  return data;
};
const pause = ms => new Promise(resolve => setTimeout(resolve,ms));
async function mailLink(address, exclude) {
  for (let i=0;i<60;i++) {
    const {messages} = await (await fetch(mail+'/api/v1/messages')).json();
    for (const msg of messages || []) {
      if (!msg.To?.some(p=>p.Address===address)) continue;
      const full = await (await fetch(mail+'/api/v1/message/'+msg.ID)).json();
      const raw = full.HTML.match(/href="([^"]+\/verify[^"]+)"/i)?.[1];
      if (!raw) continue;
      const link = raw.replaceAll('&amp;', '&');
      const u = new URL(link);
      assert(['127.0.0.1','localhost'].includes(u.hostname));
      if (link !== exclude) return link;
    }
    await pause(200);
  }
  throw Error('Keine neue Testmail für '+address);
}
const nonce = Date.now();
const ownerMail = 'leitung-'+nonce+'@example.test';
const crewMail = 'lea-'+nonce+'@example.test';
const strangerMail = 'gast-'+nonce+'@example.test';
const owner = (await ok(admin.auth.admin.createUser({email:ownerMail,email_confirm:true}))).user;
const stranger = (await ok(admin.auth.admin.createUser({email:strangerMail,email_confirm:true}))).user;
const company = (await ok(admin.from('cc_companies').insert({name:'Demo Catering'}).select().single())).id;
const other = (await ok(admin.from('cc_companies').insert({name:'Fremdes Team'}).select().single())).id;
await ok(admin.from('cc_members').insert([
  {company_id:company,user_id:owner.id,display_name:'Planung',role:'leitung'},
  {company_id:other,user_id:stranger.id,display_name:'Gast',role:'leitung'}
]));
const {id:event} = await ok(admin.from('cc_events').insert({company_id:company,title:'Firmenlunch · 60 Pax',released:true}).select().single());
const {id:draft} = await ok(admin.from('cc_events').insert({company_id:company,title:'Nicht freigegeben',released:false}).select().single());
await ok(admin.from('cc_event_costs').insert({event_id:event,amount_cents:6050}));
const rows = await ok(admin.from('cc_stations').insert([
  {company_id:company,event_id:event,label:'Patisserie'}, {company_id:company,event_id:event,label:'Saucier'},
  {company_id:company,event_id:draft,label:'Entremetier'}
]).select());
const station = rows[0].id;
const [dessert,sauce] = await ok(admin.from('cc_tasks').insert([
  {station_id:station,label:'Dessert portionieren'},
  {station_id:rows[1].id,label:'Jus ansetzen'},
  {station_id:rows[2].id,label:'Entwurf-Aufgabe'}
]).select());
const browser = await chromium.launch({executablePath:CHROMIUM_PATH || undefined,args:['--no-sandbox']});
try {
  const desktop = await browser.newContext();
  const phone = await browser.newContext({viewport:{width:320,height:760},isMobile:true,hasTouch:true});
  const guest = await browser.newContext();
  const lead = await desktop.newPage();
  const cook = await phone.newPage();
  const visitor = await guest.newPage();
  const streaming = new WeakSet();
  async function waitForStream(page) {
    if (!TEAM_REQUIRE_REALTIME) return;
    for (let i=0;i<60;i++) {
      if (streaming.has(page)) return;
      await pause(200);
    }
    throw Error('Realtime did not confirm PostgreSQL readiness');
  }
  if (TEAM_REQUIRE_REALTIME) {
    for (const [label,page] of [['Leitung',lead],['Küche',cook]]) {
      page.on('websocket', socket => {
        if (!new URL(socket.url()).pathname.includes('/realtime/')) return;
        console.log(label + ': Realtime WebSocket geöffnet');
        socket.on('socketerror', () => console.log(label + ': Realtime WebSocket-Fehler'));
        socket.on('framereceived', ({payload}) => {
          try {
            const frame = JSON.parse(payload.toString());
            const {event,payload:body} = Array.isArray(frame) ? {event:frame[3],payload:frame[4]} : frame;
            if (event === 'system' && body.extension === 'postgres_changes' && body.status === 'ok') streaming.add(page);
            if (event === 'system') console.log(label + ': Realtime ' + body.extension + ' / ' + body.status + ' / ' + String(body.message).slice(0,180));
            if (event === 'phx_reply' && body.response?.postgres_changes) console.log(label + ': Abo ' + body.status + ' (' + body.response.postgres_changes.length + ')');
          } catch { /* ignore non-JSON frames */ }
        });
      });
    }
  }
  async function signIn(page,email) {
    await page.goto(site);
    await page.locator('#login').getByLabel('E-Mail',{exact:true}).fill(email);
    await page.getByRole('button',{name:'Login-Link anfordern'}).click();
    await page.getByRole('status').getByText(/Login-Link/).waitFor();
    await page.goto(await mailLink(email));
  }
  await signIn(lead,ownerMail);
  await lead.getByText('Planung · Leitung').waitFor();
  await waitForStream(lead);
  await lead.getByText(/Interne Kosten: 60,50/).waitFor();
  await lead.locator('#invite').getByLabel('Name',{exact:true}).fill('Lea');
  await lead.locator('#invite').getByLabel('E-Mail',{exact:true}).fill(crewMail);
  await lead.getByRole('button',{name:'Einladung senden'}).click();
  await lead.getByText('Einladung per E-Mail verschickt.').waitFor({timeout:8000});
  const firstInvite = await mailLink(crewMail);
  await cook.goto(firstInvite);
  await cook.getByText('Lea · Küche').waitFor();
  assert.equal(await cook.getByText('Nicht freigegeben',{exact:true}).count(),0);
  assert.equal(await cook.getByText(/Interne Kosten/).count(),0);
  assert.equal(await cook.evaluate(()=>document.documentElement.scrollWidth),320);
  await waitForStream(cook);
  const pastry = lead.locator('.station').filter({has:lead.getByRole('heading',{name:'Patisserie'})});
  await pastry.getByRole('combobox').selectOption({label:'Lea'});
  const dessertCook = cook.getByRole('checkbox',{name:'Dessert portionieren'});
  const sauceLead = lead.getByRole('checkbox',{name:'Jus ansetzen'});
  const dessertLead = lead.getByRole('checkbox',{name:'Dessert portionieren'});
  const sauceCook = cook.getByRole('checkbox',{name:'Jus ansetzen'});
  await cook.waitForFunction(()=>[...document.querySelectorAll('label.task')].some(l=>l.textContent.includes('Dessert portionieren') && !l.querySelector('input').disabled));
  assert.equal(await sauceCook.isDisabled(),true);
  await Promise.all([dessertCook.click(),sauceLead.click()]);
  const checked = async (page,label) => page.waitForFunction(label=>[...document.querySelectorAll('label.task')].some(l=>l.textContent.includes(label) && l.querySelector('input').checked),label,{timeout:TEAM_REQUIRE_REALTIME?4500:12000});
  await Promise.all([checked(lead,'Dessert portionieren'),checked(cook,'Jus ansetzen')]);
  await Promise.all([lead.reload(),cook.reload()]);
  await Promise.all([checked(lead,'Jus ansetzen'),checked(cook,'Dessert portionieren')]);
  await pastry.getByRole('combobox').selectOption({label:'Planung'});
  await lead.getByText('Gespeichert.',{exact:true}).waitFor();
  assert(await dessertLead.isChecked());

  const clientFor = async page => {
    const token = await page.evaluate(()=>JSON.parse(localStorage.getItem('cc-team-pilot-auth')).access_token);
    return createClient(url,key,{auth,global:{headers:{Authorization:'Bearer '+token}}});
  };
  const crew = await clientFor(cook);
  const costs = await ok(crew.from('cc_event_costs').select('amount_cents').eq('event_id',event));
  assert.deepEqual(costs,[]);
  assert.equal((await crew.rpc('cc_assign',{station,person:owner.id})).error?.code,'42501');
  await signIn(visitor,strangerMail);
  await visitor.getByText('Gast · Leitung').waitFor();
  assert.deepEqual(await ok((await clientFor(visitor)).from('cc_events').select().eq('id',event)),[]);
  assert((await createClient(url,key,{auth}).auth.signUp({email:'unbekannt-'+nonce+'@example.test',password:'only-for-the-test-setup'})).error);

  await desktop.setOffline(true);
  await dessertLead.evaluate(node => node.click());
  await lead.getByText(/Nicht gespeichert/).waitFor();
  await desktop.setOffline(false);
  assert(await dessertLead.isChecked());
  const ownerClient = await clientFor(lead);
  const current = await ok(ownerClient.from('cc_tasks').select('revision').eq('id',dessert.id).single());
  const results = await Promise.all([false,false].map(completed=>ok(ownerClient.rpc('cc_check_task',{task:dessert.id,expected:current.revision,completed}))));
  assert.deepEqual(results.sort(),[false,true]);
  await cook.getByRole('button',{name:'Abmelden'}).click();
  await cook.locator('#login').getByLabel('E-Mail',{exact:true}).fill(crewMail);
  await cook.getByRole('button',{name:'Login-Link anfordern'}).click();
  const secondLink = await mailLink(crewMail,firstInvite);
  await cook.goto(secondLink);
  await cook.getByText('Lea · Küche').waitFor();
  const user = (await ok(crew.auth.getUser(await cook.evaluate(()=>JSON.parse(localStorage.getItem('cc-team-pilot-auth')).access_token)))).user;
  await ok(admin.from('cc_members').delete().eq('company_id',company).eq('user_id',user.id));
  await cook.reload();
  await cook.getByText('Kein Teamzugriff').waitFor();
  console.log('OK: echte Auth-Einladung und erneuter Login, getrennte Sitzungen, zwei parallele Änderungen, Reload, Postenwechsel, Offline, Versionskonflikt, Rollen und Teamtrennung, Entzug.');
} finally { await browser.close(); }
