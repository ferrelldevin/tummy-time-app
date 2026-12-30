import { useState } from "react";
import { Alert } from "../components/Alert";
import { BrandMark, BrandMarkEmbrace } from "../components/BrandMark";
import { Button } from "../components/Button";
import { Card } from "../components/Card";
import { Dialog } from "../components/Dialog";
import { Drawing } from "../components/Illustration";
import type { Scene } from "../components/Illustration";
import { Link } from "../components/Link";
import { Page } from "../components/Page";
import { PhotoSlot } from "../components/PhotoSlot";
import { Spinner } from "../components/Spinner";
import { EmptyState, ErrorState, LoadingState, OfflineNotice } from "../components/StateViews";
import { TextField } from "../components/TextField";
import { en } from "../strings/en";
import { styleguideText as t } from "../strings/styleguide.en";
import "./styleguide.css";

/** Token names, grouped as in design/tokens.css. The swatches read the live values. */
const colorGroups = [
  [
    t.colorGroups.surfaces,
    ["--color-bg", "--color-surface", "--color-surface-sunk", "--color-info-bg"],
  ],
  [
    t.colorGroups.tints,
    ["--color-teal-soft", "--color-sun-soft", "--color-sage-soft", "--color-lilac-soft"],
  ],
  [
    t.colorGroups.text,
    ["--color-text", "--color-text-muted", "--color-link", "--color-danger", "--color-success"],
  ],
  [
    t.colorGroups.actions,
    ["--color-primary", "--color-primary-strong", "--color-accent", "--color-urgent"],
  ],
  [t.colorGroups.lines, ["--color-border", "--color-hairline", "--color-focus"]],
  [
    t.colorGroups.drawing,
    [
      "--color-ill-skin-1",
      "--color-ill-skin-2",
      "--color-ill-skin-3",
      "--color-ill-mat",
      "--color-logo-tile",
      "--color-logo-figure",
      "--color-logo-mat",
      "--color-brand-accent",
      "--color-ill-cloth",
      "--color-ill-cloth-2",
      "--color-ill-leaf",
    ],
  ],
] as const;

const typeSizes = [
  ["--font-size-display", "display"],
  ["--font-size-h1", "h1"],
  ["--font-size-h2", "h2"],
  ["--font-size-h3", "h3"],
] as const;

const scenes: readonly Scene[] = [
  "welcome",
  "mat",
  "chest",
  "lap",
  "calm",
  "path",
  "crib",
  "tubes",
  "mat-asleep",
  "chest-asleep",
  "guide",
  "idea",
];

