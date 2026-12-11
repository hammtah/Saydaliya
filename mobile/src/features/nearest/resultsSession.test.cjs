// All HTTP/OSRM and native hosts are simulated; no database or phone action.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const Module = require('node:module');
const ts = require('typescript');
const oldLoaders = new Map();
for (const ext of ['.ts', '.tsx']) {
  oldLoaders.set(ext, require.extensions[ext]);
  require.extensions[ext] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
  }).outputText, filename);
}
const oldLoad = Module._load;
Module._load = function(name, ...args) {
  if (name === 'react-native') return { Text: 'Text', View: 'View', Pressable: 'Pressable', StyleSheet: { create: x => x } };
  if (name === 'react') {
    const React = oldLoad.call(this, name, ...args);
    return { ...React, useEffect() {}, useState: initial => [initial, () => {}] };
  }
  return oldLoad.call(this, name, ...args);
};
const { DutyBadge } = require('../../components/DutyBadge.tsx');
const { DutyFilters } = require('../duty/DutyFilters.tsx');
const { NearestList } = require('./NearestList.tsx');
Module._load = oldLoad;
const { createSearchSession } = require('./SearchProvider.tsx');
const { getNearest, sendConfirmation } = require('../../api/client.ts');
const { ApiError } = require('../../api/client.ts');
const { createConfirmationActions } = require('../confirmations/confirmationActions.ts');
const { getMapGeometry } = require('../../components/mapGeometry.ts');
const originalFetch = globalThis.fetch, originalUrl = process.env.EXPO_PUBLIC_API_URL;
test.afterEach(() => {
  globalThis.fetch = originalFetch;
  if (originalUrl === undefined) delete process.env.EXPO_PUBLIC_API_URL;
  else process.env.EXPO_PUBLIC_API_URL = originalUrl;
});
test.after(() => { for (const [ext, previous] of oldLoaders) {
  if (previous) require.extensions[ext] = previous; else delete require.extensions[ext];
} });
const flush = () => new Promise(resolve => setImmediate(resolve));
const NONE = { status: 'no_route', profile: 'driving', distance_m: null, duration_s: null, geometry: null };
const GOOD = { status: 'ok', profile: 'driving', distance_m: 1750, duration_s: 200,
  geometry: { type: 'LineString', coordinates: [[-7.62, 33.59], [-7.61, 33.6]] } };
const pharmacy = id => ({ id, name: `Fictive ${id}`, address: '', phone: null,
  latitude: 33.6+id/1000, longitude: -7.62, distance_m: id*100,
  has_active_24h_duty: id === 1, last_status: null, last_confirmed_at: null });
function nodes(value) {
  if (Array.isArray(value)) return value.flatMap(nodes);
  return value && typeof value === 'object' && value.props ? [value, ...nodes(value.props.children)] : [];
}
function text(value) {
  if (Array.isArray(value)) return value.map(text).join('');
  if (value && typeof value === 'object') return text(value.props?.children);
  return value == null || value === false ? '' : String(value);
}

test('Client nearest : open par défaut, filtre 24h explicite, endpoint historique conservé', async () => {
  process.env.EXPO_PUBLIC_API_URL = 'http://api.invalid';
  const filters = [];
  globalThis.fetch = async (url, options) => {
    filters.push(new URL(url).searchParams.get('filter'));
    assert.equal(options.method, 'GET');
    return new Response('[]', { headers: { 'Content-Type': 'application/json' } });
  };
  await getNearest({ latitude: 33.59, longitude: -7.62 });
  await getNearest({ latitude: 33.59, longitude: -7.62 }, undefined, '24h');
  assert.deepEqual(filters, ['open', '24h']);
});
test('Session : filtre conservé au réessai, changement efface les anciens résultats sans recherche automatique', async () => {
  const calls = [];
  const session = createSearchSession(async (p, signal, filter) => { calls.push(filter); return [pharmacy(1)]; }, undefined, async () => NONE);
  assert.equal(session.getSnapshot().filter, 'open');
  session.setFilter('24h');
  assert.deepEqual(calls, []);
  session.searchDemo(); await flush(); session.retry(); await flush();
  assert.deepEqual(calls, ['24h', '24h']);
  session.setFilter('open');
  assert.equal(session.getSnapshot().status, 'idle');
  assert.deepEqual(session.getSnapshot().results, []);
  assert.deepEqual(calls, ['24h', '24h']);
  session.dispose();
});
test('Badge : uniquement pour une garde active de 24 h et libellé accessible précis', () => {
  assert.equal(DutyBadge({ active: false }), null);
  const badge = DutyBadge({ active: true });
  assert.equal(text(badge), 'Garde 24 h');
  assert.equal(badge.props.accessibilityLabel, 'Garde active de 24 heures');
});
test('Filtres A : choix contrôlé, état annoncé et cibles tactiles de 48 dp', () => {
  const calls = [];
  const radios = nodes(DutyFilters({ value: '24h', onChange: value => calls.push(value) })).filter(n => n.props.accessibilityRole === 'radio');
  assert.equal(radios.length, 2);
  assert.deepEqual(radios.map(n => n.props.accessibilityState.checked), [false, true]);
  for (const node of radios) assert.ok(node.props.style[0].minHeight >= 48 && node.props.style[0].minWidth >= 48);
  radios[0].props.onPress(); assert.deepEqual(calls, ['open']);
  assert.ok(nodes(DutyFilters({ value: 'open', onChange() {}, disabled: true }))
    .filter(n => n.props.accessibilityRole === 'radio').every(n => n.props.disabled));
});

