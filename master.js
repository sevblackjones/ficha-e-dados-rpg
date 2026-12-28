// Aba do Mestre + escolha Mestre/Player ao abrir.
// Dados do mestre ficam em chave própria; fichas existentes não são apagadas.
(function(){
'use strict';
var MODE_KEY='ficha-rpg-mode', MASTER_KEY='ficha-rpg-master-v1', APP_KEY='ficha-rpg-app-v2';
var uid=function(){return Math.random().toString(36).slice(2,10);};
var esc=function(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});};
var SECTIONS=[
 {id:'npcs',icon:'🧑‍🤝‍🧑',label:'Personagens / NPCs',ph:'Nome do NPC ou personagem',hint:'Quem é, onde está, o que quer, segredo…'},
 {id:'habilidades',icon:'✨',label:'Habilidades',ph:'Nome da habilidade',hint:'Efeito, CD, custo, quem pode aprender…'},
 {id:'eventos',icon:'⚡',label:'Eventos',ph:'Nome do evento',hint:'Quando dispara, o que acontece, consequência…'},
 {id:'monstros',icon:'🐉',label:'Monstros',ph:'Nome do monstro',hint:'HP, dano, fraqueza, loot, comportamento…'}
];
function loadMaster(){
 try{var m=JSON.parse(localStorage.getItem(MASTER_KEY));if(m&&typeof m==='object'){SECTIONS.forEach(function(s){if(!Array.isArray(m[s.id]))m[s.id]=[];});return m;}}catch(e){}
 var fresh={};SECTIONS.forEach(function(s){fresh[s.id]=[];});return fresh;
}
var master=loadMaster();
var activeSection='npcs';
function saveMaster(){try{localStorage.setItem(MASTER_KEY,JSON.stringify(master));}catch(e){}}
function getMode(){try{return localStorage.getItem(MODE_KEY);}catch(e){return null;}}
function setMode(m){try{localStorage.setItem(MODE_KEY,m);}catch(e){}}

var style=document.createElement('style');
style.textContent=[
'.mode-screen{position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;padding:20px;background:radial-gradient(900px 420px at 20% -80px,rgba(139,92,246,.35),transparent 60%),radial-gradient(800px 400px at 85% -60px,rgba(225,29,72,.22),transparent 60%),#0b0812;color:#f3efff;font-family:system-ui,"Segoe UI",sans-serif}',
'.mode-box{max-width:640px;width:100%;text-align:center}',
'.mode-eyebrow{color:#d4a94e;font-size:12px;font-weight:700;letter-spacing:.22em;text-transform:uppercase}',
'.mode-title{font-family:Georgia,serif;font-size:38px;margin:10px 0 6px}',
'.mode-sub{color:#a79bc4;margin-bottom:26px}',
'.mode-cards{display:grid;grid-template-columns:1fr 1fr;gap:16px}',
'@media(max-width:560px){.mode-cards{grid-template-columns:1fr}}',
'.mode-card{cursor:pointer;text-align:left;background:#171126;border:1px solid #2e2148;border-radius:20px;padding:26px;color:#f3efff;font:inherit}',
'.mode-card:hover{border-color:#d4a94e;transform:translateY(-2px)}',
'.mode-card .ic{font-size:44px}.mode-card h2{font-family:Georgia,serif;font-size:26px;margin:10px 0 6px}',
'.mode-card p{color:#a79bc4;margin:0;line-height:1.45}',
'.mode-switch{position:fixed;right:14px;bottom:14px;z-index:9998;background:#d4a94e;color:#000;font-weight:800;border:0;border-radius:999px;padding:11px 18px;cursor:pointer;box-shadow:0 8px 24px rgba(0,0,0,.45);font-family:system-ui,sans-serif}',
'#master-app{max-width:768px;margin:0 auto;padding:20px 16px 90px;color:#f3efff;font-family:system-ui,"Segoe UI",sans-serif}',
'.master-tabs{display:flex;gap:8px;flex-wrap:wrap;margin:18px 0}',
'.master-tabs button{cursor:pointer;border-radius:999px;border:1px solid #2e2148;background:#171126;color:#f3efff;padding:9px 16px;font:inherit}',
'.master-tabs button.active{background:#d4a94e;color:#000;font-weight:800;border-color:#d4a94e}',
'.master-card{background:#171126;border:1px solid #2e2148;border-radius:16px;padding:16px;margin-top:12px}',
'.master-card input,.master-card textarea{width:100%;box-sizing:border-box;background:#0b0812;color:#f3efff;border:1px solid #2e2148;border-radius:12px;padding:10px 12px;font:inherit;margin-top:8px}',
'.master-item{display:flex;gap:10px;align-items:flex-start;justify-content:space-between}',
'.master-item h3{margin:0;font-family:Georgia,serif}.master-item p{color:#a79bc4;white-space:pre-wrap;margin:6px 0 0}',
'.master-btn{cursor:pointer;border-radius:999px;border:1px solid #2e2148;background:#1f1733;color:#f3efff;padding:8px 16px;font:inherit;font-weight:700}',
'.master-btn.primary{background:#e11d48;border-color:#e11d48;color:#fff}',
'.master-btn.gold{color:#d4a94e;border-style:dashed;border-color:rgba(212,169,78,.6)}',
'.master-empty{color:#a79bc4;text-align:center;padding:22px 8px}',
'.master-search{margin-top:18px}',
'#master-app .item-body[hidden]{display:none}'
].join('\n');
document.head.appendChild(style);

