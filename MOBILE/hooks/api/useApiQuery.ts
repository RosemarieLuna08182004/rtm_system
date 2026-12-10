import { useCallback, useEffect, useRef, useState } from "react";
import { errorMessageFrom } from "@/utils/errors";
import { readOffline, saveOffline } from "@/utils/offlineCache";
import { isCanceled, useCancelableRequest } from "../useCancelableRequest";

interface Options<T> {
  // Skip fetching (e.g. while an Id is still 0).
  enabled: boolean;
  initialData: T;
  // When given, the last loaded result is kept on the phone under this key: it shows
  // straight away next time and is used when there is no internet.
  cacheKey?: string;
}

// Shared fetch logic for screens: loading/refreshing/error state, cancels the previous
// request when inputs change or the screen closes, and ignores canceled requests.
export const useApiQuery = <T>(
  fetcher: (signal: AbortSignal) => Promise<T>,
  deps: ReadonlyArray<unknown>,
  { enabled, initialData, cacheKey }: Options<T>,
) => {
  const startRequest = useCancelableRequest();
  const [data, setData] = useState<T>(initialData);
  const [loading, setLoading] = useState<boolean>(enabled);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  // True while showing the saved copy because the server could not be reached.
  const [offline, setOffline] = useState<boolean>(false);
  const initialRef = useRef(initialData);
  const savedForKey = useRef<string | undefined>(undefined);

  const refetch = useCallback(async (isRefresh: boolean = false) => {
    if (!enabled) {
      setLoading(false);
      return;
    }
    const signal = startRequest();
    if (isRefresh) setRefreshing(true); else setLoading(true);
    setError(null);

    // First load for this key: show the saved copy while the fresh one loads.
    if (cacheKey && savedForKey.current !== cacheKey) {
      const saved = await readOffline<T>(cacheKey);
      if (signal.aborted) return;
      if (saved !== undefined) {
        savedForKey.current = cacheKey;
        setData(saved);
        setLoading(false);
      } else {
        savedForKey.current = undefined;
      }
    }

    try {
      const result = await fetcher(signal);
      setData(result ?? initialRef.current);
      setOffline(false);
      if (cacheKey && result !== undefined && result !== null) {
        savedForKey.current = cacheKey;
        saveOffline(cacheKey, result);
      }
    } catch (err) {
      if (isCanceled(err)) return;
      if (cacheKey && savedForKey.current === cacheKey) {
        // Keep showing the saved copy instead of an error.
        setOffline(true);
      } else {
        setData(initialRef.current);
        setError(errorMessageFrom(err));
      }
    }
    if (!signal.aborted) {
      setLoading(false);
      setRefreshing(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, startRequest, cacheKey, ...deps]);

  useEffect(() => {
    refetch();
  }, [refetch]);

  return { data, loading, refreshing, error, offline, refetch };
};
