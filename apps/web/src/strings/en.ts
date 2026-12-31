import { EMERGENCY_LINE } from "@tummy/shared";

/** The language of the strings below, for dates and times shown with them. */
export const locale = "en-US";

/** All text shown on screen lives here, so it can be reviewed and translated in one place. */
export const en = {
  appName: "TeleTummy",
  server: {
    // Home, only when the app can't reach its server while the phone is online. Nothing is
    // shown or read out while all is well. Same promise as the offline notice.
    unreachable: "We can't connect right now. You can keep using what is already on your phone.",
  },
  nav: {
    label: "Main",
    home: "Home",
    lessons: "Lessons",
    // The middle tab opens the tummy time timer. The log lives inside the Timer (Dec 30 call).
    timer: "Timer",
    // Read after "Timer" while the timer waits for the first lesson (the tab shows a small lock).
    timerLocked: "opens after the first lesson",
    // The When to call screen's short name, on links to it (the lesson end, Home's card).
    whenToCall: "When to call",
  },
  header: {
    // Top right of every screen, one tap to When to call (Dec 30 call: soft red words, no phone).
    // PENDING the client and a clinician, like the When to call wording itself. The hint is read
    // by screen readers after the word, so the link's name starts with what is seen (WCAG 2.5.3).
    worried: "Worried?",
    worriedHint: "When to call",
  },
  skipLink: "Skip to main content",
  // In the Draft badge's popover (components/DraftBadge.tsx), on a test site only
  // (build setting SITE_BANNER=test, docs/runbook.md). The words are fixed by the build plan
  // (Block 8, step 2). Never shown on the real site.
  testSiteBanner: "Test site. Sample data.",
  // Shown on When to call, the crying coach and the other placeholder screens until a clinician
  // signs off on the real content, and in the Draft badge's popover while any lesson is a draft.
  // Lesson screens show their small Draft tag instead, which says these same words to screen
  // readers (lessons.draftTag + lessons.draftTagRest, components/DraftTag.tsx).
  draftLabel: "Draft. Not yet reviewed by a clinician.",
  // The small badge at the foot of Home, Lessons and each lesson screen, while anything is still a
  // draft or on a test site (components/DraftBadge.tsx). It opens a popover with the lines above
  // and two links.
  draftBadge: {
    // The word on the badge while any lesson is a draft.
    word: "Draft",
    // The word on the badge on a test site whose lessons are all signed off.
    testWord: "Test site",
    // The badge's name for screen readers. It holds the word on the badge (WCAG 2.5.3).
    label: "About this draft",
    testLabel: "About this test site",
    close: "Close",
  },
  home: {
    // Home's h1, for screen readers only (the header already shows the name), and its tab title.
    title: "TeleTummy",
    startTummyTime: "Start tummy time",
    // On the tile. "Try this" is read after it by screen readers only (Dec 30: one short line).
    babyCrying: "Baby crying?",
    babyCryingTry: "Try this.",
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
    startLesson: "Start lesson",
    journeyTitle: "Your lessons",
    seeAllLessons: "See all lessons",
    // {done} and {total} are numbers.
    progress: "{done} of {total} lessons done",
    allDone: "You finished your plan. You can read any lesson again.",
    // Shown instead of allDone when every open lesson is done but some lessons in the plan are
    // still locked (ADR 0013), above a list of each one and the lessons it opens after. Since
    // ADR 0017 a lesson that is not written yet never blocks, so those lessons always wait on
    // written lessons (outside the plan, or locked lessons inside it), and "The rest are still
    // being written." was dropped: it was no longer true. No words were added.
    moreComing: "You finished every lesson that is open now.",
    setUpTitle: "Make it yours",
    // One line beside the small photo (Devin's pick, Dec 30: "Small photo beside the words").
    setUpBody: "4 quick questions to pick your lessons.",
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
    // With two or more babies. {baby} is an icon word such as "Fox".
    savedFor: "Saved {time} for {baby}. Every minute counts.",
    tooShort: "That was too short to save. Try again when your baby is ready.",
    tooLong: "That was more than 2 hours, so we did not save it. You can add the time yourself.",
    // {time} is a length such as "5 minutes".
    saveFailed: "We could not save that time ({time}). You can add it yourself.",
    addInstead: "Add a time yourself",
    // The log inside the Timer (Dec 30): its heading, the way to the whole log, and the empty line.
    yourLog: "Your log",
    seeEveryDay: "See every day",
    logEmpty: "No tummy time logged yet.",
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
  // The timer opens after the first lesson (ADR 0024). Shown on the timer screen and on Home's
  // "Start tummy time" tile until that lesson is done. Nothing medical is said here.
  // The lesson title must match content/lessons/what-counts-as-tummy-time.md (a test checks it).
  timerLock: {
    // The timer screen: its heading, why it is closed, and the one way on.
    heading: "First, a short lesson",
    body: 'Finish the lesson "What Is Tummy Time?" to open the timer.',
    // The same words as the crying coach's link to this lesson (babyCrying.firstLesson).
    go: "Start the first lesson",
    // Home's tile, in place of "Start tummy time". It names the action, with the same words as
    // the timer screen's button, so it does not read as a locked button. The hint is read by
    // screen readers only, after the words on the tile and a full stop, so the link's name
    // starts with what is seen (WCAG 2.5.3).
    tile: "Start the first lesson",
    tileHint: 'The lesson is "What Is Tummy Time?". The timer opens after it',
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
    ideasDraft: "Draft ideas. A clinician will check them.",
    howTitle: "How is it going?",
    better: "Better. Keep going",
    stillCrying: "Still crying",
    stopTitle: "It is OK to stop",
    stopBody: "Pick your baby up and comfort them. Try again later, when your baby is calm.",
    stopCounts: "Short tries still count. Every minute counts.",
    goodTitle: "Nice work",
    goodBody: "You and your baby worked through it together.",
    startTimer: "Start the timer",
    // Shown instead of "Start the timer" while the timer waits for the first lesson (ADR 0024).
    // Goes to that lesson, so the end of the coach never leads to a closed screen.
    firstLesson: "Start the first lesson",
    // Shown instead of "Start the timer" when a timer is already running (opened from the timer).
    backToTimer: "Back to the timer",
    again: "Try another idea",
    callLink: "Worried? See When to call",
  },
  whenToCall: {
    title: "When to call",
    // The mark on Home's When to call card. Decorative (hidden from screen readers); the title
    // says what the card is.
    mark: "!",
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
    // For one baby, once the family has babies (ADR 0026). {baby} is the baby's icon word.
    titleFor: "Getting started for {baby}",
    intro: "4 quick questions. We do not ask for names or birth dates.",
    // Asked first when another baby already has answers on this phone: yes copies the age and how
    // early, so twins need 2 questions, not 4.
    sameAge: {
      question: "Is {baby} the same age as {other}, and born just as early?",
      hint: "Then you only answer 2 questions.",
      yes: "Yes, the same",
      no: "No, ask all 4",
    },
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
    draft: "Draft plan. A clinician will choose the real lesson paths.",
    correctedTitle: "Your baby's corrected age",
    // Two or more babies: one line each, in the order they were added. {baby} is the icon word.
    correctedTitleMany: "Corrected ages",
    answerFor: "Answer 4 questions for {baby}",
    // After each baby's age line; the full words are what a screen reader says.
    changeShort: "Change",
    changeFor: "Change {baby}'s answers",
    correctedWhat: "Corrected age is your baby's age minus how many weeks early they were born.",
    // {range} is a length such as "2 to 4 months" or "3 to 8 weeks".
    correctedRange: "About {range}",
    correctedNotNeeded: "Your baby was born on time, so use your baby's age.",
    correctedUnknown: "Ask your baby's care team for your baby's corrected age.",
    correctedBeforeDue: "Your baby may not be past their due date yet.",
    // The same, as one baby's line on Your plan (ADR 0026), after "Fox:".
    lineNotNeeded: "born on time, so use their age",
    lineUnknown: "ask the care team",
    lineBeforeDue: "may not be past their due date yet",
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
    // Read by screen readers right after draftTag, so a draft lesson's tag says the whole draft
    // label: draftTag + draftTagRest is draftLabel (components/DraftTag.tsx). Not shown on screen.
    draftTagRest: ". Not yet reviewed by a clinician.",
    doneTag: "Done",
    // Lesson order (ADR 0013). {lessons} is one or more lesson titles joined by "and".
    opensAfter: "Opens after {lessons}",
    and: " and ",
    // Between lesson titles before the last one: "A, B and C".
    listSeparator: ", ",
    lockedLabel: "Locked.",
    // A lesson in the client's lesson map that is not written yet.
    comingSoon: "Not written yet",
    lockedTitle: "This lesson is not open yet",
    // {lessons} is one or more lesson titles joined by "and".
    lockedBody: "It opens after you finish {lessons}. Each lesson builds on the ones before.",
    plannedBody: "This lesson is still being written. Each lesson builds on the ones before.",
    // The lesson to do now, so the path can go on. {title} is a lesson title.
    lockedGo: "Start with {title}",
    minutes: "{n} min read",
    videoSoon: "Video not made yet",
    videoSoonBody: "The TeleTummy team will make this video.",
    videoPlannedLabel: "Planned video:",
    captionsSoon: "It will have captions and a written version.",
    checkTitle: "Quick check",
    checkIntro: "There is no score. It helps you remember the main points.",
    checkRight: "That's right.",
    checkNotQuite: "Not quite.",
    checkTryAnother: "Try another answer",
    markDone: "Mark as done",
    markedDone: "Done. Nice work.",
    // The short bar that slides up for a moment when a lesson is marked done (DoneToast).
    doneToast: "Lesson done",
    next: "Next lesson",
    illustrationDraft: "Drawing is a placeholder.",
    backToList: "All lessons",
    goal: "Goal",
    steps: "Steps",
    video: "Video",
    // The name of the captions track in the video player's captions menu.
    captionsLabel: "English",
    transcript: "Transcript",
    // From the style guide: every lesson ends with where to get help.
    getHelp: "Talk to your baby's care team.",
    problem: "We could not show this lesson.",
    careTeamNote: "Ask your baby's care team",
    emptyTitle: "No lessons yet",
    emptyBody: "When there is a lesson, it will appear here.",
  },
  // Guided lessons (ADR 0011): one screen at a time. Button words live here, not in lesson files.
  guided: {
    progress: "Step {n} of {total}",
    back: "Back",
    start: "Let's go",
    practice: "Let's practice",
    next: "Next",
    gotIt: "Got it",
    finish: "Finish",
    sortProgress: "Picture {n} of {total}",
    sortPick: "Pick one",
    sortRight: "That's right.",
    sortAnswer: "Answer: {answer}.",
    sortNext: "Next picture",
    sortDone: "Keep going",
    rememberTitle: "Remember",
    tryKicker: "Your turn",
    tryDid: "I did it",
    tryLater: "I'll do that later",
    howTitle: "How did it go?",
    // Answer buttons, not sentences: no full stop.
    how: {
      "really-well": "It went really well",
      okay: "It went okay",
      "a-little-hard": "It was a little hard",
      "had-to-stop": "We had to stop",
    },
    howSkip: "Skip this question",
    savedLater: "Saved. We'll ask you about it next time.",
    // Shown on the last screen after "I did it", so it says what they told us.
    savedDone: "Thanks for telling us you tried it.",
    // The last screen's heading. Not "Nice work": the done note under it already says that, and
    // the heading shows before Finish too. The screen's line under it sums up the lesson.
    finishTitle: "What you learned",
    stepsLeftLabel: "Lesson steps",
    checkInTitle: "Let's check in",
    checkInBody: 'Earlier you saved "{activity}" for later. Did you get a chance to try it?',
    checkInYes: "Yes, I tried it",
    checkInNotYet: "Not yet",
    checkInGo: "Try it now",
    checkInClose: "Close and don't ask again",
    // Under a photo from the client on a lesson screen (ADR 0017). {credit} comes from the lesson file.
    photoCredit: "Photo: {credit}",
  },
  // What each lesson photo shows, for someone who cannot see it (ADR 0017). A lesson file names
  // its photo's entry here by key (`photo.alt`), so the words are reviewed and translated with
  // the rest. Empty until the client sends photos; a test checks that every key a lesson names
  // is here, and a screen whose key is missing shows its drawing instead. The story-1a photos
  // are AI-made samples for Lesson 1a; the client approves or replaces them.
  photoAlt: {
    "story-1a-floor":
      "A father lies on the floor beside his baby. The baby is awake on their tummy on a play mat, head up.",
    "story-1a-crib":
      "A baby sleeps on their back in a sleep sack, alone in a crib with a bare sheet.",
    "story-1a-chest":
      "A grandmother leans back in an armchair. The baby lies tummy to tummy on her chest, awake, with her hands on the baby.",
    "story-1a-close":
      "A mother lies on the floor face to face with her baby. The baby is awake on their tummy on a mat, smiling.",
  } as Readonly<Record<string, string>>,
  // Baby profiles (ADR 0026, Devin's yes on 30 Dec 2026): an icon and a color tell babies apart.
  // No names, ever. Babies stay in the order they were added and are never ranked or compared.
  babies: {
    // Home, when this phone has "Getting started" answers that belong to no baby yet and the
    // family has two or more babies (joining a family, or answers from before baby profiles).
    answersWhoseTitle: "Whose are your Getting started answers?",
    answersWhoseBody: "This phone has answers from before. Pick the baby they are for.",
    answersWhoseLegend: "The answers are for",
    answersNewBaby: "A new baby",
    answersGive: "Use for this baby",
    answersNotNow: "Not now",
    answersGiven: "The answers are now {baby}'s.",
    // When every baby showing already has answers: the older ones are offered for removal.
    answersAllHave:
      "Every baby here already has answers. These older ones are not used for any baby.",
    answersForget: "Remove these answers",
    answersForgotten: "The older answers are removed.",
    answersUndo: "Undo",
    answersUndoName: "Undo: bring back the older answers",
    answersRestored: "The older answers are back.",
    answersNotRestored: "Newer answers are already here, so the older ones stay removed.",
    answersNotNowDone: "OK. Home will ask again next time.",
    // Home, when a baby's answers do not say which week they were given. {age} is an age choice
    // such as "2 to 4 months".
    stillRightTitle: "Is {baby} still {age}?",
    stillRightBody:
      "That is the age you gave, counted from birth, not the corrected age. Once you say yes, both move on by themselves as the weeks go by.",
    stillRightYes: "Yes, still right",
    stillRightChange: "Change the answers",
    stillRightKept: "Thanks. {baby}'s age will move on from this week.",
    // The words for each icon, shown under it or read with it, so color is never the only clue.
    // Keyed by the icon words in BABY_ICONS (packages/shared/src/babies.ts); a test checks each has one.
    iconWords: {
      bear: "Bear",
      bunny: "Bunny",
      cat: "Cat",
      dog: "Dog",
      elephant: "Elephant",
      fish: "Fish",
      fox: "Fox",
      frog: "Frog",
      penguin: "Penguin",
      snail: "Snail",
      squirrel: "Squirrel",
      whale: "Whale",
    } as Readonly<Record<string, string>>,
    // An icon word this phone's app does not know yet (another phone has a newer app).
    unknownIcon: "Baby",
    colorWords: {
      sage: "Green",
      sun: "Yellow",
      teal: "Teal",
      lilac: "Purple",
      clay: "Peach",
      sky: "Blue",
    } as Readonly<Record<string, string>>,
    // The round button at the top right, signed in. {baby} is an icon word such as "Fox".
    headerButton: "{baby}. Switch baby or open your account",
    headerButtonNoBaby: "Add a baby or open your account",
    // The sheet the round button opens (Dec 30 drawings).
    sheetTitle: "Who is this for?",
    picked: "Picked",
    tapToSwitch: "Tap to switch",
    addBaby: "Add a baby",
    // Only while the family shows no baby yet.
    addFirstBaby: "Add your baby",
    addFirstBabyHint: "Pick an icon so you can tell times apart later",
    manage: "Your babies",
    manageHint: "Change an icon, stop showing a baby",
    account: "Your account",
    accountHint: "Family code, phones, sign out",
    // Add a baby, or change one.
    addTitle: "Add a baby",
    changeTitle: "Change this baby",
    addIntro: "Pick an icon and a color. We never ask for a name.",
    iconLegend: "Icon",
    colorLegend: "Color",
    // {baby} is an icon word.
    iconTaken: "Another baby has this icon",
    save: "Save",
    cancel: "Cancel",
    needsConnection:
      "You need a connection to add or change a baby. Try again when you are back online.",
    tooMany: "Your family already shows as many babies as it can.",
    takenNow: "Someone just picked that icon on another phone. Pick another one.",
    gone: "That baby was deleted on another phone.",
    // {baby} is an icon word.
    added: "Added {baby}.",
    changed: "Saved.",
    // After a second baby is added, once (the baby profiles plan, part 6). {baby} is the first
    // baby's icon word. {n} is a number of times.
    earlierTitle: "Whose are the earlier times?",
    earlierBody: "{n} tummy times were saved before you added a second baby.",
    earlierBodyOne: "1 tummy time was saved before you added a second baby.",
    earlierGive: "They are {baby}'s",
    earlierLeave: "Not sure, leave them",
    earlierLeaveHint: "You can pick a baby for each one later.",
    // {n} is a number of times, {baby} an icon word.
    earlierDone: "Gave {n} times to {baby}.",
    earlierDoneOne: "Gave 1 time to {baby}.",
    earlierLeft: "We left them. They show as No baby picked.",
    // Your babies (manage).
    manageTitle: "Your babies",
    manageIntro: "Babies stay in the order you added them.",
    change: "Change",
    hide: "Stop showing",
    hideHint: "Keeps this baby's times. You can show this baby again.",
    showAgain: "Show again",
    hiddenTitle: "Not showing",
    // At the foot of Change this baby, for the family's manager.
    manageMore: "Stop showing or delete",
    delete: "Delete",
    // {baby} is an icon word.
    deleteTitle: "Delete {baby} and all their times?",
    deleteBody:
      "This deletes {baby} and every tummy time saved for them, on every phone. It cannot be undone.",
    deleteConfirm: "Delete for good",
    deleteKeep: "Keep",
    deleted: "Deleted.",
    // After Stop showing, Show again or Delete worked but the list could not be read again.
    listLater: "The list here will update when you are back online.",
    hidden: "{baby} is not showing now.",
    shown: "{baby} is showing again.",
    managerOnly: "Only the person who made the family can stop showing or delete a baby.",
    // The baby picker on the timer, Add a time and Change a time.
    forLegend: "This time is for",
    noBaby: "No baby picked",
    noBabyTap: "No baby picked. Tap to choose.",
    // The log's filter. Never one sum for all babies.
    everyone: "Everyone",
    showLegend: "Show times for",
    // {baby} is an icon word. One line per baby on Home.
    todayFor: "{baby}: {sessions}, {time}",
    todayNoneFor: "{baby}: none yet today",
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
    emptyBody:
      "Nothing logged yet. Tap Start tummy time when your baby is ready, or Add a time if you did not time it.",
    today: "Today",
    yesterday: "Yesterday",
    // Screen reader text after "Delete", so each button says which time it deletes.
    // {time} is a time of day, {length} a length such as "5 minutes".
    entry: "{time}, {length}",
    delete: "Delete",
    deleted: "Deleted {entry}.",
    undo: "Undo",
    putBack: "Put back {entry}.",
    // Undo could not be saved on this phone; the Undo button stays.
    undoFailed: "We could not put that time back. Please try Undo again.",
    notSaved: "This time could not be saved. Delete it, then use Add a time to put it back.",
    // The same warning in the Timer's short log, which has no Delete: it points to the whole log.
    notSavedShort: "This time could not be saved. Open See every day to fix it.",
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
  // Who is using the family code, and who logged each tummy time (ADR 0015).
  caregivers: {
    whoTitle: "Who is using this phone?",
    // Shown to someone signed in with the family code of a family that has a manager.
    sharedNotice:
      "This is a shared family log. You can log tummy time and read the lessons. Only the person who manages the family can change the code, the PIN or the account.",
    whoIntro: "Tell us who you are. Your family will see who logged each tummy time.",
    pickLegend: "Pick your name",
    someoneNew: "I'm new here",
    nameLabel: "Your first name or a nickname",
    nameHint: "Just a first name or a nickname. Not your full name.",
    relationshipLegend: "Who are you to the baby?",
    // The fixed list from docs/data-map.md (caregivers.relationship). Words, not the stored values.
    relationships: {
      mother: "Mom",
      father: "Dad",
      "other-parent": "Other parent",
      grandparent: "Grandparent",
      "other-family": "Other family",
      "other-caregiver": "Sitter or other caregiver",
    },
    // {name} is a first name or nickname, {relationship} one of the words above.
    nameWithRelationship: "{name} ({relationship})",
    submit: "Continue",
    submitting: "Saving...",
    needsConnection: "You need a connection to say who you are.",
    errors: {
      pickMissing: "Pick your name, or pick I'm new here.",
      nameMissing: "Type your first name or a nickname.",
      nameTooLong: "Use 40 letters or fewer.",
      nameNotAllowed: "Some of those characters cannot be used in a name.",
      relationshipMissing: "Pick who you are to the baby.",
      tooMany:
        "This family has the most people it can hold. Ask the person who manages it for help.",
    },
    // The short start for someone new. Safety lines are word for word from
    // docs/knowledge/content-style-guide.md and carry the draft label until a clinician signs off.
    basics: {
      eyebrow: "Step 1 of 2",
      title: "The basics",
      intro: "A quick start before your first tummy time.",
      setUp: "Baby awake, always watched, on a firm, flat surface.",
      fussing: "Fussing is normal at first.",
      asleepLead: "If your baby falls asleep:",
      asleep: "Lay your baby on their back in their sleep space.",
      emergency: "Trouble breathing or turning blue: call 911.",
      getHelp: "Talk to your baby's care team.",
      moreTitle: "Read more",
      lessonSafeSetup: "Lesson: a safe place for tummy time",
      lessonCrying: "Lesson: when your baby cries",
      whenToCall: "When to call the care team",
      next: "Next: how to log",
      skip: "Skip for now",
    },
    howToLog: {
      eyebrow: "Step 2 of 2",
      title: "How to log tummy time",
      // Shown first, only while the timer is still closed on this phone (ADR 0024), so the first
      // step never sends a new helper to a locked timer. The same lesson title as timerLock.body.
      firstLesson: 'First, finish the lesson "What Is Tummy Time?" to open the timer.',
      steps: [
        "Tap Start tummy time when your baby starts.",
        "Tap Stop and save when you are done.",
        "Forgot to time it? Tap Add a time on the Log.",
        "Saved the wrong time? Tap Delete. You can tap Undo right after.",
      ],
      yourName: "Each time you log shows your name, so your family knows who did it.",
      done: "Done",
      saving: "Saving...",
      skip: "Skip for now",
      failed: "That did not save. Please try again.",
    },
    finishBasics: "Finish the basics",
    // On each entry in the log. {name} is a first name or nickname.
    loggedBy: "By {name}",
    // An entry saved before names were added, or by someone no longer in the list.
    someone: "Someone",
    changePerson: "Change who is using this phone",
    // On the Account screen. {name} is "Nana (Grandparent)".
    accountTitle: "Caregivers",
    onThisPhone: "On this phone: {name}",
    nobodyYet: "No one on this phone has said who they are yet.",
    // The manager's view (ADR 0015). Never compares or ranks people.
    whoLogging: {
      title: "Who is logging",
      intro: "See who in your family logs tummy time. Tap a name to see their times.",
      onlyManager: "Only the person who manages the family can see this.",
      needsConnection: "You need a connection to see names.",
      empty: "No one has said who they are yet.",
      manager: "Manages the family",
      basicsDone: "Has had the basics",
      basicsNotDone: "Has not had the basics yet",
      // {sessions} is a count such as "3 sessions".
      thisWeek: "Last 7 days: {sessions}",
      // {time} is a day and time, such as "Today, 9:15 AM".
      last: "Last time: {time}",
      never: "No tummy time logged yet",
      accountLink: "Who is logging",
    },
    byPerson: {
      // {name} is a first name or nickname.
      title: "Times logged by {name}",
      empty: "No tummy time logged by {name} yet.",
      notFound: "We could not find that person.",
      back: "Back to Who is logging",
    },
    entry: {
      title: "Tummy time",
      started: "Started",
      length: "How long",
      by: "Logged by",
      notFound: "We could not find that tummy time. It may have been deleted.",
      back: "Back to the log",
      // Opens "Change a time" for this entry.
      change: "Change this time",
      // Deletes this time and goes back to the log, which offers Undo.
      delete: "Delete this time",
      // Shown on the time's own screen when the delete could not be saved on this phone.
      deleteFailed: "We could not delete this time. Please try again.",
      // Status line after "Change a time" saved.
      saved: "Saved your change.",
    },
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
  // "Change a time": the same fields as Add a time, for a time already in the log.
  editTime: {
    title: "Change a time",
    intro: "Change the day, the start time or the minutes. Then tap Save.",
    // After the Minutes hint, when the logged length is not whole minutes. {length} is a
    // length such as "5 minutes 30 seconds".
    keepLength: "Leave it as it is to keep {length}.",
    cancel: "Cancel",
  },
  account: {
    headerSignIn: "Sign in",
    headerAccount: "Account",
    demoMadeUp:
      "This is a demo. Use a made-up email and password. The demo keeps the email on this device as you type it.",
    welcome: {
      title: "Welcome",
      intro: "Sign in to keep a log of tummy time. Your log can be on more than one phone.",
      open: "You do not need to sign in to read lessons or When to call.",
      needsConnection: "You need a connection to sign in or create an account.",
      createFamily: "Create a family",
      signIn: "Sign in",
      codeTitle: "Got a family code?",
      codeBody:
        "Someone in your family can share their code and PIN with you. You will not need an email.",
      codeSignIn: "Sign in with a family code",
      noEmailBody: "Do not want to use an email? You can keep your log with just a code and a PIN.",
      startWithoutEmail: "Start without an email",
    },
    // The names of the "sign in with" providers. Brand names, so they stay as they are.
    providers: {
      google: "Google",
      microsoft: "Microsoft",
      // {provider} is replaced with a provider name from above.
      signInWith: "Sign in with {provider}",
      linkWith: "Link {provider}",
      signInAgainWith: "Sign in again with {provider}",
    },
    createFamily: {
      title: "Create a family",
      intro:
        "Use your email and a password. You will manage your family's log, and you can share it with the people who help with your baby.",
      // Word for word from docs/knowledge/content-style-guide.md, "Not medical advice".
      notAdvice: "This app does not replace advice from your baby's care team.",
      emailLabel: "Email",
      emailHint:
        "We keep only a scrambled copy. We never show it, and we only email you if you ask for a reset link.",
      passwordLabel: "Password",
      confirmLabel: "Type the password again",
      submit: "Create family",
      submitting: "Creating your family...",
      needsConnection:
        "You need a connection to create a family. Try again when you are back online.",
      haveAccount: "Already have a sign-in?",
      signInInstead: "Sign in",
    },
    familyReady: {
      title: "Your family is ready",
      lead: "You are signed in. You manage this family.",
      shareBody:
        "You can share your log with a grandparent, a sitter or the other parent. They sign in with a family code and a PIN, not an email.",
      share: "Share with a caregiver",
      later: "Go to the log",
    },
    ownerSignIn: {
      title: "Sign in",
      intro: "Use the email and password you used to create your family.",
      emailLabel: "Email",
      passwordLabel: "Password",
      submit: "Sign in",
      submitting: "Signing in...",
      forgot: "Forgot your password?",
      needsConnection: "You need a connection to sign in. Try again when you are back online.",
      codeTitle: "Got a family code?",
      codeBody: "Use it if someone in your family shared their code and PIN with you.",
      codeSignIn: "Sign in with a family code",
      noAccount: "New here?",
      createInstead: "Create a family",
    },
    password: {
      show: "Show password",
      // Shown under a new password. 15 is PASSWORD_MIN_LENGTH in packages/shared/src/owner.ts.
      newHint:
        "At least 15 letters. A short phrase of 3 or 4 words is easy to remember, like: green boats sing at noon.",
    },
    forgot: {
      title: "Forgot your password?",
      off: "We cannot send reset emails yet.",
      offCode:
        "If someone in your family has your family code and PIN, you can sign in with those on any phone.",
      offTeam: "Or ask the TeleTummy team for help.",
      intro: "Type the email you use to sign in. We will send you a link to choose a new password.",
      emailLabel: "Email",
      submit: "Send the link",
      submitting: "Sending...",
      sent: "If that email has a sign-in, we sent it a link. Check your email and open the link on this phone.",
      needsConnection: "You need a connection to do this. Try again when you are back online.",
      codeSignIn: "Sign in with a family code",
      backToSignIn: "Back to sign in",
    },
    reset: {
      title: "Choose a new password",
      intro: "Pick a new password for your sign-in.",
      passwordLabel: "New password",
      confirmLabel: "Type the new password again",
      submit: "Save new password",
      submitting: "Saving...",
      done: "Your password is changed. Please sign in with your new password.",
      signIn: "Sign in",
      badLinkTitle: "This link does not work",
      badLink: "The link may be old or already used. You can ask for a new one.",
      askAgain: "Ask for a new link",
      needsConnection: "You need a connection to do this. Try again when you are back online.",
    },
    create: {
      title: "Start without an email",
      intro: "Choose a 6-digit PIN. We will give you a family code. You need both to sign in.",
      // Word for word from docs/knowledge/content-style-guide.md, "Not medical advice".
      notAdvice: "This app does not replace advice from your baby's care team.",
      pinLabel: "PIN",
      pinHint: "6 numbers. Pick one that is hard to guess.",
      confirmLabel: "Type the PIN again",
      submit: "Make my family code",
      submitting: "Making your family code...",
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
      title: "Sign in with a family code",
      intro: "Use your family code and your PIN.",
      codeLabel: "Family code",
      codeHint: "12 letters and numbers. Spaces and dashes are fine.",
      pinLabel: "PIN",
      pinHint: "6 numbers.",
      submit: "Sign in",
      submitting: "Signing in...",
      needsConnection: "You need a connection to sign in. Try again when you are back online.",
      noAccount: "No family code?",
      createInstead: "See other ways to start",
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
      deleteWarning: "This deletes your account and your log forever. It cannot be undone.",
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
      // Owner: their own ways in.
      waysInTitle: "How you sign in",
      emailYes: "Email and password: on",
      emailNo: "Email and password: not set up",
      // {provider} is a provider name, such as Google.
      providerLinked: "{provider}: linked",
      changePassword: "Change your password",
      shareTitle: "Share with a caregiver",
      shareBody:
        "Let a grandparent, a sitter or the other parent use your log with a family code and PIN.",
      share: "Share with a caregiver",
      ownerDeletePasswordLabel: "Your password",
      ownerDeletePasswordHint: "Type your password to say this is really you.",
      // Owner who signs in only with a provider: no password to ask for.
      providerDeleteHint:
        "You must have signed in within the last 10 minutes to delete your account.",
      providerDeleteStart: "Delete my account",
      providerDeleteSure: "Are you sure? This deletes your family and your log forever.",
      providerDeleteYes: "Yes, delete forever",
      providerDeleteNo: "Keep my account",
      // Helper: signed in with the family code of a family someone else manages.
      helperTitle: "Who manages this family",
      helperBody:
        "Someone in your family manages this log. Ask them if you need to change the code or the PIN, or to delete the family.",
      helperCan: "You can see and add tummy times and use the lessons.",
      // Family with no owner yet.
      addSignInTitle: "Add your own sign-in",
      addSignInBody:
        "Add an email and password to manage this family. Then you can share it, change the code and PIN, and see the code again.",
      addSignIn: "Add your own sign-in",
    },
    /** Confirming it is the owner before changing a way in (ADR 0018). */
    confirm: {
      needed: "For your safety, please type your password to make this change.",
      label: "Your password, to confirm",
      empty: "Please type your password.",
      signInAgain:
        "For your safety, please sign in again to make this change. Then come back here.",
    },
    share: {
      title: "Share with a caregiver",
      intro:
        "Share your family code and PIN with people who help with your baby, like a grandparent, a sitter or the other parent. They do not need an email.",
      canTitle: "What they can do",
      can: ["See and add tummy times.", "Use the lessons and When to call."],
      cannotTitle: "What only you can do",
      cannot: ["Change the code or the PIN.", "See the code again.", "Delete the family."],
      codeTitle: "Your family code",
      codeGone:
        "We showed this code only once, when the family was made. We cannot show it again. Make a new code if you need one to share.",
      codeLoadFailed: "We could not get your family code. Please try again.",
      tryAgain: "Try again",
      pinTitle: "PIN",
      pinNeeded: "The code does not work until you set a PIN. Share the PIN with the code.",
      pinIsSet: "A PIN is set. Share it with the code.",
      setPin: "Set a PIN",
      changePin: "Change the PIN",
      pinLabel: "New PIN",
      pinHint: "6 numbers. Pick one that is hard to guess.",
      confirmLabel: "Type the PIN again",
      pinSaved: "The PIN is saved.",
      phonesTitle: "Phones using the code",
      phonesNone: "No phones are signed in with the code right now.",
      phonesOne: "1 phone is signed in with the code.",
      // {n} is a number of 2 or more.
      phonesMany: "{n} phones are signed in with the code.",
      newCodeTitle: "Make a new code",
      newCodeBody: "Do this if someone should no longer see your log.",
      newCode: "Make a new code",
      newCodeSure:
        "A new code signs out every phone that used the old code. Then share the new code with the people who should keep using the log.",
      newCodeYes: "Yes, make a new code",
      newCodeNo: "Cancel",
      newCodeDone: "Here is your new code. Phones that used the old code are signed out.",
      onlyOwner: "Only the person who manages this family can share it.",
      needsConnection:
        "You need a connection to change the PIN or the code. Try again when you are back online.",
      backToAccount: "Back to your account",
      working: "Please wait...",
    },
    changePassword: {
      title: "Change your password",
      intro: "Other phones signed in with your email will be signed out.",
      currentLabel: "Current password",
      newLabel: "New password",
      confirmLabel: "Type the new password again",
      submit: "Change password",
      submitting: "Saving...",
      done: "Your password is changed. Other phones signed in with your email are signed out.",
      onlyEmail: "This is only for people who sign in with an email and password.",
      needsConnection:
        "You need a connection to change your password. Try again when you are back online.",
      backToAccount: "Back to your account",
    },
    addSignIn: {
      title: "Add your own sign-in",
      intro: "Use your email and a password. Then you manage this family.",
      helpers:
        "Phones that use the family code keep working. They can still see and add tummy times. Only you can change the code or the PIN, or delete the family.",
      emailLabel: "Email",
      passwordLabel: "Password",
      confirmLabel: "Type the password again",
      pinLabel: "Your PIN",
      pinHint: "The PIN you use with the family code. It shows this is really you.",
      submit: "Add sign-in",
      submitting: "Adding...",
      done: "Done. You now manage this family.",
      share: "Share with a caregiver",
      notNeeded: "This family has a manager now. Ask them for help.",
      needsConnection:
        "You need a connection to add a sign-in. Try again when you are back online.",
      backToAccount: "Back to your account",
    },
    // What happened on a "sign in with" round trip (?signin= on /sign-in and /account).
    signInResult: {
      signedIn: "You are signed in.",
      newFamily: "You are signed in, and your family is ready.",
      linked: "That sign-in is linked. You can use it next time.",
      failed: "That sign-in did not work. Please try again.",
      alreadyLinked: "That sign-in is already linked to a family.",
      notAllowed: "That sign-in cannot be used here.",
      signedInAgain: "You are signed in again. Please go back and try that again.",
      otherAccount:
        "That is not the account that manages this family, so nothing changed. Please sign in again with the same account.",
      goToLog: "Go to the log",
    },
    pin: {
      show: "Show PIN",
    },
    errors: {
      summary: "Please fix these:",
      codeMissing: "Type your family code.",
      codeShape: "A family code has 12 letters and numbers.",
      pinMissing: "Type your PIN. It is 6 numbers.",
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
      emailMissing: "Type your email.",
      emailShape: "That does not look like an email. Please check it.",
      passwordMissing: "Type your password.",
      // 15 and 128 are PASSWORD_MIN_LENGTH and PASSWORD_MAX_LENGTH in packages/shared/src/owner.ts.
      passwordShort: "A password needs at least 15 letters. Try a short phrase of 3 or 4 words.",
      passwordLong: "A password can have at most 128 letters.",
      passwordMismatch: "The two passwords are not the same.",
      weakPassword: "That password is too easy to guess. Please pick another one.",
      emailTaken: "That email already has a sign-in. Please sign in instead.",
      ownerSignInFailed: "That email and password do not match. Please check them and try again.",
      wrongPassword: "That password is not right. Please try again.",
      wrongCurrentPassword: "Your current password is not right. Please try again.",
      signInAgain: "To delete, please sign in again first. Then come back here.",
      forbidden: "Only the person who manages this family can do that.",
      invalidLink: "This link does not work. It may be old or already used.",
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
    intro: "Put TeleTummy on your home screen. Then it opens with one tap, like an app.",
    offline:
      "Open the app once with a signal. After that, lessons and When to call open with no signal too.",
    // Opened from the home screen already (or as an app on a computer).
    alreadyAdded: "You opened TeleTummy from your home screen. You are all set.",
    // A person must check these steps on a real iPhone, a real Android phone and a computer
    // whenever the browsers change their menus. They name the buttons, not where they are, on
    // purpose. Each step is a short "do this", then an optional short "how to spot it".
    tabsLabel: "Your device",
    tabs: { iphone: "iPhone", android: "Android", computer: "Computer" },
    iphoneLead: "Use Safari on your iPhone or iPad.",
    // Inside another app (a text, mail or social app) the Share menu has no Add to Home Screen.
    iphoneInApp:
      "Came from a text or another app? First open this page in Safari, from that app's menu.",
    iphoneSteps: [
      {
        icon: "share",
        do: "Tap the Share button.",
        hint: "It is a square with an arrow pointing up. No Share button? Tap the three dots first.",
      },
      {
        icon: "addSquare",
        do: "Tap Add to Home Screen.",
        hint: "You may need to scroll down to find it.",
      },
      { key: "Add", do: "Tap Add.", hint: "" },
    ],
    iphoneDone: "Look for TeleTummy on your home screen. Tap it to open the app.",
    androidLead: "Use Chrome on your phone.",
    androidSteps: [
      { icon: "menu", do: "Tap the menu button.", hint: "It looks like three dots." },
      { icon: "phone", do: "Tap Add to Home screen or Install app.", hint: "" },
      { key: "Install", do: "Tap Install.", hint: "If you see Add instead, tap Add." },
    ],
    androidDone: "Look for TeleTummy on your home screen. Tap it to open the app.",
    computerLead: "Use Chrome or Edge.",
    computerSteps: [
      {
        icon: "install",
        do: "Click the Install button in the address bar.",
        hint: "It looks like a screen with an arrow. Not there? Open the browser menu and look for Install.",
      },
      { key: "Install", do: "Click Install.", hint: "" },
    ],
    computerDone: "TeleTummy opens in its own window. You can find it with your other apps.",
    computerMac: "On a Mac with Safari: choose File, then Add to Dock.",
    // Only where the browser offers to install (Chrome on Android, for example).
    canInstall: "This phone can add the app for you.",
    installButton: "Install the app",
    // The card on Home (install/InstallPrompt.tsx), after the person finishes a lesson or times
    // a tummy time during this visit.
    prompt: {
      title: "Add TeleTummy to your home screen",
      body: "Then it opens with one tap, like any app.",
      // On a computer (Chrome or Edge), where there is no home screen.
      computerTitle: "Add the app to your computer",
      computerBody: "Then it opens in its own window, like any app.",
      // Said once by a screen reader when the card appears, before the card's title. The card
      // itself is not read out.
      announce: "Tip at the bottom of the screen:",
      install: "Install",
      notNow: "Not now",
      iphoneBody: "Add it from Safari in a few taps:",
      iphoneSteps: [
        "Tap Share. It may be under the three dots.",
        "Tap Add to Home Screen.",
        "Tap Add.",
      ],
      // Another app's built-in browser on an iPhone: it cannot add to the home screen.
      inAppBody: "To add it to your home screen, open this page in Safari first:",
      inAppSteps: [
        "Tap this app's menu. It may be three dots.",
        "Tap Open in Safari, or Open in browser.",
      ],
      allSteps: "See all the steps",
      laterTitle: "No problem",
      laterBody: "You can add TeleTummy any time. The steps show you how.",
      howTo: "How to add it",
      close: "Close",
    },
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
    errorTitle: "Something went wrong.",
    errorBody: "Please try again.",
    tryAgain: "Try again",
    // The whole app failed to draw a screen (components/ErrorBoundary.tsx).
    crashBody: "Please reload the app. Times you already saved are kept.",
    reload: "Reload",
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
    // The chart's heading when it shows an earlier week (Previous week on the Log screen).
    titleEarlier: "An earlier week",
    // With two or more babies the chart shows one baby's week. {baby} is an icon word.
    titleFor: "{baby}'s week",
    titleEarlierFor: "{baby}: an earlier week",
    // The days the chart covers. {start} and {end} are days such as "December 8".
    range: "{start} to {end}",
    // {sessions} is a count such as "9 sessions", {time} a length such as "25 minutes". The
    // heading above already says which week, so this line does not repeat it. Sessions come
    // first, in the same words as each day's total on the Log list.
    total: "{sessions}, {time} in all",
    // Over a day's bar, for a day with tummy time that came to less than a minute. "0" over a
    // filled bar read as nothing; screen readers hear the real length from the bar's words.
    underOne: "<1",
    // The same, for an earlier week. Kept as its own key in case a language needs other words.
    totalEarlier: "{sessions}, {time} in all",
    previous: "Previous week",
    next: "Next week",
    // Said by screen readers after Previous week or Next week. {range} is the days, {total} the
    // total line.
    shown: "{range}. {total}",
    // Under each bar: how many tummy times that day. {n} is a number of 1 or more.
    count: "{n}×",
    // Under the chart, so the two numbers by each bar are clear. Screen readers get each day
    // in words instead.
    key: "The top number is minutes. The bottom number is sessions.",
    // Screen reader text for one bar. {day} is a weekday, {time} a length, {sessions} a count.
    bar: "{day}: {time}, {sessions}",
    // Screen reader text for a day with nothing logged. {day} is a weekday.
    barNone: "{day}: no tummy time",
  },
  // The plain-language privacy notice (Block 17, step 5). Every line must match docs/data-map.md;
  // apps/web/src/privacy/privacy-coverage.ts lists which line covers which stored table. It is a
  // draft until the study team approves it.
  privacy: {
    title: "Your privacy",
    link: "Your privacy",
    draft: "Draft. The study team has not approved this page yet.",
    intro: "This page says what TeleTummy keeps, where it keeps it, and who can see it.",
    savedTitle: "What we save with your family",
    saved: {
      log: "Each tummy time: when it started, how long it lasted, which baby it was for, and who logged it.",
      babies: "An icon and a color for each baby, so you can tell their times apart.",
      people:
        "The first name or nickname of each person in your family. Also who they are to the baby, and if they did the short start.",
      code: "Your family code and PIN, locked. No one can read the PIN back. Only someone who signs in with an email, Google or Microsoft can see the code again.",
      email:
        "If you sign in with an email: a scrambled copy of the email and your password. We cannot read either one back.",
      reset:
        "If you ask for a new password: a scrambled copy of the link we send, which only works once.",
      provider:
        "If you sign in with Google or Microsoft: a scrambled copy of the number they use for you. Not your email, name or picture.",
      phones: "Which phones are signed in, and who is using each one.",
      security:
        "A record of sign-ins and account changes, to spot break-ins. It has no names in it.",
    },
    phoneTitle: "What stays on this phone",
    phone: {
      answers:
        'Your "Getting started" answers for each baby, like an age range ("2 to 4 months"), the week you answered, and the topics you picked. Never a birth date.',
      progress: "Which lessons you finished, and what you said about each activity.",
      copy: "A copy of your tummy time log and your babies' icons and colors, so the app works with no signal. It does not hold names.",
      picked: "Which baby you picked last on this phone.",
      signedIn: "A small file that keeps you signed in.",
    },
    neverTitle: "What we never keep",
    never: {
      names:
        "Your baby's name. We ask each person only for a first name or nickname, not a full name.",
      dates: "Birth dates or due dates.",
      contact: "Your email, phone number or home address in a form we can read.",
      notes: "Notes you type.",
      where: "Your exact location, or the number built into your phone.",
      media: "Photos, sound or video of you or your baby.",
    },
    whoTitle: "Who can see it",
    who: {
      family:
        "Everyone in your family sees the tummy time log and who logged each one. They also see each first name, who each person is to the baby, and who signs in with an email, Google or Microsoft.",
      owner:
        'Some families have one person who signs in with an email, Google or Microsoft. Then only that person sees the code and the "Who is logging" page.',
      others: "No one in any other family can see what is yours.",
      server:
        "The people who run the server can see what is saved there. That includes first names, but never contact details.",
    },
    researchTitle: "Research",
    research:
      "TeleTummy has a research part, and it is switched off. Nothing is saved for a study unless a review board approves the study and the app asks you first.",
    removeTitle: "Removing what we keep",
    remove: {
      account:
        "You can delete the family on the Your account screen. If one person signs in with an email, Google or Microsoft, only they can. If not, anyone with the PIN can. This removes the log, the names and that sign-in from the app.",
      backups:
        "We keep backup copies and a security record. The plan is to wipe them after a while.",
      oneEntry:
        "When you delete one tummy time, the server keeps it marked as deleted, so your other phones delete it too. It stays until the family is deleted.",
      oneName: "One person's name cannot be removed on its own yet.",
      baby: "You can stop showing a baby and keep their times, or delete a baby and all their times.",
      signOut:
        "Signing out removes the copy of the log, your answers and your progress from this phone.",
      phone: '"Start over on this phone" on the About screen clears your answers and progress.',
    },
    // Shown only in the demo build, where a pretend server on this phone keeps made-up details.
    demoNote:
      "This is a demo. The rest of this page is about the real app. The demo keeps your PIN, names, email and log in plain form on this phone. It never keeps your password. Please use made-up details.",
    contactTitle: "Questions",
    // GAP: the study team names who families contact about privacy. Until then the line says so.
    contact: "STUDY TEAM TO ADD: who to ask about privacy.",
  },
  about: {
    title: "About this app",
    link: "About this app",
    draftTitle: "Everything here is a draft",
    draftBody:
      "Lessons, drawings, tips and the When to call card are placeholders. A clinician will check every one before families use the app.",
    notAdvice: "This app does not replace advice from your baby's care team.",
    privacyTitle: "What this app keeps",
    privacyBody:
      "No birth dates. For names, we ask only for a first name or nickname. Your tummy time log and the first names or nicknames of the people who log for your baby are saved with your family. Your answers and lesson progress stay on this phone.",
    privacyLink: "Read what we keep and who can see it",
    startOver: "Start over on this phone",
    startOverDone: "Your answers and progress on this phone are cleared.",
    credits: "Built at Old Dominion University.",
    // The commit this copy of the app was built from ({commit}: 7 letters and digits, or "dev"),
    // so anyone can tell which version a phone runs. Never a date (CLAUDE.md).
    version: "Version: {commit}",
    demoTitle: "This is a demo",
    demoBody:
      "It runs on this device only, with made-up sample data. Nothing you type is sent anywhere.",
    demoCode: "Sample family code:",
    demoPin: "Sample PIN:",
    demoReset: "Reset the demo",
    demoResetDone: "The demo is back to the start.",
  },
} as const;
