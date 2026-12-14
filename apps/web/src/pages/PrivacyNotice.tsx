import type { ReactNode } from "react";
import { Alert } from "../components/Alert";
import { Page } from "../components/Page";
import { en } from "../strings/en";

const t = en.privacy;

function List({ items }: { items: Record<string, string> }) {
  return (
    <ul>
      {Object.entries(items).map(([key, text]) => (
        <li key={key}>{text}</li>
      ))}
    </ul>
  );
}

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section className="stack" aria-labelledby={id}>
      <h2 id={id}>{title}</h2>
      {children}
    </section>
  );
}

/**
 * The plain-language privacy notice (Block 17, step 5), written from docs/data-map.md.
 * It stays a draft, with a marked gap for who to contact, until the study team approves it.
 */
export function PrivacyNotice() {
  return (
    <Page title={t.title}>
      <Alert kind="info" live={false}>
        {t.draft}
      </Alert>
      <p>{t.intro}</p>
      {__DEMO__ ? (
        <Alert kind="info" live={false}>
          {t.demoNote}
        </Alert>
      ) : null}
      <Section id="privacy-saved" title={t.savedTitle}>
        <List items={t.saved} />
      </Section>
      <Section id="privacy-phone" title={t.phoneTitle}>
        <List items={t.phone} />
      </Section>
      <Section id="privacy-never" title={t.neverTitle}>
        <List items={t.never} />
      </Section>
      <Section id="privacy-who" title={t.whoTitle}>
        <List items={t.who} />
      </Section>
      <Section id="privacy-research" title={t.researchTitle}>
        <p>{t.research}</p>
      </Section>
      <Section id="privacy-remove" title={t.removeTitle}>
        <List items={t.remove} />
      </Section>
      <Section id="privacy-contact" title={t.contactTitle}>
        <p>{t.contact}</p>
      </Section>
    </Page>
  );
}
