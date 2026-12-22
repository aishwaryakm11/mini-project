import {useNavigate,useLocation} from 'react-router-dom';
import {drafts} from '../services/draftStore.js';
import {useEffect,useState,useRef} from 'react';
import BackLink from '../components/BackLink.jsx';
import {useStudentId} from '../hooks/useAuth.jsx';
import {results,update,proficiency,levelLabel} from '../services/practice.js';
import Coding from './Coding.jsx';
import api from '../services/apiClient.js';
import {connected} from '../services/workspace.js';
import Portfolio from './Portfolio.jsx';
import VoiceInterview from './VoiceInterview.jsx';
import './Assessments.css';

function Quiz({quiz,finish,fail,busy,setBusy,draftKey,deadline}) {
  const [answers,put]=useState(()=>drafts.get(draftKey)?.answers||{});
  function set(next){
    put(next);
    const saved=drafts.get(draftKey);
    if(saved?.quiz.id===quiz.id)drafts.set(draftKey,{...saved,answers:next});
  }
  useEffect(()=>{
    function warn(e){e.preventDefault();e.returnValue='';}
    window.addEventListener('beforeunload',warn);
    return ()=>window.removeEventListener('beforeunload',warn);
  },[]);
  const timed=quiz.questions.length===30;
  const [remaining,tick]=useState(()=>Math.max(0,Math.ceil((deadline-Date.now())/1000)));
  const submitting=useRef(false),sent=useRef(false);
  useEffect(()=>{
    if(!timed)return;
    const check=()=>tick(Math.max(0,Math.ceil((deadline-Date.now())/1000)));
    const timer=setInterval(check,500);
    document.addEventListener('visibilitychange',check);
    return ()=>{clearInterval(timer);document.removeEventListener('visibilitychange',check);};
  },[timed,deadline]);
  useEffect(()=>{
    if(timed&&remaining===0&&!sent.current){
      sent.current=true;
      submit();
    }
  },[remaining,timed]);
  const expired=timed&&remaining===0;
  const answered=Object.keys(answers).length;
  async function submit(){
    if(submitting.current)return;
    submitting.current=true;
    setBusy(true);fail('');
    try{
      const {data}=await api.post('/assessments/submit',{id:quiz.id,answers:quiz.questions.map((_,i)=>answers[i]??-1)});
      finish(Math.round(data.score*100/quiz.questions.length),'Quiz',data.missed,data.archived,data.review);
    }catch(e){fail(e.message);submitting.current=false;}finally{setBusy(false);}
  }
  return <>
    {timed?<p>One minute per question. Unanswered questions score zero.</p>:<p>Submit within 30 minutes.</p>}
    <div className="quiz-progress">
      {timed&&<span role="timer">{Math.floor(remaining/60)}:{String(remaining%60).padStart(2,'0')} left</span>}<strong>{answered} of {quiz.questions.length} answered</strong>
      <progress max={quiz.questions.length} value={answered} aria-label="Quiz progress"/></div>
    {quiz.questions.map(({prompt,options,level},i)=><fieldset key={prompt} disabled={busy||expired}>
      <legend>{quiz.questions.length===30&&i%10===0?<b>Level {1+i/10} / {["Beginner","Intermediate","Advanced"][i/10]} &middot; </b>:null}{i+1}. {prompt}</legend><small style={{display:'block',textAlign:'right'}}>{level}</small>
      {options.map((text,j)=><label key={j}><input type="radio" name={'question'+i}
        checked={answers[i]===j} onChange={()=>{if(!timed||Date.now()<deadline)set({...answers,[i]:j});}}/>{text}</label>)}
    </fieldset>)}
    <button disabled={busy||(!expired&&answered!==quiz.questions.length)} onClick={submit}>{expired?'Submit timed answers':'Submit quiz'}</button>
  </>;
}
function display(row){
  return row.level==='aptitude'?Math.round(row.score*0.3)+'/30':row.source==='Quiz'&&row.level?row.score/10+'/10':row.score+'/100';
}

export default function Assessments(){
  const owner=useStudentId();
  return owner?<Practice key={owner} owner={owner}/>:<p>Sign in as a student to take an assessment.</p>;
}

