# Manual pass: real phones and screen readers

A checklist for one person to run TeleTummy on a real iPhone with VoiceOver and a real Android phone with TalkBack. The machine checks (unit tests, axe, browser tests) cannot hear a screen reader or see a notch. This pass can.

Who can run it: Devin, or a nurse or anyone helping test. No coding needed.

## Before you start

- Use the **test site**. Every screen has a small "Draft" badge in the header, next to Sign in. Tap it: its popover says "Test site. Sample data." With the screen reader on, it is read as a button, "About this draft", collapsed or expanded.
- Use **made-up** names and numbers only. Never a real baby's or family's details.
- You need one iPhone and one Android phone. Do the whole list on each.
- Keep this page open on a computer or on paper, not on the phone you are testing.
- Write down anything that is wrong: the screen, what you did, what you heard or saw, and what you expected. A screenshot or a screen recording helps.

### Put the app on the home screen

- **iPhone (Safari):** open the test site, tap the Share button (a square with an arrow), then **Add to Home Screen**, then **Add**.
- **Android (Chrome):** open the test site, tap the menu (three dots), then **Install app** or **Add to Home screen**.
- Open TeleTummy from its home screen icon for every check below, not from the browser.

### Turn the screen reader on and off

**VoiceOver (iPhone)**
- On: Settings, then Accessibility, then VoiceOver, then turn it on. Or say "Hey Siri, turn on VoiceOver."
- Tip: set a shortcut first. Settings, then Accessibility, then Accessibility Shortcut, then VoiceOver. Then three quick presses of the side button turn it on or off.
- Moves: swipe right for the next item, swipe left for the one before. Double-tap anywhere to press the item you are on. Swipe up with two fingers to read the whole screen. Scrub (two fingers in a quick Z) to go back.

**TalkBack (Android)**
- On: Settings, then Accessibility, then TalkBack, then turn it on.
- Tip: turn on the volume key shortcut on the same page. Then holding both volume keys for a few seconds turns it on or off.
- Moves: swipe right for the next item, swipe left for the one before. Double-tap anywhere to press the item you are on. Use the phone's Back gesture or button to go back.

When an item is pressed, the screen reader should say something useful. Silence, or a word like "button" with no name, is a problem.

## On every screen

Check these each time a new screen opens:

- [ ] The screen reader says the screen's title first (for example "Log, heading level 1").
- [ ] Swiping right from the top goes: the header (TeleTummy, Sign in or Account), then the screen, then the bar at the bottom (Home, Lessons, Log, When to call).
- [ ] Every button and link has a name you understand.
- [ ] Nothing is cut off, and nothing sits under the notch, the camera hole, the status bar or the bar at the very bottom of the phone.
- [ ] The bottom bar's buttons are easy to tap with a thumb.
- [ ] **iPhone:** every list says it is a list, with how many items, when you reach it ("list, 4 items"), and each item says its place ("2 of 4"). Lists to check: the lesson rows, lesson steps, the Add to Home Screen steps, Baby crying ideas, Log entries and the week chart, the links at the bottom of Home, and the bottom bar. If one is read as plain lines, note which.

## Screen by screen

### Sign in with a family code

Open it from Welcome ("Got a family code?").

- [ ] The Family code field says its name and its hint ("12 letters and numbers...").
- [ ] On the keyboard, the Enter key says **Next** (or shows an arrow). Pressing it moves to the PIN field. It does not send the form.
- [ ] The PIN field opens the number pad. Its Enter key says **Go**.
- [ ] Show PIN says whether it is on or off when pressed.
- [ ] Press Sign in with both fields empty. You hear the problems read out, and the screen reader moves to the first field with a problem.

### Your family code (after Start without an email)

- [ ] The screen reader reads the code one letter or number at a time when you reach the line that spells it out.
- [ ] "I saved my code" is easy to find and press.

### Home

- [ ] You hear "TeleTummy" (heading level 1), then Start tummy time and Baby crying? Try this. Nothing about "the server" is read out.
- [ ] With a plan set up, the "Corrected age" line comes between "TeleTummy" and Start tummy time. Nothing else does.
- [ ] Turn on airplane mode. You hear "You are offline" read out on its own, without moving. Turn airplane mode off again.

### Lessons (the lesson map)

- [ ] Each lesson says its title and whether it is done, open or locked.
- [ ] A locked lesson says what it opens after.
- [ ] If there is a progress line, it is read in words ("2 of 6 lessons done").

