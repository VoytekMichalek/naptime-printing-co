import {
  createContext,
  useContext,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Outlet,
  useLocation,
  useNavigate,
  useNavigationType,
} from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { useSwipeBack } from "./useSwipeBack";
import "../motion.css";

type Visit = {
  path: string;
  from?: string;
  scroll: number;
  values: Map<string, unknown>;
};
const VisitContext = createContext<Visit | null>(null);

// Keep list controls in this signed-in tab, without putting searches in URLs or storage.
export function usePageState<T>(name: string, initial: T) {
  const visit = useContext(VisitContext);
  const state = useState<T>(
    () => (visit?.values.get(name) as T | undefined) ?? initial,
  );
  const [value] = state;
  useLayoutEffect(() => {
    visit?.values.set(name, value);
  }, [visit, name, value]);
  return state;
}

export function StudioScreen({ menuOpen }: { menuOpen: boolean }) {
  const { key, pathname, search } = useLocation();
  const action = useNavigationType();
  const navigate = useNavigate();
  const [visits] = useState(() => new Map<string, Visit>());
  const last = useRef<Visit | null>(null);
  const visit = useMemo<Visit>(
    () =>
      visits.get(key) ?? {
        path: pathname,
        scroll: 0,
        values: new Map(),
      },
    [key, pathname, visits],
  );

  useLayoutEffect(() => {
    const restore = history.scrollRestoration;
    history.scrollRestoration = "manual";
    return () => {
      history.scrollRestoration = restore;
    };
  }, []);

  useLayoutEffect(() => {
    const prior = last.current;
    if (prior !== visit) {
      if (action === "PUSH") visit.from = prior?.path;
      if (action === "REPLACE") visit.from = prior?.from;
      visits.set(key, visit);
      if (visits.size > 40) visits.delete(visits.keys().next().value!);
      last.current = visit;
      if (prior?.path !== pathname) window.scrollTo(0, visit.scroll);
    }
    const remember = () => {
      visit.scroll = window.scrollY;
    };
    remember();
    window.addEventListener("scroll", remember, { passive: true });
    return () => window.removeEventListener("scroll", remember);
  }, [action, key, pathname, visit, visits]);

  const parent = /^\/(orders|products|customers)\/[^/]+\/?$/.exec(
    pathname,
  )?.[1];
  const swipe = useSwipeBack(
    !menuOpen && !!parent && pathname !== "/orders/new",
    () => {
      // Only traverse an entry seen in this app. Deep links stay inside the studio.
      if (
        visit.from &&
        visit.from !== pathname &&
        visit.from !== "/orders/new"
      ) {
        navigate(-1);
      } else {
        const completed =
          parent === "orders" &&
          new URLSearchParams(search).get("view") === "completed";
        navigate(completed ? "/completed" : "/" + parent, { replace: true });
      }
    },
  );
  return (
    <main
      inert={menuOpen}
      className="min-w-0 p-4 pt-6 md:p-8 lg:px-7 xl:px-10 xl:py-10 2xl:p-12"
      {...swipe.events}
    >
      <VisitContext.Provider value={visit}>
        <div className="studio-content" key={pathname} data-navigation={action}>
          <Outlet />
        </div>
      </VisitContext.Provider>
      <span ref={swipe.indicator} aria-hidden="true" className="swipe-back">
        <ArrowLeft size={20} />
      </span>
    </main>
  );
}
