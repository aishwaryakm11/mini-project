import {env} from '../config/env.js';
import {supabaseAdmin} from '../config/supabase.js';
import {AppError} from '../utils/errors.js';
import {completion} from './profileCompletion.js';

// Use the student's most recent evaluation or removal, never client-supplied marks.
export async function scoringProfile(owner,profilePromise){
  if(env.STUDENT_ARCHIVE!=='true')return profilePromise;
  const latest=(skill,kind)=>supabaseAdmin.from('student_archive').select('kind,payload')
    .eq('student_id',owner).eq('payload->>skill',skill)
    .in('kind',[kind,'removed']).order('created_at',{ascending:false})
    .order('id',{ascending:false}).limit(1).maybeSingle();
  const [base,{data,error},apt]=await Promise.all([profilePromise,
    latest('Communication','review'),latest('Quantitative Aptitude','quiz')]);
  if(apt.error)throw new AppError('INTERNAL_ERROR','Cannot verify aptitude score. Please retry.');
  const {score:value,total=10}=apt.data?.payload??{};
  const validQuiz=apt.data?.kind==='quiz'&&[10,30].includes(total)&&Number.isInteger(value)&&value>=0&&value<=total;
  const profile=validQuiz?{...base,aptitude_score:Math.round(value*100/total)}:{...base};
  if(error)throw new AppError('INTERNAL_ERROR','Cannot verify communication score. Please retry.');
  const q=data?.payload;
  const aptitude=validQuiz&&apt.data.payload.level==='aptitude';
  profile.profile_completion=completion(profile,{aptitude});
  if(data?.kind!=='review'||q?.source!=='Gemini'||q.level!=='interview')return profile;
  if(!Number.isInteger(q.score)||q.score<0||q.score>100)throw new AppError('INTERNAL_ERROR','Invalid interview result.');
  return {...profile,communication_level:q.score/20,profile_completion:completion(profile,{aptitude,interview:true})};
}
export function practiceInputs(scores){
  return env.STUDENT_ARCHIVE==='true'
    ?scores.filter(s=>!/^communication(\s+skills)?$/i.test(s.skill.trim())):scores;
}
