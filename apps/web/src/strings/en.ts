import { EMERGENCY_LINE } from "@tummy/shared";

/** The language of the strings below, for dates and times shown with them. */
export const locale = "en-US";

/** All text shown on screen lives here, so it can be reviewed and translated in one place. */
export const en = {
  appName: "TeleTummy",
  server: {
    checking: "Checking the server...",
    reachable: "Server is reachable",
    unreachable: "Can't reach the server",
    // Demo build only (docs/demo.md): there is no server, so say what is true instead.
    demo: "Demo with sample data. Nothing you type leaves this phone.",
  },
  nav: {
    label: "Main",
    home: "Home",
    lessons: "Lessons",
    log: "Log",
    whenToCall: "When to call",
  },
  skipLink: "Skip to main content",
  // Shown on every screen of a test site only (build setting SITE_BANNER=test, docs/runbook.md).
  // The words are fixed by the build plan (Block 8, step 2). Never shown on the real site.
  testSiteBanner: "Test site. Sample data.",
  // Shown on every placeholder screen until a clinician signs off on the real content.
  draftLabel: "Draft. Not yet reviewed by a clinician.",
  home: {
    title: "TeleTummy",
    // Greetings by time of day. Shown above the title.
    morning: "Good morning",
    afternoon: "Good afternoon",
    evening: "Good evening",
    night: "Up in the night? You are doing great.",
    intro: "Pick what you need right now.",
    startTummyTime: "Start tummy time",
    babyCrying: "Baby crying? Try this",
    babyCryingHint: "Quick, calm ideas, one step at a time.",
    addToHomeScreen: "Add TeleTummy to your home screen",
    todayTitle: "Today",
    // {sessions} is a count such as "2 sessions", {time} a length such as "5 minutes".
    todayMinutes: "{sessions} of tummy time today, {time} in all",
    todayNone: "No tummy time logged yet today.",
    todaySignedOut: "Sign in to keep a log of tummy time.",
    todaySignInLink: "Sign in or make an account",
    weekLink: "See your week",
    nextTitle: "Your next lesson",
    // {done} and {total} are numbers.
    progress: "{done} of {total} lessons done",
    allDone: "You finished your plan. You can read any lesson again.",
    // Shown instead of allDone when every open lesson is done but some lessons in the plan are
    // still locked behind lessons that are not written yet (ADR 0013).
    moreComing: "You finished every lesson that is open now. More lessons are coming soon.",
    setUpTitle: "Make it yours",
    setUpBody: "Answer 4 quick questions. We will pick the lessons that fit your baby.",
    setUpButton: "Get started",
    correctedChip: "Corrected age",
  },
  startTummyTime: {
    title: "Start tummy time",
    // GAP: a short safety reminder belongs on this screen (the style guide says lessons lead
    // with "baby awake, always watched, on a firm, flat surface"). The exact words for this
    // screen must come from the client's clinicians. Nothing medical is written here on purpose.
    start: "Start",
    stop: "Stop and save",
    // Shown above the running time. The time itself is in words for screen readers.
    timeLabel: "Time so far",
    // Shown over the clock after Stop, while it still shows the time just timed.
    lastLabel: "Last time",
    started: "The timer is running.",
    // {time} is a length such as "5 minutes". "Every minute counts." is from the style guide.
    saved: "Saved {time} of tummy time. Every minute counts.",
    tooShort: "That was too short to save.",
    tooLong: "That was more than 2 hours, so we did not save it. You can add the time yourself.",
    addInstead: "Add a time yourself",
    seeLog: "See your log",
    // Signed out: the timer works, but nothing is saved.
    notSignedIn: "You are not signed in, so this time will not be saved.",
    // The sign-in check failed (server error). "Try again" re-checks; the timer keeps running.
    checkFailed:
      "We could not check if you are signed in. Until we can, this time will not be saved.",
    stopSignedOut: "Stop",
    // {time} is a length such as "5 minutes". "Every minute counts." is from the style guide.
    doneNotSaved: "That was {time} of tummy time. Every minute counts. It was not saved.",
    tooShortSignedOut: "That was very short. Try again when your baby is ready.",
    signInToSave: "Sign in to keep a log",
  },
  babyCrying: {
    title: "Baby crying? Try this",
    intro: "Fussing is normal at first. Let's take it one step at a time.",
    stepLabel: "Step {n} of {total}",
    breatheTitle: "First, breathe with me",
    breatheBody: "Your baby can feel your calm. Take three slow breaths.",
    breatheIn: "Breathe in",
    breatheOut: "Breathe out",
    // Read by screen readers as the breaths go. {n} is 1, 2 or 3.
    breatheCount: "Breath {n} of 3.",
    breatheStart: "Start breathing",
    breatheDone: "Done",
    tryTitle: "Try one thing",
    tryBody: "Pick one idea. Give it a moment.",
    ideas: [
      "Get down on the floor, face to face. Talk or sing.",
      "Move your baby to your chest, tummy down.",
      "Try across your lap, with a hand on their back.",
      "Show a toy or a baby-safe mirror.",
    ],
    ideasDraft: "Draft ideas. The care team will check them.",
    howTitle: "How is it going?",
    better: "Better. Keep going",
    stillCrying: "Still crying",
    stopTitle: "It is OK to stop",
    stopBody: "Pick your baby up and comfort them. Try again later, when your baby is calm.",
    stopCounts: "Short tries still count. Every minute counts.",
    goodTitle: "Nice work",
    goodBody: "You and your baby worked through it together.",
    backHome: "Go to Home",
    startTimer: "Start the timer",
    again: "Try another idea",
    callLink: "Worried? See When to call",
  },
  whenToCall: {
    title: "When to call",
    // Fixed text. The screen shows this constant, never the copy in the content file.
    emergencyLine: EMERGENCY_LINE,
    // GAP: the list heading is a stand-in. The real "when to call" wording, and the items under
    // it (content/safety-card.json), must come from the client's clinicians. Nothing medical is
    // written here on purpose.
    callTodayHeading: "Call today",
    // Sentences below come word for word from docs/knowledge/content-style-guide.md.
    notAdvice: "This app does not replace advice from your baby's care team.",
    getHelp: "Talk to your baby's care team.",
    problem: "We could not show the full card.",
  },
  start: {
    title: "Getting started",
    intro: "4 quick questions. We do not ask for names or birth dates.",
    stepLabel: "Question {n} of {total}",
    next: "Next",
    back: "Back",
    finish: "See my plan",
    pickOne: "Pick one answer to go on.",
    privacy: "Your answers stay on this phone. They are not sent anywhere.",
    age: {
      question: "How old is your baby now?",
      choices: {
        "0-1m": "Less than 1 month",
        "1-2m": "1 to 2 months",
        "2-4m": "2 to 4 months",
        "4-6m": "4 to 6 months",
        "6m-plus": "6 months or more",
      },
    },
    born: {
      question: "How early was your baby born?",
      hint: "A full-term pregnancy is about 40 weeks.",
      choices: {
        "on-time": "On time (37 weeks or later)",
        "34-36": "A little early (34 to 36 weeks)",
        "28-33": "Early (28 to 33 weeks)",
        "before-28": "Very early (before 28 weeks)",
        "not-sure": "I'm not sure",
      },
    },
    topics: {
      question: "Has your baby's care team talked about any of these?",
      hint: "Pick all that fit, or none.",
      choices: {
        "spit-up": "Spits up a lot",
        equipment: "Oxygen or a feeding tube at home",
        "head-turn": "Head turns one way, or a flat spot",
      },
      none: "None of these, or not sure",
    },
    going: {
      question: "How is tummy time going?",
      choices: {
        "not-started": "We have not started yet",
        crying: "My baby cries or fusses",
        some: "We do a little",
        "going-well": "It is going well",
      },
    },
  },
  plan: {
    title: "Your plan",
    intro: "These lessons fit what you told us. Start with the first one.",
    // The draft label for the plan as a whole: the pathways are a team proposal.
    draft: "Draft plan. The care team will choose the real lesson paths.",
    correctedTitle: "Your baby's corrected age",
    correctedWhat: "Corrected age is your baby's age minus how many weeks early they were born.",
    // {range} is a length such as "2 to 4 months" or "3 to 8 weeks".
    correctedRange: "About {range}",
    correctedNotNeeded: "Your baby was born on time, so use your baby's age.",
    correctedUnknown: "Ask your baby's care team for your baby's corrected age.",
    correctedBeforeDue: "Your baby may not be past their due date yet.",
    correctedRough:
      "This is a rough range from your answers. Your baby's care team can tell you for sure.",
    weeksRange: "{min} to {max} weeks",
    monthsRange: "{min} to {max} months",
    lessonsTitle: "Your lessons",
    startFirst: "Start the first lesson",
    continue: "Keep going",
    change: "Change my answers",
    startOver: "Start over",
    minutes: "{n} min",
    done: "Done",
  },
  lessons: {
    title: "Lessons",
    yourPlan: "Your plan",
    all: "All lessons",
    other: "More lessons",
    setUp: "Answer 4 quick questions to get a plan made for your baby.",
    setUpButton: "Get started",
    draftTag: "Draft",
    doneTag: "Done",
    // Lesson order (ADR 0013). {lessons} is one or more lesson titles joined by "and".
    opensAfter: "Opens after {lessons}",
    and: " and ",
    // Between lesson titles before the last one: "A, B and C".
    listSeparator: ", ",
    lockedLabel: "Locked.",
    // A lesson in the client's lesson map that is not written yet.
    comingSoon: "Coming soon",
    lockedTitle: "This lesson is not open yet",
    // {lessons} is one or more lesson titles joined by "and".
    lockedBody: "It opens after you finish {lessons}. Each lesson builds on the ones before.",
    plannedBody: "This lesson is coming soon. Each lesson builds on the ones before.",
    // The lesson to do now, so the path can go on. {title} is a lesson title.
    lockedGo: "Start with {title}",
    minutes: "{n} min read",
    videoSoon: "Video coming soon",
    videoSoonBody: "The care team will record this video.",
    videoPlannedLabel: "Planned video:",
    captionsSoon: "It will have captions and a written version.",
    checkTitle: "Quick check",
    checkIntro: "Not a test. Just a quick way to see what stuck.",
    checkRight: "That's right.",
    checkNotQuite: "Not quite.",
    checkTryAnother: "Try another answer",
    markDone: "Mark as done",
    markedDone: "Done. Nice work.",
    next: "Next lesson",
    illustrationDraft: "Drawing is a placeholder.",
    backToList: "All lessons",
    goal: "Goal",
    steps: "Steps",
    video: "Video",
    transcript: "Transcript",
    // From the style guide: every lesson ends with where to get help.
    getHelp: "Talk to your baby's care team.",
    problem: "We could not show this lesson.",
    careTeamNote: "Ask your care team",
    emptyTitle: "No lessons yet",
    emptyBody: "When there is a lesson, it will appear here.",
  },
  // Guided lessons (ADR 0011): one screen at a time. Button words live here, not in lesson files.
  guided: {
    progress: "Step {n} of {total}",
    back: "Back",
    start: "Let's go!",
    practice: "Let's practice!",
    next: "Next",
    gotIt: "Got it!",
    finish: "Finish",
    sortProgress: "Picture {n} of {total}",
    sortPick: "Pick one",
    sortRight: "That's right.",
    sortAnswer: "Answer: {answer}.",
    sortNext: "Next picture",
    sortDone: "Keep going",
    rememberTitle: "Remember",
    tryKicker: "Your turn",
    tryDid: "I did it!",
    tryLater: "I'll do that later",
    howTitle: "How did it go?",
    how: {
      "really-well": "It went really well!",
      okay: "It went okay.",
      "a-little-hard": "It was a little hard.",
      "had-to-stop": "We had to stop.",
    },
    howSkip: "Skip this question",
    savedLater: "Saved. We'll ask you about it next time.",
    savedDone: "Thanks for telling us.",
    finishTitle: "Nice work!",
    stepsLeftLabel: "Lesson steps",
    checkInTitle: "Let's check in!",
    checkInBody: 'Earlier you saved "{activity}" for later. Did you get a chance to try it?',
    checkInYes: "Yes, I tried it!",
    checkInNotYet: "Not yet",
    checkInGo: "Try it now",
    checkInClose: "Close and don't ask again",
  },
  log: {
    title: "Log",
    start: "Start tummy time",
    add: "Add a time",
    // The three sync states, word for word from the build plan.
    sync: {
      local: "Saved on this phone",
      saved: "Saved",
      unreachable: "Can't reach the server. We'll try again.",
    },
    emptyTitle: "No tummy time yet",
    emptyBody: "When you log tummy time, it will show here.",
    today: "Today",
    yesterday: "Yesterday",
    // Screen reader text after "Delete", so each button says which time it deletes.
    // {time} is a time of day, {length} a length such as "5 minutes".
    entry: "{time}, {length}",
    delete: "Delete",
    deleted: "Deleted {entry}.",
    undo: "Undo",
    putBack: "Put back {entry}.",
    notSaved: "This time could not be saved.",
    savedFlash: "Saved. Every minute counts.",
    // Lengths. {n} is a number of 2 or more.
    minuteOne: "1 minute",
    minutesMany: "{n} minutes",
    secondOne: "1 second",
    secondsMany: "{n} seconds",
    // A count of tummy times. {n} is a number of 2 or more.
    sessionOne: "1 session",
    sessionsMany: "{n} sessions",
    // Under each day in the log. {sessions} is a count such as "3 sessions", {time} a length.
    dayTotal: "{sessions}, {time} in all",
  },
  addTime: {
    title: "Add a time",
    intro: "Add a tummy time you did not time with the app.",
    dayLabel: "Day",
    timeLabel: "Start time",
    minutesLabel: "Minutes",
    minutesHint: "A whole number from 1 to 120.",
    submit: "Save",
    errors: {
      dayMissing: "Pick the day.",
      timeMissing: "Pick the start time.",
      minutesMissing: "Type how many minutes.",
      minutesShape: "Minutes must be a whole number from 1 to 120.",
      future: "That time has not happened yet. Pick a time that has passed.",
      tooOld: "That day is more than a year ago. Pick a day in the last year.",
    },
  },
  account: {
    headerSignIn: "Sign in",
    headerAccount: "Account",
    welcome: {
      title: "Welcome",
      intro: "Sign in to keep a log of tummy time. Your log can be on more than one phone.",
      open: "You do not need to sign in to read lessons or When to call.",
      needsConnection: "You need a connection to sign in or create an account.",
      createAccount: "Create account",
      signIn: "Sign in",
    },
    create: {
      title: "Create account",
      intro: "Choose a 6-digit PIN. We will give you a family code. You need both to sign in.",
      // Word for word from docs/knowledge/content-style-guide.md, "Not medical advice".
      notAdvice: "This app does not replace advice from your baby's care team.",
      pinLabel: "PIN",
      pinHint: "6 numbers. Pick one that is hard to guess.",
      confirmLabel: "Type the PIN again",
      submit: "Create account",
      submitting: "Creating your account...",
      needsConnection:
        "You need a connection to create an account. Try again when you are back online.",
      haveAccount: "Already have a family code?",
      signInInstead: "Sign in",
    },
    familyCode: {
      title: "Your family code",
      lead: "This is your family code:",
      saveIt: "Write it down or take a screenshot now. You will only see it this one time.",
      why: "You need this code and your PIN to sign in on another phone.",
      shared: "Anyone with your code and PIN can see and change your log.",
      noRecovery:
        "We cannot get this code back for you yet. If you lose it, you cannot get back into this account.",
      done: "I saved my code",
      spelledOut: "Family code, one letter or number at a time:",
    },
    signIn: {
      title: "Sign in",
      intro: "Use your family code and your PIN.",
      codeLabel: "Family code",
      codeHint: "12 letters and numbers. Spaces and dashes are fine.",
      pinLabel: "PIN",
      pinHint: "6 numbers.",
      submit: "Sign in",
      submitting: "Signing in...",
      needsConnection: "You need a connection to sign in. Try again when you are back online.",
      noAccount: "New here?",
      createInstead: "Create account",
    },
    signedOut: {
      title: "Signed out",
      thisPhone: "You are signed out on this phone.",
      everywhere: "You are signed out on all phones.",
      deleted: "Your account is deleted.",
      plain: "You are signed out.",
      signIn: "Sign in",
      home: "Go to Home",
    },
    manage: {
      title: "Your account",
      signedIn: "You are signed in.",
      onePhone: "Signed in on 1 phone.",
      // {n} is replaced with a number of 2 or more.
      manyPhones: "Signed in on {n} phones.",
      // Opened with no signal: the server has not been asked yet.
      checkLater: "We will check with the server when you are back online.",
      needsConnection:
        "You need a connection to sign out or delete your account. You are still signed in on this phone.",
      addToHomeScreen: "Add TeleTummy to your home screen",
      signOut: "Sign out on this phone",
      signOutEverywhere: "Sign out on all phones",
      everywhereHint: "Use this if a phone is lost or someone should no longer see your log.",
      deleteTitle: "Delete account",
      deleteWarning: "This deletes your account and your log for good. It cannot be undone.",
      deletePinLabel: "Your PIN",
      deletePinHint: "Type your PIN to say this is really you.",
      deleteSubmit: "Delete my account",
      working: "Please wait...",
      // {n} is a number of 1 or more.
      unsentOne: "1 tummy time is only on this phone. We could not save it yet.",
      unsentMany: "{n} tummy times are only on this phone. We could not save them yet.",
      unsentLossOne: "If you sign out now, it will be lost.",
      unsentLossMany: "If you sign out now, they will be lost.",
      stay: "Stay signed in",
      signOutAnyway: "Sign out anyway",
    },
    pin: {
      show: "Show PIN",
    },
    errors: {
      summary: "Please fix this:",
      codeMissing: "Type your family code.",
      codeShape: "A family code has 12 letters and numbers.",
      pinMissing: "Type a 6-digit PIN.",
      pinShape: "A PIN is exactly 6 numbers.",
      pinMismatch: "The two PINs are not the same.",
      weakPin: "That PIN is too easy to guess. Please pick another one.",
      signInFailed: "That family code and PIN do not match. Please check them and try again.",
      wrongPin: "That PIN is not right. Please try again.",
      locked: "Too many wrong tries. Please wait a little while, then try again.",
      rateLimited: "Too many tries from this network. Please wait a little while, then try again.",
      signedOutAlready: "You are not signed in on this phone anymore.",
      network: "We could not reach the server. Please check your connection and try again.",
      unexpected: "Something went wrong. Please try again.",
    },
  },
  update: {
    // Shown at the top of every screen when a new version of the app is on this phone.
    title: "Update available.",
    body: "Update now to get the newest version of the app and its lessons.",
    button: "Update now",
    updating: "Updating...",
    stopTimerFirst: "Stop the timer first. Then you can update.",
  },
  install: {
    title: "Add to your home screen",
    intro: "You can put TeleTummy on your home screen, like an app. Then it opens with one tap.",
    offline:
      "Open the app once with a signal. After that, lessons and When to call open with no signal too.",
    // A person must check these steps on a real iPhone and a real Android phone whenever the
    // phones change their menus. They name the buttons, not where they are, on purpose.
    iphoneTitle: "On an iPhone",
    iphoneSteps: [
      "Open TeleTummy in Safari.",
      "Tap the Share button. It looks like a square with an arrow pointing up.",
      "Tap Add to Home Screen. You may need to scroll down to find it.",
      "Tap Add.",
    ],
    androidTitle: "On an Android phone",
    androidSteps: [
      "Open TeleTummy in Chrome.",
      "Tap the menu button. It looks like three dots.",
      "Tap Add to Home screen or Install app.",
      "Tap Install or Add to finish.",
    ],
    done: "Look for TeleTummy on your home screen. Tap it to open the app.",
    // Only where the browser offers to install (Chrome on Android, for example).
    canInstall: "This phone can add the app for you.",
    installButton: "Install the app",
  },
  notFound: {
    title: "Page not found",
    body: "We could not find that page.",
    backHome: "Go to Home",
  },
  states: {
    loading: "Loading...",
    emptyTitle: "Nothing here yet",
    emptyBody: "When there is something to show, it will appear here.",
    errorTitle: "Something went wrong",
    errorBody: "Please try again.",
    tryAgain: "Try again",
    offlineTitle: "You are offline",
    offlineBody: "You can keep using what is already on your phone.",
  },
  alert: {
    info: "Note",
    success: "Done",
    error: "Problem",
  },
  field: {
    errorPrefix: "Problem:",
    required: "(required)",
  },
  dialog: {
    close: "Close",
  },
  week: {
    title: "This week",
    // {time} is a length such as "25 minutes", {sessions} a count such as "9 sessions".
    total: "{time} this week, {sessions}",
    // Screen reader text for one bar. {day} is a weekday, {time} a length, {sessions} a count.
    bar: "{day}: {time}, {sessions}",
    // Screen reader text for a day with nothing logged. {day} is a weekday.
    barNone: "{day}: no tummy time",
  },
  about: {
    title: "About this app",
    link: "About this app",
    draftTitle: "Everything here is a draft",
    draftBody:
      "Lessons, drawings, tips and the When to call card are placeholders. A clinician on the care team will check every one before families use the app.",
    notAdvice: "This app does not replace advice from your baby's care team.",
    privacyTitle: "What this app keeps",
    privacyBody:
      "No names, emails or birth dates. Your tummy time log is saved with your family code. Your answers and lesson progress stay on this phone.",
    startOver: "Start over on this phone",
    startOverDone: "Your answers and progress on this phone are cleared.",
    credits: "Built at Old Dominion University.",
    demoTitle: "This is a demo",
    demoBody:
      "It runs on this device only, with made-up sample data. Nothing you type is sent anywhere.",
    demoCode: "Sample family code:",
    demoPin: "Sample PIN:",
    demoReset: "Reset the demo",
    demoResetDone: "The demo is back to the start.",
  },
} as const;
