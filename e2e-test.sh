#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────────────────────
# End-to-End Autonomous Recruitment Pipeline Test
#
# Scenario A – Happy Path      : full pipeline → COMPLETED (offer accepted)
# Scenario B – Rejected Gate   : hiring-decision REJECTED → back to SOURCING
# Scenario C – Interview REJECT: negative feedback → Claude recommends REJECT
# Scenario D – Offer Negotiate : candidate counter-offers → strategy drafted
# ─────────────────────────────────────────────────────────────────────────────
set -uo pipefail       # note: no -e, so curl errors don't kill the script
BASE="http://localhost:4001/api"
PASS="Password123!"

# ── colours ──────────────────────────────────────────────────────────────────
RED='\033[0;31m'; GRN='\033[0;32m'; YLW='\033[0;33m'
CYN='\033[0;36m'; BLD='\033[1m'; RST='\033[0m'
log()  { echo -e "${CYN}[$(date +%H:%M:%S)]  $*${RST}"; }
ok()   { echo -e "${GRN}[$(date +%H:%M:%S)] ✓ $*${RST}"; }
warn() { echo -e "${YLW}[$(date +%H:%M:%S)] ⚠ $*${RST}"; }
fail() { echo -e "${RED}[$(date +%H:%M:%S)] ✗ $*${RST}"; exit 1; }
hdr()  { printf "\n${BLD}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n  %s\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${RST}\n" "$*"; }

# ── core helpers ──────────────────────────────────────────────────────────────
login() {
  local email=$1 pass=${2:-$PASS}
  curl -s -X POST "$BASE/auth/login" \
    -H "Content-Type: application/json" \
    -d "{\"email\":\"$email\",\"password\":\"$pass\"}" | jq -r '.accessToken // empty'
}

register_candidate() {
  local email=$1
  local tok
  tok=$(curl -s -X POST "$BASE/auth/register" \
    -H "Content-Type: application/json" \
    -d "{\"email\":\"$email\",\"password\":\"$PASS\",\"firstName\":\"E2E\",\"lastName\":\"Test\",\"role\":\"CANDIDATE\"}" \
    | jq -r '.accessToken // empty' 2>/dev/null || true)
  if [[ -z "$tok" ]]; then
    tok=$(login "$email" 2>/dev/null || true)
  fi
  echo "$tok"
}

api() {
  local method=$1 path=$2 token=$3 body=${4:-}
  if [[ -n "$body" ]]; then
    curl -s -X "$method" "$BASE$path" \
      -H "Content-Type: application/json" -H "Authorization: Bearer $token" -d "$body"
  else
    curl -s -X "$method" "$BASE$path" -H "Authorization: Bearer $token"
  fi
}

run_status() {
  api GET "/orchestration/runs/$1" "$HR" | jq -r '.run.status // "UNKNOWN"'
}

# Dismiss any open COMPLIANCE_FLAG gates for a run (called automatically inside wait_for_status)
handle_compliance_pause() {
  local runId=$1
  local flags; flags=$(api GET "/orchestration/runs/$runId/gates" "$HR" \
    | jq -r '.gates[] | select(.status=="OPEN" and .gateType=="COMPLIANCE_FLAG") | .id' || true)
  if [[ -n "$flags" ]]; then
    warn "  Run PAUSED — dismissing compliance flags…"
    for gid in $flags; do
      local r; r=$(api POST "/orchestration/runs/$runId/gates/$gid/action" "$HR" \
        '{"action":"APPROVE","note":"E2E test - reviewed and dismissed as false positive"}' \
        | jq -r '.gate.status // .error' || true)
      ok "    Compliance flag $gid → $r"
      sleep 1
    done
    sleep 4  # allow pg-boss to process COMPLIANCE_FLAG_RESOLVED and resume the run
  fi
}

wait_for_status() {
  local runId=$1 target=$2 maxSecs=${3:-800}
  local label=${4:-$target}
  log "  Waiting for '$label' on run $runId (timeout ${maxSecs}s)…"
  local elapsed=0
  while true; do
    local s; s=$(run_status "$runId")
    [[ "$s" == "$target" ]] && ok "  → $s" && return 0
    [[ "$s" == "FAILED"  ]] && fail "Run $runId FAILED while waiting for $target"
    if [[ "$s" == "PAUSED" ]]; then
      handle_compliance_pause "$runId"
    fi
    (( elapsed >= maxSecs )) && fail "Timeout waiting for $target (last=$s)"
    sleep 8; (( elapsed += 8 ))
  done
}

