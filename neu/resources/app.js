const KEY='ficha-rpg-app-v2', OLD='ficha-rpg-app-v1';
const Dice=window.FichaDice;
const Sec=window.FichaSecurity;
const imgSrc=v=>Sec?Sec.safeImageSrc(v):'';
const uid=()=>Math.random().toString(36).slice(2,10);
const DEFAULT_CATS=['Status','Habilidades','Pets','Inventário Normal','NPCs','Profissão e Títulos','Locais','Documentos e Registros','Conflitos e Dúvidas','Quests'];
function blankChar(){return{id:uid(),name:'Novo personagem',subtitle:'Ficha em branco — preenche do teu jeito: HP/mana, itens e imagens.',avatar:'',hp:20,hpMax:20,mana:10,manaMax:10,items:[],maps:[],dice:Dice.blankDice()};}
function freshState(){return{cats:DEFAULT_CATS.map(n=>({id:uid(),name:n,parent:null})),chars:[blankChar()],activeChar:0,activeCat:null,activeSub:null,view:'cat',texts:{eyebrow:'Sessão · Ficha',chips:'',footer:'',hpLabel:'HP',manaLabel:'Mana',manaHint:'',mapasLabel:'Mapas e imagens'}};}
let state=null;
try{state=JSON.parse(localStorage.getItem(KEY));}catch{}
if(!state||!state.chars||!state.chars.length){
  state=freshState();
  try{const old=JSON.parse(localStorage.getItem(OLD));
    if(old&&old.chars&&old.chars.length){
      state.chars=old.chars.map(c=>({id:c.id||uid(),name:c.name||'Novo personagem',subtitle:c.subtitle||'',avatar:c.avatar||'',hp:c.hp??20,hpMax:c.hpMax??20,mana:c.mana??10,manaMax:c.manaMax??10,maps:[],
        items:(c.tabs||[]).flatMap(t=>(t.items||[]).map(it=>({id:uid(),catName:t.name,name:it.title||'',details:it.body||'',cd:'',conflict:'',images:it.image?[{id:uid(),src:it.image,caption:''}]:[]})))}));
      state.chars.forEach(c=>c.items.forEach(it=>{let cat=state.cats.find(x=>x.name===it.catName);if(!cat){cat={id:uid(),name:it.catName,parent:null};state.cats.push(cat);}it.catId=cat.id;delete it.catName;}));
    }}catch{}
}
if(!state.activeCat||!state.cats.find(c=>c.id===state.activeCat)){
  const hab=state.cats.find(c=>c.name==='Habilidades'&&!c.parent)||state.cats.find(c=>!c.parent);
  state.activeCat=hab?hab.id:null;
}
state.chars.forEach(c=>{c.dice=Dice.normalizeDice(c.dice);});
let ui={search:'',onlyPend:false,expanded:new Set(),editingHead:false,editingTexts:false,rolling:false,customForm:null,customError:'',quickText:'',quickError:''};
const save=()=>localStorage.setItem(KEY,JSON.stringify(state));
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const char=()=>state.chars[state.activeChar];
const catById=id=>state.cats.find(c=>c.id===id);
const topCats=()=>state.cats.filter(c=>!c.parent);
const subCats=pid=>state.cats.filter(c=>c.parent===pid);
const itemsOf=(c,catId)=>c.items.filter(i=>i.catId===catId);
const pendCount=c=>c.items.filter(i=>i.conflict&&i.conflict.trim()).length;
function catCount(c,cat){return itemsOf(c,cat.id).length+subCats(cat.id).reduce((a,s)=>a+itemsOf(c,s.id).length,0);}
function catPend(c,cat){const ids=[cat.id,...subCats(cat.id).map(s=>s.id)];return c.items.filter(i=>ids.includes(i.catId)&&i.conflict&&i.conflict.trim()).length;}

