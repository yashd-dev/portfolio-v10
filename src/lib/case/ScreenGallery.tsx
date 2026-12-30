interface Screen {
  src: string;
  title: string;
  description: string;
  width: number;
  height: number;
}

export default function ScreenGallery({ screens }: { screens: Screen[] }) {
  return (
    <div className="grid grid-cols-1 gap-x-4 gap-y-6 sm:grid-cols-2">
      {screens.map(({ src, title, description, width, height }) => (
        <figure className="m-0 min-w-0" key={src}>
          <a
            aria-label={`Open ${title} design in a new tab`}
            className="group border-rule block overflow-hidden rounded-xl border bg-neutral-50"
            data-cursor="Open screen"
            href={src}
            rel="noopener noreferrer"
            target="_blank"
          >
            <img
              alt={title}
              className={`block h-full w-full transition-transform duration-300 group-hover:scale-[1.015] motion-reduce:transition-none ${height > width * 2 ? "aspect-[16/11] object-cover object-top" : "aspect-[16/11] object-contain"}`}
              decoding="async"
              height={height}
              loading="lazy"
              src={src}
              width={width}
            />
          </a>
          <figcaption className="mt-3 text-left">
            <p className="flex items-baseline justify-between gap-2 text-[14px] font-medium">
              {title}
              <svg
                aria-hidden="true"
                className="text-faint size-3 shrink-0"
                fill="none"
                stroke="currentColor"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="1.6"
                viewBox="0 0 24 24"
              >
                <path d="M7 17 17 7M8 7h9v9" />
              </svg>
            </p>
            <p className="text-soft mt-1 text-[13px]/[1.55]">{description}</p>
          </figcaption>
        </figure>
      ))}
    </div>
  );
}
