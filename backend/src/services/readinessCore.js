// Same inference and score policy for the API and the isolated offline demo.
export function createScorer(models,version){
  const titles = ['Required skills','Preferred skills','Projects','Internships','Certificates','Achievements'];
  const levels = {beginner:30,intermediate:60,advanced:90};
  const round = n => Math.round(n*10)/10;
  const mean = values => values.reduce((sum,n)=>sum+n,0)/values.length;
  const clean = value => String(value ?? '').trim().toLowerCase().replace(/\s+/g,' ');

  // Non-negative weights and monotone activations prevent score reversals.
  // Normalise at the exact endpoints for the role's applicable categories.
  function infer(scope,points) {
    let a = points.map(n=>n/100);
    for(const {w,b} of models[scope]){
      a = w.map((row,j)=>Math.max(0,row.reduce((sum,v,i)=>sum+v*a[i],b[j])));
    }
    return a[0];
  }
  function foundation(profile){
    const skill=profile.skills.find(s=>['aptitude','quantitative aptitude'].includes(clean(s.name??s.skill?.name)));
    return [profile.aptitude_score??skill?.assessed_score??skill?.manual_score??levels[skill?.level]??null,
      profile.communication_level==null?null:round(profile.communication_level*20)];
  }
  const separate=['Quantitative Aptitude','Communication'];
  // Exact single-reference SHAP. Enumerate the 256 coalitions of the eight
  // areas, reusing network outputs for the four combinations of add-ons.
  function explain(points,maxima,extra,network){
    const inputs=[...points,...extra],names=[...titles,...separate];
    const half=[...maxima,7.5,7.5].map(v=>v/2);
    const n=inputs.length,size=1<<n;
    const weights=[1/n];
    for(let k=1;k<n;k++)weights.push(weights[k-1]*k/(n-k));
    const base=[],count=new Uint8Array(size),scores=[];
    for(let mask=0;mask<size;mask++){
      const values=inputs.map((v,i)=>mask&(1<<i)?v:half[i]);
      const subset=mask&63;
      if(mask<64)base.push(network(values.slice(0,6)));
      if(mask)count[mask]=count[mask&(mask-1)]+1;
      scores.push(round(base[subset]+values[6]+values[7]));
    }
    const effects=names.map((name,i)=>{
      let value=0;
      for(let mask=0;mask<size;mask++){
        if(!(mask&(1<<i)))value+=weights[count[mask]]*(scores[mask|(1<<i)]-scores[mask]);
      }
      return {name,value};
    }).filter((_,i)=>half[i]>0);
    return {baseline:scores[0],effects};
  }
  function report(scope,ratios,maxima,profile) {
    const points = ratios.map((v,i)=>v*maxima[i]);
    const zero = infer(scope,points.map(()=>0));
    const full = infer(scope,maxima);
    // Retain the six trained inputs. Reserve 15 points outside the network.
    const available=maxima.reduce((sum,n)=>sum+n,0);
    const network=values=>full>zero?available*Math.max(0,Math.min(1,(infer(scope,values)-zero)/(full-zero))):0;
    const extra=foundation(profile).map(v=>(v??0)*7.5/100);
    const score=round(network(points)+extra[0]+extra[1]);
    const areas = titles.map((name,i)=>({name,points:round(points[i]),max:round(maxima[i])})).filter(a=>a.max>0);
    separate.forEach((name,i)=>areas.push({name,max:7.5,points:round(extra[i])}));
    const result={score,areas,model_version:version};
    if(scope==='overall')result.shap=explain(points,maxima,extra,network);
    return result;
  }

  function groups(profile,company,collect){
    const held = new Map(profile.skills.map(s=>[s.skill_id,s.assessed_score ?? s.manual_score ?? levels[s.level] ?? 0]));
    const required=[],preferred=[],entries=[];
    const seen=new Set();
    for(const t of company.target_skills){
      if(seen.has(t.skill_id) || /^(communication( skills)?|(quantitative )?aptitude)$/.test(clean(t.skill?.name))) continue;
      seen.add(t.skill_id);
      entries.push({name:t.skill?.name||t.skill_id,score:held.get(t.skill_id)??null,index:t.importance==='required'?0:1});
      (t.importance==='required'?required:preferred).push((held.get(t.skill_id)??0)/100);
    }
    const weights=[required.length?55:0,preferred.length?15:0];
    if(collect){
      const maxima=distribute({weights},70);
      for(const entry of entries) collect(entry,maxima[entry.index]/(entry.index?preferred:required).length);
    }
    return {ratios:[required.length?mean(required):0,preferred.length?mean(preferred):0],weights};
  }
  function distribute({weights},total){
    const sum=weights[0]+weights[1];
    return weights.map(w=>sum?w*total/sum:0);
  }
  const equivalents = new Map([
    ['sql',['mysql','postgresql','postgres','sqlite','mariadb','t-sql']],
    ['object-oriented programming',['oop','oops','object oriented programming']],
    ['data structures',['dsa','data structure']],
    ['algorithms',['dsa','algorithm']],
    ['cloud fundamentals',['aws','azure','google cloud','gcp']],
    ['dbms',['database management system','mysql','postgresql','sqlite']],
    ['embedded systems',['arduino','esp32','microcontroller']],
    ['python',['python3']]
  ]);
  function experience(profile,company,evidence){
    const terms=company?.target_skills.map(t=>clean(t.skill?.name)).filter(Boolean).flatMap(term=>[term,...(equivalents.get(term)??[])])??[];
    const tokens = value => ' '+clean(value).replace(/\.(?![a-z0-9])|[^a-z0-9+#.]+/g,' ')+' ';
    const match=text=>{
      const normalized=tokens(text);
      return terms.filter(term=>normalized.includes(tokens(term)));
    };
    function count(items,key,describe){
      const keys=new Set(),matched=new Set();
      for(const item of items){
        const id=clean(key(item)).replace(/[^\p{L}\p{M}\p{N}+#]+/gu,' ').trim();
        if(!id)continue;
        const hits=company?match(describe(item)):[];
        if(company&&!hits.length)continue;
        keys.add(id);
        hits.forEach(term=>matched.add(term));
      }
      evidence?.push({total:items.length,count:keys.size,terms:[...matched]});
      return keys.size;
    }
    return [
      count(profile.projects,p=>p.title,p=>[p.title,p.description,...(p.tech_stack??[])].join(' ')),
      count(profile.internships??[],i=>i.company_name+' '+i.role_title,i=>[i.company_name,i.role_title,i.description].join(' ')),
      count(profile.certificates??[],c=>c.title,c=>c.title),
      count(profile.achievements,a=>a.title,a=>[a.title,a.description].join(' ')),
    ];
  }
  const progress=(counts,caps)=>counts.map((v,i)=>caps[i]?Math.min(1,v/caps[i]):0);
  function companyReadiness(profile,company){
    const r=company.requirements;
    const caps=[r.min_projects,r.min_internships,r.min_certificates,3];
    const maxima=[5,5,3,2].map((v,i)=>caps[i]?v:0);
    const skills=groups(profile,company);
    const skillMax=distribute(skills,85-maxima.reduce((s,v)=>s+v,0));
    const evidence=[];
    const counts=experience(profile,company,evidence);
    const ratios=[...skills.ratios,...progress(counts,caps)];
    return {...report('company',ratios,[...skillMax,...maxima],profile),counts,ratios,evidence:evidence.map((entry,i)=>({...entry,name:titles[i+2],target:caps[i]}))};
  }

  function eligibility(a,r){
    if(!a || [a.cgpa,a.tenth_marks,a.twelfth_marks,a.backlog_count].some(x=>x==null))
      return {status:'Academics incomplete',reasons:[]};
    const reasons=[];
    if(a.cgpa<r.min_cgpa) reasons.push('Minimum CGPA '+r.min_cgpa);
    if(a.tenth_marks<r.min_tenth_marks) reasons.push('Class 10 minimum '+r.min_tenth_marks+'%');
    if(a.twelfth_marks<r.min_twelfth_marks) reasons.push('Class 12 minimum '+r.min_twelfth_marks+'%');
    if(a.backlog_count>r.max_backlogs) reasons.push('Maximum active backlogs '+r.max_backlogs);
    return {status:reasons.length?'Academically ineligible':'Academically eligible',reasons};
  }

  function overallReadiness(profile,catalog){
    const missing=[];
    const active=catalog.filter(c=>c.is_active!==false&&c.requirements&&c.target_skills.length);
    if(!active.length) missing.push('an active company with skill requirements');
    const backlogs=profile.academics?.backlog_count;
    const academicStatus=backlogs==null?'Backlog status unavailable':backlogs?'Active backlog · not eligible for overall clearance':'No active backlogs';
    if(missing.length) return {missing,academicStatus};
    // Share each role's available skill points equally within its requirement group.
    const details=new Map();
    function collect({name,score},weight){
      const item=details.get(name)??{name,score,roles:0,weight:0};
      item.roles++;
      item.weight+=weight/active.length;
      details.set(name,item);
    }
    const all=active.map(c=>groups(profile,c,collect));
    foundation(profile).forEach((score,i)=>details.set(separate[i],{name:separate[i],score,roles:active.length,weight:7.5}));
    const skills=[...details.values()].map(({weight,...item})=>({...item,
      points:round(weight*(item.score??0)/100),maxPoints:round(weight),
      remaining:round(weight*(1-(item.score??0)/100))
    })).sort((a,b)=>b.remaining-a.remaining||b.roles-a.roles||a.name.localeCompare(b.name));
    const maxima=all.map(g=>distribute(g,70));
    const avg=[0,1].map(i=>mean(maxima.map(m=>m[i])));
    const values=avg.map((max,i)=>max?mean(all.map((g,j)=>g.ratios[i]*maxima[j][i]))/max:0);
    const result=report('overall',[...values,...progress(experience(profile),[2,1,3,3])],[...avg,5,5,3,2],profile);
    const gap=result.areas.reduce((a,b)=>a.max-a.points>b.max-b.points?a:b);
    return {...result,skills,missing,academicStatus,companyCount:active.length,
      confirmEmpty:['skills','projects'].filter(key=>!profile[key].length),
      nextStep:gap.max===gap.points?'Choose a company to review its requirements.':'Focus on '+gap.name.toLowerCase()+' first.'};
  }
  return {overallReadiness,companyReadiness,eligibility};
}
