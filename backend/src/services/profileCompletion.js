export function completion(profile) {
  const a=profile.academics??{};
  const present=value=>value!=null&&String(value).trim()!=='';
  const checks=[
    ['name and USN',20,present(profile.full_name)&&present(profile.usn)],
    ['email',15,present(profile.email)],
    ['department and batch',15,present(profile.department)&&present(profile.batch_year)],
    ['CGPA',15,present(a.cgpa)],
    ['10th marks',10,present(a.tenth_marks)],
    ['12th marks',10,present(a.twelfth_marks)],
    ['backlog information',15,present(a.backlog_count)]
  ];
  return {
    score:checks.reduce((sum,[,weight,ok])=>sum+(ok?weight:0),0),
    missing:checks.filter(([, ,ok])=>!ok).map(([name])=>name)
  };
}
