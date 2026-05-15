import { DomainEventType } from '@prisma/client';

// ── Per-event payload interfaces ──────────────────────────────────────────────

export interface OrchestrationStartedPayload {
  orchestrationRunId: string;
  intent: string;
  requisitionId?: string;
  createdById: string;
}

export interface RequisitionPublishedPayload {
  orchestrationRunId: string;
  jobId: string;
  requisitionId?: string;
  jd: {
    title: string;
    requirements: string[];
    salaryRange: { min: number; max: number; currency: string };
  };
}

export interface ApplicationsCreatedPayload {
  orchestrationRunId: string;
  jobId: string;
  applicationIds: string[];
  salaryBenchmark?: { min: number; median: number; max: number; currency: string };
}

export interface ShortlistReadyPayload {
  orchestrationRunId: string;
  jobId: string;
  rankedShortlist: Array<{
    applicationId: string;
    candidateId: string;
    candidateName: string;
    compositeScore: number;
    recommendation: 'ADVANCE' | 'HOLD' | 'REJECT';
    rationale: string;
    skillsMatchPct: number;
    authenticityVerdict: string;
  }>;
  salaryBenchmark?: { min: number; median: number; max: number; currency: string };
}

export interface HiringDecisionApprovedPayload {
  orchestrationRunId: string;
  jobId: string;
  approvedApplicationIds: string[];
  humanModifications?: object;
}

export interface HiringDecisionRejectedPayload {
  orchestrationRunId: string;
  jobId: string;
  note?: string;
}

export interface InterviewFeedbackReceivedPayload {
  orchestrationRunId: string;
  interviewId: string;
  applicationId: string;
  interviewerId: string;
}

export interface InterviewerDeclinedPayload {
  orchestrationRunId: string;
  interviewId: string;
  applicationId: string;
  declinedByUserId: string;
}

export interface CandidateAdvancedToOfferPayload {
  orchestrationRunId: string;
  applicationId: string;
  candidateId: string;
  debriefOutput: object;
  salaryBenchmark?: object;
}

export interface CandidateRejectedPayload {
  orchestrationRunId: string;
  applicationId: string;
  candidateId: string;
  reason: string;
}

export interface ComplianceCheckRequestedPayload {
  orchestrationRunId: string;
  requestingTaskId: string;
  contentType: 'JD' | 'OFFER';
  content: string;
  entityId: string;
}

export interface ComplianceCheckCompletedPayload {
  orchestrationRunId: string;
  requestingTaskId: string;
  entityId: string;
  status: 'CLEAN' | 'FLAGGED';
}

export interface ComplianceFlagRaisedPayload {
  orchestrationRunId: string;
  gateId: string;
  flagType: 'DISCRIMINATORY_LANGUAGE' | 'PAY_EQUITY_VIOLATION' | 'AUTHENTICITY_HIGH_RISK' | 'LEGAL_MINIMUM_WAGE' | 'PROCESS_STALE';
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  description: string;
  excerpt?: string;
  entityId: string;
}

export interface ComplianceFlagResolvedPayload {
  orchestrationRunId: string;
  gateId: string;
  resolvedById: string;
  dismissed: boolean;
  note?: string;
}

export interface OfferSentPayload {
  orchestrationRunId: string;
  applicationId: string;
  offerId: string;
}

export interface OfferAcceptedPayload {
  orchestrationRunId: string;
  applicationId: string;
  offerId: string;
  candidateId: string;
}

export interface OfferDeclinedPayload {
  orchestrationRunId: string;
  applicationId: string;
  offerId: string;
}

export interface OfferRevisionRequestedPayload {
  orchestrationRunId: string;
  applicationId: string;
  offerId: string;
  notes: string;
}

export interface MoreCandidatesRequestedPayload {
  orchestrationRunId: string;
  reason?: string;
  requestedById?: string;
}

export interface OfferExpiredPayload {
  orchestrationRunId: string;
  applicationId: string;
  offerId: string;
}

export interface NegotiationStrategyReadyPayload {
  orchestrationRunId: string;
  applicationId: string;
  strategy: 'ACCEPT' | 'COUNTER' | 'DECLINE_NEGOTIATE';
  suggestedCounter?: number;
  reasoning: string;
}

export interface AccountProvisionedPayload {
  orchestrationRunId: string;
  candidateId: string;
  userId: string;
  email: string;
}

export interface OnboardingCompletePayload {
  orchestrationRunId: string;
  applicationId: string;
  candidateId: string;
}

export interface OrchestrationCompletedPayload {
  orchestrationRunId: string;
  jobTitle: string;
  hiredCandidateName: string;
  durationMs: number;
}

export interface OrchestrationFailedPayload {
  orchestrationRunId: string;
  reason: string;
  failedAgentType?: string;
}

export interface OrchestrationPausedPayload {
  orchestrationRunId: string;
  reason: string;
}

// ── Discriminated union ───────────────────────────────────────────────────────

export type DomainEventPayloadMap = {
  ORCHESTRATION_STARTED: OrchestrationStartedPayload;
  REQUISITION_PUBLISHED: RequisitionPublishedPayload;
  APPLICATIONS_CREATED: ApplicationsCreatedPayload;
  ASSESSMENT_ASSIGNED: { orchestrationRunId: string; applicationId: string };
  SHORTLIST_READY: ShortlistReadyPayload;
  HIRING_DECISION_APPROVED: HiringDecisionApprovedPayload;
  HIRING_DECISION_REJECTED: HiringDecisionRejectedPayload;
  INTERVIEW_FEEDBACK_RECEIVED: InterviewFeedbackReceivedPayload;
  INTERVIEWER_DECLINED: InterviewerDeclinedPayload;
  CANDIDATE_ADVANCED_TO_OFFER: CandidateAdvancedToOfferPayload;
  CANDIDATE_REJECTED: CandidateRejectedPayload;
  COMPLIANCE_CHECK_REQUESTED: ComplianceCheckRequestedPayload;
  COMPLIANCE_CHECK_COMPLETED: ComplianceCheckCompletedPayload;
  COMPLIANCE_FLAG_RAISED: ComplianceFlagRaisedPayload;
  COMPLIANCE_FLAG_RESOLVED: ComplianceFlagResolvedPayload;
  OFFER_SENT: OfferSentPayload;
  OFFER_ACCEPTED: OfferAcceptedPayload;
  OFFER_DECLINED: OfferDeclinedPayload;
  OFFER_REVISION_REQUESTED: OfferRevisionRequestedPayload;
  OFFER_EXPIRED: OfferExpiredPayload;
  MORE_CANDIDATES_REQUESTED: MoreCandidatesRequestedPayload;
  NEGOTIATION_STRATEGY_READY: NegotiationStrategyReadyPayload;
  ACCOUNT_PROVISIONED: AccountProvisionedPayload;
  ONBOARDING_COMPLETE: OnboardingCompletePayload;
  ORCHESTRATION_COMPLETED: OrchestrationCompletedPayload;
  ORCHESTRATION_FAILED: OrchestrationFailedPayload;
  ORCHESTRATION_PAUSED: OrchestrationPausedPayload;
};

export type { DomainEventType };
