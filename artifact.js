// Parent order resolves ties between independent branches. A shared ancestor appears once.
export function conversationPath(target, lookup) {
  return mergedConversation([target],lookup);
}

export function mergedConversation(sources, lookup) {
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
  for(const source of sources) visit(source);
  return turns;
}

export function generationContext(sources, lookup) {
  const history=mergedConversation(sources,lookup);
  // Every non-leaf in this merged history is an ancestor of a selected source.
  const ancestorIds=new Set(history.flatMap(turn=>turn.parents));
  const mentions=sources.filter(node=>ancestorIds.has(node.id)).map(node=>({
    mention:node.id,instruction:node.instruction,output:node.output
  }));
  return [...history,...mentions];
}

export function createDesignDocuments(lookup, persist, refresh) {
  const jobs=new WeakSet(), errors=new WeakMap();
  async function generate(node) {
    if(!node.output||node.artifact?.kind==='design'||jobs.has(node)) return;
    jobs.add(node);errors.delete(node);refresh(node);
    try {
      const response=await fetch('/artifact',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({context:conversationPath(node,lookup)})});
      const data=await response.json();
      if(!response.ok||!data.output) throw Error(data.error||'設計文書を作成できませんでした。');
      if(lookup(node.id)===node) {
        const previous=node.artifact;
        node.artifact={kind:'design',markdown:data.output};
        try {persist();} catch(error) {node.artifact=previous;throw error;}
      }
    } catch(error) {
      errors.set(node,error instanceof TypeError?'接続を確認して、もう一度お試しください。':error.message);
    } finally {
      jobs.delete(node);
      if(lookup(node.id)===node) refresh(node);
    }
  }
  return {generate,jobs,errors};
}

export function downloadDesign(node) {
  const url=URL.createObjectURL(new Blob([node.artifact.markdown],{type:'text/markdown;charset=utf-8'}));
  const link=document.createElement('a');
  link.href=url;link.download='graphait-node-'+node.id+'.md';link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
