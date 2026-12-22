import {useState} from 'react';
import {connected,documentRows,persist} from '../services/workspace.js';

export default function MyTargets({owner}){
  const key='placement.targets.v1.'+owner;
  const sync=connected(owner);
  const [items,set]=useState(()=>{
    try{
      const data=sync?documentRows(owner,'tasks','personal')??[]:JSON.parse(localStorage.getItem(key)||'[]');
      return data.map(value=>({done:value.startsWith('+'),text:value.slice(1)}));
    }catch{return [];}
  });
  const [text,type]=useState(''),[index,edit]=useState(-1);
  const [busy,lock]=useState(false),[error,warn]=useState('');
  function reset(){type('');edit(-1);}
  async function save(next){
    lock(true);warn('');
    try{
      const values=next.map(item=>(item.done?'+':'-')+item.text);
      if(sync)await persist(owner,'tasks','personal',values);
      else localStorage.setItem(key,JSON.stringify(values));
      set(next);if(index>=0)reset();else if(next.length>items.length)type('');
    }catch{warn('Target not saved. Reload to check for changes and retry.');}
    finally{lock(false);}
  }
  function submit(e){
    e.preventDefault();
    if(!text.trim())return;
    save(index<0?[...items,{text:text.trim(),done:false}]:items.map((item,i)=>index===i?{...item,text:text.trim()}:item));
  }
  return <section className="panel personal-targets">
    <h2>My Target</h2>
    <small>{items.filter(t=>t.done).length} of {items.length} completed{!sync&&' (saved in this browser only)'}</small>
    <form onSubmit={submit}>
      <input aria-label="Preparation target" placeholder="Solve five practice problems" value={text} disabled={busy} maxLength={120} onChange={e=>type(e.target.value)}/>
      <button disabled={busy||!text.trim()||(index<0&&items.length>=80)}>{index<0?'Add target':'Save target'}</button>
      {index>=0&&<button type="button" disabled={busy} onClick={reset}>Cancel</button>}
    </form>
    {error&&<p role="alert">{error}</p>}
    {items.map(({text,done},i)=><div key={i}>
      <label><input type="checkbox" checked={done} disabled={busy||index>=0} onChange={()=>save(items.map((t,j)=>i===j?{...t,done:!done}:t))}/>
        {done?<s>{text}</s>:text}</label>
      <button disabled={busy||index>=0} onClick={()=>{edit(i);type(text);}}>Edit</button>
      <button disabled={busy||index>=0} onClick={()=>window.confirm('Remove this target?')&&save(items.filter((_,j)=>i!==j))}>Remove</button>
    </div>)}
  </section>;
}
