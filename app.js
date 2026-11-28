import {mergedConversation,conversationPath,createDesignDocuments,downloadDesign} from './artifact.js';
import {renderAnswer} from './answer.js';

const $ = selector => document.querySelector(selector);
const field = $('#field'), world = $('#world'), cards = $('#cards'), wires = $('#wires');
let historyGraph;
if(new URLSearchParams(location.search).get('history')==='1') {
  const response=await fetch('/history.json',{cache:'no-store'});
  if(response.ok) {
    historyGraph=await response.json();
  }
}
const spacePrefix='graphait.space.name.';
const defaultSpace='default';
const demoSpace='tool-loan-demo';
const historySpace=historyGraph?'history.'+historyGraph.id:null;
function registerSpace(id,name) {localStorage.setItem(spacePrefix+id,name);}
if(!localStorage.getItem(spacePrefix+defaultSpace)) registerSpace(defaultSpace,'会話グラフ');
if(!localStorage.getItem(spacePrefix+demoSpace)) registerSpace(demoSpace,'ロボ研の工具貸出');
if(historySpace) registerSpace(historySpace,historyGraph.title);
const requestedSpace=new URLSearchParams(location.hash.slice(1)).get('space');
const spaceId=historySpace || (requestedSpace && localStorage.getItem(spacePrefix+requestedSpace)?requestedSpace:defaultSpace);
const spaceName=localStorage.getItem(spacePrefix+spaceId);
$('#space-name').textContent=spaceName;
document.title=spaceName+' · Graphait';
const previousKey=spaceId===defaultSpace?'graphait.design.v1':
  spaceId.startsWith('history.')?'graphait.'+spaceId:'graphait.project.'+spaceId;
