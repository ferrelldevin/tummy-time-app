import { useId, useRef, useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router";
import {
  CAREGIVER_NAME_MAX,
  caregiverNameLength,
  caregiverRelationships,
  isAllowedCaregiverName,
  type CaregiverRelationship,
} from "@tummy/shared";
import { Alert } from "../../components/Alert";
import { Button } from "../../components/Button";
import { Choice } from "../../components/Choice";
import { Page } from "../../components/Page";
import { ErrorState, LoadingState } from "../../components/StateViews";
import { TextField } from "../../components/TextField";
import {
  addMe,
  chooseMe,
  nameWithRelationship,
  relationshipText,
  useCaregivers,
} from "../../caregivers/caregivers";
import { useSession } from "../../session";
import { en } from "../../strings/en";
import { useOnline } from "../../useOnline";
import { useSubmitOnce } from "../../useSubmitOnce";
import { ErrorSummary, failureText, NeedsConnection, useFocusAfterSubmit } from "../account/forms";

const t = en.caregivers;
const NEW = "new";

/** Where to go once the short start is done: the screen the person was opening. */
export interface StartState {
  from?: string;
}

/** Only a path inside this app, never another site. */
export function safeFrom(state: unknown): string {
  const from = (state as StartState | null)?.from;
  return typeof from === "string" && from.startsWith("/") && !from.startsWith("//") ? from : "/log";
}

/** The same rules as the server (packages/shared/src/caregivers.ts), with words for each. */
export function nameProblem(value: string): string | undefined {
  const name = value.trim().normalize("NFC");
  if (name === "") return t.errors.nameMissing;
  if (caregiverNameLength(name) > CAREGIVER_NAME_MAX) return t.errors.nameTooLong;
  if (!isAllowedCaregiverName(name)) return t.errors.nameNotAllowed;
  return undefined;
}

interface Problems {
  pick?: string;
  name?: string;
  relationship?: string;
}

/**
 * "Who is using this phone?" (ADR 0015). Shown the first time someone opens the log or the timer
 * after signing in, until they say who they are. Someone who used the family code before on
 * another phone picks their name; someone new types a first name or nickname and picks who they
 * are to the baby. The owner's own row is never offered: a family-code phone cannot be the owner.
 *
 * The same screen, with `changing`, lets a family-code phone switch to another person (Account,
 * "Change who is using this phone").
 *
 * Someone new goes on to the basics and how to log. Nothing here is stored on the phone: the
 * server ties this sign-in to the caregiver, and /api/me answers it.
 */
export function WhoIsUsing({ changing = false }: { changing?: boolean }) {
  const { role, refresh } = useSession();
  const online = useOnline();
  const navigate = useNavigate();
  const location = useLocation();
  const list = useCaregivers();
  const [pick, setPick] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [relationship, setRelationship] = useState<CaregiverRelationship | null>(null);
  const [problems, setProblems] = useState<Problems>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const summaryId = useId();
  const summaryRef = useRef<HTMLDivElement>(null);
  const offlineRef = useRef<HTMLDivElement>(null);
  const pickRef = useRef<HTMLInputElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const relationshipRef = useRef<HTMLInputElement>(null);
  const focusAfterSubmit = useFocusAfterSubmit();
  const submitOnce = useSubmitOnce();

  // The owner is always themselves: nothing to change.
  if (changing && role === "owner") return <Navigate to="/account" replace />;
  if (list.state === "loading") return <LoadingState />;
  if (list.state === "failed") {
    return list.offline ? (
      <Page title={t.whoTitle}>
        <NeedsConnection text={t.needsConnection} ref={offlineRef} />
      </Page>
    ) : (
      <ErrorState
        onRetry={() => {
          window.location.reload();
        }}
      />
    );
  }

  // The owner is always themselves, so they only say their name. A code phone sees everyone
  // else who used the code, never the owner.
  const others = role === "owner" ? [] : list.caregivers.filter((c) => !c.isOwner);
  const isNew = others.length === 0 || pick === NEW;

  async function submit() {
    setServerError(null);
    const found: Problems = {};
    if (others.length > 0 && pick === null) found.pick = t.errors.pickMissing;
    if (isNew) {
      const nameError = nameProblem(name);
      if (nameError) found.name = nameError;
      if (relationship === null) found.relationship = t.errors.relationshipMissing;
    }
    setProblems(found);
    const firstProblem = found.pick
      ? pickRef
      : found.name
        ? nameRef
        : found.relationship
          ? relationshipRef
          : null;
    if (firstProblem) {
      focusAfterSubmit(firstProblem);
      return;
    }

    setSaving(true);
    const result =
      isNew && relationship !== null
        ? await addMe(name.trim().normalize("NFC"), relationship)
        : await chooseMe(pick ?? "");
    if (!result.ok) {
      setSaving(false);
      setServerError(
        result.error === "too_many_caregivers"
          ? t.errors.tooMany
          : failureText(result.error, en.account.errors.unexpected),
      );
      focusAfterSubmit(summaryRef);
      return;
    }
    await refresh();
    // Someone who already had the basics goes straight on: the gate now shows the screen they
    // opened. Someone new gets the short start first.
    if (!result.data.basicsDone) {
      void navigate("/new-caregiver/basics", {
        state: { from: changing ? "/log" : location.pathname } satisfies StartState,
      });
    } else if (changing) {
      void navigate("/account");
    }
  }

  const summary = [problems.pick, problems.name, problems.relationship, serverError].filter(
    (p): p is string => Boolean(p),
  );

  return (
    <Page title={t.whoTitle}>
      {online ? null : <NeedsConnection text={t.needsConnection} ref={offlineRef} />}
      {role === "helper" ? <Alert kind="info">{t.sharedNotice}</Alert> : null}
      <p>{t.whoIntro}</p>
      <ErrorSummary id={summaryId} problems={summary} ref={summaryRef} />
      <form
        className="stack"
        noValidate
        onSubmit={(e) => {
          submitOnce(e, submit);
        }}
      >
        {others.length > 0 ? (
          <fieldset
            className="choice-group"
            {...(problems.pick ? { "aria-describedby": summaryId } : {})}
          >
            <legend className="question__title">{t.pickLegend}</legend>
            {others.map((c, i) => (
              <Choice
                key={c.id}
                // Focus lands on the first choice after a missed pick; each choice names the error.
                {...(i === 0 ? { ref: pickRef } : {})}
                {...(problems.pick ? { describedBy: summaryId } : {})}
                type="radio"
                name="caregiver"
                label={nameWithRelationship(c)}
                checked={pick === c.id}
                onChange={() => {
                  setPick(c.id);
                  setProblems({});
                }}
              />
            ))}
            <Choice
              {...(problems.pick ? { describedBy: summaryId } : {})}
              type="radio"
              name="caregiver"
              label={t.someoneNew}
              checked={pick === NEW}
              onChange={() => {
                setPick(NEW);
                setProblems({});
              }}
            />
          </fieldset>
        ) : null}
        {isNew ? (
          <>
            <TextField
              ref={nameRef}
              label={t.nameLabel}
              hint={t.nameHint}
              autoComplete="given-name"
              autoCapitalize="words"
              spellCheck={false}
              value={name}
              onChange={(e) => {
                setName(e.target.value);
              }}
              {...(problems.name ? { error: problems.name, describedBy: summaryId } : {})}
            />
            <fieldset
              className="choice-group"
              {...(problems.relationship ? { "aria-describedby": summaryId } : {})}
            >
              <legend className="question__title">{t.relationshipLegend}</legend>
              {caregiverRelationships.map((r, i) => (
                <Choice
                  key={r}
                  {...(i === 0 ? { ref: relationshipRef } : {})}
                  {...(problems.relationship ? { describedBy: summaryId } : {})}
                  type="radio"
                  name="relationship"
                  label={relationshipText(r)}
                  checked={relationship === r}
                  onChange={() => {
                    setRelationship(r);
                    // The answer is given, so its error goes, like the pick list's. A name
                    // problem, if any, stays until the next submit.
                    setProblems((p) => {
                      const rest = { ...p };
                      delete rest.relationship;
                      return rest;
                    });
                  }}
                />
              ))}
            </fieldset>
          </>
        ) : null}
        <Button type="submit" block large busy={saving || !online}>
          {saving ? t.submitting : t.submit}
        </Button>
      </form>
    </Page>
  );
}
