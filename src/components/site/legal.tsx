import type { ReactNode } from "react";
import { CONTACT, PageHero } from "./parts";

export const LEGAL_UPDATED = "18 December 2026";

/** Layout for the privacy policy and terms: a hero, a contents list and numbered sections. */
export function LegalPage({ title, intro, sections }: { title: string; intro: string; sections: [string, ReactNode][] }) {
  const id = (i: number) => `s${i + 1}`;
  return (
    <>
      <PageHero title={title} intro={intro} />
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 lg:grid-cols-[15rem_1fr]">
        <nav className="text-sm lg:sticky lg:top-24 lg:self-start" aria-label="Contents">
          <p className="mb-2 font-bold">Contents</p>
          <ol className="list-decimal space-y-1 pl-5 text-mut">
            {sections.map(([h], i) => <li key={h}><a href={`#${id(i)}`} className="hover:text-ink">{h}</a></li>)}
          </ol>
          <p className="mt-4 text-xs text-mut">Last updated {LEGAL_UPDATED}</p>
        </nav>
        <article className="max-w-3xl space-y-8 text-[15px] leading-relaxed [&_li]:mt-1 [&_ul]:list-disc [&_ul]:pl-5">
          {sections.map(([h, body], i) => (
            <section key={h} id={id(i)} className="scroll-mt-24">
              <h2 className="mb-2 text-xl font-bold">{i + 1}. {h}</h2>
              <div className="space-y-3">{body}</div>
            </section>
          ))}
        </article>
      </div>
    </>
  );
}

export function ContactBlock() {
  return (
    <ul>
      <li>Email: <a href={`mailto:${CONTACT.email}`} className="font-semibold text-pri hover:underline">{CONTACT.email}</a></li>
      <li>Phone: <a href={CONTACT.phoneHref} className="font-semibold text-pri hover:underline">{CONTACT.phone}</a></li>
      <li>Address: {CONTACT.address}</li>
    </ul>
  );
}
