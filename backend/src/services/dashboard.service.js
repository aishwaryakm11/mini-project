import {catalog} from './company.service.js';
import {practiceInputs,scoringProfile} from './interviewScore.js';
import {studentScores,practiceProfile} from './studentScores.js';
export {studentScores,practiceProfile};
import * as model from '../models/dashboard.model.js';
import {getProfile} from './profile.service.js';
import {history} from './prediction.service.js';
import {AppError} from '../utils/errors.js';
import {env} from '../config/env.js';
function rows(result){if(result.error) throw new AppError('INTERNAL_ERROR','Could not load dashboard');return result.data;}
export async function analytics(q){const [result,unregistered]=await Promise.all([model.analytics(q),model.unregisteredCount(q)]);
  rows(unregistered);
  return {...rows(result),unregistered:unregistered.count,default_threshold:env.DEFAULT_WEAK_THRESHOLD};}
export async function students(q){const result=await model.students(q);return {data:rows(result),meta:{page:q.page,page_size:q.page_size,total:result.count}};}
export async function readiness(owner,scores=[]){
  const [profile,targets]=await Promise.all([scoringProfile(owner,getProfile(owner)),catalog()]);
  scores=practiceInputs(scores);
  return studentScores(scores.length?practiceProfile(profile,targets,scores):profile,targets);
}

export async function dashboard(owner,scores=[]){
  const [profile,targets,recent]=await Promise.all([
    scoringProfile(owner,getProfile(owner)),catalog(),history(owner,{page:1,page_size:1})
  ]);
  scores=practiceInputs(scores);
  const effective=scores.length?practiceProfile(profile,targets,scores):profile;
  return {...studentScores(effective,targets),profile:{full_name:profile.full_name,usn:profile.usn,department:profile.department,batch_year:profile.batch_year},
    academics:profile.academics,profile_completion:profile.profile_completion,certificate_count:profile.certificate_count,
    most_recent_prediction:recent.data[0]??null,history_count:recent.meta.total};
}