/** Development only. Shows every token, base component and standard state on one page. */
export default function Styleguide() {
  const [open, setOpen] = useState(false);
  return (
    <Page title={t.title}>
      <p>{t.intro}</p>
      <p>{t.skipLinkNote}</p>

      <section className="stack" aria-labelledby="sg-brand">
        <h2 id="sg-brand">{t.brand}</h2>
        <div className="sg-brand">
          <BrandMark />
          <span className="brand__name">{en.appName}</span>
        </div>
        <p className="fine-print">{t.brandNote}</p>
        <div className="sg-brand">
          <BrandMarkEmbrace />
          <span className="brand__name">{t.brandAlt}</span>
        </div>
      </section>

      <section className="stack" aria-labelledby="sg-colors">
        <h2 id="sg-colors">{t.colors}</h2>
        {colorGroups.map(([group, names]) => (
          <div key={group} className="stack">
            <h3>{group}</h3>
            <ul className="sg-swatches" role="list">
              {names.map((name) => (
                <li key={name} className="sg-swatch">
                  <div className="sg-swatch__chip" style={{ background: `var(${name})` }} />
                  <code>{name}</code>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </section>

      <section className="stack" aria-labelledby="sg-type">
        <h2 id="sg-type">{t.type}</h2>
        <p className="kicker">{t.typeDisplay}</p>
        {typeSizes.map(([size, name]) => (
          <p key={name} className="sg-type-display" style={{ fontSize: `var(${size})` }}>
            {t.typeSample} <code>{name}</code>
          </p>
        ))}
        <p className="kicker">{t.typeBody}</p>
        <p className="lead">
          {t.typeBodySample} <code>lead</code>
        </p>
        <p>
          {t.typeBodySample} <code>body</code>
        </p>
        <p className="fine-print">
          {t.typeBodySample} <code>small</code>
        </p>
      </section>

      <section className="stack" aria-labelledby="sg-shape">
        <h2 id="sg-shape">{t.shape}</h2>
        <h3>{t.radius}</h3>
        <ul className="sg-shapes" role="list">
          {["--radius-0", "--radius-1", "--radius-2", "--radius-3"].map((r) => (
            <li key={r} className="sg-shape" style={{ borderRadius: `var(${r})` }}>
              <code>{r}</code>
            </li>
          ))}
        </ul>
        <h3>{t.elevation}</h3>
        <ul className="sg-shapes" role="list">
          {["--shadow-1", "--shadow-2", "--shadow-3"].map((e) => (
            <li key={e} className="sg-shape" style={{ boxShadow: `var(${e})` }}>
              <code>{e}</code>
            </li>
          ))}
        </ul>
      </section>

      <section className="stack" aria-labelledby="sg-buttons">
        <h2 id="sg-buttons">{t.buttons}</h2>
        <Button>{t.primary}</Button>
        <Button variant="secondary">{t.secondary}</Button>
        <Button disabled>{t.disabled}</Button>
        <Link to="/">{t.linkExample}</Link>
      </section>

      <section className="stack" aria-labelledby="sg-field">
        <h2 id="sg-field">{t.field}</h2>
        <TextField label={t.fieldLabel} hint={t.fieldHint} />
        <TextField label={t.fieldErrorLabel} error={t.fieldError} />
      </section>

      <section className="stack" aria-labelledby="sg-card">
        <h2 id="sg-card">{t.card}</h2>
        <Card title={t.cardTitle} headingLevel={3}>
          <p>{t.cardBody}</p>
        </Card>
      </section>

      <section className="stack" aria-labelledby="sg-alerts">
        <h2 id="sg-alerts">{t.alerts}</h2>
        <p className="fine-print">{t.alertsNote}</p>
        <Alert kind="info">{t.alertInfo}</Alert>
        <Alert kind="success">{t.alertSuccess}</Alert>
        <Alert kind="error">{t.alertError}</Alert>
        <Alert kind="info">{t.alertLong}</Alert>
      </section>

      <section className="stack" aria-labelledby="sg-key-point">
        <h2 id="sg-key-point">{t.keyPoint}</h2>
        <div className="lesson-body">
          <p>{t.keyPointExample}</p>
        </div>
      </section>

      <section className="stack" aria-labelledby="sg-emergency">
        <h2 id="sg-emergency">{t.emergency}</h2>
        <p className="fine-print">{t.emergencyNote}</p>
        <Card>
          <p className="emergency-line">{t.emergencyExample}</p>
        </Card>
      </section>

      <section className="stack" aria-labelledby="sg-illustrations">
        <h2 id="sg-illustrations">{t.illustrations}</h2>
        <p className="fine-print">{t.illustrationsNote}</p>
        <ul className="sg-scenes" role="list">
          {scenes.map((scene, i) => (
            <li key={scene}>
              <Drawing scene={scene} tone={i} className="sg-scene" />
              <code>{scene}</code>
            </li>
          ))}
        </ul>
      </section>

      <section className="stack" aria-labelledby="sg-photo">
        <h2 id="sg-photo">{t.photoSlot}</h2>
        <p className="fine-print">{t.photoSlotNote}</p>
        <PhotoSlot scene="lap" tone={2} />
      </section>

      <section className="stack" aria-labelledby="sg-spinner">
        <h2 id="sg-spinner">{t.spinner}</h2>
        <Spinner />
      </section>

      <section className="stack" aria-labelledby="sg-states">
        <h2 id="sg-states">{t.states}</h2>
        <LoadingState />
        <EmptyState />
        <ErrorState onRetry={() => undefined} />
        <OfflineNotice />
      </section>

      <section className="stack" aria-labelledby="sg-dialog">
        <h2 id="sg-dialog">{t.dialog}</h2>
        <Button
          onClick={() => {
            setOpen(true);
          }}
        >
          {t.openDialog}
        </Button>
        <Dialog
          open={open}
          onClose={() => {
            setOpen(false);
          }}
          title={t.dialogTitle}
        >
          <p>{t.dialogBody}</p>
        </Dialog>
      </section>
    </Page>
  );
}
