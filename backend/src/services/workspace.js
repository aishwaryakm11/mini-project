import {z} from 'zod';
import {AppError} from '../utils/errors.js';

const scope=z.string().regex(/^(overall|[0-9a-f-]{36})$/);
const event=z.object({id:z.string().uuid(),revision:z.number().int(),date:z.string().regex(/^\d{4}-\d{2}-\d{2}$/),time:z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),title:z.string().trim().min(1).max(100),type:z.string().max(40)}).strict();
const base={scope,revision:z.string().uuid().nullable()};
export const change=z.discriminatedUnion('kind',[
 z.object({...base,kind:z.literal('events'),scope:z.literal('overall'),payload:z.array(event).max(500)}).strict(),
 z.object({...base,kind:z.literal('tasks'),scope:z.union([scope,z.literal('personal')]),payload:z.array(z.string().max(500)).max(80)}).strict(),
 z.object({...base,kind:z.literal('plans'),payload:z.array(z.object({score:z.number().min(0).max(100),date:z.number().int(),weeks:z.array(z.array(z.string().max(800)).length(4)).length(4)})).max(8)}).strict()
]);
export const removal=z.object({skill:z.string().trim().min(1).max(100),id:z.string().uuid()}).strict();
const tables={events:'student_calendar_events',tasks:'roadmap_tasks',plans:'student_roadmaps'};
export function workspace(db,enabled){
 function check(owner){
   if(!enabled||!owner)throw new AppError('NOT_FOUND','Account storage unavailable.');
 }
 async function load(owner){
   check(owner);
   const [docs,latest]=await Promise.all([Promise.all(Object.entries(tables).map(async([kind,table])=>{
     const {data,error}=await db.from(table).select('scope,revision,payload').eq('student_id',owner);
     if(error)throw new AppError('INTERNAL_ERROR','Cannot load account storage.');
     return data.map(r=>({...r,kind}));
   })),loadAttempts(owner)]);
   return {docs:docs.flat(),latest};
 }
 async function loadAttempts(owner){
   const latest=new Map();
   for(let i=0;;i+=250){
     const {data,error}=await db.from('student_archive').select('kind,payload,created_at').eq('student_id',owner)
       .in('kind',['quiz','review','removed']).order('created_at',{ascending:false}).order('id',{ascending:false}).range(i,i+249);
     if(error)throw new AppError('INTERNAL_ERROR','Cannot load assessments.');
     for(const r of data)if(!latest.has(r.payload.skill))latest.set(r.payload.skill,r);
     if(data.length<250)break;
   }
   return [...latest.values()];
 }
 async function save(owner,{kind,scope,revision,payload}){
   check(owner);
   const table=db.from(tables[kind]),row={payload,revision:crypto.randomUUID()};
   const query=revision?table.update(row).eq('student_id',owner).eq('scope',scope).eq('revision',revision)
     :table.insert({...row,student_id:owner,scope});
   const {data,error}=await query.select('revision').maybeSingle();
   if(error||!data)throw new AppError('VALIDATION_ERROR','Unable to sync. Reload to check for changes on another device.');
   return data;
 }
 async function record(owner,id,kind,payload){
   check(owner);
   const {error}=await db.from('student_archive').insert({id,student_id:owner,kind,payload});
   if(error)throw new AppError('VALIDATION_ERROR','Attempt could not be saved.');
   return {saved:true};
 }
 return {load,save,record};
}
