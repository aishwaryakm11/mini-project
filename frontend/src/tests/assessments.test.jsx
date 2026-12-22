import {assessments} from '../../../backend/src/ai/assessment.js';
import {it,expect,vi,beforeEach,afterEach} from 'vitest';
import {render,screen,fireEvent,within,cleanup} from '@testing-library/react';
import {MemoryRouter,Routes,Route} from 'react-router-dom';
import OverallPage from '../pages/OverallPage.jsx';
import {createQuiz,quizzes,grade} from '../../../backend/src/ai/questionBank.js';
import Assessments from '../pages/Assessments.jsx';
import PredictionPage from '../pages/PredictionPage.jsx';
import {StudentDashboard} from '../pages/Dashboards.jsx';
import {results,update,proficiency} from '../services/practice.js';
import api from '../services/apiClient.js';

vi.mock('../hooks/useAuth.jsx',()=>({useStudentId:()=>'student-one'}));
vi.mock('../services/apiClient.js',()=>({default:{get:vi.fn(),post:vi.fn()}}));
const click=name=>{
  fireEvent.click(screen.getByRole('button',{name}));
};
const mount=()=>render(<MemoryRouter><Assessments/></MemoryRouter>);
const scoreData=score=>({
  overall_readiness:{score,missing:[],confirmEmpty:[],areas:[],companyCount:1,academicStatus:'Eligible'},
  current_scores:[{company:{id:'c',name:'Demo'},score,skills:[],areas:[],eligibility:{status:'Eligible',reasons:[]}}]
});
beforeEach(()=>{
  localStorage.clear();
  const quiz=assessments(null,()=>String(Math.random()));
  api.post.mockImplementation(async(path,body)=>({data:path==='/assessments/start'?await quiz.start('student-one',body):path==='/assessments/submit'?quiz.submit('student-one',body):{...scoreData(82),profile:{full_name:'Test'},latest_predictions:[],history_count:0,profile_completion:{score:60}}}));
  api.get.mockImplementation(async path=>{
    if(path==='/health')return {data:{assessments:{interview_audio:true}}};
    if(path==='/profile/me')return {data:{skills:['Java','Communication','Problem Solving'].map(skill_id=>({skill_id,level:'beginner'})),internships:[],projects:[],achievements:[]}};
    if(path==='/skills')return {data:['Java','Communication','Problem Solving'].map(id=>({id,name:id}))};
    if(path==='/certificates')return {data:[],meta:{total:0}};
    return {data:{...scoreData(55),profile:{full_name:'Test'},latest_predictions:[],history_count:0,profile_completion:{score:60}}};
  });
});
afterEach(()=>{cleanup();vi.restoreAllMocks();vi.unstubAllGlobals();vi.clearAllMocks();});

it('offers both actions on a new skill and can start a quiz without a manual score',async()=>{
  api.get.mockImplementation(async path=>({data:path==='/profile/me'
    ?{numeric_scores:true,skills:[],projects:[],internships:[],achievements:[]}
    :path==='/skills'?[{id:'java',name:'Java'}]:[],meta:{total:1}}));
  api.put=vi.fn(async (_,data)=>({data}));
  mount();await screen.findByText('Add skill');click('Add skill');
  fireEvent.change(screen.getByLabelText('Skill'),{target:{value:'java'}});
  expect(screen.getByText('Manual entry')).toBeEnabled();
  expect(screen.queryByLabelText('Proficiency level')).toBeNull();
  fireEvent.click(screen.getByText('Take Assessment'));
  await screen.findByText('Submit quiz');
  expect(api.put).not.toHaveBeenCalled();
  expect(api.post).toHaveBeenCalledWith('/assessments/start',{skill:'Java'});
  expect(screen.getAllByRole('radio')).toHaveLength(40);
  vi.spyOn(window,'confirm').mockReturnValue(true);
  click('Cancel');
  expect(results('student-one')).toEqual([]);
  click('Remove entry');
});

it('derives quiz proficiency at both boundaries',()=>{
  expect([0,49,50,79,80,100].map(proficiency)).toEqual(['beginner','beginner','intermediate','intermediate','advanced','advanced']);
});

