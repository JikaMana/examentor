import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useStore } from "../store";

const STEPS = [
  {
    title: "Welcome to your parent dashboard",
    body: "This is a hands-on preview with fictional family and learning information. Nothing you do here reaches a real account.",
    path: "/demo",
  },
  {
    title: "A quick overview",
    body: "See your child’s weekly progress, attendance and upcoming work at a glance. Use the selector to switch between children.",
    path: "/demo",
    target: '[data-demo-tour="overview"]',
  },
  {
    title: "Attendance history",
    body: "Check each class and see whether your child attended in full, part-way or was absent.",
    path: "/demo/attendance",
    target: '[data-demo-tour="attendance"]',
  },
  {
    title: "Results and assessments",
    body: "Review assignment grades, weekly CBT scores and full JAMB mock results, week by week.",
    path: "/demo/results",
    target: '[data-demo-tour="results"]',
  },
  {
    title: "Reports you can keep",
    body: "Open weekly and monthly progress reports, then use Download PDF to print or save a copy.",
    path: "/demo/reports",
    target: '[data-demo-tour="reports"]',
  },
];

export function DemoTour() {
  const { tourOpen, tourRunId, finishTour } = useStore();
  const location = useLocation();
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const current = STEPS[step];

  useEffect(() => {
    if (tourOpen) setStep(0);
  }, [tourOpen, tourRunId]);

  useEffect(() => {
    if (!tourOpen || !current?.target) return undefined;
    const target = document.querySelector(current.target);
    if (!target) return undefined;
    target.classList.add("demo-tour-highlight");
    target.scrollIntoView({ behavior: "smooth", block: "center" });
    return () => target.classList.remove("demo-tour-highlight");
  }, [tourOpen, current, location.pathname]);

  if (!tourOpen || !current) return null;

  const moveTo = (nextStep) => {
    setStep(nextStep);
    navigate(STEPS[nextStep].path);
  };
  const next = () => step === STEPS.length - 1 ? finishTour() : moveTo(step + 1);
  const back = () => moveTo(Math.max(0, step - 1));

  return (
    <aside className="demo-tour-card" role="dialog" aria-modal="false" aria-label="Product tour">
      <div className="demo-tour-progress">
        <span>YOUR PRODUCT TOUR</span>
        <b>{step + 1} of {STEPS.length}</b>
      </div>
      <div className="demo-tour-track" aria-hidden="true"><i style={{ width: `${((step + 1) / STEPS.length) * 100}%` }} /></div>
      <h2>{current.title}</h2>
      <p>{current.body}</p>
      <div className="demo-tour-actions">
        <button className="demo-tour-skip" type="button" onClick={finishTour}>Skip tour</button>
        <div className="row">
          {step > 0 && <button className="btn ghost sm" type="button" onClick={back}>Back</button>}
          <button className="btn sm" type="button" onClick={next}>{step === STEPS.length - 1 ? "Finish" : "Next"}</button>
        </div>
      </div>
    </aside>
  );
}
