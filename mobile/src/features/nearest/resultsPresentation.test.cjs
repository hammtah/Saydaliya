// React element trees with native hosts simulated; no phone, API, OSRM or dialer.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const Module = require('node:module');
const ts = require('typescript');
const oldLoad = Module._load;
const oldLoaders = new Map();
const React = require('react');
let states = [], cursor = 0;
for (const ext of ['.ts', '.tsx']) {
  oldLoaders.set(ext, require.extensions[ext]);
  require.extensions[ext] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
  }).outputText, filename);
}
Module._load = function(name, ...args) {
  if (name === 'react-native') return { Text: 'Text', View: 'View', Pressable: 'Pressable', StyleSheet: { create: x => x } };
  if (name === 'react') return { ...React, useState(initial) {
    const i = cursor++;
    if (!(i in states)) states[i] = initial;
    return [states[i], next => { states[i] = typeof next === 'function' ? next(states[i]) : next; }];
  } };
  return oldLoad.call(this, name, ...args);
};
const { DistanceSummary } = require('./DistanceSummary.tsx');
const { SourceCredits, SourcesPrivacy } = require('./SourcesPrivacy.tsx');
Module._load = oldLoad;
test.after(() => { for (const [ext, previous] of oldLoaders) {
  if (previous) require.extensions[ext] = previous; else delete require.extensions[ext];
} });
function nodes(value) {
  if (Array.isArray(value)) return value.flatMap(nodes);
  return value && typeof value === 'object' && value.props ? [value, ...nodes(value.props.children)] : [];
}
function text(value) {
  if (Array.isArray(value)) return value.map(text).join('');
  if (value && typeof value === 'object') return text(value.props?.children);
  return value == null || value === false ? '' : String(value);
}
const field = (tree, id) => text(nodes(tree).find(node => node.props.testID === id));
const route = { status: 'ok', profile: 'driving', distance_m: 1750, duration_s: 200,
  geometry: { type: 'LineString', coordinates: [[-7.62, 33.59], [-7.61, 33.6]] } };

test('Distance routière en attente : aucune substitution par la distance aérienne ni ancienne route', () => {
  for (const status of ['idle', 'loading']) {
    const tree = DistanceSummary({ airDistanceM: 1111, route, status });
    assert.equal(field(tree, 'road-distance'), 'Calcul en cours…');
    assert.equal(field(tree, 'air-distance'), '1,11 km à vol d’oiseau');
    assert.ok(!text(tree).includes('1,75'));
  }
});
test('Succès et échec : les deux distances gardent leur place et leur sens', () => {
  const ready = DistanceSummary({ airDistanceM: 1111, route, status: 'ready' });
  assert.equal(field(ready, 'road-distance'), '1,75 km');
  assert.equal(field(ready, 'air-distance'), '1,11 km à vol d’oiseau');
  assert.ok(text(ready).includes('3 min · hors trafic'));
  const failed = DistanceSummary({ airDistanceM: 1111, status: 'unavailable' });
  assert.equal(field(failed, 'road-distance'), 'Distance indisponible');
  assert.equal(field(failed, 'air-distance'), field(ready, 'air-distance'));
  assert.ok(text(failed).includes('Temps indisponible'));
});
test('Sources : crédits et correction visibles, confidentialité accessible par un contrôle de 48 dp', () => {
  states = []; cursor = 0;
  const credits = SourceCredits();
  const links = nodes(credits).filter(n => n.props.accessibilityRole === 'link');
  assert.equal(links.length, 3);
  for (const link of links) assert.ok(link.props.style.minHeight >= 48 && link.props.style.minWidth >= 48);
  assert.ok(text(credits).includes('© OpenStreetMap') && text(credits).includes('OSRM') && text(credits).includes('Corriger la carte'));
  states = []; cursor = 0;
  const closed = SourcesPrivacy({showCredits:false});
  const toggle = nodes(closed).find(n => n.props.accessibilityRole === 'button');
  assert.equal(toggle.props.accessibilityState.expanded, false);
  assert.ok(toggle.props.style.minHeight >= 48);
  toggle.props.onPress(); cursor = 0;
  const open = SourcesPrivacy({showCredits:false});
  assert.ok(text(open).includes('serveur public tiers OSRM, qui conserve des logs'));
  assert.equal(nodes(open).find(n => n.props.accessibilityRole === 'button').props.accessibilityState.expanded, true);
});
