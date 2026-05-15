export type UserRole =
  | 'CANDIDATE'
  | 'RECRUITER'
  | 'HIRING_MANAGER'
  | 'INTERVIEWER'
  | 'HR_ADMIN'
  | 'EXECUTIVE';

export interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: UserRole;
  departmentId?: string;
  avatarUrl?: string;
}

export type JobStatus = 'DRAFT' | 'PUBLISHED' | 'PAUSED' | 'CLOSED';
export type ApplicationStatus =
  | 'APPLIED' | 'SCREENING' | 'SHORTLISTED' | 'INTERVIEWING'
  | 'OFFERED' | 'HIRED' | 'REJECTED' | 'WITHDRAWN';

export type PipelineStage =
  | 'APPLIED' | 'PHONE_SCREEN' | 'TECHNICAL_SCREEN'
  | 'FIRST_ROUND' | 'SECOND_ROUND' | 'FINAL_ROUND' | 'OFFER' | 'HIRED';

export type InterviewStatus = 'SCHEDULED' | 'COMPLETED' | 'CANCELLED' | 'NO_SHOW';
export type OfferStatus = 'DRAFT' | 'PENDING_APPROVAL' | 'SENT' | 'ACCEPTED' | 'DECLINED' | 'RESCINDED' | 'EXPIRED';
export type Priority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';

export interface Job {
  id: string;
  title: string;
  slug: string;
  status: JobStatus;
  postedAt?: string;
  requisition: {
    title: string;
    location?: string;
    remote: boolean;
    type: string;
    minSalary?: number;
    maxSalary?: number;
    department: { name: string };
  };
  _count?: { applications: number };
}

export interface Candidate {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone?: string;
  skills: string[];
  yearsOfExp?: number;
  currentTitle?: string;
  currentCompany?: string;
  aiScore?: number;
  source: string;
  _count?: { applications: number };
}

export interface Application {
  id: string;
  candidateId: string;
  jobId: string;
  status: ApplicationStatus;
  stage: PipelineStage;
  aiScore?: number;
  createdAt: string;
  candidate: Candidate;
  job: Job;
}

export interface Interview {
  id: string;
  applicationId: string;
  type: string;
  scheduledAt: string;
  duration: number;
  meetingUrl?: string;
  status: InterviewStatus;
  application: { candidate: Candidate; job: Job };
  interviewers: Pick<User, 'id' | 'firstName' | 'lastName'>[];
}

export interface Offer {
  id: string;
  baseSalary: number;
  bonus?: number;
  status: OfferStatus;
  expiresAt?: string;
  application: { candidate: Candidate; job: Job };
}

export interface AnalyticsOverview {
  openJobs: number;
  activeCandidates: number;
  interviewsThisWeek: number;
  pendingOffers: number;
  hiredThisMonth: number;
}