function Practice({owner}){
  const navigate=useNavigate(),location=useLocation();
  const [listed,setListed]=useState(null);
  const [rows,setRows]=useState(()=>results(owner));
  const draftKey=owner+'/quiz';
  const [task,open]=useState(()=>{
    const saved=drafts.get(draftKey);
    if(!saved)return null;
    const grace=saved.quiz?.deadline?15000:0;
    return saved.until+grace>Date.now()?saved:null;
  }),[feedback,show]=useState(null),[error,fail]=useState('');
  const [busy,setBusy]=useState(false),[revision,refresh]=useState(0);
  async function start(skill){
    let mandatory=false;
    if(/^communication( skills)?$/i.test(skill)){
      select({skill:'Communication',voice:true});
      return;
    }
    if(/^(quantitative )?aptitude$/i.test(skill)){
      mandatory=true;skill='Quantitative Aptitude';
    }
    setBusy(true);select({skill,pending:true});
    try{
      const {data}=await api.post('/assessments/start',{skill,...(mandatory?{mandatory:true}:{})});
      if(mandatory&&(!Number.isFinite(data.deadline)||data.questions.length!==30))
        throw Error('Restart the backend to enable timed aptitude and answer review.');
      const next={skill,quiz:data,until:data.deadline??Date.now()+30*60000};
      if(!heading.current)return;
      drafts.set(draftKey,next);
      if(mandatory)navigate(location.pathname,{state:{quiz:data.id}});
      select(next);
    }catch(e){select(null);fail(e.status===404?'The running server needs an update before quizzes are available. Your previous score is unchanged.':e.message);}finally{setBusy(false);}
  }
  function startManual(skill,score){
    select({skill,manual:true,score});
  }
  function controls(skill,level,hasSavedInput){
    if(!skill)return null;
    const canonical=/^communication( skills)?$/i.test(skill)?'Communication':/^aptitude$/i.test(skill)?'Quantitative Aptitude':skill;
    const row=rows.find(r=>r.skill===canonical&&r.source!=='Self-declared');
    return <div className="skill-actions">
      {row?<span>{display(row)} &middot; {levelLabel(proficiency(row.score))} &middot; {row.source==='Quiz'?'Assessed':row.source==='Gemini'?'Interview':row.source}</span>:
        level&&<span>Self-declared &middot; {levelLabel(level)}</span>}
      <button type="button" aria-label={'Start '+skill} onClick={()=>start(skill)}>{row?.source==='Quiz'?'Retake Assessment':'Take Assessment'}</button>
      {/^(problem solving|coding|javascript)$/i.test(skill)&&<button type="button" onClick={()=>select({skill,coding:true})}>Coding practice</button>}

      {!/^communication( skills)?$/i.test(skill)&&((!hasSavedInput&&!row)||row?.source==='Manual')&&<button type="button" className="secondary" aria-label={'Manual '+skill} onClick={()=>startManual(skill,row?.score)}>Manual entry</button>}
      {row&&<button type="button" className="secondary" aria-label={'Remove '+skill} onClick={()=>save(canonical,null)}>Remove score</button>}
    </div>;
  }
  const heading=useRef(null);
  function select(next){
    if(!next){
      drafts.delete(draftKey);
      if(task?.quiz&&location.state?.quiz===task.quiz.id&&window.history.state?.usr?.quiz===task.quiz.id)navigate(-1);
    }
    open(next);show(null);fail('');
    heading.current?.focus({preventScroll:true});
    heading.current?.scrollIntoView?.({block:'start'});
  }
  async function save(skill,result,missed=[],review){
    try {
      if(!result&&connected(owner))await api.post('/assessments/remove',{skill,id:crypto.randomUUID()});
      update(owner,skill,result);setRows(results(owner));
      select(null);
      show({skill,result,missed,review});
    } catch(e){
      if(result?.source==='Gemini'&&result.archived){
        select(null);show({skill,result,missed,review});
        fail('Your interview was saved. Reload to sync this browser.');return;
      }
      if(result?.source==='Quiz'){
        select(null);show({skill,result,missed,review});
        fail('Quiz graded but browser storage is unavailable. Readiness has not been updated.');return;
      }
      fail(e.name==='Error'?e.message:'Enable browser storage to save your score.');}
  }
  async function finish(score,source,missed,archived,review){
    save(task.skill,{score,source,archived,...(task.quiz?{level:task.quiz.questions.length===30?'aptitude':'mixed'}:{})},missed,review);
  }
  function leave(){
    if(busy)return;
    if(task.voice&&!window.confirm('Cancel this interview and discard any recordings?'))return;
    if(task.quiz&&!window.confirm('Discard this unfinished quiz?'))return;
    select(null);
  }
  useEffect(()=>{
    if(!task?.quiz)return;
    const aptitude=task.quiz.questions.length===30;
    if(aptitude&&location.state?.quiz!==task.quiz.id){
      navigate(location.pathname,{state:{quiz:task.quiz.id}});
      return;
    }
    function back(){
      if(busy||!window.confirm('Discard this unfinished quiz?')){
        navigate(location.pathname,{state:{quiz:task.quiz.id}});
      }else{
        drafts.delete(draftKey);open(null);fail('');
      }
    }
    function guard(e){
      const link=e.target.closest?.('a[href]');
      if(!link||e.ctrlKey||e.metaKey||link.target==='_blank')return;
      if(busy||!window.confirm('Discard this unfinished quiz?')){
        e.preventDefault();e.stopPropagation();return;
      }
      drafts.delete(draftKey);open(null);fail('');
    }
    document.addEventListener('click',guard,true);
    if(aptitude)window.addEventListener('popstate',back);
    return ()=>{document.removeEventListener('click',guard,true);window.removeEventListener('popstate',back);};
  },[task,busy,navigate,location.pathname,location.state,draftKey]);
  const aptitude=rows.find(r=>r.level==='aptitude');
  const voice=rows.find(r=>r.skill==='Communication'&&r.level==='interview'&&r.source==='Gemini');
  const unlisted=rows.filter(r=>r.source!=='Self-declared'&&listed&&!listed.includes(r.skill));
  return <section className="practice">{task?<button type="button" className="secondary" disabled={busy} onClick={leave} aria-label="Back to Skills & Assessments">&larr;</button>:<BackLink/>}
    <div className="assessment-intro"><div><h1 ref={heading} tabIndex={-1} style={{scrollMarginTop:"6rem"}}>Skills &amp; Assessments</h1>
    </div></div>
    {!task&&<div className="practice-grid required-tests">
      <article className="panel"><small>Required &middot; 3 levels</small><h2>Aptitude Assessment</h2>
        <p>{aptitude?'Completed / '+display(aptitude):'Pending / 30 questions'}</p>
        <button disabled={busy} onClick={()=>start('Quantitative Aptitude')}>{aptitude?'Retake aptitude':'Start aptitude'}</button></article>
      <article className="panel"><small>Required &middot; 3 responses</small><h2>Communication Skills</h2>
        <p>{voice?'Completed / '+display(voice):'Pending / Voice interview'}</p>
        <button disabled={busy} onClick={()=>select({skill:'Communication',voice:true,required:true})}>{voice?'Retake interview':'Start interview'}</button></article>
    </div>}
    {error&&<p role="alert">{error}</p>}
    {task?<article className="panel"><h2>{task.skill}</h2>
      {task.pending?<p role="status">Preparing questions...</p>:task.manual?<form onSubmit={e=>{e.preventDefault();finish(Number(e.currentTarget.elements.points.value),'Manual');}}>
        <label>Manual score out of 100<input name="points" type="number" min="0" max="100" required defaultValue={task.score}/></label>
        <button>Save manual score</button>
      </form>:task.voice?<VoiceInterview setBusy={setBusy} finish={result=>save("Communication",{...result,archived:true})}/>:task.coding?
        <Coding finish={finish}/>:<Quiz deadline={task.until} draftKey={draftKey} quiz={task.quiz} finish={finish} fail={fail} busy={busy} setBusy={setBusy}/>}
      <button className="secondary" disabled={busy} onClick={leave}>Cancel</button>
    </article>:<>
      {feedback&&<div className="panel"><strong role="status">{feedback.skill} {feedback.result?display(feedback.result):'score removed'}</strong>
        {['Quiz','Manual'].includes(feedback.result?.source)&&feedback.result.level!=='aptitude'&&
          <p>Proficiency: <b>{levelLabel(proficiency(feedback.result.score))}</b></p>}
        {feedback.result?.archived===false&&<p role="alert">Account backup failed. Keep this browser copy.</p>}
        {feedback.result?.archived===true&&<p>Attempt saved in Saved Reports.</p>}
        {feedback.result?.answers?.map(a=><div key={a.question}><h3>Question {a.question} · {a.score}/100</h3><p>Strength · {a.strength}</p><p>Next step · {a.improve}</p></div>)}
        {feedback.review?<details><summary>Review all answers</summary>
          {feedback.review.map((q,i)=><section key={q.prompt}>
            <h3>{i+1}. {q.prompt}</h3>
            <p><b>{q.correct?'Correct':q.selected==null?'Unanswered':'Incorrect'}</b> &middot; Your answer {q.selected??'none'} &middot; Correct answer {q.answer}</p>
            <p>{q.why}</p>
          </section>)}
        </details>:feedback.missed.length>0&&<details><summary>Review missed answers</summary>{feedback.missed.map(text=><pre key={text}>{text}</pre>)}</details>}</div>}

    </>}
    <div hidden={Boolean(task)}>
      {!connected(owner)&&<small>Local scores only.</small>}
      {unlisted.length>0&&<details><summary>Other saved browser scores ({unlisted.length})</summary>
        {unlisted.map(row=><p key={row.skill}>{row.skill} {display(row)} <button className="secondary" onClick={()=>save(row.skill,null)}>Remove score</button></p>)}
      </details>}
      <Portfolio feedback={feedback} overrides={rows.filter(r=>r.source!=='Self-declared').map(r=>r.skill)} startManual={startManual} startQuiz={start} onListed={setListed} practice={controls} onSaved={()=>{setRows(results(owner));show(null);refresh(n=>n+1);}}/>
    </div>

  </section>;
}
