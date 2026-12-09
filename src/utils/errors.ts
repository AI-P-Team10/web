import { ApiError } from '../api/client';

const DEFAULT_MESSAGE = '요청을 처리하는 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.';

/** API·네트워크 오류를 화면에 표시할 수 있는 문장으로 변환한다. */
export function getErrorMessage(err: unknown, fallback = DEFAULT_MESSAGE): string {
  if (err instanceof ApiError) return err.message || fallback;
  if (err instanceof TypeError) {
    return '서버에 연결할 수 없습니다. 네트워크 상태를 확인해 주세요.';
  }
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}

export function isApiErrorCode(err: unknown, code: string): boolean {
  return err instanceof ApiError && err.code === code;
}
