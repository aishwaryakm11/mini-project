import {demoNames} from '../services/demoNames.js';
import {useEffect,useState} from 'react';
import api from '../services/apiClient.js';
import {Link} from 'react-router-dom';
import {useStudentId} from '../hooks/useAuth.jsx';
import {studentCompletion} from '../services/practice.js';

const labels={semester:'Semester',cgpa:'CGPA',tenth_marks:'10th Marks',twelfth_marks:'12th Marks',backlog_count:'Active backlogs'};
export default function ProfilePage(){
  const owner=useStudentId();
  const [profile,set]=useState(null),[message,status]=useState('');
  useEffect(()=>{
    let active=true;
    api.get('/profile/me').then(({data})=>{if(active)set(data);}).catch(e=>{if(active)status(e.message);});
    return ()=>{active=false;};
  },[owner]);
  const completion=studentCompletion(owner,profile?.profile_completion);
  return <section><h1>My Profile</h1>
    <p role="status">{message||(!profile&&'Loading profile...')}</p>
    {profile&&<>
      <section className="panel"><h2>{profile.full_name}</h2>
        <dl className="record-fields">{Object.entries({USN:profile.usn,Email:profileEmail(profile),Department:profile.department,Batch:profile.batch_year}).map(([k,v])=>
          <div key={k}><dt>{k}</dt><dd>{v??'Unavailable'}</dd></div>)}</dl>
        <strong>Profile completion {completion.score}%</strong>
        {completion.missing?.length>0&&<>
          <p>Still needed: {completion.missing.join(', ')}.</p>
          <Link to="/assessments">Skills &amp; Assessments</Link>
        </>}
      </section>
      <section className="panel"><h2>Academic details</h2><dl className="record-fields">
        {Object.entries(labels).map(([k,label])=><div key={k}><dt>{label}</dt><dd>{profile.academics?.[k]??'Unavailable'}</dd></div>)}
      </dl></section>
    </>}
  </section>;
}

function profileEmail({email,usn}){
  const match=/^([a-z]+)\.[a-z]+@demo\.college\.edu$/.exec(email);
  return import.meta.env.DEV && import.meta.env.VITE_LOCAL_STUDENT_DEMO &&
    /^1DM\d{2}[A-Z]{2}\d{3}$/.test(usn) && match && demoNames.includes(match[1])
    ? match[1]+'34@gmail.com' : email;
}
