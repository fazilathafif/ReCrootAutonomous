import axios from 'axios';

const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api',
  withCredentials: true,
});

api.interceptors.request.use((config) => {
  const token = typeof window !== 'undefined' ? localStorage.getItem('access_token') : null;
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (res) => res,
  async (err) => {
    const original = err.config;
    if (err.response?.status === 401 && !original._retry) {
      original._retry = true;
      const refreshToken = localStorage.getItem('refresh_token');
      if (refreshToken) {
        try {
          const { data } = await axios.post(
            `${process.env.NEXT_PUBLIC_API_URL}/auth/refresh`,
            { refreshToken }
          );
          localStorage.setItem('access_token', data.accessToken);
          localStorage.setItem('refresh_token', data.refreshToken);
          original.headers.Authorization = `Bearer ${data.accessToken}`;
          return api(original);
        } catch {
          localStorage.removeItem('access_token');
          localStorage.removeItem('refresh_token');
          window.location.href = '/login';
        }
      }
    }
    return Promise.reject(err);
  }
);

export default api;

export const authApi = {
  login: (email: string, password: string, tenantSlug?: string) =>
    api.post('/auth/login', { email, password, ...(tenantSlug ? { tenantSlug } : {}) }),
  register: (data: object) => api.post('/auth/register', data),
  me: () => api.get('/auth/me'),
};

export const jobsApi = {
  list: (params?: object) => api.get('/jobs', { params }),
  get: (id: string) => api.get(`/jobs/${id}`),
  create: (data: object) => api.post('/jobs', data),
  update: (id: string, data: object) => api.patch(`/jobs/${id}`, data),
};

export const candidatesApi = {
  list: (params?: object) => api.get('/candidates', { params }),
  get: (id: string) => api.get(`/candidates/${id}`),
  create: (data: object) => api.post('/candidates', data),
  update: (id: string, data: object) => api.patch(`/candidates/${id}`, data),
  me: () => api.get('/candidates/me'),
  updateMe: (data: object) => api.patch('/candidates/me', data),
  uploadResume: (file: File) => {
    const form = new FormData();
    form.append('resume', file);
    return api.post('/candidates/upload-resume', form, { headers: { 'Content-Type': 'multipart/form-data' } });
  },
  recommendations: () => api.get('/candidates/recommendations'),
  enhanceResume: (currentBio?: string) => api.post('/candidates/enhance-resume', { currentBio }),
  learningPath: () => api.get('/candidates/learning-path'),
};

export const applicationsApi = {
  list: (params?: object) => api.get('/applications', { params }),
  get: (id: string) => api.get(`/applications/${id}`),
  create: (data: object) => api.post('/applications', data),
  apply: (jobId: string, coverLetter?: string) => api.post('/applications', { jobId, coverLetter }),
  updateStage: (id: string, stage: string) => api.patch(`/applications/${id}/stage`, { stage }),
  updateStatus: (id: string, status: string) => api.patch(`/applications/${id}/status`, { status }),
  withdraw: (id: string, reason: string) => api.patch(`/applications/${id}/withdraw`, { reason }),
  overrule: (id: string, data: object) => api.patch(`/applications/${id}/overrule`, data),
  reassignAssessment: (id: string) => api.post(`/applications/${id}/reassign-assessment`),
  statusInsight: (id: string) => api.get(`/applications/${id}/status-insight`),
};

export const interviewsApi = {
  list: (params?: object) => api.get('/interviews', { params }),
  get: (id: string) => api.get(`/interviews/${id}`),
  create: (data: object) => api.post('/interviews', data),
  update: (id: string, data: object) => api.patch(`/interviews/${id}`, data),
  submitFeedback: (id: string, data: object) => api.post(`/interviews/${id}/feedback`, data),
  requestReschedule: (id: string, data: object) => api.post(`/interviews/${id}/reschedule-request`, data),
  interviewerRescheduleRequest: (id: string, data: { reason: string; preferredTimes?: string[] }) =>
    api.post(`/interviews/${id}/interviewer-reschedule-request`, data),
  decline: (id: string, data: { reason: string }) => api.post(`/interviews/${id}/decline`, data),
  generateAiFeedback: (id: string) => api.post(`/interviews/${id}/ai-feedback`),
  overrideInterview: (id: string, data: { reason: string; newScheduledAt?: string; newInterviewerId?: string }) =>
    api.post(`/interviews/${id}/override`, data),
};

export const offersApi = {
  list: (params?: object) => api.get('/offers', { params }),
  create: (data: object) => api.post('/offers', data),
  update: (id: string, data: object) => api.patch(`/offers/${id}`, data),
  send: (id: string) => api.post(`/offers/${id}/send`),
  accept: (id: string, signature: string) => api.patch(`/offers/${id}/accept`, { signature }),
  negotiate: (id: string, notes: string) => api.patch(`/offers/${id}/negotiate`, { notes }),
};

export const assessmentsApi = {
  list:           (params?: object)           => api.get('/assessments', { params }),
  get:            (id: string)                => api.get(`/assessments/${id}`),
  create:         (data: object)              => api.post('/assessments', data),
  update:         (id: string, data: object)  => api.patch(`/assessments/${id}`, data),
  addQuestion:    (id: string, data: object)  => api.post(`/assessments/${id}/questions`, data),
  deleteQuestion: (id: string, qId: string)   => api.delete(`/assessments/${id}/questions/${qId}`),
  mine:           ()                          => api.get('/assessments/mine'),
  start:          (id: string)                => api.post(`/assessments/${id}/start`),
  submit:         (id: string, data: object)  => api.post(`/assessments/${id}/submit`, data),
};

export const analyticsApi = {
  overview: () => api.get('/analytics/overview'),
  pipeline: () => api.get('/analytics/pipeline'),
  timeToHire: () => api.get('/analytics/time-to-hire'),
  sourceEffectiveness: () => api.get('/analytics/source-effectiveness'),
  monthlyHires: () => api.get('/analytics/monthly-hires'),
  departmentBreakdown: () => api.get('/analytics/department-breakdown'),
};

export const insightsApi = {
  salary: (title: string, location?: string) => api.get('/insights/salary', { params: { title, location: location ?? 'Remote' } }),
};

export const coachingApi = {
  history: () => api.get('/coaching/history'),
  // chat uses raw fetch for SSE streaming — see /candidate/coach page
};

export const reportsApi = {
  generate: (applicationId: string) => api.post(`/applications/${applicationId}/report`),
  get:      (applicationId: string) => api.get(`/applications/${applicationId}/report`),
};

export const requisitionsApi = {
  list: (params?: object) => api.get('/requisitions', { params }),
};

export const usersApi = {
  list: () => api.get('/users'),
  create: (data: object) => api.post('/users', data),
  departments: () => api.get('/users/departments'),
  resetPassword: (id: string, password?: string) => api.patch(`/users/${id}/reset-password`, { password }),
  unprovisionedCandidates: () => api.get('/users/unprovisioned-candidates'),
  provisionCandidate: (candidateId: string) => api.post('/users/provision-candidate', { candidateId }),
};

export const agentApi = {
  startHire: (intent: string) => api.post('/agent/hire', { intent }),
  listTasks: () => api.get('/agent/tasks'),
  getTask: (id: string) => api.get(`/agent/tasks/${id}`),
  approveStep: (taskId: string, stepId: string, note?: string) =>
    api.post(`/agent/tasks/${taskId}/steps/${stepId}/approve`, { note }),
  rejectStep: (taskId: string, stepId: string, note?: string) =>
    api.post(`/agent/tasks/${taskId}/steps/${stepId}/reject`, { note }),
  listPersonas: () => api.get('/agent/personas'),
  listTemplates: () => api.get('/agent/templates'),
};

export const skillsApi = {
  intelligence: (skills: string[]) => api.get('/skills/intelligence', { params: { skills: skills.join(',') } }),
  candidateFit: (candidateId: string, jobId: string) =>
    api.get(`/skills/candidates/${candidateId}/fit`, { params: { jobId } }),
};

export const complianceApi = {
  auditLog: (params?: object) => api.get('/compliance/audit-log', { params }),
  aiDecisions: () => api.get('/compliance/ai-decisions'),
  biasReport: () => api.get('/compliance/bias-report'),
};

export const talentMarketplaceApi = {
  list: () => api.get('/talent-marketplace'),
  getUserReport: (id: string) => api.get(`/talent-marketplace/users/${id}`),
  updateProfile: (id: string, data: object) => api.patch(`/talent-marketplace/users/${id}`, data),
};

export const workforceApi = {
  listEngagements: (candidateId: string) => api.get(`/workforce/candidates/${candidateId}/engagements`),
  createEngagement: (candidateId: string, data: object) =>
    api.post(`/workforce/candidates/${candidateId}/engagements`, data),
  listHiredOnboarding: () => api.get('/workforce/onboarding'),
  getOnboarding: (applicationId: string) => api.get(`/workforce/applications/${applicationId}/onboarding`),
  upsertOnboarding: (applicationId: string, items: object[]) =>
    api.post(`/workforce/applications/${applicationId}/onboarding`, { items }),
};

export const marketInsightsApi = {
  market: (role: string, location?: string) =>
    api.get('/insights/market', { params: { role, location: location ?? 'Remote' } }),
};

export const lifecycleApi = {
  start: (candidateId: string) => api.post('/lifecycle/start', { candidateId }),
  startForApplication: (applicationId: string) => api.post('/lifecycle/start', { applicationId }),
  listTasks: () => api.get('/lifecycle/tasks'),
  getTask: (id: string) => api.get(`/lifecycle/tasks/${id}`),
  approveStep: (taskId: string, stepId: string, note?: string) =>
    api.post(`/lifecycle/tasks/${taskId}/steps/${stepId}/approve`, { note }),
  rejectStep: (taskId: string, stepId: string, note?: string) =>
    api.post(`/lifecycle/tasks/${taskId}/steps/${stepId}/reject`, { note }),
  startNegotiation: (taskId: string, data: { counterSalary?: number; counterNote?: string }) =>
    api.post(`/lifecycle/tasks/${taskId}/negotiate`, data),
};

export const orchestrationApi = {
  startRun: (data: { intent: string; requisitionId?: string; jobId?: string }) =>
    api.post('/orchestration/runs', data),
  listRuns: (params: { status?: string; limit?: string; offset?: string }) =>
    api.get('/orchestration/runs', { params }),
  getRun: (runId: string) =>
    api.get(`/orchestration/runs/${runId}`),
  actionGate: (runId: string, gateId: string, data: { action: 'APPROVE' | 'REJECT'; modifications?: object; note?: string }) =>
    api.post(`/orchestration/runs/${runId}/gates/${gateId}/action`, data),
  pauseRun: (runId: string, reason?: string) =>
    api.post(`/orchestration/runs/${runId}/pause`, { reason }),
  resumeRun: (runId: string) =>
    api.post(`/orchestration/runs/${runId}/resume`),
  getActivity: (runId: string, params?: { limit?: string; offset?: string }) =>
    api.get(`/orchestration/runs/${runId}/activity`, { params }),
  overrideRun: (runId: string, data: { action: 'FORCE_PHASE' | 'ABORT'; phase?: string; reason?: string }) =>
    api.post(`/orchestration/runs/${runId}/override`, data),
  listGates: (runId: string) =>
    api.get(`/orchestration/runs/${runId}/gates`),
  advanceApplicationStage: (runId: string, applicationId: string, data: { targetStage: string; targetStatus: string; comment: string }) =>
    api.post(`/orchestration/runs/${runId}/applications/${applicationId}/advance-stage`, data),
  sourceMore: (runId: string, data?: { reason?: string }) =>
    api.post(`/orchestration/runs/${runId}/source-more`, data ?? {}),
  recoverInterviews: (runId: string) =>
    api.post(`/orchestration/runs/${runId}/recover-interviews`),
  regenerateOfferLetter: (runId: string, gateId: string) =>
    api.post(`/orchestration/runs/${runId}/gates/${gateId}/regenerate-letter`),
  updateOfferLetter: (runId: string, gateId: string, data: { subject: string; body: string }) =>
    api.patch(`/orchestration/runs/${runId}/gates/${gateId}/offer-letter`, data),
};

export const settingsApi = {
  getSettings: () =>
    api.get('/settings'),
  updateSetting: (key: string, value: unknown) =>
    api.put('/settings', { key, value }),
  getOfferTemplate: () =>
    api.get('/settings/offer-template'),
  uploadOfferTemplate: (file: File) => {
    const form = new FormData();
    form.append('template', file);
    return api.post('/settings/offer-template', form, { headers: { 'Content-Type': 'multipart/form-data' } });
  },
  deleteOfferTemplate: () =>
    api.delete('/settings/offer-template'),
};
