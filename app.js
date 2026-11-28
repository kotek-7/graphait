const $ = selector => document.querySelector(selector);
const field = $('#field'), world = $('#world'), cards = $('#cards'), wires = $('#wires');
const key = 'graphait.design.v1';
const samples = [
  {id:1,x:0,y:96,parents:[],instruction:'読書会のテーマを決める方法を考えたい。',output:'参加者が読みたい本を一冊ずつ持ち寄り、気になる問いを添えて提案する。集まった問いから、次回のテーマを一つ選ぶ。'},
  {id:2,x:388,y:0,parents:[1],instruction:'初参加の人も提案しやすくするには？',output:'本のタイトルと「誰かに聞いてみたいこと」の二項目に絞る。提案は匿名でも受け付け、当日は進行役が読み上げる。'},
  {id:3,x:388,y:325,parents:[1],instruction:'投票を使わない方法も考えたい。',output:''}
];
let nodes;
try { nodes = JSON.parse(localStorage.getItem(key)); } catch {}
if (!Array.isArray(nodes) || !nodes.length) nodes = samples;
const byId = id => nodes.find(node => node.id === id);
const save = () => localStorage.setItem(key, JSON.stringify(nodes));
const hint=element('div','drag-hint');
hint.hidden=true;
document.body.append(hint);
function dropNode(target) {
  const card=target?.closest('.card');
  return card && byId(Number(card.id.slice(1)));
}
function canConnect(n,source) {
  return n && !n.output && !pending.has(n.id) && !n.parents.includes(source.id);
}
function canMerge(n,source) {
  return n && n.id!==source.id && Boolean(n.output);
}
function clearDragFeedback() {
  hint.hidden=true;
  cards.querySelectorAll('.available,.hovered').forEach(el=>el.classList.remove('available','hovered'));
}
let zoom = 1, dx = 0, dy = 0, gesture;
function view() {
  world.style.transform = 'translate('+dx+'px,'+dy+'px) scale('+zoom+')';
  field.style.backgroundPosition = dx+'px '+dy+'px';
  field.style.backgroundSize = 20*zoom+'px '+20*zoom+'px';
  $('#scale').value = Math.round(zoom*100)+'%';
}
function fit() {
  const left = Math.min(...nodes.map(n=>n.x)), top = Math.min(...nodes.map(n=>n.y));
  const width = Math.max(...nodes.map(n=>n.x+300))-left;
  const height = Math.max(...nodes.map(n=>n.y+document.getElementById('n'+n.id).offsetHeight))-top;
  zoom = Math.max(.2, Math.min(1,(field.clientWidth-48)/width,(field.clientHeight-50)/height));
  dx = (field.clientWidth-width*zoom)/2-left*zoom;
  dy = (field.clientHeight-height*zoom)/2-top*zoom;
  view();
}
function point(e) {
  const r=field.getBoundingClientRect();
  return {x:(e.clientX-r.left-dx)/zoom,y:(e.clientY-r.top-dy)/zoom};
}
function draw() {
  wires.replaceChildren();
  function curve(x,y,endX,endY) {
    const reach=Math.max(50,Math.abs(endX-x)*.47);
    const p=document.createElementNS('http://www.w3.org/2000/svg','path');
    p.setAttribute('d', 'M '+x+' '+y+' C '+(x+reach)+' '+y+' '+(endX-reach)+' '+endY+' '+endX+' '+endY);
    wires.append(p);
  }
  for(const n of nodes) for(const id of n.parents) {
    const parent=byId(id);
    curve(parent.x+300,parent.y+44,n.x,n.y+44);
  }
  if(gesture?.kind==='wire') {
    const n=gesture.node;
    curve(n.x+300,n.y+44,gesture.end.x,gesture.end.y);
  }
}
function element(tag,cls,content) {
  const el=document.createElement(tag);
  el.className=cls;
  if(content!==undefined) el.textContent=content;
  return el;
}
function context(n) {
  return n.parents.map(id=>{
    const {instruction,output}=byId(id);
    return {instruction,output};
  });
}
const pending=new Set();
const enlarged=element('dialog','enlarged');
document.body.append(enlarged);
enlarged.addEventListener('close',()=>{
  const card=enlarged.querySelector('.card');
  if(!card) return;
  cards.append(card);
  const button=card.querySelector('.expand');
  setExpandLabel(button,false);
  button.focus({preventScroll:true});
});
function setExpandLabel(button,open) {
  button.textContent=open?'⤡':'⤢';
  button.title=open?'グラフに戻る':'ノードを拡大';
  button.setAttribute('aria-label',button.title);
  button.setAttribute('aria-expanded',String(open));
}
async function generate(n) {
  pending.add(n.id); render(n);
  try {
    const response=await fetch('/generate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({instruction:n.instruction,context:context(n)})});
    const data=await response.json();
    if(!response.ok) throw Error(data.error);
    n.output=data.output; save();
  } catch(error) { n.error=error.message; }
  finally { pending.delete(n.id); render(n); delete n.error; }
}
function followUp(n) {
  const box=element('input','follow-up');
  box.type='text';
  box.setAttribute('aria-label','ノード #'+n.id+' からの次の指示');
  box.disabled=!n.output;
  box.placeholder=box.disabled?'回答後に次の指示を入力':'次の指示を入力　↵';
  box.enterKeyHint='send';
  box.onkeydown=e=>{
    if(e.key!=='Enter' || e.isComposing || e.keyCode===229 || e.repeat) return;
    e.preventDefault();
    const instruction=box.value.trim();
    if(!instruction) return;
    box.value='';
    if(enlarged.open) enlarged.close();
    const child=branch(n,null,instruction);
    generate(child);
  };
  return box;
}
function render(n) {
  const done=Boolean(n.output), busy=pending.has(n.id);
  const card=element('article','card'+(done?'':' draft'));
  card.id='n'+n.id;
  card.style.left=n.x+'px'; card.style.top=n.y+'px';
  const bar=element('div','bar');
  bar.append(element('small','','#'+String(n.id).padStart(2,'0')),element('strong','',done?'設計ターン':busy?'生成中…':'新しい指示'));
  const expand=element('button','expand');
  setExpandLabel(expand,enlarged.querySelector('.card')?.id===card.id);
  expand.onclick=()=>{
    if(enlarged.open) return enlarged.close();
    enlarged.append(card);
    enlarged.setAttribute('aria-label','ノード #'+n.id);
    setExpandLabel(expand,true);
    enlarged.showModal();
  };
  bar.append(expand);
  bar.onpointerdown=e=>{
    if(!enlarged.open && !e.target.closest('button')) start(e,{kind:'move',node:n});
  };
  const inside=element('div','inside');
  inside.append(element('span','tag','指示'));
  if(done) {
    inside.append(element('p','copy',n.instruction),element('span','tag','回答'),element('p','copy',n.output));
  } else {
    const input=element('textarea','');
    input.placeholder='この文脈で考えたいこと…';
    input.value=n.instruction; input.disabled=busy;
    input.oninput=()=>{n.instruction=input.value; save();};
    const run=element('button','run',busy?'生成中…':'回答を生成');
    run.disabled=busy;
    run.onclick=async()=>{
      if(!input.value.trim()) return input.focus();
      await generate(n);
    };
    inside.append(input,run);
    if(n.error) inside.append(element('p','error',n.error));
  }
  const details=element('details','');
  details.append(element('summary','','接続元の文脈 · '+n.parents.length+' 件'));
  if(!n.parents.length) details.append(element('p','','この指示だけを送信'));
  for(const id of n.parents) {
    const parent=byId(id);
    details.append(element('p','','#'+id+'　'+parent.instruction+'\n'+parent.output));
    if(!done&&!busy) {
      const cut=element('button','','接続を外す');
      cut.onclick=()=>{n.parents=n.parents.filter(p=>p!==id);save();render(n);draw();};
      details.append(cut);
    }
  }
  inside.append(details,followUp(n)); card.append(bar,inside);
  if(!done || n.parents.length) {
    const socket=element('button','socket input'); socket.title='接続元の入力'; socket.dataset.target=n.id;
    card.append(socket);
  }
  if(done) {
    const socket=element('button','socket output');socket.title='ドラッグで接続・クリックで分岐';
    socket.onpointerdown=e=>start(e,{kind:'wire',node:n,end:point(e)});
    socket.onclick=e=>{if(e.detail===0) branch(n);};
    card.append(socket);
  }
  const old=document.getElementById(card.id);
  if(old) old.replaceWith(card); else cards.append(card);
}
function add(x,y,parents=[],instruction='') {
  const n={id:Math.max(...nodes.map(n=>n.id))+1,x,y,parents,instruction,output:''};
  nodes.push(n); save(); render(n);draw();
  document.querySelector('#n'+n.id+' textarea').focus({preventScroll:true});
  return n;
}
function branch(n,otherParent,instruction='') {
  const parents=otherParent?[n.id,otherParent.id]:[n.id];
  const x=Math.max(n.x,otherParent?.x??n.x)+388;
  let y=otherParent?(n.y+otherParent.y)/2:n.y;
  for(const other of nodes.filter(o=>Math.abs(o.x-x)<310).sort((a,b)=>a.y-b.y)) {
    if(y+230>other.y) y=Math.max(y,other.y+document.getElementById('n'+other.id).offsetHeight+35);
  }
  const child=add(x,y,parents,instruction);fit();
  return child;
}
function start(e,action) {
  if(gesture) return;
  e.preventDefault();field.setPointerCapture(e.pointerId);
  if(action.kind==='wire') {
    for(const n of nodes) if(canConnect(n,action.node)||canMerge(n,action.node)) document.getElementById('n'+n.id).classList.add('available');
  }
  gesture={...action,id:e.pointerId,sx:e.clientX,sy:e.clientY,ox:action.node?.x??dx,oy:action.node?.y??dy};
}
field.onpointerdown=e=>{
  if(!gesture && (e.button===1 || !e.target.closest('.card'))) start(e,{kind:'pan'});
};
field.onpointermove=e=>{
  if(!gesture || gesture.id!==e.pointerId) return;
  const g=gesture, vx=e.clientX-g.sx, vy=e.clientY-g.sy;
  if(g.kind==='wire') {
    g.end=point(e);draw();
    const target=document.elementFromPoint(e.clientX,e.clientY);
    const n=dropNode(target);
    cards.querySelector('.hovered')?.classList.remove('hovered');
    const connect=canConnect(n,g.node);
    const merge=canMerge(n,g.node);
    if(connect||merge) target.closest('.card').classList.add('hovered');
    hint.textContent=merge?'離して二つの回答から新しい指示':connect?'離して文脈に追加':n?'空白か下書きへドラッグ':'離して新しい指示';
    hint.hidden=false;
    hint.style.left=Math.min(e.clientX+16,innerWidth-hint.offsetWidth-5)+'px';
    hint.style.top=Math.min(e.clientY+16,innerHeight-hint.offsetHeight-5)+'px';
  }
  if(g.kind==='pan') {dx=g.ox+vx;dy=g.oy+vy;view();}
  if(g.kind==='move') {
    g.node.x=g.ox+vx/zoom; g.node.y=g.oy+vy/zoom;
    const card=document.getElementById('n'+g.node.id);
    card.style.left=g.node.x+'px';card.style.top=g.node.y+'px';draw();
  }
};
field.onpointerup=e=>{
  if(!gesture || gesture.id!==e.pointerId) return;
  const g=gesture;gesture=null;
  if(g.kind==='wire') {
    const target=document.elementFromPoint(e.clientX,e.clientY);
    clearDragFeedback();
    const n=dropNode(target);
    if(canConnect(n,g.node)) {
      n.parents.push(g.node.id);render(n);
    } else if(canMerge(n,g.node)) branch(g.node,n);
    else if(Math.hypot(e.clientX-g.sx,e.clientY-g.sy)<4) branch(g.node);
    else if(target && field.contains(target)&&!target.closest('.card')) {
      const p=point(e);add(p.x,p.y-44,[g.node.id]);
    }
  }
  save();draw();
};
field.onpointercancel=()=>{gesture=null;clearDragFeedback();draw();};
function scaleAt(factor,x,y) {
  const next=Math.max(.2,Math.min(2,zoom*factor));
  dx=x-(x-dx)*next/zoom;dy=y-(y-dy)*next/zoom;zoom=next;view();
}
field.addEventListener('wheel',e=>{
  if(e.target.closest('textarea,.copy,details')&&!e.ctrlKey) return;
  e.preventDefault();const r=field.getBoundingClientRect();
  scaleAt(Math.exp(-e.deltaY*.0015),e.clientX-r.left,e.clientY-r.top);
},{passive:false});
$('#fit').onclick=fit;
$('#minus').onclick=()=>scaleAt(.8,field.clientWidth/2,field.clientHeight/2);
$('#plus').onclick=()=>scaleAt(1.25,field.clientWidth/2,field.clientHeight/2);
$('#add').onclick=()=>add((field.clientWidth/2-dx)/zoom-150,(field.clientHeight/2-dy)/zoom-90);
nodes.forEach(render);draw();fit();