it('saves the derived level after a mixed quiz while retaining the exact score',async()=>{
  api.get.mockImplementation(async path=>({data:path==='/profile/me'
    ?{skills:[],projects:[],internships:[],achievements:[]}
    :path==='/skills'?[{id:'java',name:'Java'}]:[],meta:{total:1}}));
  api.put=vi.fn(async (_,data)=>({data}));
  mount();await screen.findByText('Add skill');click('Add skill');
  fireEvent.change(screen.getByLabelText('Skill'),{target:{value:'java'}});
  click('Start Java');await screen.findByText('Submit quiz');
  const questions=createQuiz('Java');
  for(const [label,n] of [['Easy',3],['Medium',4],['Difficult',3]])
    expect(screen.getAllByText(label)).toHaveLength(n);
  const blocks=screen.getAllByRole('group').filter(group=>group.querySelector('input[type="radio"]'));
  blocks.forEach((block,i)=>{
    const q=questions[i];
    fireEvent.click(within(block).getByLabelText(i<8?q.answer:q.options.find(v=>v!==q.answer)));
  });
  click('Submit quiz');
  await screen.findByText('Profile saved.');
  expect(api.put.mock.calls[0][1].skills).toEqual([{skill_id:'java',level:'advanced',manual_score:null}]);
  expect(results('student-one')[0].score).toBe(80);
  expect(screen.getByText(/8\/10 .* Advanced .* Assessed/)).toBeInTheDocument();
});

it('saves a manually selected custom skill level without numeric entry',async()=>{
  mount();await screen.findByText('Add skill');click('Add skill');
  fireEvent.change(screen.getAllByLabelText('Skill').at(-1),{target:{value:'custom'}});
  fireEvent.change(screen.getByLabelText('Skill name'),{target:{value:'Cloud Testing'}});
  click('Manual Cloud Testing');
  fireEvent.change(screen.getByLabelText('Proficiency level'),{target:{value:'intermediate'}});
  click('Save proficiency');
  await screen.findByText('Profile saved.');
  expect(results('student-one')).toContainEqual({skill:'Cloud Testing',score:60,source:'Self-declared'});
});

