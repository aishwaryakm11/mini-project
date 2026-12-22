// Completeness measures saved evidence, independently of prediction weights.
export function completion(profile,{aptitude=false,interview=false}={}) {
  const a=profile.academics??{};
  const present=value=>value!=null&&String(value).trim()!=='';
  const checks=[
    ['name and USN',5,present(profile.full_name)&&present(profile.usn)],
    ['email',5,present(profile.email)],
    ['department and batch',5,present(profile.department)&&present(profile.batch_year)],
    ['CGPA',5,present(a.cgpa)],
    ['10th marks',3,present(a.tenth_marks)],
    ['12th marks',3,present(a.twelfth_marks)],
    ['backlog information',4,present(a.backlog_count)],
    ['a technical skill with proficiency',20,profile.skills?.some(s=>
      present(s.name??s.skill?.name??s.skill_id)&&s.category!=='soft'&&
      !/^(communication( skills)?|(quantitative )?aptitude)$/i.test((s.name??s.skill?.name??'').trim())&&
      ['beginner','intermediate','advanced'].includes(s.level)),'skill'],
    ['a project',10,profile.projects?.some(p=>present(p.title))],
    ['an internship',10,profile.internships?.some(i=>present(i.company_name)&&present(i.role_title)&&i.duration_months>0)],
    ['an achievement',5,profile.achievements?.some(a=>present(a.title))],
    ['a certificate',5,profile.certificates?.some(c=>present(c.title))],
    ['the aptitude assessment',10,aptitude,'aptitude'],
    ['the communication interview',10,interview,'interview']
  ];
  const pending=checks.filter(([, ,ok])=>!ok);
  return {
    score:checks.reduce((sum,[,weight,ok])=>sum+(ok?weight:0),0),
    missing:pending.map(([name])=>name),
    // Custom skills and some completed assessments are browser-only.
    localChecks:pending.filter(row=>row[3]).map(([name,weight,,id])=>({id,name,weight}))
  };
}
