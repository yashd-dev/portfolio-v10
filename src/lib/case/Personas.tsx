import RelayAvatar from "./RelayAvatar";

export interface Persona {
  name: string;
  tag: string;
  quote: string;
  rows: { label: string; text: string }[];
}

export default function Personas({ items }: { items: Persona[] }) {
  return (
    <div className="my-4 grid gap-3">
      {items.map((persona) => (
        <article
          className="border-rule rounded-xl border bg-white p-4 sm:p-5"
          key={persona.name}
        >
          <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] sm:items-center sm:gap-6">
            <header className="flex min-w-0 items-center gap-3">
              <span
                aria-hidden="true"
                className="block size-10 shrink-0 overflow-hidden rounded-full [&_svg]:block [&_svg]:size-full"
              >
                <RelayAvatar name={persona.name} />
              </span>
              <div className="min-w-0">
                <h3 className="m-0 text-[15px] leading-snug font-medium">
                  {persona.name}
                </h3>
                <p className="text-muted mt-1 text-[12.5px] leading-snug">
                  {persona.tag}
                </p>
              </div>
            </header>
            <blockquote className="border-accent/60 text-ink m-0 border-l-2 pl-3 text-[14px] leading-relaxed italic">
              &ldquo;{persona.quote}&rdquo;
            </blockquote>
          </div>
          <dl className="border-rule mt-4 grid gap-4 border-t pt-4 sm:grid-cols-2 sm:gap-6">
            {persona.rows.map((row) => (
              <div className="min-w-0" key={row.label}>
                <dt className="text-muted text-[12px] font-medium">
                  {row.label}
                </dt>
                <dd className="text-ink mt-1.5 text-[14px] leading-relaxed">
                  {row.text}
                </dd>
              </div>
            ))}
          </dl>
        </article>
      ))}
    </div>
  );
}
