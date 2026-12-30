import CaseImage from "./CaseImage";

export interface AnnotateNote {
  title: string;
  body: string;
}

export default function Annotate({
  src,
  alt,
  phone,
  wide,
  notes,
  caption,
}: {
  src: string;
  alt: string;
  phone?: boolean;
  wide?: boolean;
  notes: AnnotateNote[];
  caption?: string;
}) {
  return (
    <div
      className={`case-annotate my-2 grid items-start gap-5 ${wide ? "grid-cols-1" : "sm:grid-cols-[minmax(0,232px)_minmax(0,1fr)] sm:gap-7"}`}
    >
      <figure
        className={`case-media m-0 mx-auto w-full min-w-0 overflow-hidden rounded-xl ring-1 ring-neutral-200 ${phone ? "max-w-[232px]" : ""}`}
      >
        <CaseImage
          alt={alt}
          caption={caption}
          className="mx-auto block h-auto w-full max-w-full object-contain"
          decoding="async"
          loading="lazy"
          src={src}
        />
      </figure>
      <div className="min-w-0">
        <ol className="case-annotate__notes divide-rule m-0 grid list-none! divide-y p-0!">
          {notes.map((note, i) => (
            <li
              className="case-annotate__note grid grid-cols-[2rem_minmax(0,1fr)] items-start gap-2 py-4 pr-0 pl-0! first:pt-0 last:pb-0"
              key={note.title}
            >
              <span className="text-accent text-[12px] leading-6 font-medium tabular-nums">
                {String(i + 1).padStart(2, "0")}
              </span>
              <div
                className={
                  wide
                    ? "grid gap-1 sm:grid-cols-[minmax(0,0.85fr)_minmax(0,1.7fr)] sm:gap-4"
                    : "min-w-0"
                }
              >
                <h3 className="text-ink m-0 text-[15px] leading-6 font-medium">
                  {note.title}
                </h3>
                <p className="text-soft mt-1 text-[14px] leading-relaxed">
                  {note.body}
                </p>
              </div>
            </li>
          ))}
        </ol>
        {caption && (
          <p className="case-media__caption text-muted mt-4 text-[13px] leading-relaxed">
            {caption}
          </p>
        )}
      </div>
    </div>
  );
}
