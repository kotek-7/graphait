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
let traced=null;
function trace(node) {
  if(gesture || traced===node) return;
  traced=node;
  updateTrace();
}
function updateTrace() {
  for(const card of cards.children) {
    card.classList.toggle('source',Boolean(traced?.parents.includes(Number(card.id.slice(1)))));
  }
  for(const wire of wires.children) {
    wire.classList.toggle('incoming',traced!=null && wire.dataset.target===String(traced.id));
  }
}
function draw() {
  wires.replaceChildren();
  function curve(x,y,endX,endY,target='') {
    const reach=Math.max(50,Math.abs(endX-x)*.47);
    const p=document.createElementNS('http://www.w3.org/2000/svg','path');
    p.setAttribute('d', 'M '+x+' '+y+' C '+(x+reach)+' '+y+' '+(endX-reach)+' '+endY+' '+endX+' '+endY);
    p.dataset.target=target;
    wires.append(p);
    return p;
  }
  for(const n of nodes) for(const id of n.parents) {
    const parent=byId(id);
    const line=curve(parent.x+300,parent.y+44,n.x,n.y+44,n.id);
    if(!n.output && !pending.has(n.id)) addDisconnect(line,n,id);
  }
  if(gesture?.kind==='wire') {
    const n=gesture.node;
    curve(n.x+300,n.y+44,gesture.end.x,gesture.end.y);
  }
  updateTrace();
}
function addDisconnect(line,node,parentId) {
  const point=line.getPointAtLength(line.getTotalLength()/2);
  const group=document.createElementNS(line.namespaceURI,'g');
  const label='接続を外す：#'+parentId+' → #'+node.id;
  group.setAttribute('class','disconnect');
  group.setAttribute('tabindex','0');
  group.setAttribute('role','button');
  group.setAttribute('aria-label',label);
  const hit=line.cloneNode();
  hit.setAttribute('class','hit');
  const mark=document.createElementNS(line.namespaceURI,'g');
  mark.setAttribute('transform','translate('+point.x+' '+point.y+')');
  const circle=document.createElementNS(line.namespaceURI,'circle');
  circle.setAttribute('r','10');
  const cross=document.createElementNS(line.namespaceURI,'path');
  cross.setAttribute('d','M-4 -4L4 4M4 -4L-4 4');
  const title=document.createElementNS(line.namespaceURI,'title');
  title.textContent=label;
  mark.append(circle,cross,title);
  group.append(hit,mark);
  wires.append(group);
  function remove() {
    if(node.output||pending.has(node.id)) return;
    node.parents=node.parents.filter(id=>id!==parentId);
    save();render(node);draw();
  }
  group.onpointerdown=e=>e.stopPropagation();
  mark.onclick=remove;
  group.onkeydown=e=>{
    if(e.key==='Enter'||e.key===' ') { e.preventDefault();remove(); }
  };
}
function element(tag,cls,content) {
  const el=document.createElement(tag);
  el.className=cls;
  if(content!==undefined) el.textContent=content;
  return el;
}
const glyphs={
  prompt:'M3 4h18v12H9l-6 5z',
  answer:'M4 6h16M4 12h16M4 18h10',
  links:'M4 5h3c5 0 4 7 9 7h4M4 19h3c5 0 4-7 9-7',
  send:'M5 12h14m-6-6 6 6-6 6',
  expand:'M4 10V4h6m4 0h6v6M20 14v6h-6M10 20H4v-6',
  collapse:'M10 4v6H4m10-6v6h6m0 4h-6v6m-4 0v-6H4',
  fit:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6M8 8h8v8H8z',
  help:'M9 8a3 3 0 1 1 5 2c-2 1-2 2-2 4m0 3v.1',
  plus:'M12 4v16M4 12h16',
  wait:'M12 3a9 9 0 1 1-9 9'
};
function icon(name) {
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 24 24');
  svg.setAttribute('class','icon '+name);
  svg.setAttribute('aria-hidden','true');
  const path=document.createElementNS(svg.namespaceURI,'path');
  path.setAttribute('d',glyphs[name]);
  svg.append(path);
  return svg;
}
function labelIcon(control,name,label) {
  control.replaceChildren(icon(name));
  control.title=label;
  control.setAttribute('aria-label',label);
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
  labelIcon(button,open?'collapse':'expand',open?'グラフに戻る':'ノードを拡大');
  button.setAttribute('aria-expanded',String(open));
}
async function generate(n) {
  pending.add(n.id); render(n);draw();
  try {
    const response=await fetch('/generate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({instruction:n.instruction,context:context(n)})});
    const data=await response.json();
    if(!response.ok) throw Error(data.error);
    n.output=data.output; save();
  } catch(error) { n.error=error.message; }
  finally { pending.delete(n.id); render(n);draw(); delete n.error; }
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
  card.onpointerenter=()=>trace(n);
  card.onpointerleave=()=>trace(dropNode(document.activeElement));
  card.addEventListener('focusin',()=>trace(n));
  card.addEventListener('focusout',e=>trace(dropNode(e.relatedTarget)));
  card.style.left=n.x+'px'; card.style.top=n.y+'px';
  const bar=element('div','bar');
  bar.append(icon(busy?'wait':'prompt'),element('small','','#'+String(n.id).padStart(2,'0')));
  bar.title=busy?'生成中':done?'設計ターン':'下書き';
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

  if(done) {
    inside.append(element('p','copy question',n.instruction),element('p','copy response',n.output));
  } else {
    const input=element('textarea','');
    input.placeholder='この文脈で考えたいこと…';
    input.value=n.instruction; input.disabled=busy;
    input.oninput=()=>{n.instruction=input.value; save();};
    const run=element('button','run',busy?'生成中…':'回答を生成');
    labelIcon(run,busy?'wait':'send',busy?'生成中':'回答を生成');
    run.disabled=busy;
    run.onclick=async()=>{
      if(!input.value.trim()) return input.focus();
      await generate(n);
    };
    inside.append(input,run);
    if(n.error) inside.append(element('p','error',n.error));
  }
  const bottom=element('div','node-bottom');
  const count=element('span','context-count');
  count.setAttribute('role','img');
  count.setAttribute('aria-label','接続元 '+n.parents.length+' 件');
  count.append(icon('links'),String(n.parents.length));
  bottom.append(count,followUp(n));
  inside.append(bottom); card.append(bar,inside);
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
  const child=add(x,y,parents,instruction);
  reveal(child);
  return child;
}
function reveal(n) {
  const card=document.getElementById('n'+n.id);
  function shift(start,size,available) {
    const end=available-16;
    if(start<16 || size>end-16) return 16-start;
    return Math.min(0,end-start-size);
  }
  dx+=shift(dx+n.x*zoom,card.offsetWidth*zoom,field.clientWidth);
  dy+=shift(dy+n.y*zoom,card.offsetHeight*zoom,field.clientHeight);
  view();
}
function start(e,action) {
  if(gesture) return;
  e.preventDefault();field.setPointerCapture(e.pointerId);
  if(action.kind==='wire') {
    trace(null);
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
    hint.replaceChildren(icon(merge||connect?'links':'plus'));
    hint.hidden=Boolean(n && !connect && !merge);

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
      const p=point(e);reveal(add(p.x,p.y-44,[g.node.id]));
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
  if(e.target.closest('textarea,.copy')&&!e.ctrlKey) return;
  e.preventDefault();const r=field.getBoundingClientRect();
  scaleAt(Math.exp(-e.deltaY*.0015),e.clientX-r.left,e.clientY-r.top);
},{passive:false});
$('#fit').onclick=fit;
$('#minus').onclick=()=>scaleAt(.8,field.clientWidth/2,field.clientHeight/2);
$('#plus').onclick=()=>scaleAt(1.25,field.clientWidth/2,field.clientHeight/2);
$('#add').onclick=()=>add((field.clientWidth/2-dx)/zoom-150,(field.clientHeight/2-dy)/zoom-90);
labelIcon($('#guide-button'),'help','操作ガイド');
labelIcon($('#fit'),'fit','全体表示');
labelIcon($('#add'),'plus','新規ノード');
nodes.forEach(render);draw();fit();
