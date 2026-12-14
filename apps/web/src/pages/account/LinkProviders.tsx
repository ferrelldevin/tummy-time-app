import { useId, useRef, useState } from "react";
import { providerLinkResponseSchema } from "@tummy/shared";
import type { SignInProvider } from "@tummy/shared";
import { apiCall } from "../../api";
import { Button } from "../../components/Button";
import { en } from "../../strings/en";
import { ConfirmPasswordField, useOwnerConfirm } from "./confirm-owner";
import { ErrorSummary, useFocusAfterSubmit } from "./forms";
import { providerName } from "./owner-shared";

/**
 * "Add Google" and the like on Account (ADR 0018). Adding a way in to the owner's sign-in starts
 * with a POST, so the owner can be asked for their password first and the password never goes
 * in an address; the answer says where to send the phone for the provider's own sign-in.
 */
export function LinkProviders({ providers }: { providers: readonly SignInProvider[] }) {
  const summaryId = useId();
  const [busy, setBusy] = useState<SignInProvider | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const summaryRef = useRef<HTMLDivElement>(null);
  const focusAfterSubmit = useFocusAfterSubmit();
  const owner = useOwnerConfirm();
  if (providers.length === 0) return null;

  async function link(provider: SignInProvider) {
    setProblem(null);
    const passwordMissing = owner.check();
    if (passwordMissing) {
      focusAfterSubmit(passwordMissing);
      return;
    }
    setBusy(provider);
    const result = await apiCall(
      `/api/auth/providers/${provider}/link`,
      providerLinkResponseSchema,
      {
        method: "POST",
        body: owner.body(),
      },
    );
    if (result.ok) {
      // The provider's own page; it comes back to Account with ?signin=linked or a problem.
      window.location.assign(result.data.location);
      return;
    }
    setBusy(null);
    const passwordField = owner.handle(result.error);
    if (passwordField) {
      focusAfterSubmit(passwordField);
      return;
    }
    setProblem(owner.message(result.error));
    focusAfterSubmit(summaryRef);
  }

  return (
    <div className="stack">
      <ErrorSummary
        id={summaryId}
        problems={[owner.error, problem].filter((p): p is string => !!p)}
        ref={summaryRef}
      />
      <ConfirmPasswordField confirm={owner} />
      {providers.map((provider) => (
        <Button
          key={provider}
          variant="secondary"
          block
          large
          busy={busy === provider}
          onClick={() => void link(provider)}
        >
          {en.account.providers.linkWith.replace("{provider}", providerName(provider))}
        </Button>
      ))}
    </div>
  );
}
