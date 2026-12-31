import { useNavigate } from "react-router";
import { Page } from "../../components/Page";
import { startLogSync } from "../../log/local-data";
import { en } from "../../strings/en";
import { TimeForm } from "./TimeForm";
import { useBabies } from "../../babies/useBabies";
import { ErrorState, LoadingState } from "../../components/StateViews";
import { useLogSync } from "../../log/useLogSync";

const t = en.addTime;

/** "Add a time": a tummy time the caregiver did not time with the app. */
export function AddTime() {
  const navigate = useNavigate();
  const { failed } = useLogSync();
  const babies = useBabies();
  if (failed) {
    return (
      <ErrorState
        onRetry={() => {
          window.location.reload();
        }}
      />
    );
  }
  // Wait for the phone's copy before drawing the form, so the picker never appears under a finger.
  if (!babies.ready) return <LoadingState />;
  return (
    <Page title={t.title}>
      <TimeForm
        intro={<p>{t.intro}</p>}
        {...(babies.many
          ? { baby: { babies: babies.showing, initial: babies.picked?.id ?? null } }
          : {})}
        onSave={async (body) => {
          const sync = await startLogSync();
          // One baby showing: the time is that baby's. None: no baby, as before profiles.
          // No baby: no babyId at all, as before babies.
          const one = babies.picked;
          await sync.add(babies.many || !one ? body : { ...body, babyId: one.id });
          void navigate("/log", { state: { saved: true } });
          return undefined;
        }}
      />
    </Page>
  );
}
