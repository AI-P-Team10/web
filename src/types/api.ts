// Backend Pydantic 스키마(backend-main/app/*/schemas.py) 및 API.md 기준 타입 정의
// 주의: W 전용(모바일 작업자 전용) API 타입은 의도적으로 제외함

export type UserRole = 'worker' | 'manager';

export type ReportStatus = 'unreviewed' | 'reviewing' | 'in_progress' | 'done';

export type AiStatus = 'pending' | 'succeeded' | 'failed';

export type AiReportSource = 'ai' | 'manager_edit';

export type InfoRequestStatus = 'open' | 'answered' | 'closed';

export type EventType =
  | 'SUBMITTED'
  | 'AI_REPORT_GENERATED'
  | 'AI_REPORT_FAILED'
  | 'ACKNOWLEDGED'
  | 'REPORT_REVISED'
  | 'INFO_REQUESTED'
  | 'INFO_SUBMITTED'
  | 'ACTION_RECORDED'
  | 'COMPLETED';

export type AccidentType =
  | '떨어짐'
  | '넘어짐'
  | '부딪힘'
  | '물체에 맞음'
  | '무너짐'
  | '끼임'
  | '절단·베임·찔림'
  | '감전'
  | '화재·폭발'
  | '화학물질 누출·접촉'
  | '이상온도 접촉'
  | '불균형 및 무리한 동작'
  | '기타';

export const ACCIDENT_TYPES: AccidentType[] = [
  '떨어짐',
  '넘어짐',
  '부딪힘',
  '물체에 맞음',
  '무너짐',
  '끼임',
  '절단·베임·찔림',
  '감전',
  '화재·폭발',
  '화학물질 누출·접촉',
  '이상온도 접촉',
  '불균형 및 무리한 동작',
  '기타',
];

export type EvidenceSource = 'photo' | 'description';
export type Certainty = 'confirmed' | 'inferred';
export type HazardCategory = 'machine' | 'media' | 'man' | 'management';
export type RiskLevel = 'high' | 'medium' | 'low';

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
  };
}

export interface UserRef {
  id: number;
  name: string;
}

export interface PageResponse<T> {
  items: T[];
  page: number;
  size: number;
  total: number;
}

export interface PhotoRef {
  id: number;
  url: string;
}

// ── Auth & Profile ──────────────────────────────────────────

export interface LoginRequest {
  email: string;
  password: string;
}

export interface LoginUser {
  id: number;
  name: string;
  role: UserRole;
  team: string | null;
  site: string | null;
}

export interface LoginResponse {
  token: string;
  user: LoginUser;
}

export interface UserNotify {
  status_change: boolean;
  info_request: boolean;
}

export interface UserProfile {
  id: number;
  name: string;
  role: UserRole;
  team: string | null;
  site: string | null;
  phone: string | null;
  notify: UserNotify;
}

export interface UserProfileUpdateRequest {
  phone?: string | null;
  notify?: Partial<UserNotify>;
}

// ── Dashboard (A01) ─────────────────────────────────────────

export interface DashboardStatusCounts {
  unreviewed: number;
  reviewing: number;
  in_progress: number;
  done: number;
}

export interface DashboardRecentReport {
  id: string;
  title: string | null;
  location: string;
  status: ReportStatus;
  created_at: string;
}

export interface DashboardAttention {
  review_pending: number;
  info_check: number;
}

export interface DashboardSummaryResponse {
  counts: DashboardStatusCounts;
  recent: DashboardRecentReport[];
  needs_attention: DashboardAttention;
}

export interface DashboardDailyItem {
  date: string; // YYYY-MM-DD (KST)
  total: number;
  by_status: DashboardStatusCounts;
}

export interface DashboardDailyResponse {
  items: DashboardDailyItem[];
}

// ── Reports (A02, A03) ──────────────────────────────────────

export interface ReportListQuery {
  status?: ReportStatus;
  q?: string;
  from?: string; // YYYY-MM-DD
  to?: string; // YYYY-MM-DD
  page?: number;
  size?: number;
}

export interface ReportListItem {
  id: string;
  title: string | null;
  status: ReportStatus;
  ai_status: AiStatus;
  awaiting_info: boolean;
  location: string;
  equipment: string | null;
  reporter: UserRef;
  created_at: string;
}

export interface ReportTimes {
  submitted_at: string | null;
  ai_generated_at: string | null;
  acknowledged_at: string | null;
}

export interface LatestAiReport {
  version: number;
  summary: string | null;
}

export interface InfoResponseRef {
  id: number;
  created_at: string;
}

