import { lazy, Suspense } from "react";
import type { ReactNode } from "react";
import { Route, Routes } from "react-router";
import { AppShell } from "./components/AppShell";
import { InstallPromptWhenReady } from "./install/InstallPromptWhenReady";
import { KeepScreenOnWhileTiming } from "./log/useScreenWakeLock";
import { LoadingState } from "./components/StateViews";
import { WhenToCallRoute } from "./pages/WhenToCallRoute";
import { CaregiverGate } from "./pages/caregivers/CaregiverGate";
import { Account } from "./pages/account/Account";
import { CreateAccount } from "./pages/account/CreateAccount";
import { CreateFamily } from "./pages/account/CreateFamily";
import { OwnerSignIn } from "./pages/account/OwnerSignIn";
import { RequireSignIn } from "./pages/account/RequireSignIn";
import { SignedOut } from "./pages/account/SignedOut";
import { SignIn } from "./pages/account/SignIn";
import { Welcome } from "./pages/account/Welcome";
import { AddToHomeScreen } from "./pages/AddToHomeScreen";
import { Home } from "./pages/Home";
import { NotFound } from "./pages/NotFound";
import { About } from "./pages/About";
import { PrivacyNotice } from "./pages/PrivacyNotice";
import { BabyCrying } from "./pages/BabyCrying";
import { TimerGate } from "./pages/TimerLocked";
import { SessionProvider, useSession } from "./session";

// The style guide exists only in development. In a production build this is `null`, the
// dynamic import is removed, and scripts/check-no-styleguide.mjs proves it.
const Styleguide = import.meta.env.DEV ? lazy(() => import("./pages/Styleguide")) : null;

// Lessons load as their own file when a caregiver opens them. The YAML reader and the Markdown
// reader live there, which keeps first load small. "When to call" is NOT lazy: it opens at once.
const LessonsRoute = lazy(() =>
  import("./pages/ContentRoutes").then((m) => ({ default: m.LessonsRoute })),
);
const LessonRoute = lazy(() =>
  import("./pages/ContentRoutes").then((m) => ({ default: m.LessonRoute })),
);
const YourPlanRoute = lazy(() =>
  import("./pages/ContentRoutes").then((m) => ({ default: m.YourPlanRoute })),
);
const GettingStarted = lazy(() =>
  import("./pages/start/GettingStarted").then((m) => ({ default: m.GettingStarted })),
);

// The log screens need sign-in and load as their own file, with the sync engine and IndexedDB
// code, so Home, Lessons and When to call never pay for them.
const StartTummyTimeRoute = lazy(() =>
  import("./pages/log/LogRoutes").then((m) => ({ default: m.StartTummyTime })),
);
// Signed out, Start tummy time still works: the timer runs but saves nothing.
const TryTummyTimeRoute = lazy(() =>
  import("./pages/log/LogRoutes").then((m) => ({ default: m.TryTummyTime })),
);
const LogRoute = lazy(() => import("./pages/log/LogRoutes").then((m) => ({ default: m.LogPage })));
const AddTimeRoute = lazy(() =>
  import("./pages/log/LogRoutes").then((m) => ({ default: m.AddTime })),
);
// Who is using the family's phones (ADR 0015), in the same file as the log.
const WhoIsUsingRoute = lazy(() =>
  import("./pages/log/LogRoutes").then((m) => ({ default: m.WhoIsUsing })),
);
const BasicsRoute = lazy(() =>
  import("./pages/log/LogRoutes").then((m) => ({ default: m.Basics })),
);
const HowToLogRoute = lazy(() =>
  import("./pages/log/LogRoutes").then((m) => ({ default: m.HowToLog })),
);
const EditTimeRoute = lazy(() =>
  import("./pages/log/LogRoutes").then((m) => ({ default: m.EditTime })),
);
const EntryDetailRoute = lazy(() =>
  import("./pages/log/LogRoutes").then((m) => ({ default: m.EntryDetail })),
);
const WhoIsLoggingRoute = lazy(() =>
  import("./pages/log/LogRoutes").then((m) => ({ default: m.WhoIsLogging })),
);
const AddBabyRoute = lazy(() =>
  import("./pages/log/LogRoutes").then((m) => ({ default: m.AddBaby })),
);
const ChangeBabyRoute = lazy(() =>
  import("./pages/log/LogRoutes").then((m) => ({ default: m.ChangeBaby })),
);
const YourBabiesRoute = lazy(() =>
  import("./pages/log/LogRoutes").then((m) => ({ default: m.YourBabies })),
);
const TimesByPersonRoute = lazy(() =>
  import("./pages/log/LogRoutes").then((m) => ({ default: m.TimesByPerson })),
);