### A guided lesson

- [ ] Each step says "Step 1 of 5" (or similar) and its title.
- [ ] Next and Back move one step, and the screen reader starts at the new step's title.
- [ ] On a quick check, picking an answer reads out whether it was right, without you moving.
- [ ] If the lesson has a video: it plays inside the lesson on the iPhone (it does not jump to full screen by itself), captions can be turned on, and the transcript opens.

### Start tummy time

- [ ] The Start button is large and says "Start".
- [ ] After Start you hear "The timer is running." once. The time is not read out every second.
- [ ] Swipe to the time: it is read in words ("1 minute 20 seconds").
- [ ] Leave the phone alone for longer than its auto-lock setting. **The screen stays on while the timer runs.** (Some phones may not keep it on in low power mode. That is fine.)
- [ ] Press Stop and save. You hear what was saved, once. After that, the phone may lock on its own again.

### Add a time

- [ ] Day and Start time open the phone's own date and time pickers.
- [ ] Minutes opens the number pad. Its Enter key says **Done**.
- [ ] Press Save with Minutes empty: the problem is read out and the screen reader moves to Minutes.

### Log

- [ ] Each entry says its time and length ("9:30 AM, 5 minutes").
- [ ] Each Delete button says which time it deletes.
- [ ] After Delete, you land on Undo and hear "Deleted ...". Undo puts it back and reads that out.
- [ ] The week chart's days and numbers are read in words.
- [ ] Each bar shows its sessions under the day ("2×"), and nothing overlaps at 200% text on the smallest phone.
- [ ] Previous week reads out the new week's days and total, and you stay on the button. On this week, Next week says it is dimmed (or unavailable) and does nothing.
- [ ] Open a time, tap Change this time: the fields are filled in. Change the minutes and Save: you are back on the time, you hear "Saved your change.", and Logged by still names the person who logged it.

### When to call

- [ ] It opens in one tap from the bottom bar on every screen.
- [ ] The emergency line is read first, then the rest.
- [ ] Back goes to the screen you came from in one press.

### Account screens

Your account, Share with a caregiver, Change your password, Add your own sign-in, Forgot your password, Choose a new password.

- [ ] Each field says its name and hint.
- [ ] On forms with more than one field, every field but the last has an Enter key that says **Next** and moves to the next field.
- [ ] The last field's Enter key says **Go**, **Done** or **Send**, and pressing it sends the form.
- [ ] Problems are read out and the screen reader moves to the first one.

### Who is using this phone?

- [ ] The question is read as the title.
- [ ] Each name and each "Who are you to the baby?" choice says whether it is picked.
- [ ] Press Continue with nothing picked. The problem is read out, and the screen reader moves to it.
- [ ] The name field's Enter key: pressing it should not leave you stuck or lose what you typed.

## The skip link (with a keyboard, if you have one)

Pair a Bluetooth keyboard if you have one. If not, skip this part.

- [ ] Press Tab once on any screen. "Skip to main content" shows at the top left, clear of the notch.
- [ ] Press Enter. Focus moves to the screen. Then press the phone's Back once: it leaves the screen (it does not take two Back presses).

## Notch and edges

- [ ] **iPhone with a notch or Dynamic Island:** open the app from the home screen. The header and the test-site strip are fully below the status bar.
- [ ] Turn the phone on its side. Nothing hides behind the notch on the left or right. The bottom bar is still easy to reach.
- [ ] The bottom bar's buttons sit above the home bar line at the bottom of the screen, and the bar's color goes all the way down behind it.
- [ ] **Android:** the same checks with the camera hole and the gesture bar.

## Night launch

- [ ] Turn on Dark mode on the phone (iPhone: Settings, then Display & Brightness, then Dark. Android: Settings, then Display, then Dark theme).
- [ ] Close TeleTummy fully (swipe it away), then open it from the home screen in a dark room.
- [ ] It should not flash bright white before the dark screen shows. A short plain dark screen is fine.
- [ ] Turn Dark mode off and check the day colors come back.

## Keyboard on screen

- [ ] On every form, the field you are typing in stays in sight above the keyboard.
- [ ] Nothing important hides behind the keyboard, and you can scroll to the button that sends the form.

## When you are done

Send your notes to Devin: phone model, which screen reader, and each problem as screen, what you did, what happened, what you expected.

Selection and arrangement by Devin Ferrell, produced with AI assistance. © 2026 Devin Ferrell.
