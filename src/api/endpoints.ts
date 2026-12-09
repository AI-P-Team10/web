import { apiRequest } from './client';
import type {
  ActionSaveResponse,
  ActionUpdateRequest,
  AiReportDetail,
  AiReportRegenerateResponse,
  AiReportRevisionCreateRequest,
  AiReportVersionItem,
  AiReportVersionListResponse,
  DashboardDailyResponse,
  DashboardSummaryResponse,
  FileUploadResponse,
  FinalReportResponse,
  InfoRequestCreateRequest,
  InfoRequestCreateResponse,
  InfoRequestDetail,
  InfoResponseDetail,
  LoginRequest,
  LoginResponse,
  PageResponse,
  ReportAcknowledgeResponse,
  ReportDetail,
  ReportListItem,
  ReportListQuery,
  ReportSubmission,
  TimelineResponse,
  UserProfile,
  UserProfileUpdateRequest,
} from '../types/api';

// 관리자 데스크톱 웹(A01~A06, 보조 모달, 로그인/내 정보)에 필요한 API만 정의한다.
// W 전용 모바일 API(/locations, /equipment, /me/summary, POST /reports, POST /info-requests/{id}/responses)는 제외.

// ── 인증 및 내 정보 ──────────────────────────────────────────

export function login(payload: LoginRequest): Promise<LoginResponse> {
  return apiRequest<LoginResponse>('/auth/login', {
    method: 'POST',
    body: payload,
    auth: false,
  });
}

export function logout(): Promise<Record<string, never>> {
  return apiRequest<Record<string, never>>('/auth/logout', {
    method: 'POST',
  });
}

export function getMyProfile(): Promise<UserProfile> {
  return apiRequest<UserProfile>('/me');
}

export function updateMyProfile(payload: UserProfileUpdateRequest): Promise<UserProfile> {
  return apiRequest<UserProfile>('/me', {
    method: 'PATCH',
    body: payload,
  });
}

// ── 대시보드 (A01) ───────────────────────────────────────────

export function getDashboardSummary(): Promise<DashboardSummaryResponse> {
  return apiRequest<DashboardSummaryResponse>('/dashboard/summary');
}

export function getDashboardDaily(days = 7): Promise<DashboardDailyResponse> {
  return apiRequest<DashboardDailyResponse>('/dashboard/daily', {
    query: { days },
  });
}

// ── 제보 목록·상세·타임라인·제출원본 (A02, A03, A06) ─────────

export function getReports(query: ReportListQuery = {}): Promise<PageResponse<ReportListItem>> {
  return apiRequest<PageResponse<ReportListItem>>('/reports', {
    query: {
      status: query.status,
      q: query.q?.trim() || undefined,
      from: query.from,
      to: query.to,
      page: query.page ?? 1,
      size: query.size ?? 10,
    },
  });
}

export function getReportDetail(reportId: string): Promise<ReportDetail> {
  return apiRequest<ReportDetail>(`/reports/${encodeURIComponent(reportId)}`);
}

export function acknowledgeReport(reportId: string): Promise<ReportAcknowledgeResponse> {
  return apiRequest<ReportAcknowledgeResponse>(
    `/reports/${encodeURIComponent(reportId)}/acknowledge`,
    { method: 'POST' },
  );
}

export function getReportSubmission(reportId: string): Promise<ReportSubmission> {
  return apiRequest<ReportSubmission>(`/reports/${encodeURIComponent(reportId)}/submission`);
}

export function getReportTimeline(reportId: string): Promise<TimelineResponse> {
  return apiRequest<TimelineResponse>(`/reports/${encodeURIComponent(reportId)}/timeline`);
}

// ── AI 보고서 (A03, A04, 모달) ───────────────────────────────

export function getAiReportVersions(reportId: string): Promise<AiReportVersionListResponse> {
  return apiRequest<AiReportVersionListResponse>(
    `/reports/${encodeURIComponent(reportId)}/ai-reports`,
  );
}

export function getAiReportVersion(reportId: string, version: number): Promise<AiReportDetail> {
  return apiRequest<AiReportDetail>(
    `/reports/${encodeURIComponent(reportId)}/ai-reports/${version}`,
  );
}

export function createAiReportRevision(
  reportId: string,
  baseVersion: number,
  payload: AiReportRevisionCreateRequest,
): Promise<AiReportVersionItem> {
  return apiRequest<AiReportVersionItem>(
    `/reports/${encodeURIComponent(reportId)}/ai-reports/${baseVersion}/revisions`,
    {
      method: 'POST',
      body: payload,
    },
  );
}

export function regenerateAiReport(reportId: string): Promise<AiReportRegenerateResponse> {
  return apiRequest<AiReportRegenerateResponse>(
    `/reports/${encodeURIComponent(reportId)}/ai-reports/regenerate`,
    { method: 'POST' },
  );
}

// ── 추가 정보 요청·답변 조회 (A04, 타임라인 모달) ────────────

export function createInfoRequest(
  reportId: string,
  payload: InfoRequestCreateRequest,
): Promise<InfoRequestCreateResponse> {
  return apiRequest<InfoRequestCreateResponse>(
    `/reports/${encodeURIComponent(reportId)}/info-requests`,
    {
      method: 'POST',
      body: payload,
    },
  );
}

export function getInfoRequest(requestId: number): Promise<InfoRequestDetail> {
  return apiRequest<InfoRequestDetail>(`/info-requests/${requestId}`);
}

export function getInfoResponse(responseId: number): Promise<InfoResponseDetail> {
  return apiRequest<InfoResponseDetail>(`/info-responses/${responseId}`);
}

// ── 현장 조치·완료 보고서·파일 업로드 (A05, A06) ─────────────

export function saveReportAction(
  reportId: string,
  payload: ActionUpdateRequest,
): Promise<ActionSaveResponse> {
  return apiRequest<ActionSaveResponse>(`/reports/${encodeURIComponent(reportId)}/action`, {
    method: 'PUT',
    body: payload,
  });
}

export function getFinalReport(reportId: string): Promise<FinalReportResponse> {
  return apiRequest<FinalReportResponse>(`/reports/${encodeURIComponent(reportId)}/final-report`);
}

export function uploadFile(file: File): Promise<FileUploadResponse> {
  const formData = new FormData();
  formData.append('file', file);
  return apiRequest<FileUploadResponse>('/files', {
    method: 'POST',
    body: formData,
  });
}