open_gate() {
  local runId=$1 gateType=${2:-""}
  if [[ -n "$gateType" ]]; then
    api GET "/orchestration/runs/$runId/gates" "$HR" \
      | jq -r --arg t "$gateType" '.gates[] | select(.status=="OPEN" and .gateType==$t) | .id' | head -1
  else
    api GET "/orchestration/runs/$runId/gates" "$HR" \
      | jq -r '.gates[] | select(.status=="OPEN") | .id' | head -1
  fi
}

action_gate() {
  local runId=$1 gateId=$2 action=$3 note=$4
  api POST "/orchestration/runs/$runId/gates/$gateId/action" "$HR" \
    "{\"action\":\"$action\",\"note\":\"$note\"}" | jq -r '"  Gate → " + .gate.status'
}

interview_ids_for_run() {
  local runId=$1
  local app_ids; app_ids=$(curl -s "$BASE/orchestration/runs/$runId" -H "Authorization: Bearer $HR" \
    | jq -r '[.run.agentTasks[] | select(.agentType=="INTERVIEW") | .applicationId] | .[]' || true)
  local all_ivs; all_ivs=$(curl -s "$BASE/interviews" -H "Authorization: Bearer $HR" \
    | jq -c '.interviews // []' || true)
  for aid in $app_ids; do
    local iid; iid=$(echo "$all_ivs" \
      | jq -r --arg a "$aid" '[.[] | select(.applicationId==$a)][0].id // empty')
    [[ -n "$iid" ]] && echo "$iid:$aid"
  done
}

submit_feedback() {
  local iid=$1 token=$2 rec=$3 score=$4 strengths=$5 concerns=$6
  api POST "/interviews/$iid/feedback" "$token" \
    "{\"recommendation\":\"$rec\",\"overallScore\":$score,\"strengths\":$strengths,\"concerns\":$concerns}" \
    | jq -r 'if .feedback then "    Feedback id: " + .feedback.id else "    Error: " + (.error | tojson) end'
}

wait_offer_signoff_gate() {
  local runId=$1
  local gid=""
  for i in $(seq 1 50); do
    gid=$(open_gate "$runId" "OFFER_SIGNOFF")
    [[ -n "$gid" ]] && break
    # Also check for compliance flags while waiting
    local s; s=$(run_status "$runId")
    [[ "$s" == "PAUSED" ]] && handle_compliance_pause "$runId"
    sleep 5
  done
  if [[ -z "$gid" ]]; then echo "OFFER_SIGNOFF gate never opened for run $runId" >&2; exit 1; fi
  ok "  OFFER_SIGNOFF gate: $gid" >&2
  api GET "/orchestration/runs/$runId/gates" "$HR" \
    | jq -r '.gates[] | select(.gateType=="OFFER_SIGNOFF") | .prePopulatedData.offerTerms |
        "  Terms: base=\(.recommendedBaseSalary) bonus=\(.recommendedBonus) currency=\(.currency)"' >&2 || true
  echo "$gid"
}

find_sent_offer() {
  local runId=$1
  for i in $(seq 1 25); do
    sleep 5
    local app_id; app_id=$(curl -s "$BASE/orchestration/runs/$runId" -H "Authorization: Bearer $HR" \
      | jq -r '[.run.agentTasks[] | select(.agentType=="OFFER")][0].applicationId // empty' || true)
    if [[ -n "$app_id" ]]; then
      local oid; oid=$(curl -s "$BASE/offers" -H "Authorization: Bearer $HR" \
        | jq -r --arg a "$app_id" '[.offers[] | select(.applicationId==$a and .status=="SENT")][0].id // empty' || true)
      [[ -n "$oid" ]] && echo "$oid" && return 0
    fi
  done
  echo ""
}

accept_offer() {
  local offerId=$1
  local email; email=$(curl -s "$BASE/offers" -H "Authorization: Bearer $HR" \
    | jq -r --arg o "$offerId" '[.offers[] | select(.id==$o)][0].application.candidate.email // empty' || true)
  if [[ -z "$email" ]]; then warn "Cannot find candidate email for offer $offerId"; return 1; fi

  local ctoken; ctoken=$(register_candidate "$email")
  if [[ -n "$ctoken" ]]; then
    log "  Accepting offer as candidate: $email"
    api PATCH "/offers/$offerId/accept" "$ctoken" "{\"signature\":\"E2E $email\"}" \
      | jq -r '"  Offer accepted: " + .offer.status' || true
  else
    warn "Cannot authenticate as $email — HR override"
    api PATCH "/offers/$offerId" "$HR" '{"status":"ACCEPTED","candidateSignature":"E2E Test"}' > /dev/null || true
    ok "  Offer forced ACCEPTED via HR update"
  fi
}

