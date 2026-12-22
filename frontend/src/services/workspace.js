import api from './apiClient.js';

let account=null;
let generation=0;
const key=(kind,scope)=>kind+'/'+scope;
export const connected=owner=>!!owner&&account?.owner===owner;
export function documentRows(owner,kind,scope='overall'){
  return connected(owner)?account.docs.get(key(kind,scope))?.payload:undefined;
}
export async function persist(owner,kind,scope,payload){
  if(!connected(owner))return;
  const current=account, id=key(kind,scope);
  const revision=current.docs.get(id)?.revision??null;
  const {data}=await api.put('/dashboard/workspace',{kind,scope,revision,payload});
  current.docs.set(id,{revision:data.revision,payload});
}
export async function hydrate(owner,initial){
  const request=++generation;
  account=null;
  if(!owner)return;
  try{
    // Retry only reads. A failed first load otherwise leaves this session browser-only.
    const {data}=initial!==undefined?{data:initial}:await api.get('/dashboard/workspace').catch(async error=>{
      if(![0,408,500,502,503,504].includes(error.status))throw error;
      await new Promise(resolve=>setTimeout(resolve,350));
      if(request!==generation)return {};
      return api.get('/dashboard/workspace');
    });
    if(request!==generation||!data?.docs)return;
    const storage='placeiq.practice.v1.'+owner;
    let rows=JSON.parse(localStorage.getItem(storage)||'[]');
    for(const {kind,payload:q,created_at} of data.latest){
      const old=rows.find(r=>r.skill===q.skill);
      if(old?.updated>Date.parse(created_at)&&!old?.archived)continue;
      rows=rows.filter(r=>r.skill!==q.skill);
      if(kind!=='removed')rows.push({skill:q.skill,score:Math.round(q.score*100/(q.total||10)),level:q.level,
        source:kind==='review'?(q.level==='interview'?'Gemini':'Self-review'):'Quiz',archived:true,updated:Date.parse(created_at)});
    }
    localStorage.setItem(storage,JSON.stringify(rows));
    account={owner,docs:new Map(data.docs.map(d=>[key(d.kind,d.scope),d]))};
  }catch{/* Browser-only operation when storage has not been provisioned. */}
}
