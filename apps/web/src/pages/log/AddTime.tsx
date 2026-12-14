import { useNavigate } from "react-router";
import { Page } from "../../components/Page";
import { startLogSync } from "../../log/local-data";
import { en } from "../../strings/en";
import { TimeForm } from "./TimeForm";

const t = en.addTime;

/** "Add a time": a tummy time the caregiver did not time with the app. */
export function AddTime() {
  const navigate = useNavigate();
  return (
    <Page title={t.title}>
      <TimeForm
        intro={<p>{t.intro}</p>}
        onSave={async (body) => {
          const sync = await startLogSync();
          await sync.add(body);
          void navigate("/log", { state: { saved: true } });
          return undefined;
        }}
      />
    </Page>
  );
}
