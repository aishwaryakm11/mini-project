import {useEffect,useRef,useState} from 'react';
import api from '../services/apiClient.js';

const prompts=['Introduce yourself and describe your target role.','Explain your daily activities.','Describe your hobbies and interests and explain why you enjoy them.'];
function release(stream){stream?.getTracks().forEach(track=>track.stop());}

async function encode(blob){
  const context=new AudioContext({sampleRate:16000});
  try{
    const audio=await context.decodeAudioData(await blob.arrayBuffer());
    const signal=audio.getChannelData(0).subarray(0,90*16000);
    if(audio.sampleRate!==16000||signal.length<80000)throw Error();
    const bytes=new Uint8Array(signal.length*2),view=new DataView(bytes.buffer);
    let active=0,raw='';
    for(let i=0;i<signal.length;i++){
      const sample=Math.round(32767*Math.max(-1,Math.min(1,signal[i])));
      if(i%16===0&&Math.abs(sample)>160)active++;
      view.setInt16(i*2,sample,true);
    }
    if(active<400)throw Error();
    for(let i=0;i<bytes.length;i+=8192)raw+=String.fromCharCode(...bytes.subarray(i,i+8192));
    return btoa(raw);
  }finally{await context.close();}
}

export default function VoiceInterview({finish,setBusy}){
  const [round,advance]=useState(0),[clips,collect]=useState([]),[phase,setPhase]=useState('idle');
  const [error,setError]=useState(''),[seconds,time]=useState(0);
  const recorder=useRef(null),mounted=useRef(false),urls=useRef([]),attempt=useRef(null);
  const busy=phase!=='idle';
  useEffect(()=>{
    if(!clips.length&&phase!=='recording')return;
    function warn(e){e.preventDefault();e.returnValue=true;}
    function protect(e){
      const link=e.target.closest?.('a[href]');
      if(!link||e.ctrlKey||e.metaKey||link.target==='_blank')return;
      if(!window.confirm('Leave the interview and discard these recordings?')){
        e.preventDefault();e.stopPropagation();
      }
    }
    window.addEventListener('beforeunload',warn);
    document.addEventListener('click',protect,true);
    return ()=>{
      window.removeEventListener('beforeunload',warn);
      document.removeEventListener('click',protect,true);
    };
  },[clips,phase]);
  useEffect(()=>{
    mounted.current=true;
    return ()=>{
      mounted.current=false;
      const mic=recorder.current;
      if(mic?.state==='recording')mic.stop();
      release(mic?.stream);
      urls.current.forEach(url=>URL.revokeObjectURL(url));
    };
  },[]);
  useEffect(()=>{
    if(phase!=='recording')return;
    const start=Date.now(),timer=setInterval(()=>time(Math.floor((Date.now()-start)/1000)),500);
    const deadline=setTimeout(stop,90000);
    return ()=>{clearInterval(timer);clearTimeout(deadline);};
  },[phase]);
  function stop(){
    const mic=recorder.current;
    if(mic?.state==='recording'){setPhase('checking');mic.stop();}
    release(mic?.stream);
  }
  async function start(){
    setError('');setPhase('waiting');
    let stream;
    try{
      const {data}=await api.get('/health');
      if(!mounted.current)return;
      if(!data?.assessments?.interview_audio){
        setError('Interview evaluation is unavailable. Ask the project administrator to check the updated server and audio configuration.');
        setPhase('idle');return;
      }
    }catch{
      if(mounted.current){setError('Cannot reach the interview service. Check your connection and try again.');setPhase('idle');}
      return;
    }
    try{
      stream=await navigator.mediaDevices.getUserMedia({audio:true});
      if(!mounted.current){release(stream);return;}
      const mic=new MediaRecorder(stream),chunks=[];
      recorder.current=mic;
      mic.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
      mic.onerror=()=>{release(stream);setError('Recording failed. Try again.');setPhase('idle');};
      mic.onstop=async()=>{
        release(stream);
        if(!mounted.current)return;
        setPhase('checking');
        try{
          const blob=new Blob(chunks,{type:mic.mimeType});
          const encoded=await encode(blob);
          if(!mounted.current)return;
          if(urls.current[round])URL.revokeObjectURL(urls.current[round]);
          urls.current[round]=URL.createObjectURL(blob);
          const next=[...clips];next[round]=encoded;collect(next);
          attempt.current=null;
        }catch{setError('No usable audio. Speak clearly for at least five seconds and check your microphone.');}
        finally{if(mounted.current)setPhase('idle');}
      };
      time(0);mic.start();setPhase('recording');
    }catch{
      release(stream);setPhase('idle');
      setError('Microphone unavailable. Allow microphone access and use HTTPS or localhost.');
    }
  }
  async function submit(){
    setBusy(true);setPhase('submitting');setError('');
    try{
      attempt.current??=crypto.randomUUID();
      const {data}=await api.post('/assessments/review',{id:attempt.current,audio:clips},
        {signal:AbortSignal.timeout(120000),headers:{'Content-Type':'application/vnd.placement.interview+json'}});
      if(data?.source!=='Gemini'||!Number.isInteger(data.score)||data.answers?.length!==3)throw Error('Interview evaluation unavailable.');
      if(mounted.current)await finish(data);
    }catch(e){setError(e.message||'Unable to evaluate. Please try again.');}
    finally{setBusy(false);if(mounted.current)setPhase('idle');}
  }
  return <>
    <h3>Mock interview</h3><h4>Question {round+1} of 3</h4>
    <p style={{fontSize:"calc(1em + 2px)"}}><strong>{prompts[round]}</strong></p>
    <p>5 to 90 seconds per answer</p>
    {phase==='submitting'&&<p role="status">Evaluating all three answers. This can take up to two minutes. Keep this page open.</p>}
    {round===2&&<p>By submitting, you consent to Google processing your recordings for AI scoring. Human review is possible. Avoid personal details.</p>}
    {phase==='recording'?<><b>{Math.max(0,90-seconds)} seconds left </b><button onClick={stop}>Stop recording</button></>:
      <button disabled={busy} onClick={start}>{clips[round]?'Record again':phase==='waiting'?'Waiting for permission':'Start recording'}</button>}
    {error&&<p role="alert">{error}</p>}
    {clips[round]&&<audio controls src={urls.current[round]} aria-label="Your answer"/>}
    {round>0&&<button disabled={busy} onClick={()=>advance(round-1)}>Previous question</button>}
    {clips[round]&&(round<2?<button disabled={busy} onClick={()=>advance(round+1)}>Next question</button>:
      <button disabled={busy} onClick={submit}>{phase==='submitting'?'Evaluating…':'Submit interview'}</button>)}
  </>;
}
