import api from './apiClient.js';

// Quiz results are normalized to 0-100 before applying the same bands as manual marks.
export const proficiency=score=>score>=80?'advanced':score>=50?'intermediate':'beginner';
export function levelLabel(level){
  return level?level[0].toUpperCase()+level.slice(1):'';
}

const key = owner => 'placeiq.practice.v1.' + owner;
const valid = r => typeof r?.skill === 'string' && r.skill.length > 0 && r.skill.length <= 100
  && Number.isInteger(r.score) && r.score >= 0 && r.score <= 100
  && ['Manual','Quiz','Coding','Self-review','Gemini'].includes(r.source);

export function scores(owner) {
  if (!owner) return [];
  try {
    const rows = JSON.parse(localStorage.getItem(key(owner)) || '[]');
    return Array.isArray(rows) ? rows.filter(valid) : [];
  } catch { return []; }
}

export function update(owner,skill,result) {
  if (!owner) throw Error('Sign in to record a score.');
  const current = scores(owner);
  const next = current.filter(r => r.skill !== skill);
  if (result) {
    if (!valid({...result,skill})) throw Error('Enter a whole number from 0 to 100.');
    if (result.source === 'Manual' && current.some(r => r.skill === skill && r.source !== 'Manual'))
      throw Error('Remove your assessment first to use a manual score.');
    next.push({skill,updated:Date.now(),archived:result.archived,score:result.score,source:result.source,...(result.level?{level:result.level}:{})});
  }
  if (next.length) localStorage.setItem(key(owner),JSON.stringify(next));
  else localStorage.removeItem(key(owner));
  return next;
}

export const customKey=owner=>'placement.custom.v1.'+owner;
export function customSkills(owner){
  const rows=JSON.parse(localStorage.getItem(customKey(owner))||'[]');
  if(!Array.isArray(rows))throw Error('Cannot load browser skills.');
  return rows;
}
export function results(owner){
  const rows=scores(owner).filter(r=>r.level!=='self-review');
  if(!owner)return rows;
  try{
    for(const {name,level} of customSkills(owner)){
      if(!/^communication( skills)?$/i.test(name)&&!rows.some(r=>r.skill===name))rows.push({skill:name,source:'Self-declared',score:{beginner:30,intermediate:60,advanced:90}[level]});
    }
  }catch{/* Storage disabled */}
  return rows;
}
export function readiness(owner,rows=results(owner),dashboard=false) {
  const payload={scores:rows.map(({skill,score})=>({skill,score}))};
  const path=dashboard?'/dashboard/student':rows.length?'/dashboard/practice':'/dashboard/readiness';
  return rows.length?api.post(path,payload):api.get(path);
}

export function pendingAssessments(rows){
  const missing=[];
  if(!rows.some(r=>r.level==='aptitude'&&r.skill==='Quantitative Aptitude'))missing.push('aptitude');
  if(!rows.some(r=>r.level==='interview'&&r.source==='Gemini'&&r.skill==='Communication'))missing.push('communication');
  return missing;
}

// Merge the signed-in student's saved browser entries into the server checklist.
// Never count a draft, a manual communication level or a quiz for another skill.
export function studentCompletion(owner,base){
  if(!owner||!base?.localChecks?.length)return base;
  const pending=pendingAssessments(results(owner));
  let skill=false;
  try{
    skill=customSkills(owner).some(s=>s.name?.trim()&&
      !/^(communication( skills)?|(quantitative )?aptitude)$/i.test(s.name.trim())&&
      ['beginner','intermediate','advanced'].includes(s.level));
  }catch{/* Unavailable browser storage cannot supply evidence. */}
  const done={skill,aptitude:!pending.includes('aptitude'),interview:!pending.includes('communication')};
  const completed=base.localChecks.filter(c=>done[c.id]);
  return {
    score:completed.reduce((sum,c)=>sum+c.weight,base.score),
    missing:base.missing.filter(name=>!completed.some(c=>c.name===name))
  };
}
