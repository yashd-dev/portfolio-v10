import type { RefObject } from "react";
import { useEffect, useRef, useState } from "react";

interface ViewerImage {
  src: string;
  title: string;
  caption: string;
}

interface ViewerState {
  images: ViewerImage[];
  index: number;
}

const controlClass =
  "grid size-10 shrink-0 place-items-center rounded-full border border-neutral-200 bg-white text-neutral-800 transition-colors hover:bg-neutral-100 disabled:opacity-30 disabled:pointer-events-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600";

const selector = "[data-case-image-src]";

const getImages = (root: HTMLElement): ViewerImage[] => {
  const images = new Map<string, ViewerImage>();
  for (const trigger of root.querySelectorAll<HTMLButtonElement>(selector)) {
    const src = trigger.dataset.caseImageSrc;
    if (!src || images.has(src) || trigger.closest('[aria-hidden="true"]')) {
      continue;
    }
    images.set(src, {
      caption: trigger.dataset.caseImageCaption ?? "",
      src,
      title: trigger.dataset.caseImageTitle ?? "Case study image",
    });
  }
  return [...images.values()];
};

export default function CaseImageViewer({
  regionRef,
}: {
  regionRef: RefObject<HTMLElement | null>;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const overflowRef = useRef<string | null>(null);
  const [state, setState] = useState<ViewerState | null>(null);
  const [zoomed, setZoomed] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);

  const restoreScroll = () => {
    if (overflowRef.current !== null) {
      document.documentElement.style.overflow = overflowRef.current;
      overflowRef.current = null;
    }
  };

  useEffect(() => {
    const region = regionRef.current;
    const dialog = dialogRef.current;
    if (!region || !dialog) {
      return;
    }
    const openImage = (event: MouseEvent) => {
      const trigger =
        event.target instanceof Element
          ? event.target.closest<HTMLButtonElement>(selector)
          : null;
      if (!trigger || !region.contains(trigger)) {
        return;
      }
      const images = getImages(region);
      const index = images.findIndex(
        (item) => item.src === trigger.dataset.caseImageSrc
      );
      if (index === -1) {
        return;
      }
      setState({ images, index });
      setZoomed(false);
      triggerRef.current = trigger;
      if (!dialog.open) {
        overflowRef.current = document.documentElement.style.overflow;
        document.documentElement.style.overflow = "hidden";
        dialog.showModal();
        closeRef.current?.focus();
      }
    };
    region.addEventListener("click", openImage);
    return () => {
      region.removeEventListener("click", openImage);
      restoreScroll();
    };
  }, [regionRef]);

  const close = () => dialogRef.current?.close();

  const onClose = () => {
    restoreScroll();
    setState(null);
    setZoomed(false);
    if (triggerRef.current?.isConnected) {
      triggerRef.current.focus({ preventScroll: true });
    }
    triggerRef.current = null;
  };

  const move = (direction: number) => {
    setZoomed(false);
    stageRef.current?.scrollTo(0, 0);
    setState((current) => {
      if (!current) {
        return current;
      }
      return {
        images: current.images,
        index:
          (current.index + direction + current.images.length) %
          current.images.length,
      };
    });
  };

  const item = state?.images[state.index];
  const hasMultiple = (state?.images.length ?? 0) > 1;

  return (
    <dialog
      aria-labelledby="case-image-viewer-title"
      className="fixed inset-0 m-auto h-[min(88dvh,960px)] max-h-[94dvh] w-[min(96vw,1400px)] max-w-none overflow-hidden rounded-2xl border border-neutral-200 bg-white p-0 text-neutral-900 shadow-2xl backdrop:bg-black/65 backdrop:backdrop-blur-sm"
      data-lenis-prevent=""
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          close();
        }
      }}
      onClose={onClose}
      onKeyDown={(event) => {
        if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
          event.preventDefault();
          move(event.key === "ArrowLeft" ? -1 : 1);
        }
      }}
      ref={dialogRef}
    >
      <div className="flex h-full min-h-0 flex-col">
        <header className="flex shrink-0 items-center justify-between gap-3 border-b border-neutral-200 px-4 py-3 sm:px-5">
          <div className="min-w-0" aria-live="polite">
            <p className="text-[13px] text-neutral-500">
              {state ? `${state.index + 1} / ${state.images.length}` : ""}
            </p>
            <h2
              className="mt-0.5 text-[15px] leading-snug font-medium text-neutral-900 sm:text-[17px]"
              id="case-image-viewer-title"
            >
              {item?.title ?? "Case study image"}
            </h2>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              aria-label={zoomed ? "Fit to screen" : "Zoom to original size"}
              aria-pressed={zoomed}
              className={controlClass}
              onClick={() => {
                setZoomed((value) => !value);
                stageRef.current?.scrollTo(0, 0);
              }}
              type="button"
            >
              <svg
                aria-hidden="true"
                className="size-[19px]"
                fill="none"
                stroke="currentColor"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="1.6"
                viewBox="0 0 24 24"
              >
                <circle cx="10.5" cy="10.5" r="6.5" />
                <path d="m16 16 5 5M7.5 10.5h6" />
                {!zoomed && <path d="M10.5 7.5v6" />}
              </svg>
            </button>
            <button
              aria-label="Close image viewer"
              className={controlClass}
              onClick={close}
              ref={closeRef}
              type="button"
            >
              <svg
                aria-hidden="true"
                className="size-[18px]"
                fill="none"
                stroke="currentColor"
                strokeLinecap="round"
                strokeWidth="1.7"
                viewBox="0 0 24 24"
              >
                <path d="m6 6 12 12M18 6 6 18" />
              </svg>
            </button>
          </div>
        </header>
        <div
          className={`min-h-0 flex-1 overscroll-contain bg-neutral-100 ${zoomed ? "overflow-auto" : "flex items-center justify-center overflow-hidden p-2 sm:p-4"}`}
          data-lenis-prevent=""
          ref={stageRef}
        >
          {item && (
            <img
              alt={item.title}
              className={
                zoomed
                  ? "block h-auto max-w-none!"
                  : "block max-h-full max-w-full object-contain"
              }
              draggable={false}
              src={item.src}
            />
          )}
        </div>
        <footer className="flex shrink-0 items-center justify-between gap-3 border-t border-neutral-200 px-3 py-3 sm:px-5">
          <button
            aria-label="Previous image"
            className={controlClass}
            disabled={!hasMultiple}
            onClick={() => move(-1)}
            type="button"
          >
            <svg
              aria-hidden="true"
              className="size-[19px]"
              fill="none"
              stroke="currentColor"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="1.7"
              viewBox="0 0 24 24"
            >
              <path d="m15 5-7 7 7 7" />
            </svg>
          </button>
          <p className="min-w-0 flex-1 text-center text-[12px] leading-snug text-neutral-600 sm:text-[13px]">
            {item?.caption || item?.title}
          </p>
          <button
            aria-label="Next image"
            className={controlClass}
            disabled={!hasMultiple}
            onClick={() => move(1)}
            type="button"
          >
            <svg
              aria-hidden="true"
              className="size-[19px]"
              fill="none"
              stroke="currentColor"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="1.7"
              viewBox="0 0 24 24"
            >
              <path d="m9 5 7 7-7 7" />
            </svg>
          </button>
        </footer>
      </div>
    </dialog>
  );
}