function vitalHTML(kind,label,val,max,hint){
  const pct=max>0?Math.max(0,Math.min(100,val/max*100)):0;
  return `<div class="card vital"><div class="vital-top"><div class="vital-name">${esc(label)}</div>
  <div class="vital-nums"><input type="number" data-vital="${kind}" value="${val}"><span>/</span><input type="number" class="max" data-vitalmax="${kind}" value="${max}"></div></div>
  <div class="bar"><div class="${kind}-bar" style="width:${pct}%"></div></div>
  <div class="vital-btns">${[-5,-1,1,5].map(d=>`<button data-vdelta="${kind}|${d}">${d>0?'+'+d:d}</button>`).join('')}<button class="fill" data-vfill="${kind}">Encher</button></div>
  ${hint?`<div class="hint-text">${esc(hint)}</div>`:''}</div>`;
}
function itemHTML(it,showCat){
  const open=ui.expanded.has(it.id), pend=it.conflict&&it.conflict.trim();
  const cat=catById(it.catId);
  return `<article class="item ${pend?'pending':''}">
  <div class="item-head" data-toggle="${it.id}"><div class="item-name">${esc(it.name||'Sem nome')}${showCat&&cat?` <small style="color:var(--muted);font-weight:400">· ${esc(cat.name)}</small>`:''}</div>
  ${pend?'<span class="badge pend">⚠ Pendente — você decide</span>':''}
  ${it.cd?`<span class="cd-badge">${esc(it.cd)}</span>`:''}<span class="chev">${open?'▾':'▸'}</span></div>
  ${open?`<div class="item-body">
    ${it.details?`<div class="details">${esc(it.details)}</div>`:''}
    ${pend?`<div class="conflict"><b>⚠ Conflito/dúvida:</b>\n${esc(it.conflict)}</div>`:''}
    ${it.images&&it.images.length?`<div class="gallery">${it.images.map(im=>`<figure><img src="${esc(imgSrc(im.src))}" data-img="${it.id}|${im.id}">${im.caption?`<figcaption>${esc(im.caption)}</figcaption>`:''}</figure>`).join('')}</div>`:''}
    <div class="row" style="margin-top:12px">
      <button class="dashed small" data-addimg="${it.id}">🖼 + Colocar imagem neste item</button>
      <button class="small" data-move="${it.id}|-1">↑</button><button class="small" data-move="${it.id}|1">↓</button>
      <button class="small" data-edititem="${it.id}">✎ Editar</button>
    </div></div>`:''}</article>`;
}
function diceTime(ts){
  try{return new Date(ts).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'});}catch{return '';}
}
function critBadge(e){
  if(!e||!e.crit)return '';
  return e.crit==='success'
    ?'<span class="crit-badge crit-ok">★ CRÍTICO!</span>'
    :'<span class="crit-badge crit-bad">✖ FALHA CRÍTICA</span>';
}
function eventHTML(e){
  if(!e||!e.event)return '';
  const pos=e.event.polarity==='positive';
  return `<div class="dice-event ${pos?'pos':'neg'}">⚡ <b>EVENTO!</b> 5º crítico — ${pos?'positivo (20)':'negativo (1)'} · intensidade 1d100 = <b>${e.event.intensity}</b>. Contador zerado.</div>`;
}
function seqItemHTML(r){
  const cls=r.crit==='success'?'seq-ok':r.crit==='fail'?'seq-bad':'';
  return `<li class="${cls}"><span class="seq-idx">Dado ${r.index}:</span> <span class="seq-formula">${esc(Dice.formatFormula(r))}</span> ${critBadge(r)}${eventHTML(r)}</li>`;
}
// Resultado de dado grande (até 1.000.000 = 7 dígitos) encolhe pra
// caber no hexágono sem vazar.
function dieFaceClass(n){
  const digits=String(Math.abs(Math.trunc(Number(n)||0))).length;
  return digits<=2?'':'face-'+Math.min(digits,7);
}
// Prévia da rolagem rápida enquanto digita: "= 5d12345 (5 dados de
// 12345 lados)" ou '' se ainda não dá pra entender.
function quickPreviewText(text,qty){
  const p=Dice.parseQuickRoll(text,qty);
  if(!p.ok)return '';
  return `= ${p.qty}d${p.sides} (${p.qty} ${p.qty===1?'dado':'dados'} de ${Dice.formatNumber(p.sides)} lados)`;
}
function diceHTML(c){
  const d=c.dice=Dice.normalizeDice(c.dice);
  const last=d.last;
  const lastRoll=last?last.rolls[last.rolls.length-1]:null;
  const faceCls=lastRoll&&lastRoll.crit==='success'?'crit-ok':lastRoll&&lastRoll.crit==='fail'?'crit-bad':'';
  const pips=Array.from({length:Dice.CRIT_GOAL},(_,i)=>`<span class="pip ${i<d.critCount?'on':''}"></span>`).join('');
  const dieLabel=e=>`${e.name?esc(e.name)+' · ':''}${e.qty}d${e.sides}`;
  const hist=d.history.slice(0,10).map(e=>{
    if(e.qty>1)return `<li class="h-multi">
    <span class="h-time">${diceTime(e.ts)}</span><span class="h-die">${dieLabel(e)}</span>
    <ol class="h-seq">${e.rolls.map(r=>`<li class="${r.crit==='success'?'h-ok':r.crit==='fail'?'h-bad':''}"><span class="seq-idx">Dado ${r.index}:</span> <span class="h-formula">${esc(Dice.formatFormula(r))}</span>${critBadge(r)}${r.event?` <span class="h-event">⚡ evento ${r.event.polarity==='positive'?'positivo':'negativo'} · 1d100=${r.event.intensity}</span>`:''}</li>`).join('')}</ol></li>`;
    return `<li class="${e.crit==='success'?'h-ok':e.crit==='fail'?'h-bad':''}">
    <span class="h-time">${diceTime(e.ts)}</span><span class="h-die">${dieLabel(e)}</span>
    <span class="h-formula">${esc(Dice.formatFormula(e))}</span>${critBadge(e)}
    ${e.event?`<span class="h-event">⚡ evento ${e.event.polarity==='positive'?'positivo':'negativo'} · 1d100=${e.event.intensity}</span>`:''}</li>`;
  }).join('');
  const resultHTML=!last?'<span class="r-hint">Escolhe um dado e rola.</span>'
    :last.qty>1?`<span class="r-die">${dieLabel(last)} — sequência na ordem:</span>
      <ol class="dice-seq">${last.rolls.map(seqItemHTML).join('')}</ol>`
    :`<span class="r-die">${dieLabel(last)}</span> <span class="r-formula">${esc(Dice.formatFormula(last))}</span> ${critBadge(last)}`;
  const customBtns=d.custom.map(cd=>`<span class="custom-die">
      <button data-roll-custom="${esc(cd.id)}" title="Rolar ${d.qty}d${cd.sides}${cd.name?' ('+esc(cd.name)+')':''}">Rolar ${d.qty}d${cd.sides}${cd.name?' · '+esc(cd.name):''}</button>
      <button class="custom-icon" data-custom-edit="${esc(cd.id)}" title="Editar este atalho" aria-label="Editar atalho 1d${cd.sides}">✎</button>
      <button class="custom-icon" data-custom-remove="${esc(cd.id)}" title="Apagar este atalho (o histórico fica e o dado continua na rolagem rápida)" aria-label="Apagar atalho 1d${cd.sides}">🗑</button>
    </span>`).join('');
  const cf=ui.customForm;
  const customFormHTML=cf?`<div class="custom-form">
    <div class="custom-form-title">${cf.id?'✎ Editar atalho de dado':'＋ Novo atalho de dado'} <span>(ex.: lados 5 salva o botão Rolar ${d.qty}d5 nesta ficha; sem salvar, qualquer dado já rola na rolagem rápida)</span></div>
    <div class="custom-form-fields">
      <div><label class="bonus-label" for="custom-sides">Lados (${Dice.CUSTOM_SIDES_MIN}–${Dice.formatNumber(Dice.CUSTOM_SIDES_MAX)})</label>
      <input id="custom-sides" type="number" step="1" min="${Dice.CUSTOM_SIDES_MIN}" max="${Dice.CUSTOM_SIDES_MAX}" placeholder="5" value="${esc(cf.sides)}"></div>
      <div class="custom-name-field"><label class="bonus-label" for="custom-name">Nome (opcional)</label>
      <input id="custom-name" type="text" maxlength="${Dice.CUSTOM_NAME_MAX}" placeholder="Ex.: Dano de fogo" value="${esc(cf.name)}"></div>
      <div class="custom-form-btns">
        <button id="btn-custom-cancel">Cancelar</button>
        <button class="primary" id="btn-custom-save">${cf.id?'Salvar atalho':'Criar atalho'}</button>
      </div>
    </div>
    ${ui.customError?`<div class="custom-error" role="alert">${esc(ui.customError)}</div>`:''}
  </div>`:'';
  const quickHTML=`<div class="dice-quick">
    <label class="bonus-label" for="quick-roll">Rolagem rápida — qualquer dado, sem salvar <span class="quick-range">(1d2 até 1d1000000)</span></label>
    <div class="quick-row">
      <input id="quick-roll" type="text" inputmode="text" autocomplete="off" spellcheck="false" placeholder="Ex.: 5d12345 ou só 12345" value="${esc(ui.quickText)}" aria-label="Rolagem rápida: lados ou NdX, de 1d2 até 1d1000000">
      <button id="btn-quick-roll" title="Rolar sem salvar atalho">Rolar rápido</button>
    </div>
    <div class="quick-hint">A sequência inteira de 1d2 até 1d1.000.000 já existe por padrão: digita os lados ou a rolagem inteira e rola, sem criar nada. Só os lados usa a Quantidade acima; com N digitado (5d12345) vale o N só nesta rolagem. Bônus, sequência e animação iguais. <span id="quick-preview">${esc(quickPreviewText(ui.quickText,d.qty))}</span></div>
    ${ui.quickError?`<div class="custom-error" id="quick-error" role="alert">${esc(ui.quickError)}</div>`:''}
  </div>`;
  return `<section class="card dice-card" aria-label="Dado">
  <div class="dice-head">
    <div><div class="dice-title">🎲 Dado</div>
    <div class="dice-sub">Quantidade maior que 1 rola vários dados de uma vez (ex.: 5 inimigos = 5d20) e mostra a sequência exata, na ordem. Crítico natural no d20 (20 ou 1) enche o contador: no 5º, dispara evento e zera. No 20 abre o sol de asas douradas ☀️; no 1 surge a caveira 💀. O botão padrão é só o d20, mas qualquer dado de 1d2 até 1d1.000.000 já rola direto na rolagem rápida embaixo, sem configurar nada. O + Adicionar dado só salva atalho dos que tu usa sempre (fica nesta ficha e apaga no 🗑).</div></div>
    <div class="crit-counter" title="Contador de críticos até o evento">
      <span>Evento <b>${d.critCount}/${Dice.CRIT_GOAL}</b></span><span class="pips">${pips}</span>
      ${d.critCount?'<button class="small dice-reset" id="btn-crit-reset" title="Zerar o contador de críticos">zerar</button>':''}
    </div>
  </div>
  <div class="dice-main">
    <div class="die-stage" id="die-stage"><div class="die-shadow" id="die-shadow"></div><div class="die-ring" id="die-ring"></div><div class="die-wrap ${faceCls}" id="die-wrap"><div class="die" id="die-inner"><span id="die-face" class="${dieFaceClass(lastRoll?lastRoll.natural:20)}">${lastRoll?lastRoll.natural:20}</span></div></div><div class="die-particles" id="die-particles" aria-hidden="true"></div><div class="crit-fx" id="crit-fx" aria-hidden="true"></div></div>
    <div class="dice-side">
      <div class="dice-ctls">
        <div>
          <label class="bonus-label" for="dice-bonus">Bônus (por dado)</label>
          <div class="bonus-ctl">
            <button id="btn-bonus-minus" aria-label="Diminuir bônus">−</button>
            <input id="dice-bonus" type="number" step="1" value="${d.bonus}">
            <button id="btn-bonus-plus" aria-label="Aumentar bônus">+</button>
          </div>
        </div>
        <div>
          <label class="bonus-label" for="dice-qty">Quantidade</label>
          <div class="bonus-ctl qty-ctl">
            <button id="btn-qty-minus" aria-label="Diminuir quantidade de dados">−</button>
            <input id="dice-qty" type="number" step="1" min="${Dice.QTY_MIN}" max="${Dice.QTY_MAX}" value="${d.qty}">
            <button id="btn-qty-plus" aria-label="Aumentar quantidade de dados">+</button>
          </div>
        </div>
      </div>
      <div class="dice-result" aria-live="polite">${resultHTML}</div>
      ${last&&last.qty===1?eventHTML(last):''}
    </div>
  </div>
  <div class="dice-btns">
    <button class="primary" data-roll="20">Rolar ${d.qty}d20</button>
  </div>
  ${quickHTML}
  <div class="dice-custom">
    ${customBtns}
    <button class="dashed" id="btn-add-custom" title="Salvar atalho de dado nesta ficha (ex.: 1d5) — qualquer dado já rola na rolagem rápida, sem salvar">+ Adicionar dado</button>
  </div>
  ${customFormHTML}
  ${hist?`<div class="dice-hist-head"><span>Últimas rolagens</span><button class="small" id="btn-dice-clear">Limpar histórico</button></div>
  <ul class="dice-hist">${hist}</ul>`:''}
  </section>`;
}
function setBonus(v){
  if(ui.rolling)return;
  const c=char();c.dice=Dice.normalizeDice(c.dice);
  c.dice.bonus=Dice.clampBonus(v);render();
}
function setQty(v){
  if(ui.rolling)return;
  const c=char();c.dice=Dice.normalizeDice(c.dice);
  c.dice.qty=Dice.clampQty(v);render();
}
// Atalhos de dado (ex.: 1d4/1d5): criados pelo +, salvos por ficha/backup,
// editáveis/removíveis sem apagar histórico. O dado em si não precisa de
// atalho: qualquer 1dX de 2 a 1.000.000 rola na rolagem rápida.
// Crítico/evento só no d20 natural, em qualquer caminho.
function openCustomForm(id){
  if(ui.rolling)return;
  const c=char();c.dice=Dice.normalizeDice(c.dice);
  const die=id?c.dice.custom.find(x=>x.id===id):null;
  ui.customForm=die?{id:die.id,sides:String(die.sides),name:die.name}:{id:null,sides:'',name:''};
  ui.customError='';
  render();
  const input=$('#custom-sides');
  if(input&&input.focus){input.focus();if(input.select)input.select();}
}
function cancelCustomForm(){
  ui.customForm=null;ui.customError='';render();
}
function saveCustomDie(sides,name,id){
  if(ui.rolling)return{ok:false,error:'Espera o dado pousar.'};
  const c=char();c.dice=Dice.normalizeDice(c.dice);
  const r=id?Dice.updateCustomDie(c.dice,id,sides,name)
    :Dice.addCustomDie(c.dice,sides,name,uid());
  if(!r.ok){
    ui.customForm={id:id||null,sides:String(sides??''),name:String(name??'')};
    ui.customError=r.error;
    render();
    return r;
  }
  ui.customForm=null;ui.customError='';
  render();
  return r;
}
function removeCustomDie(id){
  if(ui.rolling)return false;
  const c=char();c.dice=Dice.normalizeDice(c.dice);
  const removed=Dice.removeCustomDie(c.dice,id);
  if(ui.customForm&&ui.customForm.id===id){ui.customForm=null;ui.customError='';}
  if(removed)render();
  return removed;
}
function rollCustomDie(id,opts){
  const c=char();c.dice=Dice.normalizeDice(c.dice);
  const die=c.dice.custom.find(x=>x.id===id);
  if(!die)return null;
  return doRoll(die.sides,{...(opts||{}),name:die.name});
}
// Rolagem rápida: qualquer NdX de 1d2 até 1d1.000.000 sem salvar atalho
// e sem mudar a Quantidade da ficha (N digitado vale só nesta rolagem;
// só os lados usa a Quantidade atual). Bônus/sequência/animação/
// histórico iguais; crítico/evento só se for d20 natural. Inválido
// mostra o erro, mantém o texto e não rola nem salva nada.
function rollQuick(input,opts){
  if(ui.rolling)return null;
  const text=String(input==null?'':input);
  const c=char();c.dice=Dice.normalizeDice(c.dice);
  const p=Dice.parseQuickRoll(text,c.dice.qty);
  ui.quickText=text.trim();
  if(!p.ok){
    ui.quickError=p.error;
    render();
    const el=$('#quick-roll');
    if(el&&el.focus){el.focus();if(el.select)el.select();}
    return {ok:false,error:p.error};
  }
  ui.quickError='';
  return doRoll(p.sides,{...(opts||{}),qty:p.qty,keepQty:true});
}
// Plano da animação: um salto 3D por dado, NA ORDEM da sequência.
// Crítico 20 = SOL de asas douradas abrindo + raios + confete + vibração;
// falha 1 = CAVEIRA com brilho vermelho, tremida e fumaça + vibração
// longa. Cada dado da sequência ganha o SEU efeito quando pousa, na
// ordem (20 depois 1 = sol, depois caveira). Quanto mais dados, mais
// rápido cada salto e mais curta a pausa do efeito (20 dados não viram
// novela, mas nenhum crítico passa sem o efeito dele).
function rollAnimPlan(entry){
  const ms=entry.qty===1?720:Math.max(170,Math.min(460,Math.round(2500/entry.qty)));
  const critHold=entry.qty===1?1250:entry.qty<=5?950:entry.qty<=10?680:520;
  return entry.rolls.map(r=>({index:r.index,natural:r.natural,crit:r.crit,ms,
    effect:r.crit==='success'?'sun':r.crit==='fail'?'skull':'land',
    fx:r.crit==='success'?'sun':r.crit==='fail'?'skull':null,
    hold:r.crit?critHold:120,
    vibrate:r.crit==='success'?[70,40,120]:r.crit==='fail'?[260]:null}));
}
function vibrate(pattern){
  try{if(pattern&&typeof navigator!=='undefined'&&navigator.vibrate)navigator.vibrate(pattern);}catch(e){/* sem vibração: segue */}
}
function spawnParticle(cls,dx,dy,rot,color,w,h,life){
  const layer=$('#die-particles');
  if(!layer||typeof layer.appendChild!=='function')return;
  const p=document.createElement('span');
  p.className=cls;
  if(p.style&&p.style.setProperty){
    p.style.setProperty('--dx',Math.round(dx)+'px');
    p.style.setProperty('--dy',Math.round(dy)+'px');
    p.style.setProperty('--rot',Math.round(rot)+'deg');
    p.style.background=color;
    p.style.width=w+'px';
    p.style.height=h+'px';
  }
  layer.appendChild(p);
  setTimeout(()=>{if(p.remove)p.remove();},life);
}
// Confete do crítico: explosão dourada/rosa/roxa a partir do dado.
function spawnConfetti(){
  const colors=['#f5d67b','#d4a94e','#ec4899','#a855f7','#fff3c4','#ffffff'];
  for(let i=0;i<26;i++){
    const ang=Math.random()*Math.PI*2,dist=58+Math.random()*94;
    spawnParticle('particle'+(i%3===0?' round':''),
      Math.cos(ang)*dist,Math.sin(ang)*dist-42,Math.random()*560-280,
      colors[i%colors.length],5+Math.random()*5,8+Math.random()*7,1100);
  }
}
// Fumaça da caveira (falha 1): baforadas cinza/avermelhadas subindo e
// dissipando ao redor do dado. Teto baixo de partículas (desempenho).
function spawnSmoke(){
  for(let i=0;i<9;i++){
    const size=20+Math.random()*26;
    spawnParticle('smoke',(Math.random()-0.5)*104,-34-Math.random()*58,0,
      'radial-gradient(circle,rgba(190,170,185,.55),rgba(120,20,40,.32) 55%,rgba(60,10,24,0) 72%)',
      size,size,1250);
  }
}
// Efeito especial do crítico, num overlay único reutilizado sobre o dado
// (sem criar nós novos a cada rolagem além das partículas com teto):
// 20 = sol ☀️ com asas douradas abrindo dos dois lados e raios girando;
// 1 = caveira 💀 grande com brilho vermelho e tremida (fumaça à parte).
function spawnCritFx(fx){
  const layer=$('#crit-fx');
  if(!layer)return;
  if(fx==='sun'){
    layer.className='crit-fx fx-sun';
    layer.innerHTML='<span class="fx-rays"></span><span class="fx-wing fx-wing-left"></span><span class="fx-wing fx-wing-right"></span><span class="fx-sun-core">☀️</span>';
  }else if(fx==='skull'){
    layer.className='crit-fx fx-skull';
    layer.innerHTML='<span class="fx-skull-glow"></span><span class="fx-skull-core">💀</span>';
  }
}
function clearCritFx(){
  const layer=$('#crit-fx');
  if(layer){layer.className='crit-fx';layer.innerHTML='';}
}
// Rastro durante o salto: faíscas roxas/rosas caindo atrás do dado
// (neutras, pra não entregar crítico/falha antes de pousar).
function spawnTrail(){
  const colors=['#a855f7','#ec4899','#c4b5fd','#f5d67b'];
  for(let i=0;i<2;i++)
    spawnParticle('trail',(Math.random()-0.5)*76,26+Math.random()*44,0,
      colors[Math.floor(Math.random()*colors.length)],4+Math.random()*4,4+Math.random()*4,620);
}
// Anima a rolagem já renderizada: salto 3D (rotação X/Y/Z) com quiques
// múltiplos, sombra encolhendo, rastro de partículas e anel de impacto
// ao pousar — um dado por vez, NA ORDEM, revelando cada item da
// sequência quando o dado dele pousa. Só transform/opacity/filter
// (sem layout); partículas com teto por dado.
function animateRoll(entry,opts,done){
  const plan=rollAnimPlan(entry);
  const stage=$('#die-stage'),wrap=$('#die-wrap'),face=$('#die-face');
  const shadow=$('#die-shadow'),ring=$('#die-ring');
  const items=document.querySelectorAll?document.querySelectorAll('.dice-seq li'):[];
  const seqItems=items&&items.length===entry.qty?items:[];
  seqItems.forEach(el=>el.classList&&el.classList.add('seq-pending'));
  const cls=(el,...names)=>{if(el&&el.classList)names.forEach(n=>el.classList.add(n));};
  const uncls=(el,...names)=>{if(el&&el.classList)names.forEach(n=>el.classList.remove(n));};
  let i=0;
  const step=()=>{
    if(i>=plan.length){done();return;}
    const s=plan[i];
    const ms=opts.animMs||s.ms;
    clearCritFx(); // efeito do dado anterior sai antes do próximo salto
    uncls(wrap,'crit-ok','crit-bad','landed','shake-fail','glow','glow-bad','jumping');
    uncls(shadow,'shadow-jumping');
    if(stage&&stage.style&&stage.style.setProperty)stage.style.setProperty('--jump-ms',ms+'ms');
    // força reiniciar as animações CSS a cada salto
    if(wrap)void wrap.offsetWidth;
    cls(wrap,'jumping');
    cls(shadow,'shadow-jumping');
    const spin=setInterval(()=>{if(face){const v=Dice.rollDie(entry.sides);face.textContent=v;face.className=dieFaceClass(v);}},55);
    spawnTrail();
    const trail=setInterval(spawnTrail,48);
    setTimeout(()=>{
      clearInterval(spin);
      clearInterval(trail);
      uncls(wrap,'jumping');
      uncls(shadow,'shadow-jumping');
      if(face){face.textContent=s.natural;face.className=dieFaceClass(s.natural);}
      cls(wrap,'landed');
      // anel de impacto no chão, na cor do resultado
      if(ring){
        ring.className='die-ring';
        void ring.offsetWidth;
        ring.className='die-ring ring-hit'+(s.effect==='sun'?' ring-ok':s.effect==='skull'?' ring-bad':'');
      }
      // efeito especial DESTE dado, na ordem da sequência
      if(s.effect==='sun'){cls(wrap,'crit-ok','glow');spawnCritFx('sun');spawnConfetti();}
      else if(s.effect==='skull'){cls(wrap,'crit-bad','glow-bad','shake-fail');spawnCritFx('skull');spawnSmoke();}
      vibrate(s.vibrate);
      const item=seqItems[i];
      if(item&&item.classList){item.classList.remove('seq-pending');item.classList.add('seq-landed');}
      i++;
      // pausa maior no crítico/falha pra curtir sol/caveira antes do próximo
      setTimeout(step,opts.holdMs!=null?opts.holdMs:s.hold);
    },ms);
  };
  step();
}
function doRoll(sides,opts){
  if(ui.rolling)return null;
  const o=opts||{};
  const c=char();c.dice=Dice.normalizeDice(c.dice);
  const entry=Dice.performRoll(c.dice,sides,{qty:o.qty,rng:o.rng,now:o.now,id:o.id,name:o.name,keepQty:o.keepQty});
  save(); // resultado salvo antes da animação: fechar no meio não perde nada
  render();
  const reduced=typeof window!=='undefined'&&window.matchMedia
    &&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if(o.instant||reduced)return entry;
  ui.rolling=true;
  document.querySelectorAll('.dice-card button,.dice-card input').forEach(el=>el.disabled=true);
  animateRoll(entry,o,()=>{
    ui.rolling=false;
    document.querySelectorAll('.dice-card button,.dice-card input').forEach(el=>el.disabled=false);
  });
  return entry;
}
function render(){
  save();
  const c=char(),t=state.texts;
  const searching=ui.search.trim().length>0;
  let body='';
  if(searching||ui.onlyPend){
    const q=ui.search.trim().toLowerCase();
    const groups=topCats().map(cat=>{
      const ids=[cat.id,...subCats(cat.id).map(s=>s.id)];
      const list=c.items.filter(i=>ids.includes(i.catId)
        &&(!q||(i.name+' '+i.details+' '+i.cd+' '+i.conflict).toLowerCase().includes(q))
        &&(!ui.onlyPend||(i.conflict&&i.conflict.trim())));
      return{cat,list};
    }).filter(g=>g.list.length);
    body=groups.length?groups.map(g=>`<div class="group-title">${esc(g.cat.name)}</div><div class="items">${g.list.map(i=>itemHTML(i,true)).join('')}</div>`).join('')
      :'<p class="empty">Nada encontrado.</p>';
  }else if(state.view==='mapas'){
    body=`<div class="items" style="margin-top:16px">
      <button class="dashed" id="btn-add-map">🖼 + Adicionar imagem / mapa</button>
      ${c.maps.length?`<div class="gallery">${c.maps.map(m=>`<figure><img src="${esc(imgSrc(m.src))}" data-map="${m.id}">${m.caption?`<figcaption>${esc(m.caption)}</figcaption>`:''}</figure>`).join('')}</div>`
      :`<p class="empty">Nenhuma imagem em ${esc(t.mapasLabel)}. Toque em “+ Adicionar imagem / mapa” pra colocar uma.</p>`}</div>`;
  }else{
    const cat=catById(state.activeCat)||topCats()[0];
    const subs=cat?subCats(cat.id):[];
    const selId=state.activeSub&&subs.find(s=>s.id===state.activeSub)?state.activeSub:(cat?cat.id:null);
    const list=selId?itemsOf(c,selId):[];
    body=`${subs.length?`<div class="subtabs"><button class="subtab ${selId===cat.id?'active':''}" data-sub="">${esc(cat.name)}</button>${subs.map(s=>`<button class="subtab ${selId===s.id?'active':''}" data-sub="${s.id}">${esc(s.name)} <span class="n">(${itemsOf(c,s.id).length})</span></button>`).join('')}</div>`:''}
    <div class="items">${list.length?list.map(i=>itemHTML(i,false)).join('')
      :`<p class="empty">Nenhum item na aba ${esc(cat?cat.name:'')}. Toque em “+ Adicionar item” pra criar um.</p>`}</div>`;
  }
  const chips=t.chips?t.chips.split(',').map(s=>s.trim()).filter(Boolean):[];
  $('#app').innerHTML=`
  <div class="eyebrow">${esc(t.eyebrow)}</div>
  <div class="head">
    <div class="avatar-wrap">
      <div class="avatar ${c.avatar?'has':''}" id="avatar">${imgSrc(c.avatar)?`<img src="${esc(imgSrc(c.avatar))}">`:`<div class="initial">${esc((c.name||'N').trim().charAt(0).toUpperCase()||'N')}</div><div class="hint">toque pra foto</div>`}</div>
      <div class="avatar-label">avatar</div>
      ${c.avatar?'<button class="remove-avatar" id="remove-avatar">Remover avatar</button>':''}
    </div>
    <div style="flex:1;min-width:0">
      <div class="name">${esc(c.name)}</div>
      ${c.subtitle?`<div class="subtitle">${esc(c.subtitle)}</div>`:''}
      ${chips.length?`<div class="chips">${chips.map(ch=>`<span class="chip">${esc(ch)}</span>`).join('')}</div>`:''}
    </div>
  </div>
  <div class="row" style="margin-top:14px">
    <button class="gold" id="btn-edit-head">✎ Editar nome e título</button>
    <button class="gold" id="btn-edit-texts">✎ Editar textos do painel</button>
    <button class="gold btn-feedback">💬 Pedir melhoria / reportar problema</button>
  </div>
  ${ui.editingHead?`<div class="card edit-card">
    <label>Nome do personagem</label><input id="h-name" value="${esc(c.name)}">
    <label>Subtítulo (classe / título / nível)</label><input id="h-sub" value="${esc(c.subtitle)}">
    <div class="modal-actions"><button class="danger" id="h-delete">🗑 Excluir esta ficha</button><span class="spacer"></span>
    <button id="h-cancel">Cancelar</button><button class="primary" id="h-save">Salvar</button></div></div>`:''}
  ${ui.editingTexts?`<div class="card edit-card">
    <label>Texto do topo</label><input id="t-eyebrow" value="${esc(t.eyebrow)}">
    <label>Etiquetas (separadas por vírgula)</label><input id="t-chips" value="${esc(t.chips)}">
    <label>Rótulo do HP</label><input id="t-hp" value="${esc(t.hpLabel)}">
    <label>Rótulo da mana</label><input id="t-mana" value="${esc(t.manaLabel)}">
    <label>Dica da mana</label><input id="t-manahint" value="${esc(t.manaHint)}">
    <label>Nome da aba de mapas</label><input id="t-mapas" value="${esc(t.mapasLabel)}">
    <label>Rodapé</label><textarea id="t-footer" rows="2">${esc(t.footer)}</textarea>
    <div class="modal-actions"><button id="t-cancel">Cancelar</button><button class="primary" id="t-save">Salvar</button></div></div>`:''}
  <div class="section-label">Fichas de personagem</div>
  <div class="row">${state.chars.map((x,i)=>`<button class="char-pill ${i===state.activeChar?'active':''}" data-char="${i}">${i===state.activeChar?'👑':'🧑'} ${esc(x.name)}</button>`).join('')}
  <button class="dashed" id="btn-new-char">+ Nova ficha (outro player)</button></div>
  ${vitalHTML('hp',t.hpLabel,c.hp,c.hpMax,'')}
  ${vitalHTML('mana',t.manaLabel,c.mana,c.manaMax,t.manaHint)}
  ${diceHTML(c)}
  <div class="search-label">Buscar habilidade, item, pet… <span>(mostra o CD)</span></div>
  <div class="row"><input id="search" style="flex:1" placeholder="Ex.: nome da habilidade, do item ou do pet" value="${esc(ui.search)}">
  ${searching?'<button id="btn-clear-search">Limpar</button>':''}</div>
  <div class="tools">
    <button class="pend ${ui.onlyPend?'active':''}" id="btn-pend">⚠ Só pendências (${pendCount(c)})</button>
    <button class="primary" id="btn-add-item">+ Adicionar item</button>
    <span class="count">${c.items.length} itens na ficha</span>
  </div>
  ${searching||ui.onlyPend?'':`<nav class="tabs">
    ${topCats().map(cat=>`<button class="tab ${state.view==='cat'&&state.activeCat===cat.id?'active':''}" data-cat="${cat.id}">${esc(cat.name)} <span class="n">(${catCount(c,cat)})</span>${catPend(c,cat)?` <span class="n">· ⚠${catPend(c,cat)}</span>`:''}</button>`).join('')}
    <button class="tab ${state.view==='mapas'?'active':''}" id="tab-mapas">🗺 ${esc(t.mapasLabel)} <span class="n">(${c.maps.length})</span></button>
    <button class="dashed" id="btn-edit-tabs">✎ Editar abas</button>
  </nav>`}
  ${body}
  ${t.footer?`<div class="footer">${esc(t.footer)}</div>`:''}
  <div class="row backup-row">
    <button id="btn-export">Exportar backup</button>
    <button id="btn-import">Importar backup</button>
    <button id="btn-update">Verificar atualização</button>
    <button class="gold btn-feedback">💬 Pedir melhoria / reportar problema</button>
    <span class="count">Versão ${(window.FICHA_UPDATE_CONFIG||{}).version||''}</span>
  </div>
  <div id="update-banner" class="footer" hidden></div>`;
  bind();
}
function openFeedback(){
  const F=window.FichaFeedback;
  const v=(window.FICHA_UPDATE_CONFIG||{}).version||'';
  const mel=F&&F.isOfficialFeedbackUrl(F.feedbackUrl('melhoria',v))?F.feedbackUrl('melhoria',v):'';
  const prob=F&&F.isOfficialFeedbackUrl(F.feedbackUrl('problema',v))?F.feedbackUrl('problema',v):'';
  modal(`<h2>💬 Pedir melhoria / reportar problema</h2>
  <p>Quer que adicione alguma coisa ou arrume algo na ficha ou no dado? Escolhe abaixo: abre o formulário oficial no GitHub, já com a versão preenchida. <b>Nenhum dado da tua ficha é enviado</b> — só vai o que tu escrever lá.</p>
  <div class="feedback-btns">
    <a class="feedback-link primary" href="${esc(mel)}" target="_blank" rel="noopener noreferrer">✨ Pedir uma adição / melhoria</a>
    <a class="feedback-link" href="${esc(prob)}" target="_blank" rel="noopener noreferrer">🛠 Reportar um problema</a>
  </div>
  <div class="modal-actions"><button id="fb-close">Fechar</button></div>`);
  $('#fb-close').onclick=closeModal;
}
function modal(html){$('#modal-box').innerHTML=html;$('#modal').hidden=false;}
function closeModal(){$('#modal').hidden=true;}
$('#modal').addEventListener('click',e=>{if(e.target.id==='modal')closeModal();});
let pendingImageCb=null;
function pickImage(cb){pendingImageCb=cb;const f=$('#file-global');f.value='';f.click();}
$('#file-global').addEventListener('change',e=>{
  const file=e.target.files[0];if(!file||!pendingImageCb)return;
  if(!/^image\//.test(file.type||'')){alert('Escolhe um arquivo de imagem.');return;}
  if(file.size>20*1024*1024){alert('Imagem grande demais (máximo 20 MB).');return;}
  const r=new FileReader();r.onload=()=>{const src=imgSrc(r.result);if(src)pendingImageCb(src);else alert('Imagem não reconhecida.');};r.readAsDataURL(file);
});
function catOptions(selected){
  return state.cats.map(cat=>`<option value="${cat.id}" ${cat.id===selected?'selected':''}>${cat.parent?'— ':''}${esc(cat.name)}${cat.parent?' (dentro de '+esc((catById(cat.parent)||{}).name||'')+')':''}</option>`).join('');
}
function editItem(id){
  const c=char();const it=id?c.items.find(i=>i.id===id):null;
  const defCat=state.activeSub||state.activeCat;
  modal(`<h2>${it?'Editar item':'Adicionar item'}</h2>
  <label>Nome</label><input id="m-name" value="${esc(it?it.name:'')}">
  <label>Categoria</label><select id="m-cat">${catOptions(it?it.catId:defCat)}</select>
  <label>CD / valor</label><input id="m-cd" value="${esc(it?it.cd:'')}" placeholder="Ex.: CD 11">
  <label>Dados completos</label><textarea id="m-details" rows="7">${esc(it?it.details:'')}</textarea>
  <label>Conflito / dúvida (pendência)</label><textarea id="m-conflict" rows="3">${esc(it?it.conflict:'')}</textarea>
  <div class="modal-actions">${it?'<button class="danger" id="m-del">🗑 Excluir item</button><span class="spacer"></span>':''}
  <button id="m-cancel">Cancelar</button><button class="primary" id="m-save">${it?'Salvar alterações':'Adicionar'}</button></div>`);
  $('#m-cancel').onclick=closeModal;
  if(it)$('#m-del').onclick=()=>{if(confirm('Excluir este item?')){c.items=c.items.filter(i=>i.id!==id);ui.expanded.delete(id);closeModal();render();}};
  $('#m-save').onclick=()=>{
    const data={name:$('#m-name').value.trim()||'Sem nome',catId:$('#m-cat').value,cd:$('#m-cd').value.trim(),details:$('#m-details').value,conflict:$('#m-conflict').value};
    if(it)Object.assign(it,data);else{const ni={id:uid(),images:[],...data};c.items.push(ni);ui.expanded.add(ni.id);}
    closeModal();render();
  };
}
function editTabs(){
  const rows=state.cats.map((cat,i)=>`<div class="tab-manager-row">
    <span class="tname">${cat.parent?'— ':''}${esc(cat.name)}${cat.parent?` <small style="color:var(--muted)">dentro de ${esc((catById(cat.parent)||{}).name||'')}</small>`:''}</span>
    <button class="small" data-tabmove="${cat.id}|-1">←</button><button class="small" data-tabmove="${cat.id}|1">→</button>
    <button class="small" data-tabedit="${cat.id}">✎ Editar</button></div>`).join('');
  modal(`<h2>Editar abas</h2>${rows}
  <div class="modal-actions"><button class="dashed" id="m-new-cat">+ Nova aba</button><span class="spacer"></span>
  <button id="m-close">Fechar</button></div>`);
  $('#m-close').onclick=closeModal;
  $('#m-new-cat').onclick=()=>editCat(null);
  document.querySelectorAll('[data-tabedit]').forEach(el=>el.onclick=()=>editCat(el.dataset.tabedit));
  document.querySelectorAll('[data-tabmove]').forEach(el=>el.onclick=()=>{
    const[id,d]=el.dataset.tabmove.split('|');const i=state.cats.findIndex(x=>x.id===id);const j=i+(+d);
    if(j<0||j>=state.cats.length)return;[state.cats[i],state.cats[j]]=[state.cats[j],state.cats[i]];save();editTabs();renderBehind();
  });
}
function renderBehind(){const wasHidden=$('#modal').hidden;render();if(!wasHidden)$('#modal').hidden=false;}
function editCat(id){
  const cat=id?catById(id):null;
  const parents=state.cats.filter(x=>!x.parent&&(!cat||x.id!==cat.id));
  modal(`<h2>${cat?'Editar aba':'Nova aba'}</h2>
  <label>Nome da aba</label><input id="m-catname" value="${esc(cat?cat.name:'')}">
  <label>Fica dentro de</label><select id="m-catparent"><option value="">— aba principal —</option>
  ${parents.map(p=>`<option value="${p.id}" ${cat&&cat.parent===p.id?'selected':''}>${esc(p.name)}</option>`).join('')}</select>
  <div class="modal-actions">${cat?'<button class="danger" id="m-del-cat">Excluir esta aba</button><span class="spacer"></span>':''}
  <button id="m-cancel">Cancelar</button><button class="primary" id="m-save">Salvar aba</button></div>`);
  $('#m-cancel').onclick=editTabs;
  $('#m-save').onclick=()=>{
    const name=$('#m-catname').value.trim();if(!name)return alert('Dá um nome pra aba.');
    const parent=$('#m-catparent').value||null;
    if(cat){cat.name=name;cat.parent=parent;}
    else state.cats.push({id:uid(),name,parent});
    save();editTabs();renderBehind();
  };
  if(cat)$('#m-del-cat').onclick=()=>{
    if(topCats().length<=1&&!cat.parent)return alert('Precisa existir pelo menos uma aba principal.');
    if(!confirm(`Excluir a aba "${cat.name}", suas sub-abas e os itens delas em todas as fichas?`))return;
    const ids=[cat.id,...subCats(cat.id).map(s=>s.id)];
    state.cats=state.cats.filter(x=>!ids.includes(x.id));
    state.chars.forEach(ch=>ch.items=ch.items.filter(i=>!ids.includes(i.catId)));
    if(ids.includes(state.activeCat)){const f=topCats()[0];state.activeCat=f?f.id:null;state.activeSub=null;}
    save();editTabs();renderBehind();
  };
}
function viewImage(src,caption,onSave,onDelete){
  modal(`<img class="big-img" src="${esc(imgSrc(src))}">
  <label>Legenda</label><input id="m-caption" value="${esc(caption||'')}">
  <div class="modal-actions"><button class="danger" id="m-del-img">🗑 Excluir imagem</button><span class="spacer"></span>
  <button id="m-cancel">Fechar</button><button class="primary" id="m-save-img">✎ Salvar legenda</button></div>`);
  $('#m-cancel').onclick=closeModal;
  $('#m-save-img').onclick=()=>{onSave($('#m-caption').value);closeModal();render();};
  $('#m-del-img').onclick=()=>{if(confirm('Excluir esta imagem?')){onDelete();closeModal();render();}};
}
function bind(){
  const c=char();
  document.querySelectorAll('[data-char]').forEach(el=>el.onclick=()=>{state.activeChar=+el.dataset.char;ui.expanded.clear();render();});
  document.querySelectorAll('[data-cat]').forEach(el=>el.onclick=()=>{state.view='cat';state.activeCat=el.dataset.cat;state.activeSub=null;render();});
  document.querySelectorAll('[data-sub]').forEach(el=>el.onclick=()=>{state.activeSub=el.dataset.sub||null;render();});
  document.querySelectorAll('[data-toggle]').forEach(el=>el.onclick=()=>{const id=el.dataset.toggle;ui.expanded.has(id)?ui.expanded.delete(id):ui.expanded.add(id);render();});
  document.querySelectorAll('[data-edititem]').forEach(el=>el.onclick=e=>{e.stopPropagation();editItem(el.dataset.edititem);});
  document.querySelectorAll('[data-move]').forEach(el=>el.onclick=()=>{
    const[id,d]=el.dataset.move.split('|');const it=c.items.find(i=>i.id===id);if(!it)return;
    const siblings=c.items.filter(i=>i.catId===it.catId);const si=siblings.indexOf(it);const ti=si+(+d);
    if(ti<0||ti>=siblings.length)return;
    const a=c.items.indexOf(it),b=c.items.indexOf(siblings[ti]);[c.items[a],c.items[b]]=[c.items[b],c.items[a]];render();
  });
  document.querySelectorAll('[data-addimg]').forEach(el=>el.onclick=()=>{
    const it=c.items.find(i=>i.id===el.dataset.addimg);
    pickImage(src=>{it.images=it.images||[];it.images.push({id:uid(),src,caption:''});ui.expanded.add(it.id);render();});
  });
  document.querySelectorAll('[data-img]').forEach(el=>el.onclick=()=>{
    const[iid,imid]=el.dataset.img.split('|');const it=c.items.find(i=>i.id===iid);const im=it.images.find(x=>x.id===imid);
    viewImage(im.src,im.caption,v=>im.caption=v,()=>it.images=it.images.filter(x=>x.id!==imid));
  });
  document.querySelectorAll('[data-map]').forEach(el=>el.onclick=()=>{
    const m=c.maps.find(x=>x.id===el.dataset.map);
    viewImage(m.src,m.caption,v=>m.caption=v,()=>c.maps=c.maps.filter(x=>x.id!==m.id));
  });
  document.querySelectorAll('[data-vdelta]').forEach(el=>el.onclick=()=>{
    const[k,d]=el.dataset.vdelta.split('|');c[k]=Math.max(0,Math.min(c[k+'Max'],c[k]+(+d)));render();
  });
  document.querySelectorAll('[data-vfill]').forEach(el=>el.onclick=()=>{const k=el.dataset.vfill;c[k]=c[k+'Max'];render();});
  document.querySelectorAll('[data-vital]').forEach(el=>el.onchange=()=>{c[el.dataset.vital]=Math.max(0,+el.value||0);render();});
  document.querySelectorAll('[data-vitalmax]').forEach(el=>el.onchange=()=>{c[el.dataset.vitalmax+'Max']=Math.max(0,+el.value||0);render();});
  const on=(id,fn)=>{const el=$(id);if(el)el.onclick=fn;};
  on('#avatar',()=>pickImage(src=>{c.avatar=src;render();}));
  on('#remove-avatar',()=>{c.avatar='';render();});
  on('#btn-edit-head',()=>{ui.editingHead=!ui.editingHead;ui.editingTexts=false;render();});
  on('#btn-edit-texts',()=>{ui.editingTexts=!ui.editingTexts;ui.editingHead=false;render();});
  on('#h-cancel',()=>{ui.editingHead=false;render();});
  on('#h-save',()=>{c.name=$('#h-name').value.trim()||c.name;c.subtitle=$('#h-sub').value;ui.editingHead=false;render();});
  on('#h-delete',()=>{
    if(state.chars.length<=1)return alert('Precisa existir pelo menos uma ficha.');
    if(confirm(`Excluir a ficha de ${c.name}, com itens, HP/mana e imagens?`)){state.chars.splice(state.activeChar,1);state.activeChar=0;ui.editingHead=false;render();}
  });
  on('#t-cancel',()=>{ui.editingTexts=false;render();});
  on('#t-save',()=>{Object.assign(state.texts,{eyebrow:$('#t-eyebrow').value,chips:$('#t-chips').value,hpLabel:$('#t-hp').value||'HP',manaLabel:$('#t-mana').value||'Mana',manaHint:$('#t-manahint').value,mapasLabel:$('#t-mapas').value||'Mapas e imagens',footer:$('#t-footer').value});ui.editingTexts=false;render();});
  on('#btn-new-char',()=>{state.chars.push(blankChar());state.activeChar=state.chars.length-1;render();});
  document.querySelectorAll('[data-roll]').forEach(el=>el.onclick=()=>doRoll(+el.dataset.roll));
  document.querySelectorAll('[data-roll-custom]').forEach(el=>el.onclick=()=>rollCustomDie(el.dataset.rollCustom));
  document.querySelectorAll('[data-custom-edit]').forEach(el=>el.onclick=()=>openCustomForm(el.dataset.customEdit));
  document.querySelectorAll('[data-custom-remove]').forEach(el=>el.onclick=()=>{
    if(ui.rolling)return;
    c.dice=Dice.normalizeDice(c.dice);
    const die=c.dice.custom.find(x=>x.id===el.dataset.customRemove);
    if(!die)return;
    if(confirm(`Apagar o atalho 1d${die.sides}${die.name?' ('+die.name+')':''} desta ficha? O histórico continua e o dado segue rolando na rolagem rápida.`))
      removeCustomDie(die.id);
  });
  on('#btn-add-custom',()=>openCustomForm(null));
  on('#btn-custom-cancel',cancelCustomForm);
  on('#btn-custom-save',()=>{
    const sidesEl=$('#custom-sides'),nameEl=$('#custom-name');
    saveCustomDie(sidesEl?sidesEl.value:'',nameEl?nameEl.value:'',ui.customForm?ui.customForm.id:null);
  });
  ['#custom-sides','#custom-name'].forEach(sel=>{
    const input=$(sel);
    if(input)input.onkeydown=e=>{if(e.key==='Enter'){const b=$('#btn-custom-save');if(b&&b.onclick)b.onclick();}};
  });
  const quickInput=$('#quick-roll');
  if(quickInput){
    quickInput.oninput=()=>{
      ui.quickText=quickInput.value;
      ui.quickError='';
      const err=$('#quick-error');
      if(err)err.hidden=true;
      const preview=$('#quick-preview');
      if(preview)preview.textContent=quickPreviewText(quickInput.value,c.dice?c.dice.qty:1);
    };
    quickInput.onkeydown=e=>{if(e.key==='Enter')rollQuick(quickInput.value);};
  }
  on('#btn-quick-roll',()=>{const el=$('#quick-roll');rollQuick(el?el.value:ui.quickText);});
  on('#btn-bonus-minus',()=>setBonus((c.dice?c.dice.bonus:0)-1));
  on('#btn-bonus-plus',()=>setBonus((c.dice?c.dice.bonus:0)+1));
  const bonusInput=$('#dice-bonus');
  if(bonusInput)bonusInput.onchange=()=>setBonus(bonusInput.value);
  on('#btn-qty-minus',()=>setQty((c.dice?c.dice.qty:1)-1));
  on('#btn-qty-plus',()=>setQty((c.dice?c.dice.qty:1)+1));
  const qtyInput=$('#dice-qty');
  if(qtyInput)qtyInput.onchange=()=>setQty(qtyInput.value);
  on('#btn-dice-clear',()=>{
    if(ui.rolling)return;
    if(confirm('Limpar o histórico de rolagens desta ficha? O contador de críticos continua.')){
      c.dice.history=[];c.dice.last=null;render();
    }
  });
  on('#btn-crit-reset',()=>{
    if(ui.rolling)return;
    if(confirm('Zerar o contador de críticos/evento desta ficha?')){c.dice.critCount=0;render();}
  });
  on('#btn-pend',()=>{ui.onlyPend=!ui.onlyPend;render();});
  on('#btn-add-item',()=>editItem(null));
  on('#btn-clear-search',()=>{ui.search='';render();});
  on('#tab-mapas',()=>{state.view='mapas';render();});
  on('#btn-edit-tabs',editTabs);
  on('#btn-add-map',()=>pickImage(src=>{c.maps.push({id:uid(),src,caption:''});render();}));
  on('#btn-export',()=>{
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([JSON.stringify(state,null,2)],{type:'application/json'}));
    a.download='ficha-rpg-backup.json';a.click();
  });
  on('#btn-import',()=>$('#file-import').click());
  on('#btn-update',async()=>{
    const banner=$('#update-banner');if(banner){banner.hidden=false;banner.textContent='Verificando atualização…';}
    const r=await checkUpdateAndNotify(true);
    if(!banner)return;
    if(r.status==='update-available')banner.textContent=`Nova versão v${r.latest} disponível (tu tá na v${r.current}) — usa o botão Baixar no aviso.`;
    else if(r.status==='up-to-date')banner.textContent=`Tu já tá na versão mais nova (v${r.current}).`;
    else if(r.status==='offline')banner.textContent='Sem internet agora — não deu pra verificar. O app segue normal offline.';
    else banner.textContent='Não deu pra verificar atualização agora. Tenta de novo depois.';
  });
  document.querySelectorAll('.btn-feedback').forEach(el=>el.onclick=openFeedback);
  const s=$('#search');
  if(s)s.oninput=()=>{ui.search=s.value;const pos=s.selectionStart;render();const n=$('#search');n.focus();n.setSelectionRange(pos,pos);};
}
function normalizeBackup(s){
  if(!Sec.isPlainObject(s)||!Array.isArray(s.chars)||!s.chars.length||!Array.isArray(s.cats))return null;
  const L=Sec.LIMITS;
  const cats=s.cats.slice(0,L.cats).filter(c=>Sec.isPlainObject(c)&&Sec.cleanString(c.name,L.name))
    .map(c=>({id:Sec.cleanString(c.id,64)||uid(),name:Sec.cleanString(c.name,L.name),parent:Sec.cleanString(c.parent,64)||null}));
  if(!cats.length)return null;
  const catIds=new Set(cats.map(c=>c.id));
  cats.forEach(c=>{if(c.parent&&!catIds.has(c.parent))c.parent=null;});
  const cleanItem=it=>{
    if(!Sec.isPlainObject(it))return null;
    return{id:Sec.cleanString(it.id,64)||uid(),
      catId:catIds.has(it.catId)?it.catId:cats[0].id,
      name:Sec.cleanString(it.name,L.name)||'Sem nome',
      details:Sec.cleanString(it.details),cd:Sec.cleanString(it.cd,200),
      conflict:Sec.cleanString(it.conflict),images:Sec.cleanImages(it.images,uid)};
  };
  const chars=s.chars.slice(0,L.chars).filter(Sec.isPlainObject).map(c=>({
    id:Sec.cleanString(c.id,64)||uid(),
    name:Sec.cleanString(c.name,L.name)||'Novo personagem',
    subtitle:Sec.cleanString(c.subtitle,2000),avatar:imgSrc(c.avatar),
    hp:Sec.cleanNumber(c.hp,20,-100000,1000000),hpMax:Sec.cleanNumber(c.hpMax,20,0,1000000),
    mana:Sec.cleanNumber(c.mana,10,-100000,1000000),manaMax:Sec.cleanNumber(c.manaMax,10,0,1000000),
    items:(Array.isArray(c.items)?c.items:[]).slice(0,L.itemsPerChar).map(cleanItem).filter(Boolean),
    maps:Sec.cleanImages(Array.isArray(c.maps)?c.maps.slice(0,L.mapsPerChar):[],uid),
    dice:Dice.normalizeDice(Sec.isPlainObject(c.dice)?c.dice:null)}));
  if(!chars.length)return null;
  const out={cats,chars,activeChar:0,activeCat:null,activeSub:null,view:'cat',texts:freshState().texts};
  out.activeChar=Math.min(Math.max(0,Sec.cleanNumber(s.activeChar,0,0,chars.length-1)|0),chars.length-1);
  out.view=s.view==='mapas'?'mapas':'cat';
  out.activeSub=catIds.has(s.activeSub)?s.activeSub:null;
  if(!cats.find(c=>c.id===s.activeCat)){const h=cats.find(c=>c.name==='Habilidades'&&!c.parent)||cats.find(c=>!c.parent);out.activeCat=h?h.id:null;}
  else out.activeCat=s.activeCat;
  if(Sec.isPlainObject(s.texts))for(const k of Object.keys(out.texts))out.texts[k]=Sec.cleanString(s.texts[k],2000)||out.texts[k];
  return out;
}
function importPanelExport(s){
  // Formato exportado do painel web: personagem/vitals/categorias/itens_por_categoria
  if(!s||!s.personagem||!s.itens_por_categoria||typeof s.itens_por_categoria!=='object')return null;
  const exportedCats=Array.isArray(s.categorias)&&s.categorias.length?s.categorias
    :Object.keys(s.itens_por_categoria).map((nome,i)=>({id:i+1,nome,pai:null}));
  const onlyBlank=state.chars.length===1&&!state.chars[0].items.length&&state.chars[0].name==='Novo personagem';
  const cats=onlyBlank?[]:state.cats.map(c=>({...c}));
  const byExportId={},byName={};
  const findCat=(name,parentId)=>cats.find(c=>c.name===name&&(c.parent||null)===(parentId||null));
  // duas passadas: principais e depois sub-abas (pai pode vir como id ou nome)
  for(const pass of [0,1])for(const ec of exportedCats){
    const name=String(ec.nome||ec.name||'').trim();if(!name)continue;
    let parentId=null;
    if(ec.pai!=null&&ec.pai!==''){
      const parentExport=exportedCats.find(x=>String(x.id)===String(ec.pai)||x.nome===ec.pai||x.name===ec.pai);
      if(parentExport&&byExportId[parentExport.id])parentId=byExportId[parentExport.id];
      else if(pass===0)continue;
    }
    let cat=findCat(name,parentId);
    if(!cat){cat={id:uid(),name,parent:parentId};cats.push(cat);}
    if(ec.id!=null)byExportId[ec.id]=cat.id;
    byName[name]=cat.id;
  }
  const items=[];
  for(const [catName,list] of Object.entries(s.itens_por_categoria)){
    if(!Array.isArray(list))continue;
    let catId=byName[catName];
    if(!catId){const cat={id:uid(),name:catName,parent:null};cats.push(cat);catId=byName[catName]=cat.id;}
    for(const it of list){
      const cd=it.cd_valor??it.cd??'';
      items.push({id:uid(),catId,name:String(it.nome??it.name??'Sem nome'),
        details:String(it.detalhes??it.details??''),cd:cd==null||cd==='—'?'':String(cd),
        conflict:String(it.conflito_duvida??it.conflict??''),images:[]});
    }
  }
  const v=s.vitals||{};
  const placeholder=label=>'data:image/svg+xml;utf8,'+encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360"><rect width="100%" height="100%" fill="#241631"/><text x="50%" y="46%" fill="#e8c877" font-family="sans-serif" font-size="24" text-anchor="middle">${label}</text><text x="50%" y="56%" fill="#cbb8e8" font-family="sans-serif" font-size="16" text-anchor="middle">arquivo da imagem não veio na exportação</text></svg>`);
  const maps=[];let skippedImages=0,avatar='';
  for(const im of (Array.isArray(s.imagens)?s.imagens:[])){
    const url=String(im.url||im.src||'');
    const safeUrl=imgSrc(url);const usable=!!safeUrl;
    const caption=[im.legenda||im.caption||'',usable?'':`(${im.tipo||'imagem'} do painel: ${url||'sem URL'} — recoloca a imagem aqui se quiser)`].filter(Boolean).join(' ');
    if(!usable)skippedImages++;
    if(im.tipo==='avatar'&&usable)avatar=safeUrl;
    else maps.push({id:uid(),src:usable?safeUrl:placeholder(im.tipo==='avatar'?'Avatar':'Mapa / imagem'),caption});
  }
  const ch={id:uid(),name:String(s.personagem.nome||s.personagem.name||'Personagem importado'),
    subtitle:String(s.personagem.subtitulo||s.personagem.subtitle||''),avatar,
    hp:v.hp_atual??v.hp??20,hpMax:v.hp_maximo??v.hpMax??20,
    mana:v.mana_atual??v.mana??10,manaMax:v.mana_maxima??v.manaMax??10,items,maps,
    dice:Dice.blankDice()};
  const chars=onlyBlank?[ch]:state.chars.map(c=>({...c}));
  const existing=chars.findIndex(c=>c.name===ch.name);
  // Reimportar a mesma ficha não apaga bônus/contador/histórico do dado.
  if(existing>=0&&!onlyBlank)ch.dice=Dice.normalizeDice(chars[existing].dice);
  if(existing>=0)chars[existing]=ch;else if(!onlyBlank)chars.push(ch);
  const tp=s.textos_do_painel||{};
  const texts={...state.texts};
  if(tp.eyebrow)texts.eyebrow=tp.eyebrow;
  if(tp.chips)texts.chips=String(tp.chips).split(/\r?\n/).map(x=>x.trim()).filter(Boolean).join(', ');
  if(tp.footer)texts.footer=tp.footer;
  if(tp.hpLabel)texts.hpLabel=tp.hpLabel;
  if(tp.manaLabel)texts.manaLabel=tp.manaLabel;
  if(tp.manaHint)texts.manaHint=tp.manaHint;
  if(tp.mapasLabel)texts.mapasLabel=tp.mapasLabel;
  const hab=cats.find(c=>c.name==='Habilidades'&&!c.parent)||cats.find(c=>!c.parent);
  return{state:{cats,chars,activeChar:existing>=0?existing:chars.length-1,
    activeCat:hab?hab.id:null,activeSub:null,view:'cat',texts},
    summary:`Ficha importada: ${ch.name} — ${items.length} itens em ${exportedCats.length} categorias, HP ${ch.hp}/${ch.hpMax}, mana ${ch.mana}/${ch.manaMax}.`
      +(skippedImages?` ${skippedImages} imagem(ns) do painel vieram só com endereço interno e não abrem fora dele: ficaram marcadas em "${texts.mapasLabel}" com a legenda, pra recolocar o arquivo.`:'')};
}
$('#file-import').addEventListener('change',e=>{
  const f=e.target.files[0];if(!f)return;
  if(f.size>Sec.MAX_IMPORT_BYTES){alert('Arquivo grande demais (máximo 50 MB).');e.target.value='';return;}
  f.text().then(t=>{
    const v=Sec.validateImportText(t,{size:f.size,name:f.name,type:f.type});
    if(!v.ok)return alert(v.error);
    const panel=importPanelExport(v.data);
    const next=panel?panel.state:normalizeBackup(v.data);
    if(!next)return alert('Arquivo inválido: estrutura de ficha não reconhecida.');
    state=next;ui={search:'',onlyPend:false,expanded:new Set(),editingHead:false,editingTexts:false,rolling:false,customForm:null,customError:'',quickText:'',quickError:''};save();render();
    alert(panel?panel.summary:'Backup importado!');
  }).catch(()=>alert('Não deu pra ler o arquivo.'));
  e.target.value='';
});
render();
// Notificação de nova versão: toast fixo (fora do #app, sobrevive às
// re-renderizações), com Baixar/Depois. "Depois" lembra a versão
// dispensada e não repete; se sair outra versão, avisa de novo.
// Só URL oficial validada é aberta. Offline: silêncio, app normal.
const DISMISS_KEY='ficha-rpg-update-dismissed';
function showUpdateToast(r){
  let toast=document.getElementById('update-toast');
  if(!toast){toast=document.createElement('div');toast.id='update-toast';toast.className='update-toast';toast.setAttribute('role','alert');document.body.appendChild(toast);}
  const url=window.FichaUpdate.isOfficialUrl(r.downloadUrl)?r.downloadUrl:window.FichaUpdate.releasesPageUrl();
  toast.innerHTML=`<div class="update-toast-text">🔔 <b>Nova versão disponível v${esc(r.latest)}</b><span>Tu tá na v${esc(r.current)}. Baixa o ZIP, extrai por cima da pasta do app e abre de novo — teus dados ficam salvos. Confere o SHA256 na página da release.</span></div>
  <div class="update-toast-btns"><a class="update-download" href="${esc(url)}" target="_blank" rel="noopener noreferrer">Baixar</a><button id="update-later" type="button">Depois</button></div>`;
  toast.hidden=false;
  document.getElementById('update-later').onclick=()=>{
    try{localStorage.setItem(DISMISS_KEY,r.latest);}catch(e){}
    toast.hidden=true;
  };
}
async function checkUpdateAndNotify(manual){
  try{
    const r=await window.FichaUpdate.checkForUpdate(window.FICHA_UPDATE_CONFIG||{});
    if(r.status==='update-available'){
      let dismissed=null;try{dismissed=localStorage.getItem(DISMISS_KEY);}catch(e){}
      if(manual||window.FichaUpdate.shouldNotify(r.latest,r.current,dismissed))showUpdateToast(r);
    }
    return r;
  }catch(e){return{status:'offline'};}
}
checkUpdateAndNotify(false);