print_run_summary() {
  local label=$1 runId=$2
  local data; data=$(api GET "/orchestration/runs/$runId" "$HR")
  local status agents done_steps total_steps
  status=$(echo "$data" | jq -r '.run.status')
  agents=$(echo "$data"  | jq -r '[.run.agentTasks[].agentType] | unique | join(", ")')
  done_steps=$(echo "$data" | jq '[.run.agentTasks[].steps[] | select(.status=="COMPLETED")] | length')
  total_steps=$(echo "$data" | jq '[.run.agentTasks[].steps[]] | length')
  echo ""
  echo -e "  ${BLD}Run $label${RST}: status=${status} | agents=[${agents}]"
  echo -e "  Steps: ${done_steps}/${total_steps} completed"
  echo "$data" | jq -r '
    .run.agentTasks[] |
    "  " + .agentType + " [" + .status + "]" +
      " → " + (.steps | map(.type + "=" + .status) | join("  "))
  ' || true
  local gate_summary
  gate_summary=$(echo "$data" | jq -r '.run.humanGates[] | "  Gate " + .gateType + " → " + .status + (if .actionNote then " (\"" + .actionNote[0:60] + "\")" else "" end)' || true)
  if [[ -n "$gate_summary" ]]; then
    echo "  Human gates:"
    echo "$gate_summary"
  fi
}

# ── AUTH tokens ───────────────────────────────────────────────────────────────
hdr "0. Authentication"
HR=$(login  "hr@rms.dev")           || fail "HR_ADMIN login failed"
REC=$(login "recruiter@rms.dev")    || fail "RECRUITER login failed"
IVR=$(login "interviewer@rms.dev")  || fail "INTERVIEWER login failed"
[[ -z "$HR" ]]  && fail "HR_ADMIN token empty"
[[ -z "$REC" ]] && fail "RECRUITER token empty"
[[ -z "$IVR" ]] && fail "INTERVIEWER token empty"
ok "HR_ADMIN, RECRUITER, INTERVIEWER tokens obtained"

# =============================================================================
hdr "SCENARIO A — Happy Path (Req → Source → Screen → Interview → Offer → Onboard → COMPLETED)"
# =============================================================================
log "Starting Run A…"
RUN_A=$(api POST "/orchestration/runs" "$HR" \
  '{"intent":"Hire a Senior React Developer in London — TypeScript Next.js 5+ years up to £90k"}' \
  | jq -r '.run.id')
[[ -z "$RUN_A" ]] && fail "Could not start Run A"
ok "Run A: $RUN_A"

log "Autonomous pipeline: REQUISITION → SOURCING → SCREENING (AI calls in progress…)"
wait_for_status "$RUN_A" "HUMAN_GATE_HIRING_DECISION" 900 "HUMAN_GATE_HIRING_DECISION"

# ── inspect shortlist ─────────────────────────────────────────────────────────
GATE_A=$(open_gate "$RUN_A" "HIRING_DECISION")
[[ -z "$GATE_A" ]] && fail "No HIRING_DECISION gate found for Run A"
ok "HIRING_DECISION gate: $GATE_A"
log "Shortlist preview (top 5):"
api GET "/orchestration/runs/$RUN_A/gates" "$HR" \
  | jq -r '.gates[] | select(.gateType=="HIRING_DECISION") | .prePopulatedData.rankedShortlist // [] | .[:5][] |
      "  \(.candidateName)  score=\(.compositeScore)  \(.recommendation)  auth=\(.authenticityVerdict // "?")"' || true
APP_COUNT=$(api GET "/orchestration/runs/$RUN_A/gates" "$HR" \
  | jq '.gates[] | select(.gateType=="HIRING_DECISION") | .prePopulatedData.applicationIds | length' 2>/dev/null || echo "?")
log "Total shortlisted applications: $APP_COUNT"

# ── approve hiring decision ───────────────────────────────────────────────────
log "Human gate A: APPROVING hiring decision…"
action_gate "$RUN_A" "$GATE_A" "APPROVE" "Top candidates approved — proceed to interviews"