it('uses one latest completed attempt per account, including zero',async()=>{
  mount();
  await screen.findByText('Add skill');click('Manual Java');
  api.put=vi.fn(async (_,data)=>({data}));
  fireEvent.change(screen.getByLabelText('Proficiency level'),{target:{value:'intermediate'}});
  expect(screen.queryByLabelText('Manual score out of 100')).toBeNull();
  click('Save proficiency');
  await screen.findByText('Profile saved.');
  expect(api.put.mock.calls[0][1].skills[0]).toMatchObject({level:'intermediate',manual_score:null});
  click('Start Java');await screen.findByText('Submit quiz');
  expect(screen.getByText('Submit quiz')).toBeDisabled();
  vi.spyOn(window,'confirm').mockReturnValue(true);
  click('Cancel');
  expect(results('student-one')).toEqual([]);
  for(const score of [100,0]){
    click('Start Java');await screen.findByText('Submit quiz');
    const questions=createQuiz('Java');
    screen.getAllByRole('group').filter(group=>group.querySelector('input[type="radio"]')).forEach((group,i)=>{
      const q=questions[i];
      fireEvent.click(within(group).getByLabelText(score?q.answer:q.options.find(v=>v!==q.answer)));
    });
    click('Submit quiz');
    await screen.findByText('Add skill');
    expect(results('student-one')).toMatchObject([{skill:'Java',source:'Quiz',level:'mixed',score}]);
  }
  expect(results('student-two')).toEqual([]);
  expect(()=>update('student-one','Java',{score:90,source:'Manual'})).toThrow();
  click('Remove Java');
  expect(results('student-one')).toEqual([]);
});
it('grades ten unique questions per quiz with the required weights',()=>{
  for(const skill of quizzes){
    const items=createQuiz(skill);
    expect(new Set(items.map(q=>q.prompt)).size).toBe(10);
    expect(items.map(q=>q.marks)).toEqual(Array(10).fill(1));
    expect(grade(items,items.map(q=>q.answer)).score).toBe(10);
    expect(grade(items,items.slice(0,6).map(q=>q.answer)).score).toBe(6);
  }
});
it('requires checked or skipped coding tasks before submission',async()=>{
  mount();await screen.findByText('Add skill');click('Coding practice');
  expect(screen.getByText('Submit code')).toBeDisabled();
  for(let i=0;i<10;i++)fireEvent.click(screen.getByText('Skip'));
  click('Submit code');
  await screen.findByText('Add skill');
  expect(results('student-one')[0].score).toBe(0);
});
it('does not accept a manual communication score when the microphone is unavailable',async()=>{
  mount();await screen.findByText('Add skill');click('Start interview');click('Start recording');
  expect(await screen.findByRole('alert')).toHaveTextContent('Microphone unavailable');
  expect(screen.queryByText('Submit self-review')).toBeNull();
  expect(results('student-one')).toEqual([]);
});
it('releases the microphone and rejects unusable audio without saving marks',async()=>{
  const stop=vi.fn();
  const stream={getTracks:()=>[{stop}]};
  vi.stubGlobal('navigator',{mediaDevices:{getUserMedia:async()=>stream}});
  vi.stubGlobal('MediaRecorder',class {
    constructor(s){this.stream=s;}
    start(){this.state='recording';}
    stop(){this.state='inactive';this.ondataavailable({data:new Blob(['voice'])});this.onstop();}
  });
  const revoke=vi.fn();
  vi.stubGlobal('URL',class extends URL {static createObjectURL(){return 'blob:audio';} static revokeObjectURL=revoke;});
  mount();await screen.findByText('Add skill');click('Start interview');click('Start recording');
  fireEvent.click(await screen.findByText('Stop recording'));
  expect(stop).toHaveBeenCalled();
  expect(await screen.findByRole('alert')).toHaveTextContent('No usable audio');
  expect(api.post).not.toHaveBeenCalled();
  expect(results('student-one')).toEqual([]);
});
it('prevents recording if the backend has not loaded interview support',async()=>{
  mount();await screen.findByText('Add skill');click('Start interview');
  api.get.mockResolvedValueOnce({data:{assessments:{gemini_configured:true}}});
  click('Start recording');
  expect(await screen.findByRole('alert')).toHaveTextContent('Interview evaluation is unavailable');
  expect(api.post).not.toHaveBeenCalled();
  expect(results('student-one')).toEqual([]);
});
it('submits three audio clips, preserves them on failure and uses only the server grade',async()=>{
  const stop=vi.fn();
  vi.stubGlobal('navigator',{mediaDevices:{getUserMedia:async()=>({getTracks:()=>[{stop}]})}});
  vi.stubGlobal('MediaRecorder',class {
    constructor(stream){this.stream=stream;}
    start(){this.state='recording';}
    stop(){this.state='inactive';this.ondataavailable({data:new Blob(['voice'])});this.onstop();}
  });
  vi.stubGlobal('AudioContext',class {
    async decodeAudioData(){return {sampleRate:16000,getChannelData:()=>new Float32Array(80000).fill(.1)};}
    async close(){}
  });
  vi.stubGlobal('Blob',class {size=10;async arrayBuffer(){return new ArrayBuffer(10);}});
  const revoke=vi.fn();
  vi.stubGlobal('URL',class extends URL {static createObjectURL(){return 'blob:answer';} static revokeObjectURL=revoke;});
  mount();await screen.findByText('Add skill');click('Start interview');
  for(let q=1;q<=3;q++){
    expect(screen.getByText('Question '+q+' of 3')).toBeInTheDocument();
    const prompt=['Introduce yourself and describe your target role.','Explain your daily activities.','Describe your hobbies and interests and explain why you enjoy them.'][q-1];
    expect(screen.getByText(prompt).tagName).toBe('STRONG');
    click('Start recording');fireEvent.click(await screen.findByText('Stop recording'));
    await screen.findByLabelText('Your answer');
    if(q<3)click('Next question');
  }
  api.post.mockRejectedValueOnce(Error('Quota reached'));
  click('Submit interview');
  expect(await screen.findByRole('alert')).toHaveTextContent('Quota reached');
  expect(results('student-one')).toEqual([]);
  const [path,body,options]=api.post.mock.calls[0];
  expect(path).toBe('/assessments/review');
  expect(Object.keys(body).sort()).toEqual(['audio','id']);
  expect(body.audio).toHaveLength(3);
  expect(options.headers['Content-Type']).toBe('application/vnd.placement.interview+json');
  api.post.mockResolvedValueOnce({data:{score:80,source:'Gemini',level:'interview',skill:'Communication',
    answers:[1,2,3].map(question=>({question,score:80,strength:'Clear evidence',improve:'Shorten introduction'}))}});
  click('Submit interview');
  expect(await screen.findByText('Communication 80/100')).toBeInTheDocument();
  expect(results('student-one')).toMatchObject([{skill:'Communication',source:'Gemini',score:80,level:'interview'}]);
  expect(revoke).toHaveBeenCalledTimes(3);
  expect(results('student-two')).toEqual([]);
});
it('uses practice scores on dashboard and separates saved reports',async()=>{
  update('student-one','Java',{score:75,source:'Quiz'});
  const page=render(<MemoryRouter><StudentDashboard/></MemoryRouter>);
  await screen.findByText('82 / 100 preparation points');
  page.unmount();
  render(<MemoryRouter initialEntries={['/c']}><Routes><Route path="/:companyId" element={<PredictionPage/>}/></Routes></MemoryRouter>);
  await screen.findByText('Demo Placement Readiness Score');
  expect(screen.queryByText('Save assessment and roadmap')).toBeNull();
  click('View saved profile score');
  await screen.findByText('Demo Placement Readiness Score');
  expect(api.get).toHaveBeenCalledWith('/dashboard/readiness');
  expect(screen.getByText('Save assessment and roadmap')).toBeEnabled();
});

