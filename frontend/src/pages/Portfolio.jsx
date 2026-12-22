import {proficiency,levelLabel,customKey,customSkills,update,scores} from '../services/practice.js';
import {useStudentId} from '../hooks/useAuth.jsx';
import { useEffect, useState, useRef } from 'react';

import {useNavigate} from 'react-router-dom';
import {connected} from '../services/workspace.js';
import {useDraft} from './useDraft.js';
import api from '../services/apiClient.js';

const sections = {
  skills: { skill_id: '', level: '', manual_score:null },
  internships: { company_name: '', role_title: '', duration_months: 1, description: '' },
  projects: { title: '', description: '', tech_stack: [], project_url: '' },
  achievements: { achievement_type: 'other', title: '', description: '', achieved_on: '' },
};
const choices = { level: ['beginner','intermediate','advanced'], achievement_type: ['hackathon','competition','award','other'] };
const label = key => ({skill_id:'Skill',level:'Proficiency level',tech_stack:'Technologies (comma separated)',project_url:'Project link',achieved_on:'Date',duration_months:'Duration in months'}[key]||key.replaceAll('_',' '));
async function all(path) {
  const rows = [];
  for (let page = 1; ; page++) {
    const {data, meta} = await api.get(path, {params:{page,page_size:100}});
    rows.push(...data);
    if (data.length < 100 || rows.length >= meta.total) return rows;
  }
}
function ManualLevel({skill,level,onChange}){
  const [editing,toggle]=useState(false);
  return <>
    <button className="secondary" type="button" aria-expanded={editing} aria-label={'Manual '+skill}
      onClick={()=>toggle(!editing)}>Manual entry</button>
    {editing&&<>
      <label>Proficiency level
        <select value={level} onChange={e=>onChange(e.target.value)}>
          <option value="" disabled>Choose proficiency</option>
          {choices.level.map(value=><option key={value} value={value}>{levelLabel(value)}</option>)}
        </select>
      </label>
      <button type="submit" disabled={!level}>Save proficiency</button>
    </>}
  </>;
}

