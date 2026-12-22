import ScoreRing from '../components/ScoreRing.jsx';
import {Snapshot,ProgressPage} from './HistoryPage.jsx';
import {plan} from '../services/plan.js';
import {useState,useEffect} from 'react';
import {Link} from 'react-router-dom';
import {useStudentId} from '../hooks/useAuth.jsx';
import {readiness,results,pendingAssessments} from '../services/practice.js';
import './OverallPage.css';
import {WeeklyPlan,Roadmaps} from './Progress.jsx';

function Missing({report}){
  const missing=report.missing.filter(field=>field.trim().toLowerCase()!=='internship status');
  if(!missing.length)return <p role="alert">The running server needs an update to calculate readiness. Internships are optional.</p>;
  const fields=missing.filter(field=>!field.startsWith('an active company'));
  return <>
    {fields.length>0&&<p>Complete your {fields.join(' and ')} in <Link to="/profile">My profile</Link> to see your score.</p>}
    {fields.length<missing.length&&<p>Ask your placement office to add active company requirements.</p>}
  </>;
}

function EmptyNote({report}){
  return report.confirmEmpty?.length>0&&<p>Missing {report.confirmEmpty.join(' and ')} count as zero.</p>;
}

export function ReadinessCard({report,error,compact,failed,practice}){
  return <section className="ready-card" aria-live="polite">
    <div><h2>Overall Readiness{practice&&" (preview)"}</h2>
      {error?<p role="alert">{error}</p>:!report?<p>Checking your profile…</p>:report.missing.length?
        <Missing report={report}/>:<>
          <strong>{compact?'Overall '+report.score+'/100':report.score+' / 100 preparation points'}</strong>

        </>}
    </div>

  </section>;
}

export function AssessmentStatus({rows}){
  const missing=pendingAssessments(rows);
  return missing.length?<p role="status">Provisional score. Complete the required {missing.join(' and ')} assessment{missing.length===2?'s':''} in Skills &amp; Assessments.</p>:null;
}

function Explanation({shap,score,areas}){
  if(!shap)return <p>SHAP analysis is unavailable for this report.</p>;
  const effects=shap.effects.slice().sort((a,b)=>Math.abs(b.value)-Math.abs(a.value));
  const peak=Math.max(...effects.map(e=>Math.abs(e.value)),0.01);
  const focus=effects.find(e=>e.value<0);
  return <section className="panel">
    <h2>What shaped your score?</h2>
    <p>SHAP compares your {score} points with {shap.baseline} points for a reference profile at half of each target. Percentages show the weight of each area. Bars show points gained or lost against that reference.</p>
    {effects.map(({name,value})=><div className="ready-row" key={name}>
      <span>{name} <small>({areas.find(a=>a.name===name)?.max}%)</small></span>
      <span aria-hidden="true" className="shap-track"><i style={{width:Math.abs(value)*50/peak+'%',background:value<0?'#b3492b':'#06776c',[value<0?'right':'left']:'50%'}}/></span>
      <b>{value>0?'+':''}{value.toFixed(2)}</b>
    </div>)}
    {focus&&<p>Your largest gap is in {focus.name.toLowerCase()}. Start there when planning your next practice session.</p>}
    <small>The DNN scores skills and accomplishments. Aptitude and communication are added separately. Academics only affect eligibility. Values are rounded.</small>
  </section>;
}

export function Breakdown({report}){
  const skills=report.skills||[];
  const strong=skills.filter(s=>s.score>=75).sort((a,b)=>b.score-a.score);
  const low=skills.filter(s=>s.score!=null&&s.score<75);

  const entries=Object.entries(report.entries||{}).filter(([,n])=>n>0);
  const company=report.company;
  return <>
    <div className="ready-columns">
      <section className="panel"><h2>Strengths</h2>
        {strong.map(s=><p key={s.name}>{s.name} &middot; <b>{s.score}/100</b></p>)}
        {entries.map(([name,n])=><p key={name}>You have {name==='projects'?'worked on':name==='internships'?'completed':'recorded'} {n} {n===1?name.slice(0,-1):name}.</p>)}
        {!strong.length&&!entries.length&&<p>No recorded skill has reached the 75-point practice target yet.</p>}
      </section>
      <section className="panel"><h2>Weaknesses to work on</h2>
        {low.map(s=><p key={s.name}><b>{s.name} &middot; {s.score}/100</b> &mdash; {s.score<50?'Review the basics and try five beginner exercises.':'Practise timed questions and review your mistakes.'}</p>)}
        {!low.length&&<p>No rated skill below the practice target.</p>}

      </section>
    </div>
    {!company?<Explanation areas={report.areas} shap={report.shap} score={report.score}/>:<section className="panel"><h2>How Your Score Works</h2>
      <p>{report.areas.some(a=>a.name==='Communication')?'The model estimates up to 85 points. Aptitude and communication add up to 7.5 points each.':'Reference points used by the model. The estimate may differ from their sum.'}</p>
      {report.areas.map(a=><div className="ready-row" key={a.name}><span>{a.name}</span><progress value={a.points} max={a.max} aria-label={a.name}/><b>{a.points} / {a.max}</b></div>)}
      <table className="skill-table"><thead><tr><th>Skill</th><th>Rating</th><th>{company?'Priority':skills.some(s=>s.maxPoints!=null)?'Input points':'Roles'}</th></tr></thead>
      <tbody>{skills.map(s=><tr key={s.name}><td>{s.name}</td><td>{s.score==null?'—':s.score+'/100'}</td>
      <td>{company?s.importance:s.maxPoints!=null?s.points+' / '+s.maxPoints:s.roles+' roles'}</td></tr>)}</tbody></table>
    </section>}
  </>;
}
export default function OverallPage({view='overall'}){
  const owner=useStudentId();
  if(view==='progress')return <ProgressPage key={owner}/>;
  return <Evaluation key={owner} owner={owner} view={view}/>;
}
function Evaluation({owner,view}){
  const [data,set]=useState(null),[retry,refresh]=useState(0);
  useEffect(()=>{document.querySelector('.ready-report')?.scrollIntoView?.({block:'start'});},[]);
  useEffect(()=>{
    let active=true;
    const rows=results(owner);
    set(null);
    readiness(owner,rows).then(({data})=>{
      if(active)set({report:data.overall_readiness,companies:data.current_scores,rows});
    }).catch(()=>{if(active)set({error:true});});
    return ()=>{active=false;};
  },[owner,retry]);
  const report=data?.report;
  return <section className="ready-report">
    <h1>{view==='roadmap'?'Your 4-Week Personalized Roadmap to Improve Your Overall Readiness Score':'Overall Placement Readiness Score'}</h1>
    {!data?<p role="status">Calculating your score…</p>:data.error?
      <div role="alert">Could not load readiness. <button onClick={()=>refresh(n=>n+1)}>Try again</button></div>:
      report.missing.length?<Missing report={report}/>:
      view==='roadmap'?<Roadmaps report={report} companies={data.companies}/>:
      <>
        <div className="score-focus"><ScoreRing score={report.score} label="Overall readiness"/></div>
        <AssessmentStatus rows={data.rows}/>
        <Breakdown report={report}/>
        <WeeklyPlan report={report}/>
        <Snapshot report={report} practice={data.rows.length>0}/>
      </>}
  </section>;
}