it('opens the report before any attempts and adapts the weekly priorities',async()=>{
  const renderReport=()=>render(<MemoryRouter initialEntries={['/overall-readiness']}><Routes>
    <Route path="/" element={<Assessments/>}/>
    <Route path="/overall-readiness" element={<OverallPage/>}/>
  </Routes></MemoryRouter>);
  for(const value of [20,90]){
    const data=scoreData(value);
    data.overall_readiness.skills=[{name:'SQL',score:value,roles:2},{name:'Java',score:null,roles:1}];
    api.get.mockImplementation(async path=>path==='/profile/me'?{data:{skills:[],internships:[],projects:[],achievements:[]}}:path==='/dashboard/readiness'?{data}:{data:[],meta:{total:0}});
    const page=renderReport();
    await screen.findByText('View Your 4-Week Personalized Roadmap');
    expect(screen.queryByText(/unrated/i)).toBeNull();
    expect(screen.queryByText(/Model and limitations/i)).toBeNull();
    expect(screen.queryByText('How Your Score Works')).toBeNull();
    expect(screen.getByText('SHAP analysis is unavailable for this report.')).toBeInTheDocument();
    expect(screen.getByText('Strengths')).toBeInTheDocument();
    expect(screen.getByText('Weaknesses to work on')).toBeInTheDocument();
    page.unmount();
    const plan=render(<MemoryRouter><OverallPage view="roadmap"/></MemoryRouter>);
    await screen.findByText('Focus on '+(value===20?'SQL':'Java'));
    plan.unmount();
  }
});
it('explains missing details without inventing a score',async()=>{
  api.get.mockResolvedValue({data:{overall_readiness:{missing:['internship status']}}});
  render(<MemoryRouter><OverallPage/></MemoryRouter>);
  await screen.findByText(/Internships are optional/);
  expect(screen.queryByText(/Complete your internship/)).toBeNull();
  expect(screen.queryByText('Week 1')).toBeNull();
});

it('submits a partial aptitude attempt automatically and shows the complete review',async()=>{
  mount();await screen.findByText('Add skill');click('Start aptitude');
  await screen.findByRole('timer');
  const choices=screen.getAllByRole('radio');
  expect(choices).toHaveLength(120);
  fireEvent.click(choices[0]);
  vi.spyOn(Date,'now').mockReturnValue(Date.now()+1800001);
  const review=await screen.findByText('Review all answers',{}, {timeout:4000});
  fireEvent.click(review);
  expect(screen.getAllByText('Unanswered')).toHaveLength(29);
  expect(api.post.mock.calls.filter(([path])=>path==='/assessments/submit')).toHaveLength(1);
  expect(results('student-one')[0].level).toBe('aptitude');
});