# ── interview phase ───────────────────────────────────────────────────────────
wait_for_status "$RUN_A" "INTERVIEW_PHASE" 120
log "Waiting 35s for InterviewAgent to generate briefs and schedule slots…"
sleep 35

log "Fetching scheduled interviews for Run A…"
IVS_A=$(interview_ids_for_run "$RUN_A")
FB_COUNT=0
while IFS=: read -r iid aid; do
  [[ -z "$iid" ]] && continue
  log "  Submitting POSITIVE feedback → interview $iid"
  submit_feedback "$iid" "$IVR" "YES" 4 \
    '"Strong React architecture, Deep TypeScript knowledge, Excellent communication, Solid Next.js experience"' \
    '"Could strengthen system design for scale"'
  (( FB_COUNT++ ))
done <<< "$IVS_A"
ok "Submitted $FB_COUNT positive feedback(s)"

# ── debrief → OFFER_PHASE ─────────────────────────────────────────────────────
log "InterviewAgent processing debrief (30s poll)…"
wait_for_status "$RUN_A" "OFFER_PHASE" 300 "OFFER_PHASE"

DEBRIEF_A=$(api GET "/orchestration/runs/$RUN_A" "$HR" \
  | jq -r '[.run.agentTasks[] | select(.agentType=="INTERVIEW") | .steps[] | select(.type=="GENERATE_DEBRIEF")][0].output.recommendation // "N/A"' || true)
ok "Interview debrief recommendation: $DEBRIEF_A"

# ── compliance + offer signoff ────────────────────────────────────────────────
sleep 5
handle_compliance_pause "$RUN_A"

log "Waiting for OFFER_SIGNOFF gate…"
SIGNOFF_A=$(wait_offer_signoff_gate "$RUN_A")
log "Human gate A: APPROVING offer signoff…"
action_gate "$RUN_A" "$SIGNOFF_A" "APPROVE" "Offer terms within budget and market benchmark"

# ── candidate accepts offer ───────────────────────────────────────────────────
log "Waiting for offer to reach SENT status…"
OFFER_A=$(find_sent_offer "$RUN_A")
[[ -z "$OFFER_A" ]] && fail "Offer A never reached SENT"
ok "Offer sent: $OFFER_A"

accept_offer "$OFFER_A"

# ── onboarding → COMPLETED ────────────────────────────────────────────────────
wait_for_status "$RUN_A" "COMPLETED" 300 "COMPLETED"

hdr "Run A Summary — Happy Path"
print_run_summary "A" "$RUN_A"


# =============================================================================
hdr "SCENARIO B — Hiring Decision REJECTED (shortlist quality insufficient → back to SOURCING)"
# =============================================================================
log "Starting Run B…"
RUN_B=$(api POST "/orchestration/runs" "$HR" \
  '{"intent":"Hire a Python Backend Engineer remote — Flask FastAPI PostgreSQL 3+ years up to £75k"}' \
  | jq -r '.run.id')
[[ -z "$RUN_B" ]] && fail "Could not start Run B"
ok "Run B: $RUN_B"

wait_for_status "$RUN_B" "HUMAN_GATE_HIRING_DECISION" 900

GATE_B=$(open_gate "$RUN_B" "HIRING_DECISION")
ok "HIRING_DECISION gate B: $GATE_B"

log "Showing shortlist before rejection:"
api GET "/orchestration/runs/$RUN_B/gates" "$HR" \
  | jq -r '.gates[] | select(.gateType=="HIRING_DECISION") | .prePopulatedData.rankedShortlist // [] | .[:3][] |
      "  \(.candidateName)  score=\(.compositeScore)"' || true

log "Human gate B: REJECTING — shortlist quality insufficient…"
action_gate "$RUN_B" "$GATE_B" "REJECT" "Shortlist does not meet seniority bar — widen sourcing and re-screen"

wait_for_status "$RUN_B" "SOURCING_PHASE" 30 "SOURCING_PHASE"
ok "✓ Run B correctly reverted to SOURCING_PHASE after gate rejection"

hdr "Run B Summary — Rejected Hiring Decision"
print_run_summary "B" "$RUN_B"


# =============================================================================
hdr "SCENARIO C — Interview REJECTION (very negative feedback → Claude recommends REJECT)"
# =============================================================================
log "Starting Run C…"
RUN_C=$(api POST "/orchestration/runs" "$REC" \
  '{"intent":"Hire a DevOps Platform Engineer London — Kubernetes Terraform AWS 4+ years £80k"}' \
  | jq -r '.run.id')
