import { useCallback, useEffect, useRef, useState, type DependencyList } from 'react';
import { getErrorMessage } from '../utils/errors';

interface AsyncState<T> {
  data: T | null;
  error: string | null;
  loading: boolean;
}

/**
 * 의존성이 바뀌면 다시 불러오는 간단한 데이터 로더.
 * - deps 변경 시 이전 데이터를 비우고, reload() 시에는 이전 데이터를 유지한다.
 * - 언마운트/재요청 시 늦게 도착한 응답은 무시한다.
 */
export function useAsyncData<T>(
  fetcher: () => Promise<T>,
  deps: DependencyList,
  enabled = true,
  options: { keepPreviousData?: boolean } = {},
) {
  const keepPrevious = options.keepPreviousData ?? false;
  const [state, setState] = useState<AsyncState<T>>({
    data: null,
    error: null,
    loading: enabled,
  });
  const [nonce, setNonce] = useState(0);
  const lastNonce = useRef(nonce);
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;

  useEffect(() => {
    if (!enabled) {
      setState({ data: null, error: null, loading: false });
      return;
    }
    let cancelled = false;
    const isReload = keepPrevious || lastNonce.current !== nonce;
    lastNonce.current = nonce;
    setState((prev) => ({
      data: isReload ? prev.data : null,
      error: null,
      loading: true,
    }));
    fetcherRef.current().then(
      (data) => {
        if (!cancelled) setState({ data, error: null, loading: false });
      },
      (err: unknown) => {
        if (!cancelled) {
          setState((prev) => ({
            data: isReload ? prev.data : null,
            error: getErrorMessage(err),
            loading: false,
          }));
        }
      },
    );
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, nonce, enabled]);

  const reload = useCallback(() => setNonce((n) => n + 1), []);
  const setData = useCallback((updater: (prev: T | null) => T | null) => {
    setState((prev) => ({ ...prev, data: updater(prev.data) }));
  }, []);

  return { ...state, reload, setData };
}
