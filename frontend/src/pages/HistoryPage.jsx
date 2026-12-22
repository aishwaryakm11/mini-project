import {proficiency,levelLabel} from '../services/practice.js';
import {connected} from '../services/workspace.js';
import {useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import {useStudentId} from '../hooks/useAuth.jsx';
import api from '../services/apiClient.js';
import {plan} from '../services/plan.js';
import './Journey.css';


const key=owner=>'placement.reports.v1.'+owner;
const dateText=date=>new Date(date).toLocaleString('en-IN',{dateStyle:'medium',timeStyle:'short'});
const scope=r=>String(r.company?.id??'overall');
function read(owner){
  if(!owner)throw Error();
  const rows=JSON.parse(localStorage.getItem(key(owner))||'[]');
  if(!Array.isArray(rows))throw Error();
  return rows;
}

export function Snapshot({report,practice,quiet=false}){
  const owner=useStudentId();
  const [status,set]=useState('');
  useEffect(()=>{
    if(!owner||!Number.isFinite(report.score))return;
    let active=true;
    try{
      const rows=read(owner);
      const {score,company,eligibility,academicStatus,model_version,skills=[],areas=[]}=report;
      const details={practice,model_version,academicStatus,eligibility,skills,areas,weeks:plan({...report,areas})};
      const last=rows.find(r=>scope(r)===scope(report));
      if(!last||last.score!==score||last.company?.name!==company?.name||JSON.stringify(last.details)!==JSON.stringify(details)){
        rows.unshift({id:crypto.randomUUID(),date:Date.now(),company,score,details});
        localStorage.setItem(key(owner),JSON.stringify(rows));
      }
      set('saved');
      const row=rows.find(r=>scope(r)===scope(report));
      if(connected(owner)&&row&&!row.synced){
        api.post('/dashboard/snapshots',row).then(()=>{
          const current=read(owner);
          const stored=current.find(r=>r.id===row.id);
          if(stored){
            stored.synced=true;
            localStorage.setItem(key(owner),JSON.stringify(current));
          }
          if(active)set('synced');
        }).catch(()=>{if(active)set('local');});
      }else if(row?.synced)set('synced');
      return ()=>{active=false;};
    }catch{set('failed');}
  },[owner,report,practice]);
  if(quiet)return status==="failed"||status==="local"?<p role="alert">Report backup unavailable.</p>:null;
  return <div className="journey-actions">
    {status==='failed'?<span role="alert">Could not save this report. Check browser storage.</span>:
      status==='synced'?<span>Saved to your account</span>:status==='local'?<span role="alert">Browser copy only. Account backup failed.</span>:
      status==='saved'&&<span>Saved in this browser</span>}
    <Link to="/history">Saved Reports</Link><Link to="/progress">View My Progress</Link>
  </div>;
}

function useReports(owner){
  const [state,set]=useState({rows:[],loading:true});
  useEffect(()=>{
    if(!owner)return;
    let active=true;
    async function load(){
      const rows=[],warnings=[],attempts=[];
      try{rows.push(...read(owner));}catch{warnings.push('Browser reports unavailable.');}
      async function loadBackups(){
        if(!connected(owner))return;
        const testAttempts=new Set();
        const ids=new Set(rows.map(r=>r.id));
        for(let page=1;active;page++){
          const {data}=await api.get('/dashboard/archive',{params:{page}});
          for(const item of data){
            if(ids.has(item.id))continue;
            ids.add(item.id);
            if(item.kind==='removed'){
              if(item.payload.reason==='Test attempt deactivated')testAttempts.add(item.payload.attempt);
              continue;
            }
            if(testAttempts.has(item.id))continue;
            if(item.kind==='quiz'||item.kind==='review')attempts.push(item);
            else rows.push({...item.payload,synced:true});
          }
          if(data.length<100)break;
        }
      }
      async function loadPredictions(){
        let page=1,count=0;
        while(active){
          const {data,meta}=await api.get('/predictions/history',{params:{page,page_size:100}});
          for(const r of data)rows.push({id:r.id,server:true,score:Number(r.score),company:r.company,date:Date.parse(r.created_at)});
          count+=data.length;
          if(!data.length||!Number.isFinite(meta?.total)||count>=meta.total)break;
          page++;
        }
      }
      await Promise.all([
        loadBackups().catch(()=>warnings.push('Account backups could not load.')),
        loadPredictions().catch(()=>warnings.push('Some server reports could not load.'))
      ]);
      if(active)set({attempts,rows:rows.filter(r=>Number.isFinite(r.date)&&Number.isFinite(r.score)).sort((a,b)=>b.date-a.date),warnings});
    }
    queueMicrotask(()=>{if(active)load();});return ()=>{active=false;};
  },[owner]);
  return state;
}
function Notes({warnings,loading}){
  return <>{loading&&<p>Loading reports...</p>}{warnings?.map(w=><p role="alert" key={w}>{w}</p>)}</>;
}
function Detail({row}){
  const {skills,areas,weeks,eligibility,academicStatus}=row.details;
  const gaps=skills.filter(s=>s.score!=null&&s.score<75);
  const improve=areas.filter(a=>a.points<a.max);
  return <div className="journey-detail">
    <p>{row.company?.role} {eligibility?.status||academicStatus}</p>
    {eligibility?.reasons?.map(r=><p key={r}>{r}</p>)}
    <h3>Skill gaps at evaluation</h3>
    {gaps.length?gaps.map(s=><p key={s.name}>{s.name} &middot; {s.score}/100</p>):<p>No rated skills below the 75-point practice target.</p>}
    <h3>Areas for improvement</h3>
    {improve.length?improve.map(a=><p key={a.name}>{a.name} &middot; {a.points} of {a.max} points</p>):<p>All areas at target.</p>}
    <h3>Original four-week roadmap</h3>
    {weeks.map(([title,task],i)=><p key={i}><b>Week {i+1} &middot; {title}</b><br/>{task}</p>)}
  </div>;
}
export default function HistoryPage(){
  const owner=useStudentId();
  return <Reports key={owner} owner={owner}/>;
}
function Reports({owner}){
  const state=useReports(owner);
  const [limit,more]=useState(15);
  return <section className="journey"><h1>Saved Reports</h1>
    {!!state.attempts?.length&&<details className="panel"><summary>Quiz attempts ({state.attempts.length})</summary>
      {state.attempts.map(({id,payload:q,created_at})=><div key={id}><p>{q.skill} ({q.level==='mixed'?levelLabel(proficiency(q.score*100/(q.total||10))):q.level}) &middot; {q.score}/{q.total||10} &middot; {q.source} &middot; {dateText(created_at)}</p>
        {q.level==='interview'&&q.answers?.map(a=><details key={a.question}>
          <summary>Question {a.question} · {a.score}/100</summary>
          <p>Strength · {a.strength}</p><p>Next step · {a.improve}</p>
        </details>)}</div>)}
    </details>}
    <Notes {...state}/>
    {!state.loading&&!state.rows.length&&<p>No evaluations yet. <Link to="/overall-readiness">Check overall readiness</Link></p>}
    <div className="report-cards">{state.rows.slice(0,limit).map(r=><article key={r.id} className="panel">
      <div className="journey-line"><div><b>{r.company?'Company-specific / '+r.company.name:'Overall'}</b>
        <small>{dateText(r.date)} &middot; {r.server?'Server profile':(r.synced?'Account copy':'Browser')+(r.details.practice?' / practice':' / profile')}</small></div>
        <strong>{r.score}/100</strong></div>
      {r.server?<Link to={'/predictions/'+r.id}>View Report</Link>:<details><summary>View Report</summary><Detail row={r}/></details>}
    </article>)}</div>
    {limit<state.rows.length&&<button onClick={()=>more(limit+15)}>Show older reports</button>}
  </section>;
}

function Chart({rows}){
  const latest=rows[0],previous=rows[1];
  if(!latest)return <p>No saved evaluations yet. <Link to="/overall-readiness">Check readiness</Link></p>;
  const delta=previous?Number((latest.score-previous.score).toFixed(1)):null;
  const chronological=rows.slice().reverse();
  const points=chronological.map((r,i)=>[rows.length===1?310:48+526*i/(rows.length-1),182-r.score*1.6]);
  return <>
    <div className="journey-line"><div>Latest <strong>{latest.score}%</strong></div>
      {previous&&<div>Previous <b>{previous.score}%</b></div>}</div>
    <p>{delta==null?'First evaluation. Save another to compare.':(delta>0?'+':'')+delta+' percentage points since the previous evaluation'}</p>
    {previous&&latest.details?.model_version?.endsWith('-overall-p3')&&!previous.details?.model_version?.endsWith('-overall-p3')&&
      <p>The scoring weights changed between these reports. Part of the difference may come from the new weights.</p>}
    {previous&&Boolean(latest.details?.practice??latest.practice)!==Boolean(previous.details?.practice??previous.practice)&&
      <p>One score includes browser practice and the other uses your saved profile. This difference can affect the comparison.</p>}
    <svg viewBox="0 0 620 226" role="img" aria-label="Readiness by evaluation, oldest to newest">
      {[0,25,50,75,100].map(n=><g key={n}><text x="3" y={187-n*1.6}>{n}</text>
        <path stroke="#d8e3eb" d={'M48 '+(182-n*1.6)+' h526'}/></g>)}
      <polyline points={points.map(p=>p.join(',')).join(' ')} fill="none" stroke="#06776c" strokeWidth="3"/>
      {points.map(([x,y],i)=><circle key={i} cx={x} cy={y} r="4" fill="#085b73"><title>{dateText(chronological[i].date)} / {chronological[i].score}%</title></circle>)}
      <text x="48" y="215">{new Date(chronological[0].date).toLocaleDateString('en-IN')}</text>
      {previous&&<text x="574" y="215" textAnchor="end">{new Date(latest.date).toLocaleDateString('en-IN')}</text>}
    </svg>
    <div className="journey-list">{rows.map(r=><div className="journey-line" key={r.id}>
      <span>{dateText(r.date)} &middot; {r.legacy?'Earlier snapshot':r.details?.practice?'Practice':'Profile'}</span><b>{r.score}%</b>
    </div>)}</div>
  </>;
}
export function ProgressPage(){
  const owner=useStudentId();
  const state=useReports(owner);
  const [target,select]=useState('overall');
  const [legacy]=useState(()=>{
    try{return JSON.parse(localStorage.getItem('placeiq.trend.v1.'+owner)||'[]')
      .filter(r=>Number.isFinite(r.date)&&Number.isFinite(r.score)).reverse().map(r=>({...r,id:'old'+r.date,legacy:true}));}
    catch{return [];}
  });
  const companies=new Map(state.rows.filter(r=>r.company).map(r=>[scope(r),r.company.name]));
  const rows=state.rows.filter(r=>scope(r)===target);
  if(target==='overall')rows.push(...legacy);
  rows.sort((a,b)=>b.date-a.date);
  return <section className="journey"><h1>My Progress</h1>
    <Notes {...state}/>
    <article className="panel"><label>Readiness trend<select value={target} onChange={e=>select(e.target.value)}>
      <option value="overall">Overall readiness</option>
      {[...companies].map(([id,name])=><option key={id} value={id}>{name}</option>)}
    </select></label>
    {!state.loading&&<Chart rows={rows}/>}</article>
  </section>;
}