[[ -z "$RUN_C" ]] && fail "Could not start Run C"
ok "Run C: $RUN_C"

wait_for_status "$RUN_C" "HUMAN_GATE_HIRING_DECISION" 900

GATE_C=$(open_gate "$RUN_C" "HIRING_DECISION")
ok "HIRING_DECISION gate C: $GATE_C"

APP_IDS_C=$(api GET "/orchestration/runs/$RUN_C/gates" "$HR" \
  | jq -c '.gates[] | select(.gateType=="HIRING_DECISION") | .prePopulatedData.applicationIds[:3]')
log "Human gate C: APPROVING top-3 shortlist for interview…"
api POST "/orchestration/runs/$RUN_C/gates/$GATE_C/action" "$HR" \
  "{\"action\":\"APPROVE\",\"note\":\"Top 3 approved for interview\",\"modifications\":{\"approvedApplicationIds\":$APP_IDS_C}}" \
  | jq -r '"  Gate → " + .gate.status' || true

wait_for_status "$RUN_C" "INTERVIEW_PHASE" 120
log "Waiting 35s for interview briefs to generate…"
sleep 35

log "Submitting STRONGLY NEGATIVE feedback for all Run C interviews…"
IVS_C=$(interview_ids_for_run "$RUN_C")
NEG_COUNT=0
while IFS=: read -r iid aid; do
  [[ -z "$iid" ]] && continue
  log "  STRONG_NO feedback → interview $iid"
  submit_feedback "$iid" "$IVR" "STRONG_NO" 1 \
    '"Arrived on time"' \
    '"No Kubernetes experience whatsoever, Cannot explain basic networking, Failed every technical question, Misrepresented experience level on CV, Unprofessional conduct throughout, Refused to answer infrastructure questions"'
  (( NEG_COUNT++ ))
done <<< "$IVS_C"
ok "Submitted $NEG_COUNT negative feedback(s)"

log "Waiting for InterviewAgent debrief and ADVANCE_OR_CLOSE (90s)…"
sleep 95

log "Debrief outputs for Run C:"
api GET "/orchestration/runs/$RUN_C" "$HR" \
  | jq -r '
    [.run.agentTasks[] | select(.agentType=="INTERVIEW") | .steps[] | select(.type=="GENERATE_DEBRIEF")] |
    .[] | "  Recommendation: \(.output.recommendation // "PENDING")  | Summary: \(.output.summary // "" | .[0:100])"
  ' || true

REJECTED_APPS=$(api GET "/orchestration/runs/$RUN_C" "$HR" \
  | jq '[.run.agentTasks[] | select(.agentType=="INTERVIEW") | .steps[] | select(.type=="ADVANCE_OR_CLOSE" and .status=="COMPLETED") | select(.output.advanced == false)] | length')
ok "Applications closed at interview (advanced=false): $REJECTED_APPS"

hdr "Run C Summary — Interview Rejection"
print_run_summary "C" "$RUN_C"


# =============================================================================
hdr "SCENARIO D — Offer Negotiation (candidate requests revision → counter-strategy drafted)"
# =============================================================================
log "Starting Run D…"
RUN_D=$(api POST "/orchestration/runs" "$HR" \
  '{"intent":"Hire a Senior Full-Stack Engineer React Node.js London £85k–£100k"}' \
  | jq -r '.run.id')
[[ -z "$RUN_D" ]] && fail "Could not start Run D"
ok "Run D: $RUN_D"

wait_for_status "$RUN_D" "HUMAN_GATE_HIRING_DECISION" 900

GATE_D=$(open_gate "$RUN_D" "HIRING_DECISION")
ok "HIRING_DECISION gate D: $GATE_D"
action_gate "$RUN_D" "$GATE_D" "APPROVE" "Single top-ranked candidate fast-tracked"

wait_for_status "$RUN_D" "INTERVIEW_PHASE" 120
sleep 35

log "Submitting STRONG_YES feedback for Run D…"
IVS_D=$(interview_ids_for_run "$RUN_D")
while IFS=: read -r iid aid; do
  [[ -z "$iid" ]] && continue
  submit_feedback "$iid" "$IVR" "STRONG_YES" 5 \
    '"Exceptional React architecture, Deep Node.js knowledge, Strong engineering leadership, Excellent system design, Clear communicator"' \
    '""'
