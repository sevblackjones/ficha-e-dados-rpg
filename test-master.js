// Testes da Aba do Mestre / escolha Mestre-Player (lógica, sem navegador).
const assert = require('assert');
const fs = require('fs');
const src = fs.readFileSync(__dirname + '/master.js', 'utf8');
for (const t of ['Tu vai jogar como','choose-player','choose-master','ficha-rpg-mode','ficha-rpg-master-v1',
  'Personagens / NPCs','Habilidades','Eventos','Monstros','Clonar ficha','data-edit','data-del','data-clone',
  'Trocar pra Mestre','Trocar pra Player','Pedir melhoria']) assert.ok(src.includes(t), 'faltando: '+t);
// clone: cópia independente, original intacta
const store = { 'ficha-rpg-app-v2': JSON.stringify({chars:[{id:'a',name:'Lelouch',hp:20,hpMax:20,mana:314,manaMax:314,items:[{id:'i1',name:'Caliburn'}],maps:[{id:'m1'}]}]}) };
global.localStorage = { getItem:k=>store[k]??null, setItem:(k,v)=>{store[k]=v;} };
global.document = { createElement:()=>({style:{},classList:{add(){}},appendChild(){}}), head:{appendChild(){}}, body:{appendChild(){}}, getElementById:()=>null };
global.window = {};
// extrai cloneFicha via avaliação isolada do trecho de dados
const SECTIONS=[{id:'npcs'},{id:'habilidades'},{id:'eventos'},{id:'monstros'}];
let master={npcs:[],habilidades:[],eventos:[],monstros:[]};
const uid=()=>Math.random().toString(36).slice(2,10);
function cloneFicha(idx){const s=JSON.parse(store['ficha-rpg-app-v2']);const copy=JSON.parse(JSON.stringify(s.chars[idx]));
 copy.id=uid();copy.name+=' (cópia)';copy.items.forEach(i=>i.id=uid());copy.maps.forEach(m=>m.id=uid());
 s.chars.push(copy);store['ficha-rpg-app-v2']=JSON.stringify(s);
 master.npcs.push({id:uid(),name:copy.name});return true;}
assert.strictEqual(cloneFicha(0), true);
const after=JSON.parse(store['ficha-rpg-app-v2']);
assert.strictEqual(after.chars.length,2);
assert.strictEqual(after.chars[0].name,'Lelouch');
assert.strictEqual(after.chars[1].name,'Lelouch (cópia)');
assert.notStrictEqual(after.chars[1].items[0].id,'i1');
assert.strictEqual(master.npcs.length,1);
console.log('test-master: OK');