// Owner screens a family opens rarely (ADR 0014) load as their own files, to keep first load small.
const ForgotPassword = lazy(() =>
  import("./pages/account/ForgotPassword").then((m) => ({ default: m.ForgotPassword })),
);
const ResetPassword = lazy(() =>
  import("./pages/account/ResetPassword").then((m) => ({ default: m.ResetPassword })),
);
const ShareWithCaregiver = lazy(() =>
  import("./pages/account/ShareWithCaregiver").then((m) => ({ default: m.ShareWithCaregiver })),
);
const ChangePassword = lazy(() =>
  import("./pages/account/ChangePassword").then((m) => ({ default: m.ChangePassword })),
);
const AddSignIn = lazy(() =>
  import("./pages/account/AddSignIn").then((m) => ({ default: m.AddSignIn })),
);

function SignedInLazy({ children }: { children: ReactNode }) {
  return (
    <RequireSignIn>
      <Suspense fallback={<LoadingState />}>{children}</Suspense>
    </RequireSignIn>
  );
}

/** Signed in, and has said who they are (ADR 0015): the log, the timer and the short start. */
function SignedInAsSomeone({ children }: { children: ReactNode }) {
  return (
    <SignedInLazy>
      <CaregiverGate>{children}</CaregiverGate>
    </SignedInLazy>
  );
}

/**
 * Like SignedInLazy, but a person who is signed out gets `signedOut` instead of the Welcome
 * screen. So does one whose sign-in could not be checked ("error"): the timer needs no server,
 * so a server problem should not stop tummy time.
 */
function SignedInOr({ children, signedOut }: { children: ReactNode; signedOut: ReactNode }) {
  const { status } = useSession();
  if (status === "signedOut" || status === "error") {
    return <Suspense fallback={<LoadingState />}>{signedOut}</Suspense>;
  }
  return <SignedInAsSomeone>{children}</SignedInAsSomeone>;
}

export function App() {
  return (
    <SessionProvider>
      <KeepScreenOnWhileTiming />
      <AppRoutes />
      <InstallPromptWhenReady />
    </SessionProvider>
  );
}

