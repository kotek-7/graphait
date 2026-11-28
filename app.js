import {renderAnswer} from './answer.js';

const $ = selector => document.querySelector(selector);
const field = $('#field'), world = $('#world'), cards = $('#cards'), wires = $('#wires');
let historyGraph;
if(new URLSearchParams(location.search).get('history')==='1') {
  const response=await fetch('/history.json',{cache:'no-store'});
  if(response.ok) {
    historyGraph=await response.json();
    document.querySelector('header span:last-of-type').textContent=historyGraph.title;
    document.title=historyGraph.title+' · Graphait';
  }
}
const previousKey = historyGraph?'graphait.history.'+historyGraph.id:'graphait.design.v1';
const samples = [
  {id:1,x:0,y:96,parents:[],instruction:'読書会のテーマを決める方法を考えたい。',output:'**本を選ぶ前に、みんなで話したいことを集めてみましょう。**\n\n1. 読みたい本を一人一冊、持ち寄ります。\n2. その本について、みんなに聞いてみたいことを一つ書きます。\n3. 集まった質問を見ながら、次回のテーマを決めます。'},
  {id:2,x:388,y:0,parents:[1],instruction:'初参加の人も提案しやすくするには？',output:'書くのは本のタイトルと、みんなに聞いてみたいことを一つだけ。名前は書かなくてもよいことにして、当日は進行役が代わりに読み上げます。'},
  {id:3,x:388,y:325,parents:[1],instruction:'投票を使わない方法も考えたい。',output:''}
];
const key=previousKey+'.vertical';
let needsLayout=false;
let nodes;
try { nodes = JSON.parse(localStorage.getItem(key)); } catch {}
if (!Array.isArray(nodes) || !nodes.length) {
  try { nodes=JSON.parse(localStorage.getItem(previousKey)); } catch {}
  if(!Array.isArray(nodes)||!nodes.length) nodes=historyGraph?.nodes??samples;
  needsLayout=true;
}
const byId = id => nodes.find(node => node.id === id);
const save = () => localStorage.setItem(key, JSON.stringify(nodes));
const preview=element('div','draft-preview');
preview.hidden=true;
preview.setAttribute('aria-hidden','true');
world.append(preview);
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
  preview.hidden=true;
  cards.querySelectorAll('.available,.hovered').forEach(el=>el.classList.remove('available','hovered'));
}
let zoom = 1, dx = 0, dy = 0, gesture;
function view() {
  world.style.transform = 'translate('+dx+'px,'+dy+'px) scale('+zoom+')';
  field.style.backgroundPosition = dx+'px '+dy+'px';
  field.style.backgroundSize = 20*zoom+'px '+20*zoom+'px';
  $('#scale').value = Math.round(zoom*100)+'%';
}
function fit(items=nodes) {
  if(!items.length) return;
  const left = Math.min(...items.map(n=>n.x)), top = Math.min(...items.map(n=>n.y));
  const width = Math.max(...items.map(n=>n.x+300))-left;
  const height = Math.max(...items.map(n=>n.y+document.getElementById('n'+n.id).offsetHeight))-top;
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
const heights=new Map();
function bottom(n) {return n.y+(heights.get(n.id)??0);}
const sizeObserver=new ResizeObserver(entries=>{
  for(const {target} of entries) if(cards.contains(target)) heights.set(Number(target.id.slice(1)),target.offsetHeight);
  draw();
});
function draw() {
  wires.replaceChildren();
  function curve(x,y,endX,endY,target='') {
    const reach=Math.max(50,Math.abs(endY-y)*.47);
    const p=document.createElementNS('http://www.w3.org/2000/svg','path');
    p.setAttribute('d', 'M '+x+' '+y+' C '+x+' '+(y+reach)+' '+endX+' '+(endY-reach)+' '+endX+' '+endY);
    p.dataset.target=target;
    wires.append(p);
    return p;
  }
  for(const n of nodes) for(const id of n.parents) {
    const parent=byId(id);
    const line=curve(parent.x+150,bottom(parent),n.x+150,n.y,n.id);
    if(!n.output && !pending.has(n.id)) addDisconnect(line,n,id);
  }
  if(gesture?.kind==='wire'&&gesture.dragged) {
    const n=gesture.node;
    if(gesture.proposal?.position) {
      const {parents,position}=gesture.proposal;
      for(const parent of parents) curve(parent.x+150,bottom(parent),position.x+150,position.y).classList.add('proposed');
    } else if(gesture.reverse) curve(gesture.end.x,gesture.end.y,n.x+150,n.y);
    else curve(n.x+150,bottom(n),gesture.end.x,gesture.end.y);
  }
  updateTrace();
}
function addDisconnect(line,node,parentId) {
  const point=line.getPointAtLength(line.getTotalLength()/2);
  const group=document.createElementNS(line.namespaceURI,'g');
  const label='ノード '+parentId+' と '+node.id+' の接続を外す';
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
function updatePreview(content) {
  const frame=content.parentElement, more=content.nextElementSibling;
  const vertical=content.scrollHeight>content.clientHeight;
  const edge=[...content.querySelectorAll('pre,.table-scroll'),content].find(el=>el.scrollWidth>el.clientWidth);
  frame.querySelector('.cut-edge')?.classList.remove('cut-edge');
  frame.dataset.cut=vertical?'bottom':edge?'right':'';
  more.hidden=!vertical&&!edge;
  more.style.bottom='';
  if(edge&&!vertical) {
    edge.classList.add('cut-edge');
    // Rectangles are in screen pixels; the button is positioned in canvas units.
    const bounds=frame.getBoundingClientRect(), block=edge.getBoundingClientRect();
    more.style.bottom=Math.max(0,(bounds.bottom-block.bottom)/zoom)+'px';
  }
}
const previewSizes=new ResizeObserver(entries=>{
  for(const {target} of entries) if(cards.contains(target)) updatePreview(target);
});
document.fonts.addEventListener('loadingdone',()=>{
  cards.querySelectorAll('.reading-preview>.copy').forEach(updatePreview);
});
function readingPreview(content,expand,label) {
  const frame=element('div','reading-preview');
  const more=element('button','preview-more');
  more.textContent='…';
  more.title=label;
  more.setAttribute('aria-label',label);
  more.hidden=true;
  more.setAttribute('aria-haspopup','dialog');
  more.onclick=()=>expand.click();
  frame.append(content,more);
  previewSizes.observe(content);
  return frame;
}
async function generate(n) {
  pending.add(n.id); render(n);draw();
  try {
    const response=await fetch('/generate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({instruction:n.instruction,context:context(n)})});
    const data=await response.json();
    if(!response.ok) throw Error(data.error);
    n.output=data.output; save();
  } catch(error) { n.error=error instanceof TypeError || error instanceof SyntaxError?'サーバーに接続できませんでした。もう一度送信してください。':error.message; }
  finally { pending.delete(n.id); render(n);draw(); delete n.error; }
}
function followUp(n) {
  const box=element('input','follow-up');
  box.type='text';
  box.setAttribute('aria-label','ノード '+n.id+' の回答に続けて指示を入力');
  box.disabled=!n.output;
  box.placeholder=box.disabled?'回答が届くと入力できます':'次の指示を入力　↵';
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
let selected=new Set(), active=null;
const marquee=element('div','marquee');
marquee.hidden=true;
document.body.append(marquee);
function paintSelection() {
  for(const card of cards.children) {
    const id=Number(card.id.slice(1));
    card.classList.toggle('selected',selected.has(id));
    card.classList.toggle('active',selected.has(id)&&active===id);
  }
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
  bar.title=busy?'回答を作成中':done?'回答':'下書き';
  const expand=element('button','expand');
  setExpandLabel(expand,enlarged.querySelector('.card')?.id===card.id);
  expand.onclick=()=>{
    if(enlarged.open) return enlarged.close();
    enlarged.append(card);
    enlarged.setAttribute('aria-label','ノード #'+n.id);
    setExpandLabel(expand,true);
    enlarged.showModal();
    enlarged.scrollTop=0;
  };
  bar.append(expand);
  card.onpointerdown=e=>{
    if(enlarged.open || gesture || e.button!==0 || e.target.closest('button,input,textarea,.response')) return;
    document.activeElement?.blur();
    const wasSelected=selected.has(n.id);
    if(e.shiftKey && wasSelected && active===n.id) {
      selected.delete(n.id);active=null;paintSelection();return;
    }
    if(!wasSelected&&!e.shiftKey) selected.clear();
    selected.add(n.id);active=n.id;paintSelection();
    const origins=Array.from(selected,id=>{
      const node=byId(id);
      return {node,x:node.x,y:node.y};
    });
    start(e,{kind:'move',node:n,origins,collapse:wasSelected&&!e.shiftKey});
  };
  const inside=element('div','inside');

  if(done) {
    inside.append(
      readingPreview(element('p','copy question',n.instruction),expand,'指示の続きを読む'),
      readingPreview(renderAnswer(n.output),expand,'回答の続きを読む')
    );
  } else {
    const input=element('textarea','');
    input.placeholder='質問や指示を入力';
    input.value=n.instruction; input.disabled=busy;
    input.oninput=()=>{n.instruction=input.value; save();};
    const run=element('button','run');
    labelIcon(run,busy?'wait':'send',busy?'回答を作成中':'指示を送信');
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
  count.setAttribute('aria-label','参照する回答は'+n.parents.length+'件');
  count.append(icon('links'),String(n.parents.length));
  bottom.append(count,followUp(n));
  inside.append(bottom); card.append(bar,inside);
  if(!done || n.parents.length) {
    const socket=element('button','socket input'); socket.title='このノードが参照する回答'; socket.dataset.target=n.id;
    if(!done&&!busy&&!n.parents.length) socket.onpointerdown=e=>{
      if(e.button===0) start(e,{kind:'wire',node:n,end:point(e),reverse:true});
    };
    card.append(socket);
  }
  if(done) {
    const socket=element('button','socket output');socket.title='ドラッグしてこの回答を引き継ぐ';
    socket.onpointerdown=e=>{if(e.button===0) start(e,{kind:'wire',node:n,end:point(e)});};
    socket.onclick=e=>{if(e.detail===0) branch(n);};
    card.append(socket);
  }
  const old=document.getElementById(card.id);
  if(old) {
    old.querySelectorAll('.reading-preview>.copy').forEach(el=>previewSizes.unobserve(el));
    sizeObserver.unobserve(old);
    old.replaceWith(card);
  } else cards.append(card);
  if(cards.contains(card)) heights.set(n.id,card.offsetHeight);
  sizeObserver.observe(card);
  paintSelection();
}
function add(x,y,parents=[],instruction='') {
  const n={id:Math.max(...nodes.map(n=>n.id))+1,x,y,parents,instruction,output:''};
  nodes.push(n); save(); render(n);draw();
  document.querySelector('#n'+n.id+' textarea').focus({preventScroll:true});
  return n;
}
function branchPosition(n,otherParent) {
  const y=Math.max(bottom(n),otherParent?bottom(otherParent):bottom(n))+80;
  let x=otherParent?(n.x+otherParent.x)/2:n.x;
  const row=nodes.filter(o=>bottom(o)+24>y && o.y<y+250).sort((a,b)=>a.x-b.x);
  for(const other of row) if(x+324>other.x && x<other.x+324) x=other.x+344;
  return {x,y};
}
function branch(n,otherParent,instruction='') {
  const {x,y}=branchPosition(n,otherParent);
  const child=add(x,y,otherParent?[n.id,otherParent.id]:[n.id],instruction);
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
    for(const n of nodes) if(action.reverse?n.output:canConnect(n,action.node)||canMerge(n,action.node)) document.getElementById('n'+n.id).classList.add('available');
  }
  gesture={...action,id:e.pointerId,sx:e.clientX,sy:e.clientY,ox:action.node?.x??dx,oy:action.node?.y??dy};
}
// Capture navigation before a socket, editor, or node handles the press.
field.addEventListener('pointerdown',e=>{
  if(e.button!==1) return;
  e.stopPropagation();
  start(e,{kind:'pan'});
},true);
field.onpointerdown=e=>{
  if(gesture || e.button!==0 || e.target.closest('.card,.disconnect')) return;
  document.activeElement?.blur();
  start(e,e.pointerType==='touch'?{kind:'pan'}:{kind:'box',previous:new Set(selected),extend:e.shiftKey,subtract:e.ctrlKey});
};
function boxSelect(g,e) {
  const left=Math.min(g.sx,e.clientX),top=Math.min(g.sy,e.clientY);
  const right=Math.max(g.sx,e.clientX),bottom=Math.max(g.sy,e.clientY);
  marquee.hidden=false;
  Object.assign(marquee.style,{left:left+'px',top:top+'px',width:right-left+'px',height:bottom-top+'px'});
  selected=g.extend||g.subtract?new Set(g.previous):new Set();
  for(const card of cards.children) {
    const r=card.getBoundingClientRect();
    if(r.right<left || r.left>right || r.bottom<top || r.top>bottom) continue;
    const id=Number(card.id.slice(1));
    if(g.subtract) selected.delete(id); else selected.add(id);
  }
  paintSelection();
}
function moveSelection(g,x,y) {
  for(const origin of g.origins) {
    const n=origin.node,card=document.getElementById('n'+n.id);
    n.x=origin.x+x;n.y=origin.y+y;
    card.style.left=n.x+'px';card.style.top=n.y+'px';
  }
  draw();
}
function wireProposal(g,e) {
  const target=document.elementFromPoint(e.clientX,e.clientY);
  if(!target||!field.contains(target)) return null;
  const node=dropNode(target);
  if(g.reverse) {
    return node?.output&&canConnect(g.node,node)?{draft:g.node,source:node,hover:node}:null;
  }
  if(canConnect(node,g.node)) return {draft:node,source:g.node,hover:node};
  if(canMerge(node,g.node)) return {parents:[g.node,node],position:branchPosition(g.node,node),hover:node};
  if(node) return null;
  const {x,y}=point(e);
  return {parents:[g.node],position:{x:x-150,y}};
}
field.onpointermove=e=>{
  if(!gesture || gesture.id!==e.pointerId) return;
  const g=gesture, vx=e.clientX-g.sx, vy=e.clientY-g.sy;
  if(Math.hypot(vx,vy)>=4) g.dragged=true;
  if(g.kind==='box'&&g.dragged) boxSelect(g,e);
  if(g.kind==='wire'&&g.dragged) {
    const proposal=wireProposal(g,e);
    g.proposal=proposal;
    g.end=point(e);
    cards.querySelector('.hovered')?.classList.remove('hovered');
    if(proposal?.hover) document.getElementById('n'+proposal.hover.id).classList.add('hovered');
    if(proposal?.draft) {
      const end=proposal.hover;
      g.end={x:end.x+150,y:g.reverse?bottom(end):end.y};
    }
    preview.hidden=!proposal?.position;
    if(proposal?.position) {
      preview.style.left=proposal.position.x+'px';
      preview.style.top=proposal.position.y+'px';
    }
    draw();
  }
  if(g.kind==='pan') {dx=g.ox+vx;dy=g.oy+vy;view();}
  if(g.kind==='move'&&g.dragged) moveSelection(g,vx/zoom,vy/zoom);
};
field.onpointerup=e=>{
  if(!gesture || gesture.id!==e.pointerId) return;
  const g=gesture;gesture=null;
  if(g.kind==='box') {
    marquee.hidden=true;
    if(!g.dragged&&!g.extend&&!g.subtract) selected.clear();
    paintSelection();
  }
  if(g.kind==='move'&&!g.dragged&&g.collapse) {selected=new Set([g.node.id]);paintSelection();}
  if(g.kind==='wire') {
    clearDragFeedback();
    if(!g.dragged) {draw();return;}
    const proposal=wireProposal(g,e);
    if(proposal?.draft) {
      proposal.draft.parents.push(proposal.source.id);
      render(proposal.draft);
    } else if(proposal?.position) {
      const {x,y}=proposal.position;
      reveal(add(x,y,proposal.parents.map(parent=>parent.id)));
    }
  }
  save();draw();
};
function cancelGesture() {
  const g=gesture;
  if(!g) return;
  gesture=null;
  if(field.hasPointerCapture(g.id)) field.releasePointerCapture(g.id);
  if(g.kind==='move') moveSelection(g,0,0);
  if(g.kind==='box') {selected=g.previous;paintSelection();}
  marquee.hidden=true;clearDragFeedback();draw();
}
field.onpointercancel=cancelGesture;
field.onlostpointercapture=cancelGesture;
window.addEventListener('blur',cancelGesture);
// A second mouse button during capture is reported as mousedown, not pointerdown.
let suppressMenu=false;
field.addEventListener('mousedown',e=>{
  if(e.button===2&&gesture) {e.preventDefault();suppressMenu=true;cancelGesture();}
});
field.oncontextmenu=e=>{if(suppressMenu){e.preventDefault();suppressMenu=false;}};
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&gesture) {e.preventDefault();cancelGesture();return;}
  if(enlarged.open||gesture||e.target.closest('input,textarea,.response,[contenteditable=true]')||e.ctrlKey||e.metaKey) return;
  if(e.key==='Home') fit();
  else if(e.code==='NumpadDecimal') fit(nodes.filter(n=>selected.has(n.id)));
  else if(e.code==='KeyA'&&!e.shiftKey) {selected=new Set(e.altKey?[]:nodes.map(n=>n.id));paintSelection();}
  else return;
  e.preventDefault();
});
function scaleAt(factor,x,y) {
  const next=Math.max(.2,Math.min(2,zoom*factor));
  dx=x-(x-dx)*next/zoom;dy=y-(y-dy)*next/zoom;zoom=next;view();
}
field.addEventListener('wheel',e=>{
  if(e.target.closest('textarea')&&!e.ctrlKey) return;
  e.preventDefault();const r=field.getBoundingClientRect();
  scaleAt(Math.exp(-e.deltaY*.0015),e.clientX-r.left,e.clientY-r.top);
},{passive:false});
$('#fit').onclick=()=>fit();
$('#minus').onclick=()=>scaleAt(.8,field.clientWidth/2,field.clientHeight/2);
$('#plus').onclick=()=>scaleAt(1.25,field.clientWidth/2,field.clientHeight/2);
$('#add').onclick=()=>add((field.clientWidth/2-dx)/zoom-150,(field.clientHeight/2-dy)/zoom-90);
labelIcon($('#guide-button'),'help','操作ガイド');
labelIcon($('#fit'),'fit','グラフ全体を表示');
labelIcon($('#add'),'plus','ノードを追加');
nodes.forEach(render);
if(needsLayout) {
  const depth=new Map();
  function level(n) {
    if(!depth.has(n.id)) depth.set(n.id,n.parents.length?1+Math.max(...n.parents.map(id=>level(byId(id)))):0);
    return depth.get(n.id);
  }
  const rows=[];
  for(const n of nodes) (rows[level(n)]??=[]).push(n);
  let y=0;
  for(const row of rows) {
    row.sort((a,b)=>a.y-b.y);
    row.forEach((n,i)=>{
      n.x=(i-(row.length-1)/2)*344;n.y=y;
      const card=document.getElementById('n'+n.id);
      card.style.left=n.x+'px';card.style.top=y+'px';
    });
    y+=Math.max(...row.map(n=>heights.get(n.id)))+80;
  }
  save();
}
draw();
if(historyGraph) {
  dx=24;dy=24;view();reveal(nodes[0]);
} else fit();