var switchBtn=document.createElement('button');
switchBtn.className='mode-switch';switchBtn.type='button';
document.body.appendChild(switchBtn);
var masterEl=document.createElement('div');masterEl.id='master-app';masterEl.hidden=true;
document.body.appendChild(masterEl);

function fichas(){
 try{var s=JSON.parse(localStorage.getItem(APP_KEY));return (s&&Array.isArray(s.chars))?s.chars:[];}catch(e){return[];}
}
function cloneFicha(idx){
 try{
  var s=JSON.parse(localStorage.getItem(APP_KEY));
  if(!s||!s.chars||!s.chars[idx])return false;
  var copy=JSON.parse(JSON.stringify(s.chars[idx]));
  copy.id=uid();copy.name=(copy.name||'Ficha')+' (cópia)';
  (copy.items||[]).forEach(function(it){it.id=uid();});
  (copy.maps||[]).forEach(function(m){m.id=uid();});
  s.chars.push(copy);
  localStorage.setItem(APP_KEY,JSON.stringify(s));
  master.npcs.push({id:uid(),name:copy.name,details:'Ficha clonada pelo Mestre. HP '+copy.hp+'/'+copy.hpMax+' · Mana '+copy.mana+'/'+copy.manaMax+' · '+(copy.items||[]).length+' itens.'});
  saveMaster();return true;
 }catch(e){return false;}
}