function deferred() { let resolve, reject; const promise = new Promise((a,b) => { resolve=a; reject=b; }); return { promise, resolve, reject }; }
function fakeScheduler() {
  let id = 0; const pending = new Map();
  return { setTimeout(fn, delay) { const key=++id; pending.set(key,{fn,delay}); return key; },
    clearTimeout(key) { pending.delete(key); },
    run() { const next=pending.entries().next().value; assert.ok(next, 'A bounded refresh is scheduled'); pending.delete(next[0]); next[1].fn(); },
    count: () => pending.size };
}
test('Moins de trois résultats : seulement les lignes reçues et un seul trajet pour la principale', async () => {
  let routes=0;
  const session=createSearchSession(async()=>[pharmacy(1),pharmacy(2)],undefined,async()=>{routes++;return GOOD;});
  session.searchDemo(); await flush();
  assert.equal(session.getSnapshot().results.length,2); assert.equal(routes,1);
  const tree=NearestList({ pharmacies:session.getSnapshot().results,selectedId:1,onSelect:session.selectPharmacy,busy:false,lockedUntil:0 });
  const buttons=nodes(tree).filter(n=>n.props.accessibilityRole==='button');
  assert.equal(buttons.length,2);
  assert.ok(buttons[0].props.accessibilityLabel.startsWith('1.'));
  assert.ok(buttons[0].props.accessibilityLabel.includes('garde active de 24 heures'));
  assert.ok(buttons[1].props.accessibilityLabel.startsWith('2.'));
  assert.ok(text(tree).includes('Trajet non calculé'));
  session.dispose();
});
test('Sélection explicite : cooldown, une demande et verrou contre les doubles appuis', async () => {
  let now=0,calls=0; const second=deferred();
  const session=createSearchSession(async()=>[1,2,3].map(pharmacy),undefined,async()=>++calls===1?GOOD:second.promise,()=>now);
  session.searchDemo(); await flush();
  assert.equal(session.selectPharmacy(2),false); assert.equal(calls,1);
  now=1000; assert.equal(session.selectPharmacy(2),true);
  assert.equal(session.selectPharmacy(2),false); assert.equal(session.selectPharmacy(3),false);
  assert.equal(calls,2); assert.equal(session.getSnapshot().selectedId,2);
  assert.equal(session.getSnapshot().route.data,null);
  second.resolve(GOOD); await flush();
  assert.equal(session.getSnapshot().route.status,'ready'); session.dispose();
});
test('Sélection après un 429 : Retry-After bloque les autres pharmacies sans rafale', async () => {
  let now=0,calls=0;
  const session=createSearchSession(async()=>[1,2,3].map(pharmacy),undefined,async()=>{
    if(++calls===1) return GOOD; throw new ApiError('rate_limited',429,3);
  },()=>now);
  session.searchDemo(); await flush(); now=1000;
  session.selectPharmacy(2); await flush();
  now=2500; assert.equal(session.selectPharmacy(3),false); assert.equal(calls,2);
  now=4000; assert.equal(session.selectPharmacy(3),true); await flush(); assert.equal(calls,3);
  session.dispose();
});
test('Réponse tardive d’une ancienne recherche : aucun trajet de l’ancienne pharmacie', async () => {
  const old=deferred(), fresh=deferred(); let searches=0,routes=0,signal;
  const session=createSearchSession(async()=>[pharmacy(++searches)],undefined,async(o,d,s)=>{
    if(++routes===1){signal=s;return old.promise;}return fresh.promise;
  });
  session.searchDemo(); await flush(); session.searchDemo(); await flush();
  assert.equal(signal.aborted,true); assert.equal(session.getSnapshot().selectedId,2);
  old.resolve({...GOOD,distance_m:99999}); await flush();
  assert.equal(session.getSnapshot().route.data,null);
  fresh.resolve(GOOD); await flush(); assert.equal(session.getSnapshot().route.data.distance_m,1750);
  session.dispose();
});
test('202 closed : suivante immédiate, trois relectures bornées, pas de réintroduction ni trajet supplémentaire', async () => {
  const timer=fakeScheduler();let reads=0,routes=0,now=0;
  const session=createSearchSession(async()=>++reads<3?[1,2,3].map(pharmacy):[2,3,4].map(pharmacy),undefined,
    async()=>{routes++;return GOOD;},()=>now,timer);
  session.searchDemo();await flush();
  session.acceptedConfirmation({pharmacy_id:1,status:'closed',event_id:'fictitious-event'});
  assert.equal(session.getSnapshot().selectedId,2);
  assert.deepEqual(session.getSnapshot().results.map(p=>p.id),[2,3]);
  assert.equal(routes,1); now=1000;
  assert.equal(session.retryRoute(),true); await flush(); assert.equal(routes,2);
  for(let i=0;i<3;i++){timer.run();await flush();}
  assert.deepEqual(session.getSnapshot().results.map(p=>p.id),[2,3,4]);
  assert.equal(session.getSnapshot().selectedId,2);assert.equal(routes,2);
  assert.equal(reads,4);assert.equal(timer.count(),0);session.dispose();
});
test('Dernière pharmacie fermée : liste vide et possibilité d’une nouvelle recherche', async () => {
  const timer=fakeScheduler();const session=createSearchSession(async()=>[pharmacy(1)],undefined,async()=>NONE,Date.now,timer);
  session.searchDemo();await flush();session.acceptedConfirmation({pharmacy_id:1,status:'closed',event_id:'fictitious-event'});
  assert.equal(session.getSnapshot().status,'empty');assert.equal(session.getSnapshot().selectedId,null);
  session.retry();await flush();assert.equal(session.getSnapshot().selectedId,1);
  assert.equal(timer.count(),0);session.dispose();
});
test('Relecture tardive après nouvelle recherche : ignorée, aucune ancienne sélection rétablie', async () => {
  const timer=fakeScheduler(), stale=deferred();let reads=0,oldSignal;
  const session=createSearchSession(async(p,s)=>{
    reads++;if(reads===2){oldSignal=s;return stale.promise;}return [pharmacy(reads===1?1:7)];
  },undefined,async()=>NONE,Date.now,timer);
  session.searchDemo();await flush();session.acceptedConfirmation({pharmacy_id:1,status:'open',event_id:'fictitious-event'});
  timer.run();await flush();session.searchDemo();await flush();
  assert.equal(oldSignal.aborted,true);stale.resolve([]);await flush();
  assert.equal(session.getSnapshot().selectedId,7);assert.equal(session.getSnapshot().status,'success');
  assert.equal(timer.count(),0);session.dispose();
});
test('Signalement B : verrou immédiat, callback après acceptation seulement, jamais de renvoi automatique', async () => {
  const pending=deferred();let calls=0;const reports=[];
  const actions=createConfirmationActions(1,report=>reports.push(report),async(id,status)=>{calls++;return pending.promise;});
  const first=actions.send('closed');assert.equal(await actions.send('closed'),false);
  assert.equal(calls,1);assert.deepEqual(reports,[]);
  pending.resolve({event_id:'fictitious-event',status:'closed'});assert.equal(await first,true);
  assert.deepEqual(reports,[{pharmacy_id:1,event_id:'fictitious-event',status:'closed'}]);
  actions.dispose();
});
test('Signalement B : erreur générique, nouvelle tentative possible et résultat tardif abandonné', async () => {
  let calls=0;const actions=createConfirmationActions(1,undefined,async()=>{
    if(++calls===1)throw new Error('PRIVATE_PAYLOAD');return {event_id:'fictitious-event',status:'open'};
  });
  assert.equal(await actions.send('open'),false);assert.ok(!actions.getSnapshot().error.includes('PRIVATE_PAYLOAD'));
  assert.equal(await actions.send('open'),true);assert.equal(calls,2);actions.dispose();
  const pending=deferred();let accepted=0;const late=createConfirmationActions(2,()=>accepted++,async()=>pending.promise);
  const first=late.send('closed');late.dispose();late.activate();
  pending.resolve({event_id:'fictitious-event',status:'closed'});assert.equal(await first,false);assert.equal(accepted,0);
});
test('Cadrage : origine, trois pharmacies et trajet inclus ; coordonnées invalides refusées', () => {
  const origin={latitude:33.59,longitude:-7.62},selected={latitude:33.6,longitude:-7.61};
  const others=[selected,{latitude:33.9,longitude:-7.25},{latitude:33.5,longitude:-7.8}];
  const map=getMapGeometry(origin,selected,320,240,undefined,others);assert.equal(map.ok,true);
  for(const p of [origin,...others]){
    assert.ok(Math.abs(p.latitude-map.region.latitude)<=map.region.latitudeDelta/2);
    assert.ok(Math.abs(p.longitude-map.region.longitude)<=map.region.longitudeDelta/2);
  }
  assert.equal(getMapGeometry(origin,selected,320,240,undefined,[{latitude:NaN,longitude:0}]).ok,false);
});
test('Délai du signalement : huit secondes, sans message trompeur de trajet ni détail brut', {timeout:15000}, async()=>{
  process.env.EXPO_PUBLIC_API_URL='http://api.invalid';
  globalThis.fetch=async(url,options)=>new Promise((resolve,reject)=>{
    options.signal.addEventListener('abort',()=>reject(new Error('PRIVATE_PAYLOAD')),{once:true});
  });
  await assert.rejects(()=>sendConfirmation(1,'closed'),error=>{
    assert.equal(error.code,'timeout');assert.ok(error.message.includes('8 secondes'));
    assert.ok(!error.message.includes('PRIVATE_PAYLOAD'));return true;
  });
});
