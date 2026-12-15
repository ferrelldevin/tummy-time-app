import { Link } from "../../components/Link";
import { Page } from "../../components/Page";
import { Alert } from "../../components/Alert";
import { en } from "../../strings/en";
import { useOnline } from "../../useOnline";
import { ProviderButtons, useAuthOptions } from "./owner-shared";

const t = en.account.welcome;

/**
 * Shown when someone opens the Log without being signed in. The owner's way in comes first
 * (ADR 0014): create a family or sign in with an email, or with a provider if the server offers
 * one. Then the family code, which is how helpers get in without a sign-in of their own. Last,
 * and quieter, a family made with the code alone, for anyone who wants no email at all.
 */
export function Welcome() {
  const online = useOnline();
  const options = useAuthOptions();
  return (
    <Page title={t.title}>
      <p>{t.intro}</p>
      <p>{t.open}</p>
      {online ? null : <Alert kind="info">{t.needsConnection}</Alert>}
      <Link to="/create-family" appearance="primary" block large>
        {t.createFamily}
      </Link>
      <Link to="/sign-in" appearance="secondary" block large>
        {t.signIn}
      </Link>
      <ProviderButtons
        providers={options?.providers ?? []}
        label={en.account.providers.signInWith}
      />
      <section className="stack" aria-labelledby="welcome-code">
        <h2 id="welcome-code">{t.codeTitle}</h2>
        <p>{t.codeBody}</p>
        <Link to="/sign-in/family-code" appearance="secondary" block large>
          {t.codeSignIn}
        </Link>
      </section>
      <p className="fine-print">
        {t.noEmailBody} <Link to="/create-account">{t.startWithoutEmail}</Link>
      </p>
      {/* Signed out, the Account screen is this one. About stays one tap from the header's Sign in
          after the Draft badge goes (every lesson signed off). */}
      <p>
        <Link to="/about">{en.about.link}</Link>
      </p>
    </Page>
  );
}