var masterQuery='', openItems={}, editingId=null;
function cdBadge(text){var m=String(text||'').match(/\bCD\s*-?\d+/i);return m?'<span class="cd-badge">'+esc(m[0].toUpperCase())+'</span>':'';}
function vital(label,cur,max,cls){
 var pct=max>0?Math.max(0,Math.min(100,cur/max*100)):0;
 return '<div class="card vital"><div class="vital-top"><span class="vital-name">'+label+'</span><span class="vital-nums"><b>'+esc(cur)+'</b><span class="max">/ '+esc(max)+'</span></span></div>'+
 '<div class="bar"><div class="'+cls+'" style="width:'+pct+'%"></div></div>'+
 '<div class="vital-btns"><button disabled>-5</button><button disabled>-1</button><button disabled>+1</button><button disabled>+5</button><button class="fill" disabled>Encher</button></div></div>';
}
function renderMaster(){
 var sec=SECTIONS.filter(function(s){return s.id===activeSection;})[0];
 var q=masterQuery.trim().toLowerCase();
 var list=(master[activeSection]||[]).filter(function(it){return !q||(it.name+' '+(it.details||'')).toLowerCase().indexOf(q)>=0;});
 var total=SECTIONS.reduce(function(a,s){return a+(master[s.id]||[]).length;},0);
 masterEl.innerHTML=
 '<div class="eyebrow">Sessão · Painel do Mestre</div>'+
 '<div class="head"><div class="avatar-wrap"><div class="avatar"><span class="initial">👑</span><span class="hint">Mestre</span></div><div class="avatar-label">Avatar do mestre</div></div>'+
 '<div><div class="name">Aba do Mestre</div><div class="subtitle">Cria personagens/NPCs, habilidades, eventos e monstros — no mesmo layout da ficha.</div>'+
 '<div class="chips"><span class="chip">'+total+' criações</span><span class="chip">'+fichas().length+' fichas pra clonar</span><span class="chip">Salvo neste PC</span></div>'+
 '<div class="row" style="margin-top:12px"><button class="gold" id="m-feedback">💬 Pedir melhoria / reportar problema</button></div></div></div>'+
 '<div class="search-label">Buscar no painel do mestre <span>— acha pelo nome, efeito ou CD</span></div>'+
 '<input class="master-search" id="m-search" placeholder="Ex.: dragão, CD 14, evento…" value="'+esc(masterQuery)+'">'+
 '<div class="tabs">'+SECTIONS.map(function(s){
   return '<button data-sec="'+s.id+'" class="tab'+(s.id===activeSection?' active':'')+'">'+s.icon+' '+esc(s.label)+' <span class="n">'+(master[s.id]||[]).length+'</span></button>';
 }).join('')+'</div>'+
 '<div class="card edit-card"><b>'+sec.icon+' Novo em '+esc(sec.label)+'</b>'+
 '<label>Nome</label><input id="m-name" placeholder="'+esc(sec.ph)+'">'+
 '<label>Detalhes</label><textarea id="m-details" rows="3" placeholder="'+esc(sec.hint)+'"></textarea>'+
 '<div class="row" style="margin-top:12px"><button class="primary" id="m-add">'+(editingId?'💾 Salvar edição':'+ Adicionar')+'</button>'+(editingId?'<button class="gold" id="m-cancel">Cancelar</button>':'')+'</div></div>'+
 '<div class="items">'+(list.length?list.map(function(it){
   var open=!!openItems[it.id];
   return '<div class="item"><div class="item-head" data-open="'+esc(it.id)+'"><span class="item-name">'+esc(it.name)+'</span>'+cdBadge(it.details)+'<span class="chev">'+(open?'▾':'▸')+'</span></div>'+
   '<div class="item-body" '+(open?'':'hidden')+'>'+(it.details?'<div class="details">'+esc(it.details)+'</div>':'<div class="details">Sem detalhes.</div>')+
   '<div class="row" style="margin-top:12px"><button class="gold" data-edit="'+esc(it.id)+'">✎ Editar</button><button class="gold" data-del="'+esc(it.id)+'">🗑 Apagar</button></div></div></div>';
 }).join(''):'<p class="empty">Nada aqui ainda. Cria o primeiro acima. 👆</p>')+'</div>'+
 '<div class="group-title">📋 Clonar ficha</div>'+
 '<p class="subtitle">Duplica uma ficha existente (a original fica intacta) e registra a cópia nos NPCs.</p>'+
 fichas().map(function(c,i){
   return '<div class="card" style="margin-top:12px"><div class="head" style="margin-top:0"><div class="avatar-wrap"><div class="avatar"><span class="initial">'+esc((c.name||'?').slice(0,1))+'</span></div></div>'+
   '<div style="flex:1"><div class="name" style="font-size:22px">'+esc(c.name)+'</div><div class="subtitle">'+((c.items||[]).length)+' itens</div></div>'+
   '<button class="dashed" data-clone="'+i+'">⧉ Clonar</button></div>'+
   vital('HP',c.hp,c.hpMax,'hp-bar')+vital('Mana',c.mana,c.manaMax,'mana-bar')+'</div>';
 }).join('');
 var search=document.getElementById('m-search');
 if(search)search.oninput=function(){masterQuery=search.value;var pos=search.selectionStart;renderMaster();var s2=document.getElementById('m-search');s2.focus();s2.setSelectionRange(pos,pos);};
 masterEl.querySelectorAll('[data-sec]').forEach(function(b){b.onclick=function(){activeSection=b.dataset.sec;editingId=null;renderMaster();};});
 masterEl.querySelectorAll('[data-open]').forEach(function(b){b.onclick=function(){openItems[b.dataset.open]=!openItems[b.dataset.open];renderMaster();};});
 masterEl.querySelectorAll('[data-edit]').forEach(function(b){b.onclick=function(){
   var it=(master[activeSection]||[]).filter(function(x){return x.id===b.dataset.edit;})[0];if(!it)return;
   editingId=it.id;renderMaster();
   document.getElementById('m-name').value=it.name;document.getElementById('m-details').value=it.details||'';
   document.getElementById('m-name').focus();
 };});
 masterEl.querySelectorAll('[data-del]').forEach(function(b){b.onclick=function(){
   master[activeSection]=master[activeSection].filter(function(x){return x.id!==b.dataset.del;});
   saveMaster();renderMaster();
 };});
 masterEl.querySelectorAll('[data-clone]').forEach(function(b){b.onclick=function(){
   if(cloneFicha(+b.dataset.clone)){activeSection='npcs';renderMaster();alert('Ficha clonada! A cópia entrou na lista de fichas e nos NPCs do Mestre.');}
   else alert('Não deu pra clonar essa ficha.');
 };});
 var cancel=document.getElementById('m-cancel');
 if(cancel)cancel.onclick=function(){editingId=null;renderMaster();};
 var fb=document.getElementById('m-feedback');
 if(fb)fb.onclick=function(){window.open('https://github.com/sevblackjones/ficha-e-dados-rpg/issues/new?template=pedir-adicao.yml','_blank');};
 var add=document.getElementById('m-add');
 if(add)add.onclick=function(){
   var name=document.getElementById('m-name').value.trim();
   if(!name){alert('Dá um nome primeiro.');return;}
   var details=document.getElementById('m-details').value.trim();
   if(editingId){master[activeSection]=master[activeSection].map(function(x){return x.id===editingId?{id:x.id,name:name,details:details}:x;});editingId=null;}
   else master[activeSection].push({id:uid(),name:name,details:details});
   saveMaster();renderMaster();
 };
}

