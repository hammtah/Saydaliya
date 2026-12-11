const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const root = path.resolve(__dirname, '../..');
const theme = fs.readFileSync(path.join(root,'theme.ts'),'utf8');
const tokens = {};
vm.runInNewContext(ts.transpileModule(theme,{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,{exports:tokens});
const files = ['features/nearest/DistanceSummary.tsx','features/nearest/SourcesPrivacy.tsx',
  'features/nearest/NearestList.tsx','features/duty/DutyFilters.tsx','components/DutyBadge.tsx',
  'features/confirmations/confirmationActions.ts','features/confirmations/ConfirmationPanel.tsx'];
function source(relative){return ts.createSourceFile(relative,fs.readFileSync(path.join(root,relative),'utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);}
function styles(relative){let result;const file=source(relative);function visit(n){
  if(ts.isCallExpression(n)&&n.expression.getText(file)==='StyleSheet.create')result=n.arguments[0];ts.forEachChild(n,visit);
}visit(file);assert.ok(result);return vm.runInNewContext(`(${result.getText(file)})`,tokens);}
function luminance(hex){return [1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255)
  .map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4).reduce((sum,x,i)=>sum+x*[.2126,.7152,.0722][i],0);}
function ratio(a,b){const[x,y]=[luminance(a),luminance(b)].sort((a,b)=>a-b);return(y+.05)/(x+.05);}
test('Contrastes calculés : filtres, badge, sélection, numéros, textes, désactivation et erreurs',()=>{
  for(const[a,b]of [['primary','surface'],['primary','primarySoft'],['secondaryText','surface'],
    ['primary','background'],['secondaryText','background'],['secondaryText','primarySoft'],
    ['disabledText','disabledBackground'],['error','errorSurface'],
    ['mapRealPosition','surface'],['mapDemoPosition','surface']]){
    const value=ratio(tokens.colors[a],tokens.colors[b]);assert.ok(value>=4.5);
    process.stdout.write(`${a}/${b} = ${value.toFixed(3)}:1\n`);
  }
});
test('Nouveaux contrôles : 48 dp ; grandes polices sans troncature ni hauteur de texte figée',()=>{
  const filters=styles('features/duty/DutyFilters.tsx');assert.ok(filters.button.minHeight>=48&&filters.button.minWidth>=48);
  const list=styles('features/nearest/NearestList.tsx');assert.ok(list.row.minHeight>=48&&list.row.minWidth>=48);
  const links=styles('features/nearest/SourcesPrivacy.tsx');assert.ok(links.link.minHeight>=48&&links.link.minWidth>=48&&links.toggle.minHeight>=48);
  for(const file of files.filter(f=>f.endsWith('.tsx'))){
    const ast=source(file);function visit(n){if(ts.isJsxAttribute(n)){
      assert.notEqual(n.name.getText(ast),'numberOfLines');assert.notEqual(n.name.getText(ast),'maxFontSizeMultiplier');
      if(n.name.getText(ast)==='allowFontScaling')assert.notEqual(n.initializer?.getText(ast),'{false}');
    }ts.forEachChild(n,visit);}visit(ast);
    for(const rule of Object.values(styles(file)))assert.equal(rule.height,undefined,`${file}: fixed height`);
  }
});
test('Nouveaux fichiers : pas de stockage persistant, logs, coordonnées en routes UI ou dépendance nearest/confirmations',()=>{
  for(const file of files){const ast=source(file);function visit(n){
    if(ts.isStringLiteral(n))assert.ok(!/(?:async-storage|secure-store|file-system|react-native-fs|mmkv|^node:fs$)/i.test(n.text));
    if(ts.isIdentifier(n))assert.ok(!['localStorage','sessionStorage','AsyncStorage','SecureStore','FileSystem','MMKV','indexedDB','console'].includes(n.text));
    if(ts.isImportDeclaration(n)&&ts.isStringLiteral(n.moduleSpecifier)){
      if(file.startsWith('features/nearest/'))assert.ok(!n.moduleSpecifier.text.includes('confirmations'));
      if(file.startsWith('features/confirmations/'))assert.ok(!n.moduleSpecifier.text.includes('nearest'));
    }ts.forEachChild(n,visit);
  }visit(ast);}
});