function spaceURL(id) {
  const url=new URL(location.pathname,location.origin);
  if(id!==defaultSpace) url.hash=new URLSearchParams({space:id});
  return url;
}
function switchSpace(id) {
  $('#spaces').hidePopover();
  if(id===spaceId) return;
  const url=spaceURL(id);
  // Keep the current document alive until its in-flight results are saved.
  if(pending.size || nodes.some(n=>designs.jobs.has(n))) window.open(url,'_blank','noopener');
  else location.assign(url);
}
window.addEventListener('hashchange',e=>{
  const space=url=>new URLSearchParams(new URL(url).hash.slice(1)).get('space');
  if(space(e.oldURL)!==space(e.newURL)) location.reload();
});
function listSpaces() {
  const list=$('#space-list');
  list.replaceChildren();
  for(const key of Object.keys(localStorage).filter(key=>key.startsWith(spacePrefix))) {
    const id=key.slice(spacePrefix.length);
    const button=element('button','',localStorage.getItem(key));
    if(id===spaceId) button.setAttribute('aria-current','page');
    button.onclick=()=>switchSpace(id);
    list.append(button);
  }
}
$('#spaces').addEventListener('beforetoggle',e=>{if(e.newState==='open') listSpaces();});
$('#spaces').addEventListener('keydown',e=>e.stopPropagation());
$('#new-space').onsubmit=e=>{
  e.preventDefault();
  const input=e.currentTarget.elements.name, name=input.value.trim();
  if(!name) return input.focus();
  const id=Array.from(crypto.getRandomValues(new Uint32Array(4)),v=>v.toString(16).padStart(8,'0')).join('');
  registerSpace(id,name);
  input.value='';
  switchSpace(id);
};
const samples = [
  {id:1,x:0,y:96,parents:[],instruction:'読書会のテーマを決める方法を考えたい。',output:'**本を選ぶ前に、みんなで話したいことを集めてみましょう。**\n\n1. 読みたい本を一人一冊、持ち寄ります。\n2. その本について、みんなに聞いてみたいことを一つ書きます。\n3. 集まった質問を見ながら、次回のテーマを決めます。'},
  {id:2,x:388,y:0,parents:[1],instruction:'初参加の人も提案しやすくするには？',output:'書くのは本のタイトルと、みんなに聞いてみたいことを一つだけ。名前は書かなくてもよいことにして、当日は進行役が代わりに読み上げます。'},
  {id:3,x:388,y:325,parents:[1],instruction:'投票を使わない方法も考えたい。',output:''}
];
const nodeWidth=480, halfWidth=nodeWidth/2, columnGap=44;
world.style.setProperty('--node-width',nodeWidth+'px');
const oldKey=previousKey+'.vertical';
const key=oldKey+'.wide';
let needsLayout=false;
let nodes;
try { nodes = JSON.parse(localStorage.getItem(key)); } catch {}
if(!Array.isArray(nodes)) {
  try {nodes=JSON.parse(localStorage.getItem(oldKey));} catch {}
  if(Array.isArray(nodes)) {
    for(const n of nodes) n.x*= (nodeWidth+columnGap)/344;
    localStorage.setItem(key,JSON.stringify(nodes));
  }
}
if (!Array.isArray(nodes)) {
  try { nodes=JSON.parse(localStorage.getItem(previousKey)); } catch {}
  if(!Array.isArray(nodes)||!nodes.length) {
    if(historyGraph) nodes=historyGraph.nodes;
    else if(spaceId===demoSpace) nodes=JSON.parse(document.getElementById(demoSpace).textContent);
    else if(spaceId===defaultSpace) nodes=samples;
    else nodes=[{id:1,x:0,y:0,parents:[],instruction:'',output:''}];
  }
  needsLayout=true;
}
const byId = id => nodes.find(node => node.id === id);
let saved=JSON.stringify(nodes);
const undo=[],redo=[];
function save() {
  const next=JSON.stringify(nodes);
  if(next===saved) return;
  localStorage.setItem(key,next);
  undo.push(saved);
  if(undo.length>60) undo.shift();
  redo.length=0;
  saved=next;
}
// Earlier snapshots can contain an editable draft of the now-final answer.
function saveGeneration() {
  save();
  undo.length=0;
  redo.length=0;
}
function removeCard(id) {
  const card=document.getElementById('n'+id);
  card.querySelectorAll('.reading-preview>.copy').forEach(el=>previewSizes.unobserve(el));
  sizeObserver.unobserve(card);
  card.remove();
  heights.delete(id);
}
function restore(from,to) {
  if(!from.length||pending.size||nodes.some(n=>designs.jobs.has(n))) return;
  to.push(saved);
  saved=from.pop();
  for(const n of nodes) removeCard(n.id);
  nodes=JSON.parse(saved);selected.clear();active=null;traced=null;
  nodes.forEach(render);draw();localStorage.setItem(key,saved);
}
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
// Blender 4.5: UI_view2d_dot_grid_draw, default node theme (three subdivisions).
// Canvas coordinates use CSS pixels; round only the rasterized dot size to device pixels.
let gridZoom=0,gridDpr=0;
function updateGrid() {
  field.style.setProperty('--grid-x',dx+'px');
  field.style.setProperty('--grid-y',dy+'px');
  const dpr=window.devicePixelRatio||1;
  if(zoom===gridZoom&&dpr===gridDpr) return;
  gridZoom=zoom;gridDpr=dpr;
  const base=20, subdivisions=3;
  const viewLevel=Math.log(base/zoom)/Math.log(5);
  const coarse=Math.trunc(viewLevel),layers=[];
  for(let offset=0;offset<=subdivisions && coarse>=offset;offset++) {
    const scale=5**(coarse-offset),step=base*scale*zoom;
    const precise=2*scale*zoom;
    const diameter=Math.ceil(dpr*Math.max(2,Math.min(3,precise)))/dpr;
    const brightness=(precise/diameter)**2;
    if(brightness<0.01) break;
    const fade=offset===subdivisions?1-(viewLevel-Math.floor(viewLevel)):1;
    const alpha=Math.min(1,1.01*brightness-0.01)*fade;
    const radius=diameter/2,edge=1/dpr;
    const color=a=>'rgba(73,75,80,'+a+')';
    const stops=[0,.25,.5,.75,1].map(t=>
      color(alpha*(1-t*t*(3-2*t)))+' '+(radius-edge+t*edge)+'px'
    );
    const shift=(radius-1)*zoom;
    // CSS centers each dot in its tile. Anchor the tile to the graph origin (Y points down).
    layers.unshift({
      image:'radial-gradient(circle,'+stops.join(',')+')',
      size:step+'px '+step+'px',
      position:'calc(var(--grid-x) - '+(step/2-shift)+'px) calc(var(--grid-y) - '+(step/2+shift)+'px)'
    });
  }
  field.style.backgroundImage=layers.map(l=>l.image).join(',')||'none';
  field.style.backgroundSize=layers.map(l=>l.size).join(',');
  field.style.backgroundPosition=layers.map(l=>l.position).join(',');
}
window.addEventListener('resize',updateGrid);
function view() {
  world.style.transform = 'translate('+dx+'px,'+dy+'px) scale('+zoom+')';
  updateGrid();
  $('#scale').value = Math.round(zoom*100)+'%';
}
function fit(items=nodes) {
  if(!items.length) return;
  const left = Math.min(...items.map(n=>n.x)), top = Math.min(...items.map(n=>n.y));
  const width = Math.max(...items.map(n=>n.x+widthOf(n)))-left;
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
let routePreview=null;
function previewDocumentRoute(node,card,open) {
  if(routePreview?.card===card) return;
  clearTimeout(routePreview?.timer);
  const depths=new Map();
  try {
    for(const turn of conversationPath(node,byId)) {
      let depth=0;
      for(const parent of turn.parents) depth=Math.max(depth,depths.get(parent)+1);
      depths.set(turn.id,depth);
    }
  } catch {
    // The document face also provides recovery for an invalid context.
    depths.set(node.id,0);
  }
  const depth=depths.get(node.id),reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const step=reduced||!depth?0:Math.min(160,540/depth);
  routePreview={card,depths,step,start:performance.now(),reduced};
  draw();
  routePreview.timer=setTimeout(()=>{
    routePreview=null;
    draw();
    if(card.isConnected && byId(node.id)===node) open();
  },reduced?160:depth*step+260);
}
function paintRouteWire(line,target) {
  const preview=routePreview;
  if(!preview?.depths.has(target)) return;
  line.classList.add('route-link');
  if(preview.reduced) return;
  const pulse=document.createElementNS(wires.namespaceURI,'path');
  pulse.setAttribute('d',line.getAttribute('d'));
  pulse.setAttribute('pathLength','1');
  pulse.classList.add('route-stream');
  const delay=(preview.depths.get(target)-1)*preview.step;
  pulse.style.animationDelay=(delay-(performance.now()-preview.start))+'ms';
  wires.append(pulse);
}
function updateTrace() {
  for(const card of cards.children) {
    card.classList.toggle('source',Boolean(traced?.parents.includes(Number(card.id.slice(1)))));
  }
  for(const card of document.querySelectorAll('.card[id]')) {
    card.classList.toggle('route-node',Boolean(routePreview?.depths.has(Number(card.id.slice(1)))));
  }
  for(const wire of wires.children) {
    wire.classList.toggle('incoming',traced!=null && wire.dataset.target===String(traced.id));
  }
}
const heights=new Map();
const widthOf=n=>n.width??nodeWidth;
const centerX=n=>n.x+widthOf(n)/2;
function bottom(n) {return n.y+(heights.get(n.id)??0);}
const sizeObserver=new ResizeObserver(entries=>{
  for(const {target} of entries) if(cards.contains(target)) heights.set(Number(target.id.slice(1)),target.offsetHeight);
  draw();
});
const frames=element('div','frames');
world.prepend(frames);
function drawFrames() {
  const groups=new Map();
  for(const n of nodes) if(n.frame) {
    if(!groups.has(n.frame)) groups.set(n.frame,[]);
    groups.get(n.frame).push(n);
  }
  frames.replaceChildren();
  for(const group of groups.values()) {
    const left=Math.min(...group.map(n=>n.x))-18,top=Math.min(...group.map(n=>n.y))-44;
    const right=Math.max(...group.map(n=>n.x+widthOf(n)))+18;
    const base=Math.max(...group.map(bottom))+18;
    const box=element('div','node-frame');
    Object.assign(box.style,{left:left+'px',top:top+'px',width:right-left+'px',height:base-top+'px'});
    const label=element('button','frame-name',group[0].frameName||'フレーム');
    label.onpointerdown=e=>{
      if(e.button!==0||gesture) return;
      e.stopPropagation();
      selected=new Set(group.map(n=>n.id));active=group[0].id;paintSelection();
      start(e,{kind:'move',origins:group.map(node=>({node,x:node.x,y:node.y}))});
    };
    box.append(label);frames.append(box);
  }
}
const nameFrame=element('dialog','finder');
const frameForm=element('form','');
const frameInput=element('input','');
frameInput.placeholder='フレーム名';frameInput.setAttribute('aria-label','フレーム名');
frameForm.append(frameInput);nameFrame.append(frameForm);document.body.append(nameFrame);
frameForm.onsubmit=e=>{
  e.preventDefault();
  const frame=Array.from(crypto.getRandomValues(new Uint32Array(4)),v=>v.toString(16).padStart(8,'0')).join('');
  for(const id of selected) Object.assign(byId(id),{frame,frameName:frameInput.value.trim()||'フレーム'});
  nameFrame.close();draw();save();
};
function groupSelection() {
  if(!selected.size) return;
  frameInput.value='';nameFrame.showModal();frameInput.focus();
}
function ungroupSelection() {
  for(const id of selected) {delete byId(id).frame;delete byId(id).frameName;}
  draw();save();
}
function draw() {
  drawFrames();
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
    if(gesture?.dragged&&gesture.original===n&&gesture.node.id===id) continue;
    const parent=byId(id);
    const line=curve(centerX(parent),bottom(parent),centerX(n),n.y,n.id);
    line.dataset.source=id;
    paintRouteWire(line,n.id);
    if(!n.output && !pending.has(n.id)) addDisconnect(line,n,id);
  }
  if(gesture?.kind==='wire'&&gesture.dragged) {
    const n=gesture.node;
    if(gesture.proposal?.position) {
      const {parents,position}=gesture.proposal;
      for(const parent of parents) curve(centerX(parent),bottom(parent),position.x+halfWidth,position.y).classList.add('proposed');
    } else if(gesture.reverse) curve(gesture.end.x,gesture.end.y,centerX(n),n.y);
    else curve(centerX(n),bottom(n),gesture.end.x,gesture.end.y);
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
  document:'M5 3h9l5 5v13H5z M14 3v6h5 M8 13h8 M8 17h6',
  prompt:'M3 4h18v12H9l-6 5z',
  answer:'M4 6h16M4 12h16M4 18h10',
  links:'M4 5h3c5 0 4 7 9 7h4M4 19h3c5 0 4-7 9-7',
  send:'M5 12h14m-6-6 6 6-6 6',
  expand:'M4 10V4h6m4 0h6v6M20 14v6h-6M10 20H4v-6',
  collapse:'M10 4v6H4m10-6v6h6m0 4h-6v6m-4 0v-6H4',
  fit:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6M8 8h8v8H8z',
  help:'M9 8a3 3 0 1 1 5 2c-2 1-2 2-2 4m0 3v.1',
  pickSources:'M9 4H4v5m0 6v5h5m6-16h5v5M9 12h8m-4-4v8',
  check:'M4 12l5 5L20 6',
  cancel:'M6 6l12 12M18 6L6 18',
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
  return mergedConversation(n.parents.map(byId),byId);
}
const flipped=new WeakSet(), refreshDocument=new WeakMap();
const designs=createDesignDocuments(byId,saveGeneration,n=>refreshDocument.get(n)?.());
function setArtifactLabel(button,n) {
  labelIcon(button,'document',n.artifact?.kind==='design'?'設計文書を開く':'設計文書を作成');
  button.classList.toggle('ready',n.artifact?.kind==='design');
}
const pending=new Set();
const enlarged=element('dialog','enlarged');
document.body.append(enlarged);
enlarged.addEventListener('close',()=>{
  const card=enlarged.querySelector('.card');
  if(!card) return;
  cards.append(card);
  if(mergePicker) {updateMergePicker();confirmMerge.focus({preventScroll:true});}
  const button=card.querySelector('.expand');
  setExpandLabel(button,false);
  if(!mergePicker) button.focus({preventScroll:true});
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
  if(n.output||pending.has(n.id)||byId(n.id)!==n) return;
  pending.add(n.id); render(n);draw();
  try {
    const response=await fetch('/generate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({instruction:n.instruction,context:context(n)})});
    const data=await response.json();
    if(!response.ok) throw Error(data.error);
    n.output=data.output; saveGeneration();
  } catch(error) { n.error=error instanceof TypeError || error instanceof SyntaxError?'サーバーに接続できませんでした。もう一度送信してください。':error.message; }
  finally { pending.delete(n.id); render(n);draw(); delete n.error; }
}
let mergePicker=null;
const mergeActions=element('div','merge-actions');
const mergeCount=element('span','');
const confirmMerge=element('button',''), cancelMerge=element('button','');
labelIcon(confirmMerge,'check','選んだ回答を引き継ぐ');
labelIcon(cancelMerge,'cancel','選択を取り消す');
mergeActions.append(icon('links'),mergeCount,confirmMerge,cancelMerge);
field.append(mergeActions);
mergeActions.hidden=true;

function updateMergePicker() {
  mergeActions.hidden=!mergePicker;
  if(mergePicker) mergeCount.textContent=String(mergePicker.sources.size);
  for(const card of cards.children) {
    const candidate=card.querySelector('.merge-candidate');
    for(const part of card.children) {
      if(part!==candidate) part.inert=Boolean(mergePicker);
    }
    if(!candidate) continue;
    const node=byId(Number(card.id.slice(1)));
    candidate.hidden=!mergePicker || node===mergePicker.origin;
    candidate.setAttribute('aria-pressed',String(Boolean(mergePicker?.sources.has(node))));
    card.classList.toggle('merge-origin',node===mergePicker?.origin);
  }
}
function finishMerge(confirm) {
  if(!mergePicker) return;
  const {origin,sources,box}=mergePicker;
  mergePicker=null;
  updateMergePicker();
  if(!confirm) {box.focus({preventScroll:true});return;}
  const parents=[...sources];
  if(parents.some(n=>byId(n.id)!==n)) return;
  const instruction=box.value.trim();
  box.value='';
  const child=branch(origin,parents.slice(1),instruction);
  if(instruction) generate(child);
}
confirmMerge.onclick=()=>finishMerge(true);
cancelMerge.onclick=()=>finishMerge(false);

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
    const child=branch(n,[],instruction);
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
  card.style.setProperty('--node-width',widthOf(n)+'px');
  card.classList.toggle('compact',Boolean(n.compact));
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
    enlarged.style.setProperty('--graph-zoom',zoom);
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
  const box=followUp(n);
  bottom.append(count,box);
  if(done) {
    const pick=element('button','merge-start');
    labelIcon(pick,'pickSources','ほかの回答を選んで引き継ぐ');
    pick.onclick=()=>{
      if(enlarged.open) enlarged.close();
      mergePicker={origin:n,sources:new Set([n]),box};
      updateMergePicker();
      confirmMerge.focus({preventScroll:true});
    };
    bottom.append(pick);
  }
  inside.append(bottom);
  card.append(bar);
  if(done) {
    const faces=element('div','node-faces');
    inside.classList.add('face-front');
    const back=element('div','inside face-back');
    const page=element('div','design-page');
    const actions=element('div','design-actions');
    const turn=element('button','artifact-button');
    const backToAnswer=element('button','','↶');
    backToAnswer.title='回答に戻る';backToAnswer.setAttribute('aria-label',backToAnswer.title);
    const retry=element('button','','再試行');
    const download=element('button','','↓');
    download.title='Markdown を保存';download.setAttribute('aria-label',download.title);
    const status=element('span','design-status');status.setAttribute('role','status');
    const sideLabel=element('span','design-label','設計文書');
    bar.insertBefore(sideLabel,expand);
    actions.append(status,retry,download,backToAnswer);
    back.append(page,actions);bottom.append(turn);faces.append(inside,back);card.append(faces);
    function refresh() {
      const showing=flipped.has(n),ready=n.artifact?.kind==='design',busy=designs.jobs.has(n);
      card.classList.toggle('flipped',showing);
      inside.inert=showing;back.inert=!showing;sideLabel.hidden=!showing;
      setArtifactLabel(turn,n);
      retry.hidden=ready||busy||!designs.errors.has(n);
      download.hidden=!ready;
      status.textContent=designs.errors.get(n)??(busy?'設計文書を作成中…':'');
      if(ready && displayedDocument!==n.artifact) {
        const old=page.querySelector('.response');
        if(old) previewSizes.unobserve(old);
        const article=renderAnswer(n.artifact.markdown);
        article.setAttribute('aria-label','設計文書');
        const preview=readingPreview(article,expand,'設計文書の続きを読む');
        page.replaceChildren(preview);displayedDocument=n.artifact;
      }
    }
    let displayedDocument;
    refreshDocument.set(n,refresh);
    turn.onclick=()=>previewDocumentRoute(n,card,()=>{
      const keepFocus=document.activeElement===turn;
      flipped.add(n);refresh();
      if(keepFocus) backToAnswer.focus({preventScroll:true});
      if(n.artifact?.kind!=='design'&&!designs.errors.has(n)) designs.generate(n);
    });
    backToAnswer.onclick=()=>{flipped.delete(n);refresh();turn.focus({preventScroll:true});};
    retry.onclick=()=>designs.generate(n);
    download.onclick=()=>downloadDesign(n);
    refresh();
  } else card.append(inside);
  if(!done || n.parents.length) {
    const socket=element('button','socket input'); socket.title='このノードが参照する回答'; socket.dataset.target=n.id;
    if(!done&&!busy) socket.onpointerdown=e=>{
      if(e.button!==0) return;
      if(n.parents.length) {
        start(e,{kind:'wire',node:byId(n.parents[0]),original:n,end:point(e)});
      } else start(e,{kind:'wire',node:n,end:point(e),reverse:true});
    };
    card.append(socket);
  }
  if(done) {
    const socket=element('button','socket output');socket.title='ドラッグしてこの回答を引き継ぐ';
    socket.onpointerdown=e=>{if(e.button===0) start(e,{kind:'wire',node:n,end:point(e)});};
    socket.onclick=e=>{if(e.detail===0) branch(n);};
    card.append(socket);
  }
  for(const side of ['left','right']) {
    const grip=element('div','size-grip '+side);
    grip.onpointerdown=e=>{
      if(e.button!==0||gesture) return;
      e.stopPropagation();
      selected=new Set([n.id]);active=n.id;paintSelection();
      start(e,{kind:'resize',node:n,side,initialWidth:widthOf(n)});
    };
    card.append(grip);
  }
  if(done) {
    const candidate=element('button','merge-candidate');
    candidate.hidden=true;
    labelIcon(candidate,'check','ノード '+n.id+' を参照元に選ぶ');
    candidate.onclick=()=>{
      if(!mergePicker) return;
      const {sources}=mergePicker;
      if(sources.has(n)) sources.delete(n);else sources.add(n);
      updateMergePicker();
    };
    card.append(candidate);
  }
  const old=document.getElementById(card.id);
  if(old) {
    old.querySelectorAll('.reading-preview>.copy').forEach(el=>previewSizes.unobserve(el));
    sizeObserver.unobserve(old);
    old.replaceWith(card);
  } else cards.append(card);
  if(cards.contains(card)) heights.set(n.id,card.offsetHeight);
  sizeObserver.observe(card);
  if(mergePicker) updateMergePicker();
  paintSelection();
}
function add(x,y,parents=[],instruction='') {
  const n={id:Math.max(0,...nodes.map(n=>n.id))+1,x,y,parents,instruction,output:''};
  nodes.push(n); save(); render(n);draw();
  document.querySelector('#n'+n.id+' textarea').focus({preventScroll:true});
  return n;
}
function branchPosition(...parents) {
  const y=Math.max(...parents.map(bottom))+80;
  let x=parents.reduce((sum,n)=>sum+centerX(n),0)/parents.length-halfWidth;
  const row=nodes.filter(o=>bottom(o)+24>y && o.y<y+250).sort((a,b)=>a.x-b.x);
  for(const other of row) if(x+nodeWidth+24>other.x && x<other.x+widthOf(other)+24) x=other.x+widthOf(other)+columnGap;
  return {x,y};
}
function regenerateSibling(n) {
  if(!n?.output) return;
  let x=n.x+widthOf(n)+columnGap;
  const row=nodes.filter(other=>bottom(other)>n.y && other.y<bottom(n)).sort((a,b)=>a.x-b.x);
  for(const other of row) if(x<other.x+widthOf(other)+columnGap && x+nodeWidth>other.x) x=other.x+widthOf(other)+columnGap;
  const sibling=add(x,n.y,[...n.parents],n.instruction);
  reveal(sibling);
  generate(sibling);
}
function branch(n,others=[],instruction='') {
  const parents=[n,...others];
  const {x,y}=branchPosition(...parents);
  const child=add(x,y,parents.map(parent=>parent.id),instruction);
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
function applyOrigins(g) {
  for(const {node,x,y} of g.origins) place(node,x,y);
  draw();
}
function place(node,x,y) {
  node.x=x;node.y=y;
  const el=document.getElementById('n'+node.id);
  el.style.left=x+'px';el.style.top=y+'px';
}
const axisGuide=element('div','axis-guide');
axisGuide.hidden=true;
field.append(axisGuide);
const feedback=element('output','tool-feedback');
feedback.hidden=true;field.append(feedback);
function beginTransform(mode) {
  if(!selected.size) return;
  const origins=[...selected].map(id=>{
    const node=byId(id);
    return {node,x:node.x,y:node.y,height:heights.get(id)};
  });
  const pivot={x:0,y:0};
  for(const o of origins) {
    pivot.x+=(o.x+widthOf(o.node)/2)/origins.length;pivot.y+=(o.y+o.height/2)/origins.length;
  }
  gesture={kind:'transform',mode,origins,pivot,start:cursor??pivot,axis:null};
  field.classList.add('transforming');feedback.hidden=false;feedback.value=mode;
}
function updateTransform() {
  const {mode,origins,start,pivot,axis}=gesture;
  const pointer=cursor??start;
  const precision=gesture.precise ? 0.1 : 1;
  const end={x:start.x+(pointer.x-start.x)*precision,y:start.y+(pointer.y-start.y)*precision};
  const value=gesture.number?.length?Number(gesture.number):NaN;
  const numeric=Number.isFinite(value);
  const angle=numeric?value*Math.PI/180:Math.atan2(end.y-pivot.y,end.x-pivot.x)-Math.atan2(start.y-pivot.y,start.x-pivot.x);
  const factor=numeric?value:Math.hypot(end.x-pivot.x,end.y-pivot.y)/Math.max(1,Math.hypot(start.x-pivot.x,start.y-pivot.y));
  for(const o of origins) {
    let x=o.x+widthOf(o.node)/2-pivot.x,y=o.y+o.height/2-pivot.y;
    if(mode==='G') {
      const delta=v=>snapping!==Boolean(gesture.ctrl)?Math.round(v/20)*20:v;
      if(numeric) {
        if(axis==='Y') y-=value;else x+=value;
      } else {
        x+=axis==='Y'?0:delta(end.x-start.x);y+=axis==='X'?0:delta(end.y-start.y);
      }
    }
    if(mode==='S') {if(axis!=='Y') x*=factor;if(axis!=='X') y*=factor;}
    if(mode==='R') [x,y]=[x*Math.cos(angle)-y*Math.sin(angle),x*Math.sin(angle)+y*Math.cos(angle)];
    place(o.node,pivot.x+x-widthOf(o.node)/2,pivot.y+y-o.height/2);
  }
  feedback.value=mode+(axis?' · '+axis:'')+(gesture.number?'　'+gesture.number:'');
  axisGuide.hidden=!axis;
  axisGuide.dataset.axis=axis??'';
  axisGuide.style.left=axis==='Y'?(dx+pivot.x*zoom)+'px':'0';
  axisGuide.style.top=axis==='X'?(dy+pivot.y*zoom)+'px':'0';
  draw();
}
function clearTransform() {feedback.hidden=true;axisGuide.hidden=true;field.classList.remove('transforming');}
function finishTransform() {gesture=null;clearTransform();save();}
function transformKey(e) {
  const k=e.key.toUpperCase();
  if(k==='ENTER'||k===' ') finishTransform();
  else if(/^[-.0-9]$/.test(k)||k==='BACKSPACE') {
    const number=gesture.number??'';
    const next=k==='BACKSPACE'?number.slice(0,-1):number+k;
    if(/^-?\d*\.?\d*$/.test(next)) gesture.number=next;
    updateTransform();
  }
  else if(['X','Y','C'].includes(k)&&gesture.mode!=='R') {
    gesture.axis=(k==='C'||gesture.axis===k)?null:k;updateTransform();
  }
  e.preventDefault();
}
const stroke=document.createElementNS(wires.namespaceURI,'polyline');
stroke.setAttribute('class','cut-stroke');
function crosses(a,b,c,d) {
  const side=(p,q,r)=>(q.x-p.x)*(r.y-p.y)-(q.y-p.y)*(r.x-p.x);
  if(Math.max(a.x,b.x)<Math.min(c.x,d.x)||Math.min(a.x,b.x)>Math.max(c.x,d.x)||
     Math.max(a.y,b.y)<Math.min(c.y,d.y)||Math.min(a.y,b.y)>Math.max(c.y,d.y)) return false;
  return side(a,b,c)*side(a,b,d)<=0 && side(c,d,a)*side(c,d,b)<=0;
}
function cutStep(g,end) {
  const start=g.points.at(-1);
  if(start.x===end.x&&start.y===end.y) return;
  g.points.push(end);
  for(const path of wires.querySelectorAll(':scope > path[data-source]')) {
    const target=byId(Number(path.dataset.target));
    if(target.output||pending.has(target.id)) continue;
    const length=path.getTotalLength(),steps=Math.max(1,Math.min(256,Math.ceil(length*zoom/6)));
    let a=path.getPointAtLength(0);
    for(let i=1;i<=steps;i++) {
      const b=path.getPointAtLength(length*i/steps);
      if(crosses(start,end,a,b)) {g.hits.add(path.dataset.source+'-'+target.id);path.classList.add('to-cut');break;}
      a=b;
    }
  }
  stroke.setAttribute('points',g.points.map(p=>p.x+','+p.y).join(' '));wires.append(stroke);
}
const finder=element('dialog','finder');
const query=element('input','');
query.type='search';query.placeholder='指示・回答を検索';query.setAttribute('aria-label',query.placeholder);
const results=element('div','find-results');
finder.append(query,results);document.body.append(finder);
let commandSearch=false;
const commands=[
  ['ノードを追加','Shift+A',()=>editorKey({code:'KeyA',shiftKey:true})],
  ['指示・回答を検索','Ctrl+F',()=>openFinder()],
  ['全体を表示','Home',()=>fit()],
  ['選択範囲を表示','Num .',()=>fit(nodes.filter(n=>selected.has(n.id)))],
  ['移動','G',()=>beginTransform('G')],['回転','R',()=>beginTransform('R')],['拡縮','S',()=>beginTransform('S')],
  ['同じ条件で別の回答を生成','',()=>regenerateSibling(byId(active))],
  ['複製','Shift+D',()=>duplicateSelection()],['縮小表示を切り替える','H',()=>editorKey({code:'KeyH'})],
  ['フレームにまとめる','F',groupSelection],['フレームから外す','Alt+P',ungroupSelection],
  ['削除','Delete',deleteSelection],['元に戻す','Ctrl+Z',()=>restore(undo,redo)],['やり直す','Ctrl+Shift+Z',()=>restore(redo,undo)]
];
function findNodes() {
  results.replaceChildren();
  const term=query.value.trim().toLocaleLowerCase();
  if(commandSearch) {
    for(const [label,shortcut,run] of commands) {
      if(label==='同じ条件で別の回答を生成'&&!byId(active)?.output) continue;
      if(!(label+' '+shortcut).toLocaleLowerCase().includes(term))continue;
      const item=element('button','command',label);
      item.append(element('kbd','',shortcut));
      item.onclick=()=>{finder.close();run();};
      results.append(item);
    }
    if(!results.childElementCount) results.append('一致する操作がありません');
    return;
  }
  for(const n of nodes.filter(n=>(n.instruction+' '+n.output).toLocaleLowerCase().includes(term))) {
    const button=element('button','','#'+n.id+'　'+(n.instruction||'下書き'));
    button.onclick=()=>{finder.close();selected=new Set([n.id]);active=n.id;paintSelection();reveal(n);};
    results.append(button);
  }
  if(!results.childElementCount)results.append('一致するノードがありません');
}
query.oninput=findNodes;
finder.onkeydown=e=>{
  if(e.isComposing)return;
  if(e.key==='Escape'){e.preventDefault();finder.close();return;}
  if(e.key==='Enter'&&e.target===query){e.preventDefault();results.querySelector('button')?.click();return;}
  if(e.key!=='ArrowUp'&&e.key!=='ArrowDown')return;
  const buttons=Array.from(results.children).filter(el=>el.tagName==='BUTTON');
  if(!buttons.length)return;
  const i=buttons.indexOf(document.activeElement);
  buttons[(i+(e.key==='ArrowDown'?1:-1)+buttons.length)%buttons.length].focus();
  e.preventDefault();
};
function openFinder(commandsOnly=false,anchor=null) {
  commandSearch=commandsOnly;
  query.placeholder=commandsOnly?'操作を検索':'指示・回答を検索';query.setAttribute('aria-label',query.placeholder);
  query.value='';findNodes();finder.showModal();
  finder.style.margin=anchor?'0':'';
  finder.style.left=anchor?Math.max(4,Math.min(anchor.clientX,innerWidth-finder.offsetWidth-4))+'px':'';
  finder.style.top=anchor?Math.max(4,Math.min(anchor.clientY,innerHeight-finder.offsetHeight-4))+'px':'';
  query.focus();
}
function cloneNodes(source,keepInputs,offset={x:0,y:0},commit=true) {
  const ids=new Map();
  let next=Math.max(0,...nodes.map(n=>n.id));
  for(const n of source) ids.set(n.id,++next);
  for(const n of source) {
    const parents=n.parents.filter(id=>ids.has(id)||(keepInputs||n.output)&&byId(id)?.output);
    const copy={id:ids.get(n.id),instruction:n.instruction,output:n.output,
      ...(n.artifact?.kind==='design'?{artifact:{...n.artifact}}:{}),
      x:n.x+offset.x,y:n.y+offset.y,compact:Boolean(n.compact),width:Number.isFinite(n.width)?Math.min(1200,Math.max(220,n.width)):nodeWidth,parents:parents.map(id=>ids.get(id)??id)};
    nodes.push(copy);render(copy);
  }
  selected=new Set(ids.values());active=[...selected].at(-1);paintSelection();draw();if(commit) save();
}
function duplicateSelection(keepInputs=false) {
  if(!selected.size||pending.size) return;
  cloneNodes(nodes.filter(n=>selected.has(n.id)),keepInputs,{x:0,y:0},false);
  beginTransform('G');gesture.duplicate=true;
}
const clipboardType='application/x-graphait-selection';
function editingText(target) {
  return enlarged.open||finder.open||target.closest('input,textarea,[contenteditable=true]')||!window.getSelection().isCollapsed;
}
document.addEventListener('copy',e=>{
  if(gesture||editingText(e.target)||!selected.size) return;
  const data=nodes.filter(n=>selected.has(n.id));
  e.clipboardData.setData(clipboardType,JSON.stringify({graph:key,nodes:data}));
  e.clipboardData.setData('text/plain',data.map(n=>[n.instruction,n.output].join('\n\n')).join('\n\n'));
  e.preventDefault();
});
document.addEventListener('paste',e=>{
  if(gesture||editingText(e.target)||pending.size) return;
  const raw=e.clipboardData.getData(clipboardType);
  if(!raw) return;
  let data;
  try {data=JSON.parse(raw);} catch {return;}
  const source=data?.nodes;
  if(!Array.isArray(source)||!source.length||!source.every(n=>n&&Number.isSafeInteger(n.id)&&
    Number.isFinite(n.x)&&Number.isFinite(n.y)&&typeof n.instruction==='string'&&typeof n.output==='string'&&
    Array.isArray(n.parents)&&n.parents.every(Number.isSafeInteger))) return;
  if(new Set(source.map(n=>n.id)).size!==source.length) return;
  const copiedIds=new Set(source.map(n=>n.id));
  if(source.some(n=>n.output && n.parents.some(id=>!copiedIds.has(id) && !(data.graph===key && byId(id)?.output)))) return;
  // External IDs are meaningful only in their source graph.
  if(data.graph!==key) {
    const ids=new Set(source.map(n=>n.id));
    for(const n of source)n.parents=n.parents.filter(id=>ids.has(id));
  }
  const pos=cursor??{x:(field.clientWidth/2-dx)/zoom,y:(field.clientHeight/2-dy)/zoom};
  cloneNodes(source,data.graph===key,{x:pos.x-halfWidth-Math.min(...source.map(n=>n.x)),y:pos.y-Math.min(...source.map(n=>n.y))});
  e.preventDefault();
});
function deleteSelection() {
  if(pending.size||!selected.size) return;
  // Keep every source used by an answer that is staying on the graph.
  const keep=new Set(nodes.filter(n=>!selected.has(n.id)).map(n=>n.id));
  const queue=nodes.filter(n=>keep.has(n.id)&&n.output);
  while(queue.length) for(const id of queue.pop().parents) {
    if(!keep.has(id)) {keep.add(id);queue.push(byId(id));}
  }
  for(const n of nodes) if(!keep.has(n.id)) removeCard(n.id);
  nodes=nodes.filter(n=>keep.has(n.id));
  for(const n of nodes) if(n.parents.some(id=>!keep.has(id))) {
    n.parents=n.parents.filter(id=>keep.has(id));render(n);
  }
  selected.clear();active=null;traced=null;paintSelection();draw();save();
}
let armed=null,snapping=false,radius=36;
const brush=element('div','circle-brush');brush.hidden=true;field.append(brush);
function brushAt(p) {
  brush.hidden=false;
  Object.assign(brush.style,{width:radius*2+'px',height:radius*2+'px',left:(dx+p.x*zoom-radius)+'px',top:(dy+p.y*zoom-radius)+'px'});
}
function paintCircle(p,subtract) {
  for(const n of nodes) {
    const x=Math.max(n.x,Math.min(p.x,n.x+widthOf(n))),y=Math.max(n.y,Math.min(p.y,bottom(n)));
    if(Math.hypot(p.x-x,p.y-y)*zoom<=radius) {
      if(subtract) selected.delete(n.id);else selected.add(n.id);
    }
  }
  paintSelection();
}
function lassoSelection(g) {
  for(const n of nodes) {
    const x=centerX(n),y=(n.y+bottom(n))/2;
    let inside=false;
    for(let i=0,j=g.points.length-1;i<g.points.length;j=i++) {
      const a=g.points[i],b=g.points[j];
      if((a.y>y)!==(b.y>y)&&x<(b.x-a.x)*(y-a.y)/(b.y-a.y)+a.x) inside=!inside;
    }
    if(inside) {if(g.subtract) selected.delete(n.id);else selected.add(n.id);}
  }
  paintSelection();stroke.remove();
}
function armBox(tool) {armed=tool;brush.hidden=true;if(tool==='circle'&&cursor)brushAt(cursor);field.classList.toggle('armed',Boolean(tool));}
function editorKey(e) {
  if(e.altKey&&e.code==='KeyP') {ungroupSelection();return true;}
  if(e.altKey||finder.open) return false;
  if(e.code==='KeyF') {groupSelection();return true;}
  if(e.code==='F3') {openFinder(true);return true;}
  if(e.code==='KeyJ') {
    const inputs=nodes.filter(n=>selected.has(n.id)&&n.output);
    if(!inputs.length) return true;
    for(const n of nodes) if(selected.has(n.id)&&!n.output&&!pending.has(n.id)) {
      const ids=inputs.map(i=>i.id);
      n.parents=e.shiftKey?ids:[...new Set([...n.parents,...ids])];render(n);
    }
    save();draw();
  } else if(e.code==='KeyA'&&e.shiftKey) {
    const pos=cursor??{x:(field.clientWidth/2-dx)/zoom,y:(field.clientHeight/2-dy)/zoom};
    reveal(add(pos.x-halfWidth,pos.y));
  } else if(e.code==='Tab'&&e.shiftKey) snapping=!snapping;
  else if(e.code==='KeyC') armBox('circle');
  else if(e.code==='KeyB') armBox(e.shiftKey?'zoomBox':'box');
  else if(e.code==='Escape'&&armed) armBox(null);
  else if(e.code==='KeyL') {
    const initial=new Set(selected);
    for(const n of nodes) {
      if(e.shiftKey&&n.parents.some(id=>initial.has(id))) selected.add(n.id);
      if(!e.shiftKey&&initial.has(n.id)) for(const id of n.parents) selected.add(id);
    }
    paintSelection();
  } else if(e.code==='KeyH'&&!e.shiftKey) {
    const compact=[...selected].some(id=>!byId(id).compact);
    for(const id of selected) {const n=byId(id);n.compact=compact;render(n);}
    draw();save();
  } else if(e.code==='KeyD'&&e.shiftKey) duplicateSelection();
  else if(e.code==='Delete'||e.code==='KeyX') deleteSelection();
  else if(!e.shiftKey&&['KeyG','KeyR','KeyS'].includes(e.code)) beginTransform(e.code.slice(-1));
  else if(['NumpadAdd','NumpadSubtract'].includes(e.code)) scaleAt(e.code==='NumpadAdd'?1.2:1/1.2,field.clientWidth/2,field.clientHeight/2);
  else return false;
  return true;
}
let glideFrame=0;
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
function stopGlide() {
  cancelAnimationFrame(glideFrame);
  glideFrame=0;
}
function recordPan(samples,e) {
  samples.push({x:e.clientX,y:e.clientY,t:e.timeStamp});
  while(samples.length>1&&samples[0].t<e.timeStamp-100) samples.shift();
}
function releasePan(g,e) {
  if(!g.dragged||reducedMotion.matches) return;
  recordPan(g.samples,e);
  const first=g.samples[0],last=g.samples.at(-1),elapsed=last.t-first.t;
  if(elapsed<8) return;
  const vx=(last.x-first.x)/elapsed,vy=(last.y-first.y)/elapsed;
  const speed=Math.hypot(vx,vy);
  if(speed<0.12) return;
  const decay=220,scale=Math.min(1,3/speed);
  const x=dx,y=dy,start=performance.now();
  function glide(now) {
    const remaining=Math.exp(-(now-start)/decay);
    const travel=scale*decay*(1-remaining);
    dx=x+vx*travel;dy=y+vy*travel;view();
    glideFrame=remaining*speed*scale>0.018?requestAnimationFrame(glide):0;
  }
  glideFrame=requestAnimationFrame(glide);
}
for(const event of ['pointerdown','wheel','keydown']) {
  document.addEventListener(event,stopGlide,{capture:true,passive:true});
}
window.addEventListener('blur',stopGlide);
document.addEventListener('visibilitychange',stopGlide);
reducedMotion.addEventListener('change',stopGlide);
function start(e,action) {
  if(gesture) return;
  e.preventDefault();field.setPointerCapture(e.pointerId);
  if(action.kind==='wire') {
    trace(null);
    for(const n of nodes) if(action.reverse?n.output:canConnect(n,action.node)||canMerge(n,action.node)) document.getElementById('n'+n.id).classList.add('available');
  }
  if(action.kind==='pan'&&e.pointerType==='touch') {action.samples=[];recordPan(action.samples,e);}
  gesture={...action,id:e.pointerId,sx:e.clientX,sy:e.clientY,ox:action.node?.x??dx,oy:action.node?.y??dy};
}
// Capture navigation before a socket, editor, or node handles the press.
field.addEventListener('pointerdown',e=>{
  if(mergePicker && e.button===0 && e.target.closest('.card,.disconnect,.merge-actions')) {
    e.stopPropagation();return;
  }
  if(gesture?.kind==='transform') {
    e.preventDefault();e.stopPropagation();
    if(e.button===2) {suppressMenu=true;cancelGesture();}
    if(e.button===0) finishTransform();
    return;
  }
  cursor=point(e);
  if(!gesture&&armed==='circle') {
    e.stopPropagation();e.preventDefault();
    if(e.button===2) {suppressMenu=true;armBox(null);return;}
    start(e,{kind:'circle',previous:new Set(selected),subtract:e.button===1||e.shiftKey});
    paintCircle(cursor,gesture.subtract);return;
  }
  if(!gesture&&e.ctrlKey&&e.altKey&&e.button===0) {
    e.stopPropagation();start(e,{kind:'lasso',points:[cursor],subtract:e.shiftKey});return;
  }
  if(!gesture&&e.ctrlKey&&e.button===2) {
    e.stopPropagation();suppressMenu=true;
    start(e,{kind:'cut',points:[point(e)],hits:new Set()});return;
  }
  if(armed&&e.button===0) {
    e.stopPropagation();start(e,{kind:armed,previous:new Set(selected),extend:e.shiftKey,subtract:e.ctrlKey});armBox(null);return;
  }
  if(e.button!==1) return;
  e.stopPropagation();
  start(e,{kind:e.ctrlKey?'zoomDrag':'pan',initialZoom:zoom});
},true);
field.onpointerdown=e=>{
  if(gesture || e.button!==0) return;
  const touchReading=e.pointerType==='touch'&&e.target.closest('.response')&&!e.target.closest('a,button')&&window.getSelection().isCollapsed;
  if(!touchReading && e.target.closest('.card,.disconnect')) return;
  document.activeElement?.blur();
  start(e,e.pointerType==='touch'?{kind:'pan'}:{kind:'box',previous:new Set(selected),extend:e.shiftKey,subtract:e.ctrlKey});
};
function boxSelect(g,e) {
  const left=Math.min(g.sx,e.clientX),top=Math.min(g.sy,e.clientY);
  const right=Math.max(g.sx,e.clientX),bottom=Math.max(g.sy,e.clientY);
  marquee.hidden=false;
  Object.assign(marquee.style,{left:left+'px',top:top+'px',width:right-left+'px',height:bottom-top+'px'});
  if(g.kind==='zoomBox') return;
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
  if(g.original) return null;
  if(canMerge(node,g.node)) return {parents:[g.node,node],position:branchPosition(g.node,node),hover:node};
  if(node) return null;
  const {x,y}=point(e);
  return {parents:[g.node],position:{x:x-halfWidth,y}};
}
let cursor=null;
field.onpointermove=e=>{
  cursor=point(e);
  if(armed==='circle') brushAt(cursor);
  if(gesture?.kind==='transform') {gesture.ctrl=e.ctrlKey;gesture.precise=e.shiftKey;updateTransform();return;}
  if(!gesture || gesture.id!==e.pointerId) return;
  const g=gesture, vx=e.clientX-g.sx, vy=e.clientY-g.sy;
  if(Math.hypot(vx,vy)>=4) g.dragged=true;
  if(g.kind==='resize') {
    let width=g.initialWidth+(g.side==='right'?vx:-vx)/zoom;
    if(snapping!==e.ctrlKey) width=Math.round(width/20)*20;
    g.node.width=Math.max(220,Math.min(1200,width));
    const card=document.getElementById('n'+g.node.id);
    card.style.setProperty('--node-width',g.node.width+'px');
    place(g.node,g.side==='left'?g.ox+g.initialWidth-g.node.width:g.ox,g.node.y);
    draw();
  }
  if(g.kind==='circle') paintCircle(cursor,g.subtract);
  if(g.kind==='lasso'&&g.dragged) {
    g.points.push(cursor);stroke.setAttribute('points',g.points.map(p=>p.x+','+p.y).join(' '));wires.append(stroke);
  }
  if(g.kind==='cut'&&g.dragged) cutStep(g,point(e));
  if(['box','zoomBox'].includes(g.kind)&&g.dragged) boxSelect(g,e);
  if(g.kind==='wire'&&g.dragged) {
    if(g.original&&g.original.parents.length>1&&!g.picked) {
      // Pick the incoming curve nearest the pointer as it leaves a multi-input socket.
      let best=Infinity;
      for(const path of wires.querySelectorAll(':scope > path[data-target="'+g.original.id+'"]')) {
        const len=path.getTotalLength();
        for(let t=1;t>=0;t-=.025) {
          const p=path.getPointAtLength(t*len),d=Math.hypot(cursor.x-p.x,cursor.y-p.y);
          if(d<best) {best=d;g.node=byId(Number(path.dataset.source));}
        }
      }
      g.picked=true;
    }
    const proposal=wireProposal(g,e);
    g.proposal=proposal;
    g.end=point(e);
    cards.querySelector('.hovered')?.classList.remove('hovered');
    if(proposal?.hover) document.getElementById('n'+proposal.hover.id).classList.add('hovered');
    if(proposal?.draft) {
      const end=proposal.hover;
      g.end={x:centerX(end),y:g.reverse?bottom(end):end.y};
    }
    preview.hidden=!proposal?.position;
    if(proposal?.position) {
      preview.style.left=proposal.position.x+'px';
      preview.style.top=proposal.position.y+'px';
    }
    draw();
  }
  if(g.kind==='zoomDrag') {
    const r=field.getBoundingClientRect();scaleAt(g.initialZoom*Math.exp((vx-vy)*.007)/zoom,g.sx-r.left,g.sy-r.top);
  }
  if(g.kind==='pan') {dx=g.ox+vx;dy=g.oy+vy;if(g.samples) recordPan(g.samples,e);view();}
  if(g.kind==='move'&&g.dragged) {
    const snap=snapping!==e.ctrlKey;
    moveSelection(g,snap?Math.round(vx/zoom/20)*20:vx/zoom,snap?Math.round(vy/zoom/20)*20:vy/zoom);
  }
};
field.onpointerup=e=>{
  if(!gesture || gesture.id!==e.pointerId) return;
  const g=gesture;gesture=null;
  if(g.samples) releasePan(g,e);
  if(g.kind==='lasso') lassoSelection(g);
  if(g.kind==='cut') {
    cutStep(g,point(e));
    for(const n of nodes) {
      if(n.output||pending.has(n.id)) continue;
      const parents=n.parents.filter(id=>!g.hits.has(id+'-'+n.id));
      if(parents.length!==n.parents.length) {n.parents=parents;render(n);}
    }
    stroke.remove();
  }
  if(g.kind==='zoomBox') {
    marquee.hidden=true;
    if(g.dragged) {
      const end=point(e),start=point({clientX:g.sx,clientY:g.sy});
      zoom=Math.max(.2,Math.min(2,field.clientWidth/Math.max(1,Math.abs(start.x-end.x)),field.clientHeight/Math.max(1,Math.abs(start.y-end.y))));
      dx=field.clientWidth/2-(start.x+end.x)*zoom/2;dy=field.clientHeight/2-(start.y+end.y)*zoom/2;view();
    }
  }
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
    if(proposal?.draft && (!g.original||!g.original.output&&!pending.has(g.original.id))) {
      if(g.original) {g.original.parents=g.original.parents.filter(id=>id!==g.node.id);render(g.original);}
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
  if(g.kind==='transform') {applyOrigins(g);clearTransform();if(g.duplicate)save();}
  if(g.kind==='cut'||g.kind==='lasso') stroke.remove();
  if(g.kind==='circle') {selected=g.previous;paintSelection();armBox(null);}
  if(g.id!==undefined && field.hasPointerCapture(g.id)) field.releasePointerCapture(g.id);
  if(g.kind==='zoomDrag'){zoom=g.initialZoom;dx=g.ox;dy=g.oy;view();}
  if(g.kind==='resize') {g.node.width=g.initialWidth;g.node.x=g.ox;render(g.node);}
  if(g.kind==='move') moveSelection(g,0,0);
  if(g.kind==='box') {selected=g.previous;paintSelection();}
  marquee.hidden=true;clearDragFeedback();draw();
}
field.onpointercancel=cancelGesture;
field.onlostpointercapture=e=>{if(gesture?.id===e.pointerId)cancelGesture();};
window.addEventListener('blur',cancelGesture);
// A second mouse button during capture is reported as mousedown, not pointerdown.
let suppressMenu=false;
field.addEventListener('mousedown',e=>{
  if(e.button===2&&gesture&&gesture.kind!=='cut') {e.preventDefault();suppressMenu=true;cancelGesture();}
});
field.oncontextmenu=e=>{
  if(suppressMenu){e.preventDefault();suppressMenu=false;return;}
  if(gesture||e.target.closest('input,textarea,.response')) return;
  e.preventDefault();cursor=point(e);
  const n=dropNode(e.target);
  if(n){if(!selected.has(n.id)) selected=new Set([n.id]);active=n.id;paintSelection();}
  openFinder(true,e);
};
document.addEventListener('keydown',e=>{
  if(mergePicker) {
    if(e.key==='Escape') {e.preventDefault();finishMerge(false);}
    return;
  }
  if(armed==='circle'&&(e.key==='Enter'||e.key==='Escape')&&!gesture){e.preventDefault();armBox(null);return;}
  if(e.key==='Escape'&&gesture) {e.preventDefault();cancelGesture();return;}
  if(gesture?.kind==='transform') {
    gesture.ctrl=e.ctrlKey;gesture.precise=e.shiftKey;
    transformKey(e);return;
  }
  if(nameFrame.open||finder.open||enlarged.open||gesture||e.isComposing||e.target.closest('input,textarea,select,.response,[contenteditable=true]')) return;
  if(e.ctrlKey||e.metaKey) {
    if(e.code==='KeyZ') {e.preventDefault();if(e.shiftKey) restore(redo,undo);else restore(undo,redo);}
    if(e.code==='KeyD'&&e.shiftKey) {e.preventDefault();duplicateSelection(true);}
    if(e.code==='KeyI') {e.preventDefault();selected=new Set(nodes.filter(n=>!selected.has(n.id)).map(n=>n.id));paintSelection();}
    if(e.code==='KeyF') {e.preventDefault();openFinder();}
    return;
  }
  if(editorKey(e)) {e.preventDefault();return;}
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
const deviceMode=$('#navigation-device');
const savedDevice=localStorage.getItem('graphait.navigation');
deviceMode.value=['mouse','trackpad'].includes(savedDevice)?savedDevice:'auto';
let lastWheelTime=-Infinity, wheelDevice;
function navigationDevice(e) {
  if(deviceMode.value!=='auto') return deviceMode.value;
  // WheelEvent has no device ID. Keep the initial interpretation through inertia.
  if(e.timeStamp-lastWheelTime>220) {
    const notch=Math.abs(e.deltaY);
    const discrete=e.deltaMode!==0 || (!e.deltaX && (notch===100 || notch===120));
    wheelDevice=discrete?'mouse':'trackpad';
  }
  lastWheelTime=e.timeStamp;
  return wheelDevice;
}
deviceMode.onchange=()=>localStorage.setItem('graphait.navigation',deviceMode.value);
document.addEventListener('keyup',e=>{
  if(gesture?.kind==='transform'&&(e.key==='Control'||e.key==='Shift')){
    gesture.ctrl=e.ctrlKey;gesture.precise=e.shiftKey;updateTransform();
  }
});
field.addEventListener('wheel',e=>{
  if(gesture&&gesture.kind!=='circle') {e.preventDefault();return;}
  if(armed==='circle') {
    e.preventDefault();radius=Math.max(8,Math.min(180,radius*Math.exp(-e.deltaY*.002)));brushAt(point(e));return;
  }
  if(e.target.closest('textarea')&&!e.ctrlKey&&!e.shiftKey) return;
  e.preventDefault();const r=field.getBoundingClientRect();
  const unit=e.deltaMode===1?16:e.deltaMode===2?field.clientHeight:1;
  const device=navigationDevice(e);
  if(device==='trackpad'&&e.ctrlKey) {
    scaleAt(Math.exp(-e.deltaY*unit*.01),e.clientX-r.left,e.clientY-r.top);
  } else if(e.ctrlKey||e.shiftKey||device==='trackpad') {
    if(e.ctrlKey) dx-=(e.deltaY||e.deltaX)*unit;
    else if(e.shiftKey) dy-=(e.deltaY||e.deltaX)*unit;
    else {dx-=e.deltaX*unit;dy-=e.deltaY*unit;}
    view();
  } else if(e.deltaY) scaleAt(Math.exp(-e.deltaY*unit*.0015),e.clientX-r.left,e.clientY-r.top);
},{passive:false});
$('#fit').onclick=()=>fit();
$('#minus').onclick=()=>scaleAt(.8,field.clientWidth/2,field.clientHeight/2);
$('#plus').onclick=()=>scaleAt(1.25,field.clientWidth/2,field.clientHeight/2);
$('#add').onclick=()=>add((field.clientWidth/2-dx)/zoom-halfWidth,(field.clientHeight/2-dy)/zoom-90);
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
      n.x=(i-(row.length-1)/2)*(nodeWidth+columnGap);n.y=y;
      const card=document.getElementById('n'+n.id);
      card.style.left=n.x+'px';card.style.top=y+'px';
    });
    y+=Math.max(...row.map(n=>heights.get(n.id)))+80;
  }
  save();undo.length=0;
  if(!localStorage.getItem(key)) localStorage.setItem(key,saved);
}
draw();
if(historyGraph && nodes.length) {
  zoom=Math.min(1,(field.clientWidth-32)/widthOf(nodes[0]));
  dx=16;dy=16;view();reveal(nodes[0]);
} else fit();
