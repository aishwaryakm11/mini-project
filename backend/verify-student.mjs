import assert from 'node:assert/strict';
import {overallReadiness} from './src/services/overallReadiness.js';
import {completion} from './src/services/profileCompletion.js';
import {assessments} from './src/ai/assessment.js';
import {change} from './src/services/workspace.js';

const profile={full_name:'Test',email:'test@example.invalid',usn:'001',department:'CS',batch_year:2027,
 academics:{cgpa:8,tenth_marks:80,twelfth_marks:79,backlog_count:0},
 skills:[],projects:[],achievements:[],certificates:[],internships:[]};
assert.equal(completion(profile).score,30);
assert.equal(completion({...profile,phone:'123',communication_level:5}).score,30);
const portfolio={...profile,skills:[{name:'SQL',level:'beginner'}],projects:[{title:'Tracker'}],
 internships:[{company_name:'Company',role_title:'Developer',duration_months:1}],
 certificates:[{title:'SQL course'}],achievements:[{title:'Competition'}]};
const both={aptitude:true,interview:true};
assert.equal(completion(portfolio).score,80);
assert.equal(completion(portfolio,{aptitude:true}).score,90);
assert.equal(completion(portfolio,{interview:true}).score,90);
assert.equal(completion(portfolio,both).score,100);
assert.deepEqual(completion(portfolio,both).missing,[]);
for(const [name,weight] of Object.entries({skills:20,projects:10,internships:10,certificates:5,achievements:5})){
  assert.equal(completion({...portfolio,[name]:[]},both).score,100-weight);
  assert.equal(completion({...portfolio,[name]:[{}]},both).score,100-weight);
}
assert.equal(completion({...portfolio,skills:[{name:'Communication',level:'advanced'}]},both).score,80);
assert(change.safeParse({scope:'personal',kind:'tasks',payload:['+Study'],revision:null}).success);
const role={requirements:{},target_skills:['SQL','Java'].map((name,i)=>({skill_id:name,importance:i?'preferred':'required',skill:{name}}))};
for(const score of [0,23,50,76,100]){
 const input={...profile,skills:[{skill_id:'SQL',manual_score:score}],communication_level:score/20,aptitude_score:100-score};
 const r=overallReadiness(input,[role]);
 assert.equal(r.shap.effects.length,6);
 const total=r.shap.effects.reduce((n,e)=>n+e.value,r.shap.baseline);
 assert(Math.abs(r.score-total)<1e-8);
 const other=overallReadiness({...input,academics:{cgpa:0,backlog_count:5}},[role]);
 assert.deepEqual(other.shap,r.shap);
 assert.equal(other.score,r.score);
 if(score===100){
   assert(r.shap.effects.find(e=>e.name==='Communication').value>0);
   assert(r.shap.effects.find(e=>e.name==='Quantitative Aptitude').value<0);
 }
}
console.log('Passed profile completion, task validation and exact SHAP reconstruction for five real DNN predictions.');
const blank=overallReadiness(profile,[role]);
assert.deepEqual(blank.areas.map(a=>[a.name,a.max]),[['Skills',50],['Communication',20],['Quantitative Aptitude',10],
 ['Projects',7.5],['Internships',7.5],['Achievements and certificates',5]]);
const sql={skill_id:'SQL',manual_score:100},java={skill_id:'Java',manual_score:100};
const entries=['a','b','c'].map(title=>({title}));
const cases=[{skills:[sql,java]},{communication_level:5},{aptitude_score:100},{projects:entries},
 {internships:[{company_name:'Tech',role_title:'Intern'}]},{achievements:entries,certificates:entries}];
for(const [i,values] of cases.entries())assert.equal(overallReadiness({...profile,...values},[role]).score,blank.areas[i].max);
assert.equal(overallReadiness(Object.assign({},profile,...cases),[role]).score,100);
assert.equal(overallReadiness({...profile,skills:[sql]},[role]).score,overallReadiness({...profile,skills:[java]},[role]).score);
console.log('Passed six individual caps, combined skills and maximum overall score.');
let now=1;
const quiz=assessments(null,undefined,()=>now),seen=new Set();
const body={skill:'Quantitative Aptitude',level:'intermediate',mandatory:true};
for(let i=0;i<30;i++){
 const owner='user'+(i%2);
 const {id,deadline,questions}=await quiz.start(owner,body);
 assert.equal(deadline,now+1800000);
 assert.equal(questions.length,30);
 const answers=questions.map(({prompt,level,options,answer},j)=>{
   assert.equal(answer,undefined);
   assert.equal(level,['Easy','Medium','Difficult'][Math.floor(j/10)]);
   assert(!seen.has(prompt));seen.add(prompt);
   assert.equal(new Set(options).size,4);
   return j===0?-1:1;
 });
 assert.throws(()=>quiz.submit('other',{id,answers}));
 now=deadline;
 const result=quiz.submit(owner,{id,answers});
 assert.equal(result.review.length,30);
 assert.equal(result.review[0].selected,null);
 assert.equal(result.score,result.review.filter(q=>q.correct).length);
 result.review.forEach((q,j)=>{
   assert(questions[j].options.includes(q.answer)&&q.why);
   assert.equal(q.correct,q.selected===q.answer);
 });
 assert.throws(()=>quiz.submit(owner,{id,answers}));
}
const late=await quiz.start('other',body);
now=late.deadline+16000;
assert.throws(()=>quiz.submit('other',{id:late.id,answers:Array(30).fill(0)}));
console.log('Passed 900 distinct prompts across two students, timed partial grading, answer review, expiry and replay rejection.');
