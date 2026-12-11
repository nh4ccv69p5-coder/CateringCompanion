import { createClient } from '@supabase/supabase-js';
import './style.css';

const $ = id => document.getElementById(id);
const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
const say = message => { $('status').textContent = message; };
const el = (tag, text, parent) => {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  parent?.append(node);
  return node;
};
const get = async query => {
  const { data, error } = await query;
  if (error) throw error;
  return data;
};

if (!url || !key) say('Der Team-Pilot ist noch nicht mit einer Testdatenbank verbunden.');
else start(createClient(url, key, {auth: {storageKey: 'cc-team-pilot-auth', flowType: 'implicit'}}));

function start(db) {
  let session, channel, epoch = 0, request = 0, active = '', mine = false;
  let latest = null;
  const pending = new Set();

  const clear = () => {
    latest = null;
    $('workspace').hidden = true;
    $('invite').hidden = true;
    $('events').replaceChildren();
    $('who').textContent = '';
  };
  async function load() {
    if (!session) return;
    const token = ++request;
    const user = session.user.id;
    try {
      const owned = await get(db.from('cc_members').select('company_id,role,display_name').eq('user_id', user));
      const ids = owned.map(row => row.company_id);
      const companies = ids.length ? await get(db.from('cc_companies').select('id,name').in('id', ids).order('name')) : [];
      if (token !== request) return;
      if (!companies.some(row => row.id === active)) active = companies[0]?.id || '';
      const company = active;
      const member = owned.find(row => row.company_id === company);
      if (!member) {
        clear();
        $('workspace').hidden = false;
        $('companies').replaceChildren();
        $('who').textContent = 'Kein Teamzugriff';
        el('p', 'Dieses Konto ist keinem Team zugeordnet.', $('events'));
        return;
      }
      const [people, events, stations] = await Promise.all([
        get(db.from('cc_members').select('user_id,display_name').eq('company_id', company).order('display_name')),
        get(db.from('cc_events').select('id,title').eq('company_id', company).order('title')),
        get(db.from('cc_stations').select('id,event_id,label,assignee').eq('company_id', company).order('label'))
      ]);
      const [tasks, costs] = await Promise.all([
        stations.length ? get(db.from('cc_tasks').select('id,station_id,label,done,revision').in('station_id', stations.map(row => row.id)).order('label')) : [],
        member.role === 'leitung' && events.length ? get(db.from('cc_event_costs').select('event_id,amount_cents').in('event_id', events.map(row => row.id))) : [],
      ]);
      if (token !== request) return;
      latest = { user, member, companies, people, events, stations, tasks, costs };
      render();
    } catch {
      if (token === request && !navigator.onLine) say('Keine Verbindung. Änderungen können nicht gespeichert werden.');
      else if (token === request) say('Teamstand konnte nicht geladen werden.');
    }
  }

  function render() {
    if (!latest) return;
    const { user, member, companies, people, events, stations, tasks, costs } = latest;
    const admin = member.role === 'leitung';
    $('workspace').hidden = false;
    $('invite').hidden = !admin;
    const label = member.display_name + ' · ' + (admin ? 'Leitung' : 'Küche');
    if ($('who').textContent !== label) $('who').textContent = label;
    const companyNames = JSON.stringify(companies);
    if ($('companies').dataset.names !== companyNames) {
      $('companies').replaceChildren();
      companies.forEach(c => { const o = el('option', c.name, $('companies')); o.value = c.id; });
      $('companies').dataset.names = companyNames;
    }
    $('companies').value = active;
    const root = $('events');
    const signature = JSON.stringify([user, active, mine, admin, people, events, stations, tasks, costs, [...pending]]);
    if (signature === root.dataset.signature && root.firstChild) return;
    const focus = document.activeElement?.dataset.focus;
    const fragment = document.createDocumentFragment();
    for (const event of events) {
      const card = el('article', null, fragment);
      el('h2', event.title, card);
      const cost = costs.find(row => row.event_id === event.id);
      if (admin && cost) el('p', 'Interne Kosten: ' + new Intl.NumberFormat('de-DE',{style:'currency',currency:'EUR'}).format(cost.amount_cents / 100), card);
      const visible = stations.filter(row => row.event_id === event.id && (!mine || row.assignee === user));
      if (!visible.length) el('p', 'Keine Posten in dieser Ansicht.', card);
      for (const station of visible) {
        const part = el('section', null, card);
        part.className = 'station';
        el('h3', station.label, part);
        if (admin) {
          const assign = el('label', 'Zuständig', part);
          const picker = el('select', null, assign);
          picker.dataset.focus = station.id;
          el('option', 'Nicht eingeteilt', picker).value = '';
          people.forEach(p => { el('option', p.display_name, picker).value = p.user_id; });
          picker.value = station.assignee || '';
          picker.disabled = pending.has(station.id);
          picker.onchange = () => {
            const person = picker.value || null;
            mutate(station.id, () => get(db.rpc('cc_assign', {station: station.id, person})));
          };
        } else el('p', people.find(p => p.user_id === station.assignee)?.display_name || 'Nicht eingeteilt', part);
        for (const task of tasks.filter(row => row.station_id === station.id)) {
          const entry = el('label', null, part);
          entry.className = 'task';
          const box = el('input', null, entry);
          box.type = 'checkbox';
          box.checked = task.done;
          box.dataset.focus = task.id;
          box.disabled = (!admin && station.assignee !== user) || pending.has(task.id);
          el('span', task.label, entry);
          box.onchange = () => {
            const completed = box.checked;
            mutate(task.id, () => get(db.rpc('cc_check_task', { task: task.id, expected: task.revision, completed })));
          };
        }
      }
    }
    if (!events.length) el('p', 'Keine freigegebenen Events.', fragment);
    root.replaceChildren(fragment);
    root.dataset.signature = signature;
    if (focus) [...root.querySelectorAll('[data-focus]')].find(n => n.dataset.focus === focus && !n.disabled)?.focus();
  }

  async function mutate(id, action) {
    if (pending.has(id)) return;
    const context = epoch;
    pending.add(id);
    render();
    try {
      if (!navigator.onLine) throw Error();
      const saved = await action();
      if (epoch === context) say(saved === false ? 'Inzwischen geändert. Der aktuelle Stand wird geladen.' : 'Gespeichert.');
    } catch {
      if (epoch === context) say(navigator.onLine ? 'Nicht gespeichert. Bitte versuche es erneut.' : 'Nicht gespeichert (keine Verbindung).');
    } finally {
      pending.delete(id);
      if (epoch === context) {
        render();
        if (navigator.onLine) await load();
      }
    }
  }

  async function onSession(next) {
    if (session?.user.id === next?.user.id && (session || next)) { session = next; return; }
    session = next;
    request++;
    const currentEpoch = ++epoch;
    clear();
    $('login').hidden = Boolean(next);
    active = '';
    if (channel) { void db.removeChannel(channel); channel = null; }
    if (!next) return;
    try {
      await get(db.rpc('cc_accept_invites'));
      if (currentEpoch !== epoch) return;
      await db.realtime.setAuth(next.access_token);
      if (currentEpoch !== epoch) return;
      channel = db.channel('cc-team-pilot')
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'cc_members' }, () => void load())
        .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'cc_tasks' }, () => void load())
        .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'cc_stations' }, () => void load())
        .on('system', {}, payload => {
          if (payload.extension === 'postgres_changes' && payload.status === 'ok') void load();
        })
        .subscribe(state => { if (state === 'SUBSCRIBED') void load(); });
      await load();
    } catch {
      if (currentEpoch === epoch) say('Einladung oder Teamzugriff konnte nicht geprüft werden.');
    }
  }

  $('login').onsubmit = async ev => {
    ev.preventDefault();
    const email = new FormData(ev.currentTarget).get('email').trim();
    const { error } = await db.auth.signInWithOtp({email, options:{shouldCreateUser:false,emailRedirectTo:location.origin + '/'}});
    say(error && (error.status ?? 500) >= 500 ? 'Login gerade nicht erreichbar.' : 'Wenn ein Konto besteht, erhältst du einen Login-Link.');
  };
  $('invite').onsubmit = async ev => {
    ev.preventDefault();
    const form = ev.currentTarget;
    const submit = form.querySelector('button');
    const { email, name } = Object.fromEntries(new FormData(form));
    submit.disabled = true;
    try {
      const response = await fetch('/api/invite', {
        method:'POST', headers:{'Content-Type':'application/json', Authorization:'Bearer ' + session.access_token},
        body: JSON.stringify({ company: active, email, name })
      });
      const result = await response.json();
      if (!response.ok) return say(result.error || 'Keine Einladung versendet.');
      form.reset();
      say(result.existing ? 'Konto vorhanden. Die Person kann sich anmelden und dem Team beitreten.' : 'Einladung per E-Mail verschickt.');
    } catch { say('Einladungsdienst nicht erreichbar.'); }
    finally { submit.disabled = false; }
  };
  $('logout').onclick = async () => {
    const { error } = await db.auth.signOut({scope:'local'});
    say(error ? 'Abmeldung fehlgeschlagen.' : '');
  };
  $('companies').onchange = e => { active = e.currentTarget.value; latest = null; $('events').replaceChildren(); void load(); };
  $('view').onchange = e => { mine = e.target.value === 'mine'; render(); };
  db.auth.onAuthStateChange((_event, next) => setTimeout(() => void onSession(next), 0));
  if (import.meta.env.MODE !== 'integration-realtime') setInterval(() => { if (navigator.onLine && !document.hidden) void load(); }, 6000);
  addEventListener('online', () => { say('Wieder verbunden.'); void load(); });
  addEventListener('offline', () => say('Keine Verbindung. Änderungen können nicht gespeichert werden.'));
}
