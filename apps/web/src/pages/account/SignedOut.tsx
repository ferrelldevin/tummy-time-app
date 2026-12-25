import { Link } from "../../components/Link";
import { Page } from "../../components/Page";
import { useSession } from "../../session";
import { en } from "../../strings/en";

const t = en.account.signedOut;

/**
 * `focusHeading`: shown in place of the screen the person signed out from (RequireSignIn), with
 * no navigation, so focus is moved to the heading here and a screen reader announces it.
 */
export function SignedOut({ focusHeading = false }: { focusHeading?: boolean }) {
  const { signedOutReason } = useSession();
  const message =
    signedOutReason === "thisPhone"
      ? t.thisPhone
      : signedOutReason === "everywhere"
        ? t.everywhere
        : signedOutReason === "deleted"
          ? t.deleted
          : t.plain;
  return (
    <Page title={t.title} focusHeading={focusHeading}>
      <p role="status">{message}</p>
      <Link to="/sign-in" appearance="primary" block large>
        {t.signIn}
      </Link>
      <Link to="/" appearance="secondary" block large>
        {t.home}
      </Link>
    </Page>
  );
}