export interface ReportDetail {
  id: string;
  title: string | null;
  status: ReportStatus;
  ai_status: AiStatus;
  ai_error: string | null;
  awaiting_info: boolean;
  location: string;
  equipment: string | null;
  reporter: UserRef;
  assignee: UserRef | null;
  times: ReportTimes;
  photo: PhotoRef | null;
  latest_ai_report: LatestAiReport | null;
  info_responses: InfoResponseRef[];
}

export interface ReportSubmission {
  report_id: string;
  submitted_at: string | null;
  reporter: UserRef;
  photos: PhotoRef[];
  location: string;
  equipment: string | null;
  description: string;
}

export interface ReportAcknowledgeResponse {
  id: string;
  status: ReportStatus;
  acknowledged_at: string | null;
}

// ── Timeline (A03, A06) ─────────────────────────────────────

export type TimelineRefKind =
  | 'submission'
  | 'ai_report'
  | 'info_request'
  | 'info_response'
  | 'action';

export interface TimelineRef {
  kind: TimelineRefKind | string;
  id: number | null;
  version: number | null;
}

export interface TimelineItem {
  type: EventType;
  at: string;
  title: string;
  detail: string | null;
  actor: UserRef | null;
  ref: TimelineRef | null;
}

export interface TimelineResponse {
  items: TimelineItem[];
}

// ── AI Reports (A03, A04, Modal) ────────────────────────────

export interface Observation {
  text: string;
  source: EvidenceSource;
  certainty: Certainty;
}

export interface Hazard {
  category: HazardCategory;
  text: string;
}

export interface RiskAssessment {
  likelihood: RiskLevel;
  severity: RiskLevel;
  reason: string;
  level?: RiskLevel; // 서버 계산값 (요청 시 생략 가능, 응답엔 항상 포함)
}

export interface AiReportContent {
  photo_summary: string;
  photo_matches: boolean;
  title: string;
  report_summary: string;
  accident_type: AccidentType;
  observations: Observation[];
  hazards: Hazard[];
  risk: RiskAssessment;
  immediate_actions: string[];
  check_items: string[];
  limitations: string | null;
}

export interface AiReportVersionItem {
  version: number;
  source: AiReportSource;
  based_on_version: number | null;
  model: string | null;
  created_by: UserRef | null;
  created_at: string;
}

export interface AiReportVersionListResponse {
  items: AiReportVersionItem[];
}

export interface AiReportDetail extends AiReportVersionItem {
  report_id: string;
  photo: PhotoRef | null;
  content: AiReportContent;
}

export interface AiReportRevisionCreateRequest {
  content: AiReportContent;
}

export interface AiReportRegenerateResponse {
  ai_status: AiStatus;
}

// ── Info Requests (A04, Timeline Modals) ────────────────────

export interface InfoRequestCreateRequest {
  message: string;
}

export interface InfoRequestCreateResponse {
  id: number;
  report_id: string;
  status: InfoRequestStatus;
  created_at: string;
}

export interface InfoRequestDetail {
  id: number;
  report_id: string;
  message: string;
  status: InfoRequestStatus;
  requested_by: UserRef;
  created_at: string;
  answered_at: string | null;
  response_id: number | null;
}

export interface InfoRequestRef {
  id: number;
  message: string;
}

export interface InfoResponseDetail {
  id: number;
  report_id: string;
  info_request: InfoRequestRef;
  submitted_by: UserRef;
  created_at: string;
  photos: PhotoRef[];
  description: string | null;
}

// ── Actions & Final Report (A05, A06) ───────────────────────

export interface ActionUpdateRequest {
  finding: string | null;
  action_taken: string | null;
  file_ids: number[];
  assignee_id: number | null;
  is_draft: boolean;
}

export interface ActionSaveResponse {
  id: number;
  report_id: string;
  status: ReportStatus;
  is_draft: boolean;
  updated_at: string;
}

export interface FinalActionResponse {
  finding: string | null;
  action_taken: string | null;
  photos: PhotoRef[];
  recorded_by: UserRef | null;
}

export interface FinalReportResponse {
  id: string;
  title: string | null;
  location: string;
  equipment: string | null;
  completed_at: string | null;
  assignee: UserRef | null;
  submission: ReportSubmission;
  ai_report: AiReportDetail | null;
  info_responses: InfoResponseDetail[];
  action: FinalActionResponse;
}

// ── Files (A05 Upload & Signed Image URL) ───────────────────

export interface FileUploadResponse {
  id: number;
  url: string;
  mime: string;
  size: number;
}
