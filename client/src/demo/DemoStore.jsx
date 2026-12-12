import { useCallback, useEffect, useMemo, useState } from "react";
import { DemoCtx } from "../store";
import { createInitialDemoState, isValidDemoState } from "./demoData";

export const DEMO_STORAGE_KEY = "examentor_demo_v1";

function loadState() {
  const initial = createInitialDemoState();
  try {
    const stored = localStorage.getItem(DEMO_STORAGE_KEY);
    if (!stored) return { state: initial, persistenceError: "" };
    const parsed = JSON.parse(stored);
    if (isValidDemoState(parsed)) return { state: parsed, persistenceError: "" };
    return {
      state: initial,
      persistenceError: "Your saved demo data was out of date and has been restored.",
    };
  } catch {
    return {
      state: initial,
      persistenceError: "Saved demo data could not be read and has been restored.",
    };
  }
}

export function DemoProvider({ children }) {
  const [loaded] = useState(loadState);
  const [state, setState] = useState(loaded.state);
  const [persistenceError, setPersistenceError] = useState(loaded.persistenceError);
  const [tourOpen, setTourOpen] = useState(!loaded.state.tourCompleted);
  const [tourRunId, setTourRunId] = useState(0);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    try {
      localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(state));
      setPersistenceError("");
    } catch {
      setPersistenceError("This browser could not save demo changes. Check its local storage settings.");
    }
  }, [state]);

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(timer);
  }, []);

  const setSelectedChildId = useCallback((selectedChildId) => {
    setState((current) => ({ ...current, selectedChildId }));
  }, []);
  const startTour = useCallback(() => {
    setTourRunId((current) => current + 1);
    setTourOpen(true);
  }, []);
  const finishTour = useCallback(() => {
    setState((current) => ({ ...current, tourCompleted: true }));
    setTourOpen(false);
  }, []);
  const resetDemo = useCallback(() => {
    setState(createInitialDemoState());
    setTourRunId((current) => current + 1);
    setTourOpen(true);
  }, []);

  const value = useMemo(() => ({
    isDemo: true,
    db: state.db,
    user: {
      role: "parent",
      refId: "demo-parent",
      name: "Jordan Okafor",
      email: "parent.sample@example.test",
    },
    now,
    selectedChildId: state.selectedChildId,
    setSelectedChildId,
    tourOpen,
    tourRunId,
    startTour,
    finishTour,
    resetDemo,
    persistenceError,
  }), [state, now, setSelectedChildId, tourOpen, startTour, finishTour, resetDemo, persistenceError]);

  return <DemoCtx.Provider value={value}>{children}</DemoCtx.Provider>;
}
