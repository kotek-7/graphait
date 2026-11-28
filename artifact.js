import {renderAnswer} from './answer.js';

// Parent order resolves ties between independent branches. A shared ancestor appears once.
export function conversationPath(target, lookup) {
  const turns=[], visited=new Set(), visiting=new Set();
  function visit(node) {
    if(!node || !node.output) throw Error('参照先の回答が見つかりません。');
    if(visited.has(node.id)) return;
    if(visiting.has(node.id)) throw Error('接続が循環しています。');
    visiting.add(node.id);
    for(const id of node.parents) visit(lookup(id));
    visiting.delete(node.id);
    visited.add(node.id);
    turns.push({id:node.id,parents:[...node.parents],instruction:node.instruction,output:node.output});
  }
  visit(target);
  return turns;
}

export function createArtifactReader(lookup, persist) {
  const dialog=document.createElement('dialog');
  dialog.className='enlarged artifact-reader';
  dialog.innerHTML='<form method="dialog" class="bar"><strong></strong><button type="button" class="download-artifact" title="Markdown を保存" aria-label="Markdown を保存">↓</button><button aria-label="閉じる" title="閉じる">×</button></form><div class="inside"><div class="artifact-body"></div><form class="artifact-form"><button>設計文書を作成</button></form><p role="status"></p></div>';
  document.body.append(dialog);
  const title=dialog.querySelector('strong'),body=dialog.querySelector('.artifact-body');
  const form=dialog.querySelector('.artifact-form'),run=form.querySelector('button');
  const status=dialog.querySelector('[role=status]');
  const jobs=new Set(), errors=new Map();
  const download=dialog.querySelector('.download-artifact');
  let node;

  download.onclick=()=>{
    const url=URL.createObjectURL(new Blob([node.artifact.markdown],{type:'text/markdown;charset=utf-8'}));
    const link=document.createElement('a');
    link.href=url;link.download='graphait-node-'+node.id+'.md';link.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  };
  function display() {
    const hasDesign=node.artifact?.kind==='design';
    download.hidden=!hasDesign;
    title.textContent='ノード '+node.id+' の設計文書';
    dialog.setAttribute('aria-label',title.textContent);
    const busy=jobs.has(node);
    run.disabled=busy;
    run.textContent=busy?'作成中…':node.artifact?.kind==='design'?'設計文書を更新':'設計文書を作成';
    body.replaceChildren();
    if(hasDesign) {
      const article=renderAnswer(node.artifact.markdown);
      article.setAttribute('aria-label',title.textContent);
      body.append(article);
    }
    status.textContent=errors.get(node)??'';
  }
  async function generateDesign() {
    const target=node;
    if(jobs.has(target)) return;
    jobs.add(target);errors.delete(target);display();
    try {
      const turns=conversationPath(target,lookup);
      const response=await fetch('/artifact',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({context:turns})});
      const data=await response.json();
      if(!response.ok||!data.output) throw Error(data.error||'文書を作成できませんでした。');
      if(lookup(target.id)===target) {
        const previous=target.artifact;
        target.artifact={kind:'design',markdown:data.output};
        try {persist(target);} catch(error) {target.artifact=previous;throw error;}
      }
    } catch(error) {
      errors.set(target,error instanceof TypeError?'接続を確認して、もう一度お試しください。':error.message);
    } finally {
      jobs.delete(target);
      if(dialog.open&&target===node) display();
    }
  }
  form.onsubmit=event=>{event.preventDefault();generateDesign();};
  return {
    get open(){return dialog.open;},
    show(target) {
      node=target;
      display();dialog.showModal();dialog.scrollTop=0;
      if(node.artifact?.kind!=='design') generateDesign();
    }
  };
}