function applyMode(mode){
 var app=document.getElementById('app');
 if(mode==='mestre'){
   if(app)app.hidden=true;
   masterEl.hidden=false;renderMaster();
   switchBtn.textContent='🧑 Trocar pra Player';
 }else{
   masterEl.hidden=true;
   if(app)app.hidden=false;
   switchBtn.textContent='👑 Trocar pra Mestre';
 }
 switchBtn.hidden=false;
}
switchBtn.onclick=function(){
 var next=getMode()==='mestre'?'player':'mestre';
 setMode(next);applyMode(next);
 if(next==='player')location.reload();
};
function askMode(){
 var screen=document.createElement('div');screen.className='mode-screen';
 screen.innerHTML='<div class="mode-box">'+
 '<div class="mode-eyebrow">Ficha de RPG</div>'+
 '<div class="mode-title">Tu vai jogar como…?</div>'+
 '<p class="mode-sub">Escolhe uma vez — o app lembra. Dá pra trocar depois no botão do canto.</p>'+
 '<div class="mode-cards">'+
 '<button class="mode-card" id="choose-player"><div class="ic">🧑</div><h2>Player</h2><p>Entra direto na tua ficha: HP, mana, dado, habilidades e itens. Limpa, sem distrações.</p></button>'+
 '<button class="mode-card" id="choose-master"><div class="ic">👑</div><h2>Mestre</h2><p>Aba do Mestre: criar personagens/NPCs, habilidades, eventos, monstros e clonar fichas.</p></button>'+
 '</div></div>';
 document.body.appendChild(screen);
 document.getElementById('choose-player').onclick=function(){setMode('player');screen.remove();applyMode('player');};
 document.getElementById('choose-master').onclick=function(){setMode('mestre');screen.remove();applyMode('mestre');};
}
var mode=getMode();
if(mode==='mestre'||mode==='player')applyMode(mode);else{switchBtn.hidden=true;askMode();}
window.FichaMaster={sections:SECTIONS,loadMaster:loadMaster,cloneFicha:cloneFicha,applyMode:applyMode};
})();
