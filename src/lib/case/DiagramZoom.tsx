import { useState } from "react";

const ZOOM_STEPS = [1, 1.15, 1.35, 1.6, 2];

export const useDiagramZoom = () => {
  const [index, setIndex] = useState(0);
  return {
    canIn: index < ZOOM_STEPS.length - 1,
    canOut: index > 0,
    in: () =>
      setIndex((current) => Math.min(ZOOM_STEPS.length - 1, current + 1)),
    out: () => setIndex((current) => Math.max(0, current - 1)),
    percent: Math.round(ZOOM_STEPS[index] * 100),
    reset: () => setIndex(0),
    value: ZOOM_STEPS[index],
  };
};

const buttonClass =
  "grid size-8 shrink-0 cursor-pointer place-items-center rounded-full text-neutral-700 transition-colors hover:not-disabled:bg-white hover:not-disabled:text-neutral-950 disabled:cursor-default disabled:opacity-35";

export default function DiagramZoom({
  zoom,
}: {
  zoom: ReturnType<typeof useDiagramZoom>;
}) {
  return (
    <div className="border-rule inline-flex shrink-0 items-center gap-0.5 rounded-full border bg-neutral-100 p-0.5">
      <button
        aria-label="Fit diagram to view"
        className="h-8 rounded-full px-2.5 text-[12px] font-medium text-neutral-700 transition-colors hover:bg-white"
        onClick={zoom.reset}
        type="button"
      >
        Fit
      </button>
      <span aria-hidden="true" className="mx-0.5 h-4 w-px bg-neutral-200" />
      <button
        aria-label="Zoom out"
        className={buttonClass}
        disabled={!zoom.canOut}
        onClick={zoom.out}
        type="button"
      >
        <svg
          aria-hidden="true"
          className="size-3.5"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeWidth="1.7"
          viewBox="0 0 24 24"
        >
          <path d="M5 12h14" />
        </svg>
      </button>
      <span
        aria-live="polite"
        className="min-w-10 text-center text-[12px] font-medium text-neutral-700 tabular-nums"
      >
        {zoom.percent}%
      </span>
      <button
        aria-label="Zoom in"
        className={buttonClass}
        disabled={!zoom.canIn}
        onClick={zoom.in}
        type="button"
      >
        <svg
          aria-hidden="true"
          className="size-3.5"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeWidth="1.7"
          viewBox="0 0 24 24"
        >
          <path d="M5 12h14M12 5v14" />
        </svg>
      </button>
    </div>
  );
}
