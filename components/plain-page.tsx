import Link from "next/link";

type Props = {
  title: string;
  note?: string;
  sections: { title: string; body: React.ReactNode }[];
  /** Something to see before the facts. */
  children?: React.ReactNode;
};

/** A page of facts: what it's about on the left, what we say about it on the right. */
export function PlainPage({ title, note, sections, children }: Props) {
  return (
    <div className="mx-auto max-w-7xl px-6 pt-10 sm:px-8 sm:pt-16">
      <h1 className="font-display text-[clamp(2.5rem,10vw,4.5rem)] leading-[1.08]">{title}</h1>
      {note && <p className="mt-6 text-ink-faint">{note}</p>}
      {children && <div className="mt-12 sm:mt-16">{children}</div>}
      <dl className="mt-14 border-t border-line sm:mt-20">
        {sections.map((section) => (
          <div key={section.title} className="grid gap-3 border-b border-line py-8 sm:py-10 lg:grid-cols-12 lg:gap-16">
            <dt className="font-display text-2xl leading-tight lg:col-span-5">{section.title}</dt>
            <dd className="max-w-xl break-words leading-relaxed text-ink-soft lg:col-span-7 lg:text-lg">{section.body}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/** A link in the middle of one of these pages' sentences. */
export function PlainLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="text-ink underline underline-offset-4 hover:text-navy-700">
      {children}
    </Link>
  );
}
