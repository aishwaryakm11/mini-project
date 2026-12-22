import {aptitude} from './aptitude.js';
import {createQuiz,grade} from './questionBank.js';
import {AppError} from '../utils/errors.js';

const mix={beginner:[6,3,1],intermediate:[3,5,2],advanced:[1,3,6]};
const label=['Easy','Medium','Difficult'];
const normalize=s=>s.trim().toLowerCase().replace(/\s+/g,' ');
const invalid=message=>new AppError('VALIDATION_ERROR',message);
const clean=(s,max)=>typeof s==='string'&&s.trim().length>0&&s.length<=max;

function validate(items,levels,seen){
  if(!Array.isArray(items)||items.length!==10)throw Error('Length');
  const prompts=new Set(seen);
  return items.map(({prompt,level,options,correct,why},i)=>{
    if(!clean(prompt,600)||!clean(why,500)||levels[i]!==level||
       !Array.isArray(options)||options.length!==4||!options.every(o=>clean(o,240))||
       new Set(options.map(normalize)).size!==4||!Number.isInteger(correct)||correct<0||correct>3)
      throw Error('Invalid question');
    const key=normalize(prompt).replace(/[?!.]+$/,'');
    if(prompts.has(key))throw Error('Repeated question');
    prompts.add(key);
    return {prompt,level,options,answer:options[correct],why,key};
  });
}

// State is intentionally process-local. Never persist answer keys or send them before grading.
export function assessments(generate,uuid=()=>crypto.randomUUID(),clock=Date.now){
  const attempts=new Map(),users=new Map();
  let active=0,recent=[];
  const transportGrace=15000;
  async function start(owner,{skill,level,mandatory=false}){
    const now=clock();
    for(const [id,a] of attempts)if(a.until+60000<=now)attempts.delete(id);
    for(const [id,u] of users)if(u.until<=now&&!u.busy)users.delete(id);
    if(!owner||!Object.hasOwn(mix,level)||!clean(skill,80)||!/^[\p{L}\p{N}][\p{L}\p{N} +#./&()_-]*$/u.test(skill))
      throw invalid('Enter a short skill name and select a level.');
    const user=users.get(owner)??{count:0,until:now+3600000,seen:[]};
    if(user.busy||user.count>=15||active>=8||attempts.size>=500||users.size>=2000)
      throw new AppError('RATE_LIMITED','Assessment limit reached. Try later.');
    users.set(owner,user);
    user.count++;user.busy=true;active++;
    try{
      const levels=mix[level].flatMap((n,i)=>Array(n).fill(label[i]));
      let items,source='Gemini';
      if(mandatory){
        if(skill!=='Quantitative Aptitude')throw invalid('Choose the aptitude assessment.');
        items=aptitude([...recent,...(user.previous??[])]);
        const prompts=items.map(q=>q.prompt);
        recent=recent.concat(prompts).slice(-30*30);
        user.previous=(user.previous??[]).concat(prompts).slice(-15*30);
        source='Generated aptitude';
      }else if(generate){
        try{
          items=validate(await generate({skill,level,levels}),levels,user.seen);
          user.seen=user.seen.concat(items.map(q=>q.key)).slice(-40);
        }catch{ /* Never return provider errors, keys or malformed content. */ }
      }
      if(!items){
        source='Question bank';
        items=createQuiz(skill);
        if(!items)throw invalid('No quiz available for this skill right now. Try later or use a manual score.');
      }
      const id=uuid(),deadline=clock()+(mandatory?items.length:30)*60000;
      attempts.set(id,{owner,items,skill,level:mandatory?'aptitude':source==='Gemini'?level:'mixed',source,until:deadline+(mandatory?transportGrace:0)});
      return {id,source,...(mandatory?{deadline}:{}),questions:items.map(({prompt,level,options})=>({prompt,level,options}))};
    }finally{active--;user.busy=false;}
  }
  function submit(owner,{id,answers},receivedAt=clock()){
    const a=attempts.get(id);
    if(!a||owner!==a.owner||a.until<=receivedAt)throw invalid('Quiz expired or already submitted. Start a new attempt.');
    if(!Array.isArray(answers)||answers.length!==a.items.length||!answers.every(n=>Number.isInteger(n)&&n>=(a.level==='aptitude'?-1:0)&&n<4))
      throw invalid('Answer every question.');
    attempts.delete(id);
    const review=a.level==='aptitude'?a.items.map(({prompt,answer,options,why},i)=>{
      const selected=options[answers[i]]??null;
      return {prompt,selected,answer,why,correct:selected===answer};
    }):undefined;
    return {review,...grade(a.items,answers.map((n,i)=>a.items[i].options[n])),total:a.items.length,skill:a.skill,level:a.level,source:a.source};
  }
  return {start,submit};
}
