import { useCallback, useMemo } from "react";
import { useLocation, useNavigate, useParams as params } from "react-router-dom";
export function usePathname() { return useLocation().pathname; }
export function useSearchParams() { const { search } = useLocation(); return useMemo(() => new URLSearchParams(search), [search]); }
export function useParams<T extends Record<string, string>>() { return params() as T; }
export function useRouter() {
  const navigate = useNavigate();
  const push = useCallback((url: string) => { navigate(url); window.scrollTo(0, 0); }, [navigate]);
  const replace = useCallback((url: string, options?: { scroll?: boolean }) => { navigate(url, { replace: true }); if (options?.scroll !== false) window.scrollTo(0, 0); }, [navigate]);
  return useMemo(() => ({ push, replace, back: () => navigate(-1) }), [push, replace, navigate]);
}