export default function Portfolio({practice,onSaved,onListed,startQuiz,feedback,ratings}) {
  const navigate=useNavigate();
  const owner=useStudentId();
  const nameOf=row=>row.skill_id==='custom'?row.name?.trim():skills.find(s=>s.id===row.skill_id)?.name;
  const [savedSkills,setSaved]=useState([]);
  const [profile,setProfile] = useState(null);
  const {draft,setDraft,acceptDraft,dirty,reset,warning}=useDraft('portfolio');
  const [skills,setSkills] = useState([]);
  const [files,setFiles] = useState([]);
  const [busy,setBusy] = useState(false);
  const [status,setStatus] = useState('');
  function accept(data,saved=false) {
    setProfile(data);
    const fields = {};
    for (const key of Object.keys(sections)) fields[key] = data[key];
    fields.skills = fields.skills.map(({skill_id,level,manual_score}) => ({skill_id,level,manual_score:manual_score??null}));
    fields.skills.push(...customSkills(owner).map(({name,level})=>({skill_id:'custom',name,level})));
    setSaved(fields.skills);
    acceptDraft(fields,saved);
  }
  async function load(active) {
    const [record,taxonomy]=await Promise.all([api.get('/profile/me'),all('/skills')]);
    if(active()){accept(record.data);setSkills(taxonomy);}
  }
  useEffect(()=>{if(profile)onListed?.(savedSkills.map(nameOf));},[savedSkills,skills,profile,onListed]);
  const [fileError,setFileError]=useState('');
  useEffect(()=>{
    let active=true;
    queueMicrotask(()=>{
      if(!active)return;
      load(()=>active).catch(error=>{if(active)setStatus(error.message);});
      all('/certificates').then(rows=>{if(active)setFiles(rows);}).catch(()=>{if(active)setFileError('Certificates could not load.');});
    });
    return ()=>{active=false;};
  }, []);
  async function run(action,message) {
    setBusy(true);
    try {
      await action();
      setStatus(message);
    } catch(error) { setStatus(error.status===404?'This server is outdated. Restart the updated backend to save your changes. Your draft is still here.':error.message); } finally { setBusy(false); }
  }
  function edit(key,value) { setStatus(''); setDraft({...draft,[key]:value}); }
  function changeRow(group,index,key,value) {
    edit(group,draft[group].map((item,i) => i === index ? (key==='skill_id'?{...sections.skills,skill_id:value}:
      key==='name'&&group==='skills'?{...sections.skills,skill_id:'custom',name:value}:
      key==='level'?{...item,level:value,manual_score:null,manualEdit:true}:{...item,[key]:value}) : item));
  }
  async function refreshCertificates() {
    setFiles(await all('/certificates'));setFileError('');
  }
  const handled=useRef(null);
  const canonical=n=>n?.trim().toLowerCase().replace(/\s+/g,' ').replace(/^communication skills$/,'communication').replace(/^aptitude$/,'quantitative aptitude');
  const ratingFor=name=>ratings.find(r=>canonical(r.skill)===canonical(name)&&r.source!=='Self-declared');
  // Save a newly assessed skill only once a real result exists. Preserve the
  // student's previous declaration as a fallback when retaking a saved skill.
  useEffect(()=>{
    if(!draft||!feedback?.result||handled.current===feedback)return;
    handled.current=feedback;
    const index=draft.skills.findIndex(r=>canonical(nameOf(r))===canonical(feedback.skill));
    if(index<0||savedSkills.some(r=>canonical(nameOf(r))===canonical(feedback.skill)))return;
    const next={...draft,skills:draft.skills.map((row,i)=>i===index?
      {...row,level:proficiency(feedback.result.score),manual_score:null}:row)};
    setDraft(next);
    const onlyAddition=JSON.stringify(next.skills.filter((_,i)=>i!==index))===JSON.stringify(savedSkills)&&
      ['projects','internships','achievements'].every(k=>JSON.stringify(next[k])===JSON.stringify(profile[k]));
    if(onlyAddition&&!warning)submitPortfolio(next,{graded:true});
    else setStatus('Assessment complete. Save Profile to keep your changes.');
  },[feedback,draft]);

  function submit(e){
    e.preventDefault();
    const button=e.nativeEvent.submitter;
    return submitPortfolio(draft,{view:button?.value==='view',quizIndex:button?.dataset?.quiz});
  }
  async function submitPortfolio(draft,{view,quizIndex,graded}){
    if(!dirty&&!graded&&quizIndex===undefined){if(view)navigate('/overall-readiness');else setStatus('Profile saved.');return;}
    const names=draft.skills.map(nameOf);
    draft={...draft,skills:draft.skills.map(s=>{
      const rating=ratingFor(nameOf(s));
      return !s.level&&rating?{...s,level:proficiency(rating.score)}:s;
    })};
    const custom=draft.skills.filter(r=>r.skill_id==='custom').map(r=>({name:nameOf(r),level:r.level}));
    if(custom.some(r=>!/^[a-zA-Z0-9][a-zA-Z0-9 +#./&()_-]*$/.test(r.name)))return setStatus('Use a short skill name starting with a letter or number.');
    if(names.some(n=>!n)||new Set(names.map(canonical)).size!==names.length)
      return setStatus('Choose a different name for each skill.');
    if(custom.some(r=>skills.some(s=>canonical(s.name)===canonical(r.name))))
      return setStatus('This skill is already in the list. Select it from the dropdown.');
    if(new Set([...names,...scores(owner).map(r=>r.skill)]).size>60)
      return setStatus('You can use up to 60 skills.');
    if(quizIndex!==undefined)return startQuiz(names[quizIndex]);
    if(draft.skills.some(s=>!s.level))return setStatus('Choose Manual entry or Take Assessment for each new skill.');
    const body={...draft,skills:draft.skills.filter(r=>r.skill_id!=='custom').map(({skill_id,level,manual_score})=>({skill_id,level,manual_score:manual_score??null})),projects:draft.projects.map(p=>({...p,tech_stack:p.tech_stack.map(v=>v.trim()).filter(Boolean)}))};
    if(body.skills.length>30)return setStatus('Select up to 30 catalog skills.');
    await run(async()=>{
      const removed=savedSkills.map(nameOf).filter(n=>n&&!names.includes(n));
      const localOnly=Object.keys(sections).every(k=>{
        const previous=k==='skills'?savedSkills.filter(r=>r.skill_id!=='custom'):profile[k];
        return JSON.stringify(body[k])===JSON.stringify(previous);
      });
      const data=localOnly?profile:(await api.put('/profile/portfolio',body)).data;
      if(custom.length||customSkills(owner).length)localStorage.setItem(customKey(owner),JSON.stringify(custom));
      for(const skill of removed){
        const rating=scores(owner).find(r=>r.skill===skill);
        if(!rating||['aptitude','self-review','interview'].includes(rating.level))continue;
        if(connected(owner))await api.post('/assessments/remove',{skill,id:crypto.randomUUID()});
        update(owner,skill,null);
      }
      for(const row of draft.skills){
        const name=nameOf(row);
        if(row.manualEdit&&ratingFor(name)?.source==='Manual')update(owner,name,null);
      }
      accept(data,true);onSaved(graded);
      if(view)navigate('/overall-readiness');
    },'Profile saved.');
  }
  return <section className="portfolio">
    <p role="status">{status || (!profile && 'Loading skills...')}</p>
    {warning&&<p role="alert">{warning}</p>}
    {profile && draft && <>
      <form id="portfolio-form" onSubmit={submit}>
        <button type="submit" hidden disabled={busy}>Save changes</button>
        {Object.entries(sections).map(([group,template])=><fieldset className={group==='skills'?'skill-cards':undefined} key={group} disabled={busy}><legend>{group[0].toUpperCase()+group.slice(1)}</legend>
          {draft[group].map((row,index)=><div className="entry" key={index}>{Object.keys(template).filter(key=>key!=='manual_score'&&key!=='level').map(key=><label key={key}>{label(key)} {
            key==='skill_id' ? <select required value={row[key]} onChange={e=>changeRow(group,index,key,e.target.value)}><option value="">Choose skill</option>{skills.map(s=><option key={s.id} value={s.id} disabled={draft.skills.some((item,i)=>i!==index&&item.skill_id===s.id)}>{s.name}</option>)}<option value="custom">Others</option></select> :
            choices[key] ? <select value={row[key]} onChange={e=>changeRow(group,index,key,e.target.value)}>{choices[key].map(v=><option key={v}>{v}</option>)}</select> :
            <input required={['title','company_name','role_title','duration_months'].includes(key)} min={key==='duration_months'?1:undefined} type={key==='achieved_on'?'date':key==='duration_months'?'number':'text'} value={Array.isArray(row[key])?row[key].join(','):row[key]??''}
            onChange={e=>changeRow(group,index,key,key==='duration_months'?Number(e.target.value):key==='tech_stack'?e.target.value.split(','):e.target.value||null)}/>}</label>)}
            {group==='skills'&&row.skill_id&&<>
              {row.skill_id==='custom'&&<label>Skill name<input required maxLength={80} value={row.name??''} placeholder="Type your skill" onChange={e=>changeRow(group,index,'name',e.target.value)}/></label>}
              {nameOf(row)&&<>
                {(!ratingFor(nameOf(row))||ratingFor(nameOf(row)).source==='Manual')&&
                  <ManualLevel key={nameOf(row)} skill={nameOf(row)} level={row.level}
                    onChange={value=>changeRow(group,index,'level',value)}/>}
                {practice(nameOf(row),row,index)}
              </>}
            </>}
            <button className="secondary" type="button" onClick={()=>edit(group,draft[group].filter((_,i)=>i!==index))}>Remove entry</button></div>)}
          <button type="button" onClick={()=>edit(group,[...draft[group],{...template, ...(group==='projects'?{project_url:null}:{}), ...(group==='achievements'?{achieved_on:null}:{})}])}>Add {group==='internships'?'internship':group.slice(0,-1)}</button>
        </fieldset>)}
      </form>
      <h2>Certificates</h2>
      {profile.offlineDemo?<p>Uploads are disabled in the offline demo.</p>:<form onSubmit={e=>{e.preventDefault();const form=e.currentTarget;const body=new FormData(form);run(async()=>{
        await api.post('/certificates',body);form.reset();await refreshCertificates();onSaved();
      },'Certificate uploaded');}}><fieldset disabled={busy}><legend>Upload certificate</legend>
        <label>Title <input name="title" required maxLength={200}/></label>
        <label>Type <select name="certificate_type">{['course','internship','workshop','hackathon','other'].map(v=><option key={v}>{v}</option>)}</select></label>
        <label>PDF, JPEG or PNG (up to 5 MB) <input name="file" required type="file" accept="application/pdf,image/jpeg,image/png"/></label>
        <button>Upload</button></fieldset></form>}
      {fileError?<p role="alert">{fileError}</p>:files.length===0 && <p>No certificates uploaded.</p>}
      <ul>{files.map(file=><li key={file.id}><a href={file.signed_url} target="_blank" rel="noreferrer">{file.title}</a>{' '}
        <button disabled={busy} onClick={()=>window.confirm('Remove this certificate?')&&run(async()=>{await api.delete('/certificates/'+file.id);await refreshCertificates();onSaved();},'Certificate deleted')}>Delete {file.title}</button></li>)}</ul>
    {dirty&&<p>Unsaved changes <button type="button" className="secondary" disabled={busy} onClick={reset}>Discard changes</button></p>}
    <div className="profile-actions">
      <button form="portfolio-form" disabled={busy}>Save Profile</button>
      <button form="portfolio-form" value="view" disabled={busy}>Know Your Readiness</button>
    </div>
    </>}
  </section>;
}
