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
  dialog.innerHTML='<form method="dialog" class="bar"><strong></strong><button type="button" class="download-artifact" title="Markdown を保存" aria-label="Markdown を保存">↓</button><button aria-label="閉じる" title="閉じる">×</button></form><div class="inside"><div class="artifact-body"></div><form class="artifact-form"><label>作成する文書<input maxlength="1000" placeholder="例：決定事項をまとめた設計メモ"></label><button>作成</button></form><p role="status"></p></div>';
  document.body.append(dialog);
  const title=dialog.querySelector('strong'),body=dialog.querySelector('.artifact-body');
  const form=dialog.querySelector('.artifact-form'),input=form.querySelector('input'),run=form.querySelector('button');
  const status=dialog.querySelector('[role=status]');
  const jobs=new Map(), errors=new Map();
  const download=dialog.querySelector('.download-artifact');
  let node;

  download.onclick=()=>{
    const url=URL.createObjectURL(new Blob([node.artifact.markdown],{type:'text/markdown;charset=utf-8'}));
    const link=document.createElement('a');
    link.href=url;link.download='graphait-node-'+node.id+'.md';link.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  };
  function display() {
    download.hidden=!node.artifact;
    title.textContent='ノード '+node.id+' の成果物';
    dialog.setAttribute('aria-label',title.textContent);
    const busy=jobs.has(node);
    run.disabled=input.disabled=busy;
    run.textContent=busy?'作成中…':node.artifact?'作り直す':'作成';
    body.replaceChildren();
    if(node.artifact) {
      const article=renderAnswer(node.artifact.markdown);
      article.setAttribute('aria-label','成果物');
      body.append(article);
    }
    status.textContent=errors.get(node)??'';
  }
  form.onsubmit=async event=>{
    event.preventDefault();
    const target=node, brief=input.value.trim();
    if(jobs.has(target)) return;
    jobs.set(target,brief);errors.delete(target);display();
    try {
      const turns=conversationPath(target,lookup);
      const response=await fetch('/artifact',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({instruction:brief||'会話で決まった内容を、単独で読める文書にまとめる。',context:turns})});
      const data=await response.json();
      if(!response.ok||!data.output) throw Error(data.error||'文書を作成できませんでした。');
      if(lookup(target.id)===target) {
        const previous=target.artifact;
        target.artifact={brief,markdown:data.output};
        try {persist(target);} catch(error) {target.artifact=previous;throw error;}
      }
    } catch(error) {
      errors.set(target,error instanceof TypeError?'接続を確認して、もう一度お試しください。':error.message);
    } finally {
      jobs.delete(target);
      if(dialog.open&&target===node) display();
    }
  };
  return {
    get open(){return dialog.open;},
    show(target) {
      node=target;
      input.value=jobs.get(node)??node.artifact?.brief??'';
      display();dialog.showModal();dialog.scrollTop=0;
    }
  };
}
