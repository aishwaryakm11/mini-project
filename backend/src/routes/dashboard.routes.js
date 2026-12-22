import {workspace,change,removal} from '../services/workspace.js';
import {json} from 'express';
import {rateLimit} from '../middlewares/security.js';
import {evaluateInterview,interviewBody} from '../ai/interview.js';
import {AppError} from '../utils/errors.js';
import {supabaseAdmin} from '../config/supabase.js';
import {archive,snapshot,pages} from '../services/archive.js';
import {env} from '../config/env.js';
import {z} from 'zod';
import {generator} from '../ai/freeGemini.js';
import {assessments} from '../ai/assessment.js';
import {sendSuccess} from '../utils/response.js';
import {Router} from 'express';
import {authenticate} from '../middlewares/authenticate.js';
import {authorize} from '../middlewares/authorize.js';
import {validate} from '../middlewares/validate.js';
import {filters,studentFilters,practiceBody} from '../validators/dashboard.validators.js';
import * as c from '../controllers/dashboard.controller.js';
import {homedir,tmpdir} from 'node:os';
import {join} from 'node:path';
import {driveSchedule,notice,noticeId} from '../services/driveSchedule.js';
const router=Router();
const driveRoot=env.NODE_ENV==='test'?tmpdir():homedir();
const drives=driveSchedule(join(driveRoot,'.placement-predictor',new URL(env.SUPABASE_URL).hostname));
router.get('/drives',authenticate,authorize('student','tpo'),async(req,res)=>
  sendSuccess(res,await drives.list(req.user)));
router.post('/drives',authenticate,authorize('tpo'),validate({body:notice}),async(req,res)=>{
  await drives.publish(req.user,req.validated.body);
  return sendSuccess(res,{published:true});
});
router.delete('/drives/:id',authenticate,authorize('tpo'),validate({params:noticeId}),async(req,res)=>{
  await drives.cancel(req.user,req.validated.params.id);
  return sendSuccess(res,{cancelled:true});
});
const storageOn=env.STUDENT_ARCHIVE==='true';
const history=archive(supabaseAdmin,storageOn);
const store=workspace(supabaseAdmin,storageOn);
const student=[authenticate,authorize('student')];
router.get('/dashboard/workspace',...student,async(req,res)=>sendSuccess(res,storageOn?await store.load(req.user.student_id):null));
router.put('/dashboard/workspace',...student,validate({body:change}),async(req,res)=>sendSuccess(res,await store.save(req.user.student_id,req.validated.body)));
const pendingReviews=new Map();
router.post('/assessments/review',...student,rateLimit({limit:4,key:req=>req.user.student_id}),
 json({type:'application/vnd.placement.interview+json',limit:'12mb',inflate:false}),
 validate({body:interviewBody}),async(req,res)=>{
 if(!storageOn)throw new AppError('ML_UNAVAILABLE','Account storage is required for interviews.');
 const owner=req.user.student_id;
 const key=owner+':'+req.validated.body.id;
 if(!pendingReviews.has(key)){
   const job=review(owner,req.validated.body).finally(()=>pendingReviews.delete(key));
   pendingReviews.set(key,job);
 }
 return sendSuccess(res,await pendingReviews.get(key));
});
async function review(owner,{id,audio}){
 // A slow upload or dropped response can lead to a retry of an already saved attempt.
 const {data:existing,error}=await supabaseAdmin.from('student_archive').select('payload')
   .eq('student_id',owner).eq('id',id).eq('kind','review').maybeSingle();
 if(error)throw new AppError('INTERNAL_ERROR','Cannot check saved attempts. Keep your recordings open and retry.');
 if(existing)return existing.payload;
 const result=await evaluateInterview(env,audio);
 await store.record(owner,id,'review',result);
 return result;
}
router.post('/assessments/remove',...student,validate({body:removal}),async(req,res)=>{
 const {skill,id}=req.validated.body;
 return sendSuccess(res,await store.record(req.user.student_id,id,'removed',{skill}));
});
const quiz=assessments(generator(env));
const start=z.object({mandatory:z.boolean().optional(),skill:z.string().trim().min(1).max(80),level:z.enum(['beginner','intermediate','advanced','mixed']).optional()}).strict();
const submit=z.object({id:z.string().uuid(),answers:z.array(z.number().int().min(-1).max(3)).refine(a=>[10,30].includes(a.length))}).strict();
router.post('/assessments/start',authenticate,authorize('student'),validate({body:start}),
  async(req,res)=>sendSuccess(res,await quiz.start(req.user.student_id,req.validated.body)));
// Time the fully received JSON before remote identity verification.
router.post('/assessments/submit',(req,res,next)=>{res.locals.receivedAt=Date.now();next();},authenticate,authorize('student'),validate({body:submit}),
  async(req,res)=>{
    const owner=req.user.student_id,body=req.validated.body;
    return sendSuccess(res,await history.grade(owner,body.id,quiz.submit(owner,body,res.locals.receivedAt)));
  });
router.post('/dashboard/snapshots',authenticate,authorize('student'),validate({body:snapshot}),async(req,res)=>{
  await history.save(req.user.student_id,req.validated.body);
  return sendSuccess(res,{saved:true});
});
router.get('/dashboard/archive',authenticate,authorize('student'),validate({query:pages}),async(req,res)=>
  sendSuccess(res,await history.list(req.user.student_id,req.validated.query.page)));
router.post('/dashboard/practice',authenticate,authorize('student'),validate({body:practiceBody}),c.practice);
router.get('/dashboard/readiness',authenticate,authorize('student'),c.readiness);
router.post('/dashboard/student',authenticate,authorize('student'),validate({body:practiceBody}),c.dashboard);
router.get('/dashboard/student',authenticate,authorize('student'),c.dashboard);
router.get('/tpo/analytics',authenticate,authorize('tpo','admin','department_admin'),validate({query:filters}),c.analytics);
router.get('/tpo/students',authenticate,authorize('tpo','admin','department_admin'),validate({query:studentFilters}),c.students);
export default router;
