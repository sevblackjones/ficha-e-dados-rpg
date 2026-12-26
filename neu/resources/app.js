const KEY='ficha-rpg-app-v2', OLD='ficha-rpg-app-v1';
const uid=()=>Math.random().toString(36).slice(2,10);
const DEFAULT_CATS=['Status','Habilidades','Pets','Inventário Normal','NPCs','Profissão e Títulos','Locais','Documentos e Registros','Conflitos e Dúvidas','Quests'];
function blankChar(){return{id:uid(),name:'Novo personagem',subtitle:'Ficha em branco — preenche do teu jeito: HP/mana, itens e imagens.',avatar:'',hp:20,hpMax:20,mana:10,manaMax:10,items:[],maps:[]};}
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
let ui={search:'',onlyPend:false,expanded:new Set(),editingHead:false,editingTexts:false};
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
    ${it.images&&it.images.length?`<div class="gallery">${it.images.map(im=>`<figure><img src="${im.src}" data-img="${it.id}|${im.id}">${im.caption?`<figcaption>${esc(im.caption)}</figcaption>`:''}</figure>`).join('')}</div>`:''}
    <div class="row" style="margin-top:12px">
      <button class="dashed small" data-addimg="${it.id}">🖼 + Colocar imagem neste item</button>
      <button class="small" data-move="${it.id}|-1">↑</button><button class="small" data-move="${it.id}|1">↓</button>
      <button class="small" data-edititem="${it.id}">✎ Editar</button>
    </div></div>`:''}</article>`;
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
      ${c.maps.length?`<div class="gallery">${c.maps.map(m=>`<figure><img src="${m.src}" data-map="${m.id}">${m.caption?`<figcaption>${esc(m.caption)}</figcaption>`:''}</figure>`).join('')}</div>`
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
      <div class="avatar ${c.avatar?'has':''}" id="avatar">${c.avatar?`<img src="${c.avatar}">`:`<div class="initial">${esc((c.name||'N').trim().charAt(0).toUpperCase()||'N')}</div><div class="hint">toque pra foto</div>`}</div>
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
    <span class="count">Versão ${(window.FICHA_UPDATE_CONFIG||{}).version||''}</span>
  </div>
  <div id="update-banner" class="footer" hidden></div>`;
  bind();
}
function modal(html){$('#modal-box').innerHTML=html;$('#modal').hidden=false;}
function closeModal(){$('#modal').hidden=true;}
$('#modal').addEventListener('click',e=>{if(e.target.id==='modal')closeModal();});
let pendingImageCb=null;
function pickImage(cb){pendingImageCb=cb;const f=$('#file-global');f.value='';f.click();}
$('#file-global').addEventListener('change',e=>{
  const file=e.target.files[0];if(!file||!pendingImageCb)return;
  const r=new FileReader();r.onload=()=>pendingImageCb(r.result);r.readAsDataURL(file);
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
  modal(`<img class="big-img" src="${src}">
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
    const banner=$('#update-banner');if(!banner)return;
    banner.hidden=false;banner.textContent='Verificando atualização…';
    const cfg=window.FICHA_UPDATE_CONFIG||{};
    const r=await window.FichaUpdate.checkForUpdate(cfg);
    if(r.status==='update-available'){
      banner.innerHTML=`Nova versão <b>${esc(r.latest)}</b> disponível (tu tá na ${esc(r.current)}). <a href="${esc(r.downloadUrl)}" target="_blank" rel="noopener">Baixar atualização</a> — baixa o ZIP, extrai por cima da pasta do app e abre de novo. Teus dados ficam salvos.`;
    }else if(r.status==='up-to-date'){
      banner.textContent=`Tu já tá na versão mais nova (${r.current}).`;
    }else if(r.status==='not-configured'){
      banner.textContent='Repositório de atualizações ainda não configurado nesta versão.';
    }else if(r.status==='offline'){
      banner.textContent='Sem internet agora — não deu pra verificar. O app segue normal offline.';
    }else{
      banner.textContent='Não deu pra verificar atualização agora. Tenta de novo depois.';
    }
  });
  const s=$('#search');
  if(s)s.oninput=()=>{ui.search=s.value;const pos=s.selectionStart;render();const n=$('#search');n.focus();n.setSelectionRange(pos,pos);};
}
function normalizeBackup(s){
  if(!s||!Array.isArray(s.chars)||!s.chars.length||!Array.isArray(s.cats))return null;
  s.cats=s.cats.filter(c=>c&&c.name).map(c=>({id:c.id||uid(),name:String(c.name),parent:c.parent||null}));
  if(!s.cats.length)return null;
  s.chars=s.chars.map(c=>({id:c.id||uid(),name:c.name||'Novo personagem',subtitle:c.subtitle||'',avatar:c.avatar||'',
    hp:c.hp??20,hpMax:c.hpMax??20,mana:c.mana??10,manaMax:c.manaMax??10,
    items:Array.isArray(c.items)?c.items:[],maps:Array.isArray(c.maps)?c.maps:[]}));
  s.activeChar=Math.min(Math.max(0,s.activeChar||0),s.chars.length-1);
  s.view=s.view==='mapas'?'mapas':'cat';s.activeSub=s.activeSub||null;
  if(!s.cats.find(c=>c.id===s.activeCat)){const h=s.cats.find(c=>c.name==='Habilidades'&&!c.parent)||s.cats.find(c=>!c.parent);s.activeCat=h?h.id:null;}
  s.texts=Object.assign(freshState().texts,s.texts||{});
  return s;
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
    const usable=/^(data:|https?:\/\/)/i.test(url);
    const caption=[im.legenda||im.caption||'',usable?'':`(${im.tipo||'imagem'} do painel: ${url||'sem URL'} — recoloca a imagem aqui se quiser)`].filter(Boolean).join(' ');
    if(!usable)skippedImages++;
    if(im.tipo==='avatar'&&usable)avatar=url;
    else maps.push({id:uid(),src:usable?url:placeholder(im.tipo==='avatar'?'Avatar':'Mapa / imagem'),caption});
  }
  const ch={id:uid(),name:String(s.personagem.nome||s.personagem.name||'Personagem importado'),
    subtitle:String(s.personagem.subtitulo||s.personagem.subtitle||''),avatar,
    hp:v.hp_atual??v.hp??20,hpMax:v.hp_maximo??v.hpMax??20,
    mana:v.mana_atual??v.mana??10,manaMax:v.mana_maxima??v.manaMax??10,items,maps};
  const chars=onlyBlank?[ch]:state.chars.map(c=>({...c}));
  const existing=chars.findIndex(c=>c.name===ch.name);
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
  f.text().then(t=>{
    try{
      const s=JSON.parse(t);
      const panel=importPanelExport(s);
      const next=panel?panel.state:normalizeBackup(s);
      if(!next)return alert('Arquivo inválido.');
      state=next;ui={search:'',onlyPend:false,expanded:new Set(),editingHead:false,editingTexts:false};render();
      alert(panel?panel.summary:'Backup importado!');
    }catch(err){alert('Arquivo inválido.');}
  });
  e.target.value='';
});
render();
// Ao abrir, verifica atualização em silêncio: só avisa se houver versão nova.
(async()=>{
  try{
    const r=await window.FichaUpdate.checkForUpdate(window.FICHA_UPDATE_CONFIG||{});
    if(r.status==='update-available'){
      const banner=$('#update-banner');
      if(banner){banner.hidden=false;banner.innerHTML=`Nova versão <b>${esc(r.latest)}</b> disponível (tu tá na ${esc(r.current)}). <a href="${esc(r.downloadUrl)}" target="_blank" rel="noopener">Baixar atualização</a>`;}
    }
  }catch(e){/* offline: segue normal */}
})();