function AppRoutes() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route index element={<Home />} />
        <Route
          path="start-tummy-time"
          element={
            // Closed until the first lesson is done (ADR 0024), signed in or not.
            <TimerGate>
              <SignedInOr signedOut={<TryTummyTimeRoute />}>
                <StartTummyTimeRoute />
              </SignedInOr>
            </TimerGate>
          }
        />
        <Route path="baby-crying" element={<BabyCrying />} />
        <Route
          path="getting-started"
          element={
            <Suspense fallback={<LoadingState />}>
              <GettingStarted />
            </Suspense>
          }
        />
        <Route
          path="your-plan"
          element={
            <Suspense fallback={<LoadingState />}>
              <YourPlanRoute />
            </Suspense>
          }
        />
        <Route path="about" element={<About />} />
        <Route path="privacy" element={<PrivacyNotice />} />
        <Route path="when-to-call" element={<WhenToCallRoute />} />
        <Route
          path="lessons"
          element={
            <Suspense fallback={<LoadingState />}>
              <LessonsRoute />
            </Suspense>
          }
        />
        <Route
          path="lessons/:id"
          element={
            <Suspense fallback={<LoadingState />}>
              <LessonRoute />
            </Suspense>
          }
        />
        <Route
          path="log"
          element={
            <SignedInAsSomeone>
              <LogRoute />
            </SignedInAsSomeone>
          }
        />
        <Route
          path="log/add"
          element={
            <SignedInAsSomeone>
              <AddTimeRoute />
            </SignedInAsSomeone>
          }
        />
        <Route
          path="log/entries/:id"
          element={
            <SignedInLazy>
              <EntryDetailRoute />
            </SignedInLazy>
          }
        />
        {/* Behind the same gate as the log's Delete: whoever may delete an entry may change it. */}
        <Route
          path="log/entries/:id/edit"
          element={
            <SignedInAsSomeone>
              <EditTimeRoute />
            </SignedInAsSomeone>
          }
        />
        {/* Baby profiles (ADR 0026). Signed in; adding or changing one needs a connection. */}
        <Route
          path="babies"
          element={
            <SignedInLazy>
              <YourBabiesRoute />
            </SignedInLazy>
          }
        />
        <Route
          path="babies/new"
          element={
            <SignedInLazy>
              <AddBabyRoute />
            </SignedInLazy>
          }
        />
        <Route
          path="babies/:id/change"
          element={
            <SignedInLazy>
              <ChangeBabyRoute />
            </SignedInLazy>
          }
        />
        <Route
          path="new-caregiver/basics"
          element={
            <SignedInAsSomeone>
              <BasicsRoute />
            </SignedInAsSomeone>
          }
        />
        <Route
          path="new-caregiver/how-to-log"
          element={
            <SignedInAsSomeone>
              <HowToLogRoute />
            </SignedInAsSomeone>
          }
        />
        <Route path="add-to-home-screen" element={<AddToHomeScreen />} />
        <Route path="welcome" element={<Welcome />} />
        {/* The owner's way in (ADR 0014). */}
        <Route path="create-family" element={<CreateFamily />} />
        <Route path="sign-in" element={<OwnerSignIn />} />
        <Route
          path="forgot-password"
          element={
            <Suspense fallback={<LoadingState />}>
              <ForgotPassword />
            </Suspense>
          }
        />
        <Route
          path="reset-password"
          element={
            <Suspense fallback={<LoadingState />}>
              <ResetPassword />
            </Suspense>
          }
        />
        {/* The family code: helpers, and families who want no email. */}
        <Route path="sign-in/family-code" element={<SignIn />} />
        <Route path="create-account" element={<CreateAccount />} />
        <Route path="signed-out" element={<SignedOut />} />
        <Route
          path="account"
          element={
            <RequireSignIn>
              <Account />
            </RequireSignIn>
          }
        />
        <Route
          path="account/share"
          element={
            <SignedInLazy>
              <ShareWithCaregiver />
            </SignedInLazy>
          }
        />
        <Route
          path="account/password"
          element={
            <SignedInLazy>
              <ChangePassword />
            </SignedInLazy>
          }
        />
        <Route
          path="account/who-is-logging"
          element={
            <SignedInLazy>
              <WhoIsLoggingRoute />
            </SignedInLazy>
          }
        />
        <Route
          path="account/who-is-logging/:id"
          element={
            <SignedInLazy>
              <TimesByPersonRoute />
            </SignedInLazy>
          }
        />
        <Route
          path="account/who-is-using"
          element={
            <SignedInLazy>
              <WhoIsUsingRoute changing />
            </SignedInLazy>
          }
        />
        <Route
          path="account/add-sign-in"
          element={
            <SignedInLazy>
              <AddSignIn />
            </SignedInLazy>
          }
        />
        {Styleguide ? (
          <Route
            path="styleguide"
            element={
              <Suspense fallback={<LoadingState />}>
                <Styleguide />
              </Suspense>
            }
          />
        ) : null}
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