done <<< "$IVS_D"

wait_for_status "$RUN_D" "OFFER_PHASE" 300

sleep 5
handle_compliance_pause "$RUN_D"

log "Waiting for OFFER_SIGNOFF gate on Run D…"
SIGNOFF_D=$(wait_offer_signoff_gate "$RUN_D")
action_gate "$RUN_D" "$SIGNOFF_D" "APPROVE" "Offer terms approved for negotiation test"

log "Waiting for offer SENT…"
OFFER_D=$(find_sent_offer "$RUN_D")
[[ -z "$OFFER_D" ]] && fail "Offer D never reached SENT"
ok "Offer D sent: $OFFER_D"

CAND_D_EMAIL=$(curl -s "$BASE/offers" -H "Authorization: Bearer $HR" \
  | jq -r --arg o "$OFFER_D" '[.offers[] | select(.id==$o)][0].application.candidate.email // empty' || true)
ok "Candidate email: $CAND_D_EMAIL"

CAND_D_TOKEN=$(register_candidate "$CAND_D_EMAIL")

if [[ -n "$CAND_D_TOKEN" ]]; then
  log "Submitting negotiation request as candidate ($CAND_D_EMAIL)…"
  api PATCH "/offers/$OFFER_D/negotiate" "$CAND_D_TOKEN" \
    '{"notes":"I have competing offers at £95k. Could you match that? I am genuinely excited about this role."}' \
    | jq -r '"  Offer status: " + .offer.status' || true

  log "Waiting 35s for OfferAgent HANDLE_NEGOTIATION to run…"
  sleep 35

  NEG_TASK=$(api GET "/orchestration/runs/$RUN_D" "$HR" \
    | jq -r '[.run.agentTasks[] | select(.taskType=="OFFER_NEGOTIATION")][0] // null')
  NEG_STRATEGY=$(echo "$NEG_TASK" | jq -r '.steps[0].output.strategy // "N/A"')
  NEG_COUNTER=$(echo "$NEG_TASK" | jq -r '.steps[0].output.suggestedCounter // "N/A"')
  NEG_REASONING=$(echo "$NEG_TASK" | jq -r '.steps[0].output.reasoning // "" | .[0:200]')
  ok "Negotiation: strategy=$NEG_STRATEGY  counter=£$NEG_COUNTER"
  [[ -n "$NEG_REASONING" ]] && echo "  Reasoning: $NEG_REASONING"

  log "Accepting the final (possibly revised) offer…"
  api PATCH "/offers/$OFFER_D/accept" "$CAND_D_TOKEN" \
    "{\"signature\":\"E2E $CAND_D_EMAIL\"}" | jq -r '"  Final offer: " + .offer.status' || true
else
  warn "Could not authenticate as candidate D — skipping live negotiation test"
fi

hdr "Run D Summary — Offer Negotiation"
print_run_summary "D" "$RUN_D"


# =============================================================================
hdr "FULL TEST SUMMARY"
# =============================================================================
echo ""
printf "${BLD}%-6s %-38s %-34s %-8s %-8s${RST}\n" "Run" "ID" "Status" "Gates" "Steps"
printf "%-6s %-38s %-34s %-8s %-8s\n" "---" "--" "------" "-----" "-----"
for entry in "A:$RUN_A:Happy Path" "B:$RUN_B:Rejected Hiring Decision" "C:$RUN_C:Interview Rejection" "D:$RUN_D:Offer Negotiation"; do
  LABEL="${entry%%:*}"; rest="${entry#*:}"; RID="${rest%%:*}"; DESC="${rest#*:}"
  STATUS=$(run_status "$RID")
  GATE_COUNT=$(api GET "/orchestration/runs/$RID/gates" "$HR" | jq '.gates | length' 2>/dev/null || echo "?")
  DATA=$(api GET "/orchestration/runs/$RID" "$HR")
  TOTAL=$(echo "$DATA" | jq '[.run.agentTasks[].steps[]] | length' 2>/dev/null || echo "?")
  DONE=$(echo "$DATA" | jq '[.run.agentTasks[].steps[] | select(.status=="COMPLETED")] | length' 2>/dev/null || echo "?")
  printf "%-6s %-38s %-34s %-8s %-8s\n" "$LABEL ($DESC)" "$RID" "$STATUS" "$GATE_COUNT gates" "${DONE}/${TOTAL} done"
done
echo ""
ok "All E2E scenarios complete."
