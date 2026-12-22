import assert from 'node:assert/strict';
import {interviewBody,evaluateInterview} from './src/ai/interview.js';
import {workspace} from './src/services/workspace.js';
import {practiceProfile,studentScores} from './src/services/studentScores.js';
const env={GEMINI_MODEL:'gemini-3.1-flash-lite',GEMINI_FREE_TIER_CONFIRMED:'true',GEMINI_API_KEY:'fixture'};
const id=crypto.randomUUID();
const audio=Array(3).fill(Buffer.alloc(160000,12).toString('base64'));
assert(interviewBody.safeParse({audio,id}).success);
assert(!interviewBody.safeParse({ratings:[],id}).success);
assert(!interviewBody.safeParse({audio:audio.slice(1),id}).success);
const ratings={fluency:4,grammar:4,vocabulary:4,clarity:4,relevance:4,sentenceFormation:4,organization:4};
const answers=[1,2,3].map(question=>({question,speech:true,ratings:{...ratings},strength:'Clear example',improve:'State the result'}));
const send=async(_,options)=>{
  const parts=JSON.parse(options.body).contents[0].parts;
  assert.equal(parts.length,6);
  for(const p of parts.filter(p=>p.inlineData))assert.equal(Buffer.from(p.inlineData.data,'base64').toString('ascii',0,4),'RIFF');
  return {ok:true,json:async()=>({candidates:[{content:{parts:[{text:JSON.stringify({answers})}]}}]})};
};
const result=await evaluateInterview(env,audio,send);
answers.reverse();
assert.deepEqual((await evaluateInterview(env,audio,send)).answers.map(a=>a.question),[1,2,3]);
answers.reverse();
assert.equal(result.score,80);
assert(!JSON.stringify(result).includes(audio[0]));
await assert.rejects(evaluateInterview(env,Array(3).fill(Buffer.alloc(160000).toString('base64')),send));
await assert.rejects(evaluateInterview(env,audio,async()=>({status:429,ok:false})),{code:'RATE_LIMITED'});
await assert.rejects(evaluateInterview(env,audio,async()=>{throw Error()}),{code:'ML_UNAVAILABLE'});
answers[0].speech=false;
await assert.rejects(evaluateInterview(env,audio,send),{code:'VALIDATION_ERROR'});
answers[0].speech=true;answers[0].ratings.grammar=9;
await assert.rejects(evaluateInterview(env,audio,send),{code:'ML_UNAVAILABLE'});
let saved;
const storage=workspace({from(name){assert.equal(name,'student_archive');return {insert(row){saved=row;return {};}}}},true);
await storage.record('demo',id,'review',result);
const profile={skills:[],projects:[{title:'Java app'}],internships:[{company_name:'Demo',role_title:'Java'}],certificates:[],achievements:[]};
const targets=[{id:'role',name:'Demo',requirements:{min_communication:1,min_projects:1,min_internships:1,min_certificates:0},target_skills:[{skill_id:'java',skill:{name:'Java'},importance:'required'}]}];
const effective=practiceProfile(profile,targets,[saved.payload]);
assert.equal(effective.communication_level,4);
const {overall_readiness:r,current_scores:[c]}=studentScores(effective,targets);
assert.equal(r.skills.find(s=>s.name==='Communication').score,80);
assert.equal(c.skills.find(s=>s.name==='Communication').score,80);
assert.equal(r.areas.find(a=>a.name==='Projects').max,7.5);
assert.equal(r.areas.find(a=>a.name==='Internships').points,7.5);
assert.equal(r.areas.find(a=>a.name==='Communication').points,16);
assert.equal(studentScores({...effective,academics:{cgpa:9,tenth_marks:90,twelfth_marks:90,backlog_count:0}},targets).overall_readiness.score,r.score);
const withBoth=studentScores({...profile,aptitude_score:100,communication_level:5},targets);
const neither=studentScores(profile,targets);
for(const pick of [s=>s.overall_readiness,s=>s.current_scores[0]]){
  const full=pick(withBoth),empty=pick(neither);
  const overall=full===withBoth.overall_readiness;
  assert.equal(Math.round((full.score-empty.score)*10),overall?300:150);
  for(const name of ['Communication','Quantitative Aptitude']){
    assert.equal(full.areas.find(a=>a.name===name).points,overall?(name==='Communication'?20:10):7.5);
  }
  assert.equal(full.areas.find(a=>a.name==='Projects').max,overall?7.5:5);
  assert.equal(full.areas.find(a=>a.name==='Internships').max,overall?7.5:5);
}
console.log('Passed interview validation, simulated provider/storage, real DNN inputs, revised weights and academic independence');
