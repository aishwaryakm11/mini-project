const drills={
  Teamwork:'Pick a team conflict. Write the two options considered, the decision and the result. Explain it to a peer in 90 seconds.',
  'Cloud Fundamentals':'Draw a web app with a load balancer, two servers and a database. Explain what happens when one server fails.',
  'Embedded Systems':'Sketch a button and LED circuit. Write a debounce routine and trace three consecutive input changes.',
  Linux:'Create three sample logs. Filter errors with grep and count distinct messages with sort and uniq.',
  Git:'In a practice repository, make two branches, change the same line, merge and resolve the conflict. Inspect the resulting history.',
  'C++':'Implement a frequency counter with a map and a vector. Compare memory use and test three repeated values.',
  C:'Reverse a character array in place. Check empty input, one character and an even-length string.',
  Adaptability:'Change one project requirement halfway through a 20-minute exercise. Explain what you kept, changed and tested.',
  'Time Management':'Plan a 30-minute test in three blocks. Track time per question and retry the two slowest ones.',
  'Critical Thinking':'List three possible causes for a slow page. For each, choose a measurement that could rule it out.',
  'Presentation Skills':'Give a two-minute project demo covering the problem, design and result. Ask a listener to repeat the main takeaway.',
  'Verbal Ability':'Read a short technical passage. Summarise it in three sentences and answer five inference questions.',
  Algorithms:'Implement binary search and a two-sum solution. Compare the time complexity with a linear scan and nested loops.',
  'Object-Oriented Programming':'Model a payment interface with two implementations. Explain how your design supports testing.',
  'Verbal Ability':'Edit a 100-word project summary for grammar, clarity and active voice. Ask a peer to summarize it.',
  Java:'Write a Java program to count repeated words using a HashMap. Test empty input and mixed case.',
  Python:'Build a Python word counter. Test punctuation, repeated words and an empty string.',
  SQL:'Write five queries joining students to applications. Include students with no applications and check the counts.',
  DBMS:'Design a student and application schema. Show how foreign keys prevent invalid records.',
  Communication:'Record a 90-second project introduction. Check clarity, your contribution and the outcome, then record a second take.',
  'Data Structures':'Solve a queue problem and a stack problem. Explain the time and space complexity of both.',
  'Problem Solving':'Solve two array problems from scratch. Test empty input, duplicates and negative numbers.',
  'Logical Reasoning':'Solve ten ordering puzzles in 20 minutes. Draw a diagram for each missed case.',
  'Quantitative Aptitude':'Solve ten ratio and percentage questions in 20 minutes. Redo missed calculations without a timer.'
};
function priorities(report){
  const targets=(report.skills||[]).filter(s=>s.score==null||s.score<75);
  const first=targets[0];
  const second=report.company?targets[1]:targets.slice(1).find(s=>s.score!=null&&s.score<50)??targets[1];
  const areas=report.areas||[];
  const needs=name=>{
    if(['Certificates','Achievements'].includes(name)&&areas.some(a=>a.name==='Achievements and certificates')){
      return (report.entries?.[name.toLowerCase()]??0)<3;
    }
    return areas.some(a=>a.name===name&&a.points<a.max);
  };
  function drill(item){
    return item?(drills[item.name]||'Practise three interview questions on '+item.name+'. Explain one answer with a concrete example.') :
      'Choose a target role and solve two unfamiliar interview questions under a 30-minute limit.';
  }
  const evidence=needs('Projects')?['Build project evidence','Build a small placement tracker. Document your contribution, three test cases and a demo. Add it to your profile once complete.']:
    needs('Internships')?['Prepare internship applications','Match one project to two internship listings and tailor a resume bullet for each. Record experience only after doing the work.']:
    needs('Certificates')?['Demonstrate course skills','Complete a relevant short course, reproduce one exercise independently and attach the earned certificate.']:
    needs('Achievements')?['Document an outcome','Enter a coding challenge. Save your result and document a measurable achievement if earned.']:
    ['Defend a project','Give a five-minute demo and answer three questions about your design choices.'];
  return [
    [first?'Focus on '+first.name:'Check your strongest skills',(first?.score===null?'Record a baseline first. ':'')+drill(first),first?.name],
    [second?'Practise '+second.name:'Apply what you learned',drill(second),second?.name],
    evidence,
    ['Check progress','Complete a 30-minute mock interview. '+(first?'Recheck '+first.name+' against '+(first.score==null?'your first attempt':first.score+'/100')+' using fresh questions. ':'Review the answers you found hardest. ')+'Compare your updated score with '+report.score+'/100 and choose your next gap.']
  ];
}


export function tasks(report){
  const base=priorities(report);
  const role=report.company?.name||'your target role';
  const first=base[0][2]||'problem solving',second=base[1][2]||'technical communication';
  const focus=report.skills?.find(s=>s.name===first);
  const assessment=first==='Communication'?'three-answer voice interview':first==='Quantitative Aptitude'?'30-question aptitude test':'10-question assessment on '+first;
  return [
    [focus?.score!=null?'Review your '+focus.score+'/100 baseline for '+first+' and identify two error types.':'Take the '+assessment+' and record the result.',
     base[0][1],'Explain two mistakes and write a corrected example for each.','Retake the '+assessment+' and aim for 80%.'],
    ['Choose a '+second+' exercise relevant to '+role+' and define a success criterion.',base[1][1],
     'Solve a second example in 20 minutes without notes. Record your method.',
     'Compare both attempts and explain one improvement in 90 seconds.'],
    [base[2][1],'Write two bullet points describing the problem and your contribution.',
     'Demonstrate one use of '+first+' or '+second+' in a project or short exercise.',
     'Ask a peer to review your example against the requirements of '+role+' and revise one point.'],
    ['Prepare three questions covering '+first+', '+second+' and your project.',
     'Record a 90-second response to each question. Review clarity and examples.',
     'Repeat the '+assessment+' and compare your results.',base[3][1]]
  ];
}
export function plan(report){
  const steps=tasks(report);
  return priorities(report).map(([title,,skill],i)=>[title,steps[i].join(' '),skill]);
}
