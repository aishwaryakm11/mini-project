import MyTargets from './MyTargets.jsx';
import {useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import api from '../services/apiClient.js';
import {results,readiness,studentCompletion} from '../services/practice.js';
import {useAuth,useStudentId} from '../hooks/useAuth.jsx';
import {useDrives} from '../hooks/useDrives.js';
import {useCompanyCatalog} from '../hooks/useCompanyCatalog.js';
import ScoreRing from '../components/ScoreRing.jsx';

import {ReadinessCard} from './OverallPage.jsx';
import Drives from './Drives.jsx';

export function StudentDashboard(){
  const [data,set]=useState(null),[error,fail]=useState('');
  const owner=useStudentId();
  useEffect(()=>{
    let active=true;
    const rows=results(owner);
    const request=readiness(owner,rows,true);
    request.then(({data})=>{
      if(!active)return;
      set({...data,profile_completion:studentCompletion(owner,data.profile_completion),practice:rows.length>0});
      // Warm common destinations once the overview is usable. The session cache
      // shares these reads with navigation, including requests still in flight.
      if(owner&&!navigator.connection?.saveData){
        const params={page:1,page_size:100};
        void Promise.allSettled([api.get('/profile/me'),api.get('/skills',{params}),api.get('/companies',{params})]);
      }
    })
      .catch(e=>{if(active)fail(e.message);});
    return ()=>{active=false;};
  },[owner]);
  return <section>{error&&<p role="alert">{error}</p>}{data?<>
    <div className="overview-heading"><div><h1>Hi, {data.profile.full_name}</h1>
      <p>Pick one skill to practice today and track your progress.</p></div>
      </div>
    <Drives/>
    <ReadinessCard report={data.overall_readiness} practice={data.practice}/>
    <div className="metric-grid">
      <article><ScoreRing score={data.profile_completion.score} label="Profile completion"/><div><h3>Profile completion</h3><Link to="/profile">My Profile</Link></div></article>
      <article><div><h3>Eligible companies</h3><strong>{data.current_scores?.filter(r=>r.eligibility.status==='Academically eligible').length??0} / {data.current_scores?.length??0}</strong><p><Link to="/companies">Company Match</Link></p></div></article>
    </div>
    {data.current_scores?.length>0&&<section className="panel">
      <h2>Current company readiness</h2>
      <ul className="ledger">{data.current_scores.map(p=><li key={p.company.id}>
        <Link to={'/companies/'+p.company.id+'/readiness'}><span>{p.company.name} <small>({({'Academically eligible':'Academically Eligible','Academically ineligible':'Academically Not Eligible'})[p.eligibility.status]||p.eligibility.status})</small></span>
          <strong>{p.score}/100</strong></Link>
      </li>)}</ul>
    </section>}
    <div className="overview-panels"><MyTargets key={owner} owner={owner}/>
      <section className="panel"><h2>Preparation profile</h2><dl className="record-fields">
      <div><dt>Academics</dt><dd>CGPA {data.academics?.cgpa ?? 'unavailable'}</dd></div>
      <div><dt>Supporting documents</dt><dd>{data.certificate_count} certificates</dd></div></dl>
      {data.most_recent_prediction && <Link to={'/predictions/'+data.most_recent_prediction.id}>Open latest report</Link>}</section></div></>:!error&&<p>Loading dashboard…</p>}</section>;
}
const workshopTopics = {
  communication: ['Interview communication', 'Practise a short introduction and answer a mock interview question in pairs.'],
  projects: ['Project building lab', 'Build a small project and practise explaining its design decisions.'],
  internships: ['Internship application clinic', 'Prepare a targeted application and get feedback on it.'],
  certificates: ['Certification planning clinic', 'Choose a relevant course and plan how to demonstrate the skill.'],
};
function WorkshopPlan({gaps}) {
  const sessions=gaps.flatMap(gap=>{
    const topic=workshopTopics[gap.gap_type] || (gap.gap_type.endsWith('_skill')
      ? [gap.label+' practice lab','Demonstrate '+gap.label+', then have students complete a practical exercise independently.'] : null);
    return topic ? [{topic,gap}] : [];
  }).sort((a,b)=>b.gap.student_count-a.gap.student_count).slice(0,3);
  return <section className="panel"><h2>Recommended workshops</h2>
    {sessions.length ? <ol>{sessions.map(({topic,gap})=><li key={gap.gap_type+gap.label}>
      <strong>{topic[0]}</strong> · {gap.student_count} affected {gap.student_count===1?'student':'students'}
      <p>{topic[1]}</p></li>)}</ol> : <p>No workshop topics identified from the current assessment gaps.</p>}
  </section>;
}
function NextDrive(){
  const {rows,error}=useDrives();
  const next=rows?.find(d=>!d.cancelled);
  return <div className="panel journey-line">
    <span>{error?'Drive updates unavailable':!rows?'Checking upcoming drives…':next?
      <><b>Next drive · {next.company}</b> · {new Date(next.when).toLocaleString('en-IN',{dateStyle:'medium',timeStyle:'short'})}</>:
      'No upcoming placement drives.'}</span>{' '}
    <Link to="/schedules">Manage schedules</Link>
  </div>;
}
export function TpoDashboard({departmentOnly=false}){
  const {user}=useAuth();
  const {items:companies,error:catalogError}=useCompanyCatalog();
  const [filters,setFilters]=useState({}),[page,setPage]=useState(1),[result,set]=useState(null),[error,fail]=useState('');
  const [summary,setSummary]=useState(null),[summaryError,setSummaryError]=useState('');
  const {company_id,department,batch_year}=filters;
  useEffect(()=>{
    let active=true;
    setSummary(null);setSummaryError('');
    const params=Object.fromEntries(Object.entries({company_id,department,batch_year}).filter(([,v])=>v));
    api.get('/tpo/analytics',{params}).then(({data})=>{if(active)setSummary(data);})
      .catch(e=>{if(active)setSummaryError(e.message);});
    return ()=>{active=false;};
  },[company_id,department,batch_year]);
  useEffect(()=>{
    let active=true;
    set(null);fail('');
    api.get('/tpo/students',{params:{...filters,page}}).then(({data,meta})=>{
      if(active)set({s:data,total:meta.total});
    }).catch(e=>{if(active)fail(e.message);});
    return ()=>{active=false;};
  },[filters,page]);
  const totals=summary?.summary,levels=summary?.readiness_distribution;
  const selected=companies?.find(c=>c.id===company_id);
  return <section className="officer">
    <h1>{departmentOnly?(user.department||'Department')+' dashboard':'Placement dashboard'}</h1>
    {user.role==='tpo'&&<NextDrive/>}
    {summaryError&&<p role="alert">{summaryError}</p>}
    {summary&&<>
      <h2>{selected?selected.name+' readiness':'Company readiness'}</h2>
      <div className="cohort-stats">
        <article><strong>{(totals.total_students??0)+(summary.unregistered??0)}</strong>Total students<small>{summary.unregistered??0} not registered</small></article>
        <article><strong>{levels.ready??0}</strong>Ready<small>{levels.near_ready??0} almost ready</small></article>
        <article><strong>{levels.needs_training??0}</strong>Needs support<small>{totals.assessed} assessed in total</small></article>
        <article><strong>{totals.not_assessed}</strong>Assessment pending<small>Registered without a report</small></article>
      </div>
      <p>{company_id?'Latest saved report for this company.':'Each student’s best score across their latest saved company reports.'}</p>
    </>}
    <h2>Student list</h2>
    <form className="filter-grid" onReset={()=>{setPage(1);setFilters({});}} onSubmit={e=>{e.preventDefault();setPage(1);setFilters(Object.fromEntries([...new FormData(e.currentTarget)].map(([k,v])=>[k,v.trim()]).filter(([,v])=>v!=='')));}}>
    <label>Find a student<input name="search" placeholder="Name or USN" maxLength={100}/></label>
    <label>Company<select name="company_id" disabled={!companies}>
      <option value="">{catalogError?'Companies unavailable':companies?'All companies':'Loading companies…'}</option>
      {companies?.map(c=><option key={c.id} value={c.id}>{c.name}{c.role_title?' — '+c.role_title:''}</option>)}
    </select></label>
    <label>Readiness<select name="label"><option value="">All levels</option>
      <option value="ready">Ready</option><option value="near_ready">Almost ready</option><option value="needs_training">Needs support</option>
    </select></label>
    <div className="filter-actions"><button>Apply filters</button><button type="reset" className="secondary">Reset</button></div>
    <details className="extra-filters"><summary>More filters</summary><div>
      {!departmentOnly&&<label>Department<input name="department" maxLength={100}/></label>}
      <label>Batch year<input name="batch_year" type="number" min="1900" max="2200"/></label>
      <label>Score below<input name="threshold" type="number" min="0" max="100" step="0.1"/></label>
      <label>Company assessment<select name="assessed"><option value="">All students</option><option value="true">Completed</option><option value="false">Pending</option></select></label>
      <label>Sort by<select name="sort"><option value="">Lowest score first</option><option value="score_desc">Highest score first</option><option value="name">Student name</option></select></label>
    </div></details></form>
    {error&&<p role="alert">{error}</p>}
    {result?<>
    {(filters.search||filters.threshold||filters.label||filters.assessed)&&<small>Search, score and status filters apply only to this list.</small>}
    <p role="status">{result.total?((page-1)*20+1)+'–'+((page-1)*20+result.s.length)+' of '+result.total+' students':'No students match these filters.'}</p>
    {result.s.length>0&&<div style={{overflowX:'auto'}}><table><thead><tr>{['Name','USN','Department','Score','Areas to improve'].map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>{result.s.map(s=><tr key={s.student_id}><td>{s.full_name}</td><td>{s.usn}</td><td>{s.department}</td><td>{s.score==null?'Pending':s.score+' / 100'}</td><td>{s.top_gaps?.join(', ')||'-'}</td></tr>)}</tbody></table></div>}
    {result.total>20&&<div className="pager"><button disabled={page===1} onClick={()=>setPage(page-1)}>Previous</button><button disabled={page*20>=result.total} onClick={()=>setPage(page+1)}>Next</button></div>}
    </>:!error&&<p>Loading student details…</p>}
    {summary&&<details className="panel training" open={departmentOnly}>
      <summary>Company scores and suggested training</summary>
    <div className="overview-panels">{[['Departments',summary.department_readiness],['Companies',summary.company_readiness]].filter(([title])=>!departmentOnly||title!=='Departments').map(([title,rows])=><section className="panel" key={title}><h2>{title}</h2>
      {rows.map(r=><div className="chart-row" key={r.company_id||r.department}><span>{r.company_name||r.department}</span><strong>{r.avg_score??'—'} / 100</strong>
        <progress max="100" value={r.avg_score??0} aria-label={'Average readiness for '+(r.company_name||r.department)}/><small>{r.ready_count} ready</small></div>)}{!rows.length&&<p>No company reports saved yet.</p>}</section>)}</div>
    <section className="panel"><h2>Common areas to improve</h2><dl className="record-fields">{summary.common_gaps.map(g=><div key={g.gap_type+g.label}><dt>{g.label}</dt><dd>{g.student_count} students</dd></div>)}</dl>{!summary.common_gaps.length&&<p>No areas identified yet.</p>}</section>
    <WorkshopPlan gaps={summary.common_gaps}/>
    </details>}
  </section>;
}
