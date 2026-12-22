import {workspace} from '../services/workspace.js';
import {supabaseAdmin} from '../config/supabase.js';
import {env} from '../config/env.js';
import * as authService from '../services/auth.service.js';
import { sendSuccess } from '../utils/response.js';

// Controllers handle HTTP only (ADG, SDD 4): read validated input, call a service, send the envelope.

export async function register(req, res) {
  const student = await authService.register(req.validated.body);
  sendSuccess(res, student, { status: 201 });
}

export async function login(req, res) {
  const session=await authService.login(req.validated.body);
  // Reuse the authenticated identity. Older clients can still fetch the workspace separately.
  if(session.user.role==='student'){
    session.workspace=env.STUDENT_ARCHIVE==='true'
      ? await workspace(supabaseAdmin,true).load(session.user.student_id).catch(()=>undefined)
      : null;
  }
  sendSuccess(res,session);
}

export async function resendConfirmation(req, res) {
  await authService.resendConfirmation(req.validated.body);
  sendSuccess(res, { requested: true });
}

export async function refresh(req, res) {
  sendSuccess(res, await authService.refresh(req.validated.body));
}

export async function logout(req, res) {
  sendSuccess(res, await authService.logout(req.accessToken));
}

export async function me(req, res) {
  sendSuccess(res, authService.getMe(req.user));
}
