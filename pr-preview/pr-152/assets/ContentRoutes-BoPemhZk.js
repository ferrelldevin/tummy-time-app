const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["./LogRoutes-Bb3fYDHz.js","./index-DQ0KQzDy.js","./index-DB6i_FLE.css","./useAnswersHousekeeping-Kb_Ht542.js","./start-for-DBZFHOfk.js","./Dialog-CNyOlKIZ.js"])))=>i.map(i=>d[i]);
import{An as e,Bn as t,D as n,Et as r,Fn as i,G as a,Ln as o,Mn as s,Nn as c,On as l,Ot as u,Pn as d,Q as f,Rn as p,Rt as m,St as h,Tt as g,X as _,Z as v,Zt as y,_t as b,a as x,bt as S,c as ee,et as te,ht as ne,i as re,it as ie,jn as ae,kn as oe,n as se,o as ce,r as le,rt as C,s as ue,ut as de,vt as fe,xt as pe,zt as w}from"./index-DQ0KQzDy.js";import{t as me}from"./pathways-CxFwxhKT.js";import{t as he}from"./Dialog-CNyOlKIZ.js";import{t as T}from"./recorder-rqyQeUxX.js";var E=t(p(),1),D=m();function ge(e){return e===`test`}function _e(e){return e.some(e=>e.status===`placeholder`)}var ve=`a[href], button, input, select, textarea, summary, label, [contenteditable=""], [contenteditable="true"], [tabindex]:not([tabindex="-1"])`;function ye(e){let t=()=>{document.removeEventListener(`click`,r,!0),document.removeEventListener(`pointercancel`,i,!0),document.removeEventListener(`pointerdown`,t,!0),document.removeEventListener(`keydown`,t,!0)},n=()=>e.current?.focus({preventScroll:!0});function r(e){t(),(e.target instanceof Element?e.target:null)?.closest(ve)||n()}function i(){t(),n()}document.addEventListener(`click`,r,!0),document.addEventListener(`pointercancel`,i,!0),document.addEventListener(`pointerdown`,t,!0),document.addEventListener(`keydown`,t,!0)}function be({testSite:e=ge(`test`),draft:t}){let[r,a]=(0,E.useState)(!1),o=(0,E.useRef)(null),s=(0,E.useRef)(null),c=(0,E.useRef)(null),l=(0,E.useId)(),{key:u}=i(),d=(0,E.useRef)(u);if((0,E.useEffect)(()=>{u!==d.current&&(d.current=u,a(!1))},[u]),(0,E.useEffect)(()=>{if(!r)return;c.current?.focus();let e=e=>{a(!1),e&&s.current?.focus()},t=t=>{t.key===`Escape`&&(t.preventDefault(),e(!0))},n=t=>{if(o.current?.contains(t.target))return;let n=c.current?.contains(document.activeElement)??!1;e(!1),n&&ye(s)},i=t=>{o.current?.contains(t.target)||e(!1)};return document.addEventListener(`keydown`,t),document.addEventListener(`pointerdown`,n),document.addEventListener(`focusin`,i),()=>{document.removeEventListener(`keydown`,t),document.removeEventListener(`pointerdown`,n),document.removeEventListener(`focusin`,i)}},[r]),!e&&!t)return null;let f=w.draftBadge,p=t?f.label:f.testLabel;return(0,D.jsxs)(`div`,{className:`draft-badge-wrap`,ref:o,children:[(0,D.jsxs)(`button`,{ref:s,type:`button`,className:`draft-badge`,"aria-label":p,"aria-expanded":r,"aria-haspopup":`dialog`,"aria-controls":r?l:void 0,onClick:()=>{r&&s.current?.focus(),a(!r)},children:[(0,D.jsx)(C,{name:`info`,size:20}),(0,D.jsx)(`span`,{className:`draft-badge__word`,children:t?f.word:f.testWord})]}),r?(0,D.jsxs)(`div`,{ref:c,id:l,className:`draft-popover`,role:`dialog`,"aria-label":p,tabIndex:-1,children:[(0,D.jsx)(`button`,{type:`button`,className:`draft-popover__close`,"aria-label":f.close,onClick:()=>{a(!1),s.current?.focus()},children:(0,D.jsx)(C,{name:`close`,size:20})}),(0,D.jsxs)(`div`,{className:`draft-popover__text`,children:[e?(0,D.jsx)(`p`,{children:w.testSiteBanner}):null,t?(0,D.jsx)(`p`,{children:w.draftLabel}):null]}),(0,D.jsxs)(`ul`,{className:`draft-popover__links`,role:`list`,children:[(0,D.jsx)(`li`,{children:(0,D.jsx)(n,{to:`/about`,children:w.about.link})}),(0,D.jsx)(`li`,{children:(0,D.jsx)(n,{to:`/add-to-home-screen`,children:w.home.addToHomeScreen})})]})]}):null]})}var xe=`---
id: born-early-positioning
version: 1
title: Positions for Babies Born Early
goal: Ways to support a baby born early during tummy time.
status: placeholder
order: 18
code: 3d
planned: true
illustration: lap
pathways:
  - born-early
opensAfter:
  - different-starting-points
  - comfort-and-movement
---
`,Se=`---
id: comfort-and-movement
version: 1
title: Comfort and Movement on the Tummy
goal: Help your baby get comfortable and move during tummy time.
status: placeholder
order: 17
code: 3c
planned: true
illustration: chest
pathways:
  - core
opensAfter:
  - positions-to-try
---
`,Ce=`---
id: corrected-age
version: 4
title: Using Corrected Age for Preterm Infants
goal: Understand corrected age and why it matters for a baby born early.
status: placeholder
order: 9
code: 2b
minutes: 2
illustration: path
pathways:
  - born-early
opensAfter:
  - different-starting-points
screens:
  - type: intro
    picture: path
  - type: learn
    text: |-
      Baby awake, always watched, on a firm, flat surface.

      Babies born early often reach skills later than babies born on time. That is expected.
  - type: learn
    text: |-
      Corrected age helps you compare your baby to what is usual for their due date, not their birthday.

      When this app shows your baby's corrected age, it is a rough range from your answers. It is not a medical measure.
  - type: learn
    text: Talk to your baby's care team about what to expect for your baby.
  - type: steps
    steps:
      - text: Corrected age is your baby's age minus how many weeks early they were born.
      - text: "Example: a baby who is 12 weeks old and was born 8 weeks early has a corrected age of 4 weeks."
  - type: steps
    steps:
      - text: Use corrected age when you think about what your baby can do.
      - text: Your baby's care team can tell you their corrected age for sure.
  - type: check
    question: A baby is 10 weeks old and was born 6 weeks early. What is the corrected age?
    choices:
      - text: 4 weeks
        right: true
      - text: 10 weeks
      - text: 16 weeks
    explain: 10 weeks minus 6 weeks early is 4 weeks. That is the corrected age.
  - type: finish
---
`,we=`---
id: cues-ready-to-play
version: 2
title: Recognizing Cues That Your Infant Is Ready to Play
goal: Know the signs that your baby is ready to play on their tummy.
status: placeholder
order: 11
code: 2d
planned: true
illustration: mat
pathways:
  - core
opensAfter:
  - when-and-how-long
---
`,Te=`---
id: cues-to-pause-or-stop
version: 1
title: Recognizing Cues to Pause or Stop
goal: Know the signs that your baby needs a break.
status: placeholder
order: 12
code: 2e
planned: true
illustration: calm
pathways:
  - core
opensAfter:
  - cues-ready-to-play
---
`,Ee=`---
id: different-starting-points
version: 3
title: Why Preterm Infants May Have Different Starting Points
goal: Know that a baby born early may start tummy time in a different place, and that is OK.
status: placeholder
order: 8
code: 2a
minutes: 2
illustration: path
pathways:
  - born-early
opensAfter:
  - why-tummy-time
screens:
  - type: intro
    picture: path
  - type: steps
    steps:
      - text: Every baby starts tummy time in their own place.
      - text: "CARE TEAM: how being born early can change tummy time at the start."
  - type: steps
    steps:
      - text: Compare your baby to your baby, not to other babies. Small changes over time are progress.
      - text: Talk to your baby's care team about what to expect for your baby.
  - type: finish
---
`,De=`---
id: feeling-confident
version: 4
title: When You Do Not Feel Confident Performing Tummy Time With Your Baby
goal: Feel sure that you can do tummy time with your baby.
status: placeholder
order: 25
code: 4d
minutes: 3
illustration: welcome
pathways:
  - core
screens:
  - type: intro
    picture: welcome
    text: Many caregivers feel unsure about tummy time at first. That is normal.
  - type: learn
    heading: It is OK to feel unsure
    text: |-
      Baby awake, always watched, on a firm, flat surface.

      Tummy time is new for you and your baby. Feeling unsure does not mean you are doing it wrong.
  - type: learn
    heading: Start small
    text: You do not have to get it right the first time. A short try still counts. Every minute counts.
  - type: learn
    heading: Go back to the lessons
    text: Each try helps you learn. You can open any lesson again when you want a reminder. The lessons on a safe spot and on crying are good places to start.
  - type: learn
    heading: You are not alone
    text: Talk to your baby's care team. Ask them to show you how. You can ask them to watch you try.
  - type: steps
    steps:
      - text: "CARE TEAM: what to tell a caregiver who is worried about doing tummy time wrong. (Placeholder: the care team fills this in.)"
  - type: remember
    panels:
      - heading: Ask for help
        text: Your baby's care team can show you how.
        picture: calm
    note: Use the "Baby crying?" button on the home screen any time for quick ideas. If you are worried, see When to call.
  - type: check
    question: You feel unsure about tummy time. What can help?
    choices:
      - text: Ask your baby's care team to show you how
        right: true
      - text: Keep your questions to yourself
    explain: Your baby's care team wants to help. Asking questions is part of learning.
  - type: try
    heading: Write down one question
    picture: idea
    text: Think of one thing about tummy time that makes you feel unsure. Write it down. Ask your baby's care team about it.
  - type: finish
    picture: path
    text: You are learning, one try at a time. Every minute counts.
---
`,Oe=`---
id: first-tries
version: 3
title: Short and Often
goal: Start with short tries and build up a little at a time.
status: placeholder
order: 40
minutes: 3
illustration: mat
videoPlanned: A few short tummy time tries, each ending before the baby gets upset.
pathways:
  - starting
steps:
  - text: Start with a very short try. Stop before your baby gets upset.
  - text: Try again another time, when your baby is awake and calm.
  - text: Add a little more time as your baby gets stronger.
  - text: "CARE TEAM: how many minutes, and how often, is right for your baby. (Placeholder: the care team fills this in.)"
checks:
  - question: Your baby is just starting tummy time. What works best?
    choices:
      - text: Short tries, stopping before your baby gets upset
        right: true
      - text: One long try, even if your baby cries
      - text: Wait until your baby can hold their head up
    explain: Short tries are easier for your baby. Small tries add up. Ask the care team how often.
---

Baby awake, always watched, on a firm, flat surface.

The first tries may be very short. That is OK. Your baby is learning something new.

A good time is after a diaper change or after a nap. Ask the care team how soon after a feeding.

Log each try in the app. You will see the minutes add up.

Talk to your baby's care team about how much tummy time is right for your baby.
`,ke=`---
id: fit-it-into-your-day
version: 5
title: Finding Time for Tummy Time in Daily Life
goal: Make tummy time part of things you already do each day.
status: placeholder
order: 23
code: 4b
minutes: 3
illustration: lap
pathways:
  - core
opensAfter:
  - when-and-how-long
screens:
  - type: intro
    picture: lap
    text: Tummy time can fit into things you already do each day.
  - type: learn
    heading: Pair it with daily things
    text: |-
      Baby awake, always watched, on a firm, flat surface.

      Try a little after a diaper change or a bath. Try a little after a nap. Small tries add up.
  - type: learn
    heading: Share the job
    text: Other family members can take turns. Show them what you learned. Whoever is with your baby stays right there.
  - type: learn
    heading: Make it play
    text: Show a toy or a baby-safe mirror. Sing, talk or make faces. Play gives your baby a reason to lift their head.
    videoPlanned: About 30 seconds. Simple play during tummy time, such as a mirror, a toy and singing, with different family members.
  - type: learn
    text: Talk to your baby's care team about what your baby is ready for.
  - type: remember
    panels:
      - heading: Pair it
        text: After a diaper change, a bath or a nap.
        picture: mat
  - type: remember
    panels:
      - heading: Share it
        text: Family can take turns. Everyone stays right there.
        picture: chest
    note: Log each try in the app. You will see the minutes add up.
  - type: try
    heading: Plan two tries
    picture: mat
    text: Pick two times in your day for tummy time, like after a diaper change. Try them tomorrow. Log each one.
    careTeam: How much tummy time a day to aim for as your baby grows.
  - type: finish
    picture: path
    text: You have a plan. Every minute counts.
---
`,Ae=`---
id: head-turns
version: 2
title: If Your Baby's Head Always Turns One Way
goal: Know when to ask the care team about head turning or a flat spot.
status: placeholder
order: 60
minutes: 2
illustration: idea
pathways:
  - head-turn
steps:
  - text: Notice if your baby always looks to the same side.
  - text: Notice if one part of the head looks flat.
  - text: Write down what you see, so you can tell the care team.
  - text: "CARE TEAM: what to try at home, if anything. (Placeholder: the care team fills this in.)"
checks:
  - question: You notice your baby always turns their head to one side. What should you do?
    choices:
      - text: Tell your baby's care team
        right: true
      - text: Wait and hope it goes away
    explain: Your baby's care team can check it and tell you what may help.
---

Baby awake, always watched, on a firm, flat surface.

Some babies always turn their head the same way. Some get a flat spot on the head. Tummy time is one of the things that may help.

This app does not check for these. Your baby's care team can.

Talk to your baby's care team about what you notice.
`,je=`---
id: keep-it-going
version: 4
title: Make It Playtime
goal: Find simple ways to keep tummy time fun.
status: placeholder
order: 70
minutes: 2
illustration: idea
videoPlanned: Simple play ideas during tummy time, such as a mirror, a toy and singing.
pathways:
  - going-well
steps:
  - text: Get down at your baby's eye level.
  - text: Show a toy or a baby-safe mirror.
  - text: Sing, talk, or make faces.
  - text: Other family members can take turns.
checks:
  - question: What is one way to help your baby lift their head?
    choices:
      - text: Get down at eye level and talk to them
        right: true
      - text: Stand across the room
    explain: Babies love faces and voices. Being close gives them a reason to look up.
---

Baby awake, always watched, on a firm, flat surface.

Tummy time can be play time. Small games help your baby stay longer, a little at a time.

Talk to your baby's care team about what your baby is ready for.
`,Me=`---
id: on-your-chest
version: 3
title: Tummy Time on Your Chest
goal: Try an easy way to start, with your baby lying on you.
status: placeholder
order: 50
minutes: 2
illustration: chest
videoPlanned: A caregiver, wide awake, with the baby on their chest, talking face to face. The care team chooses the safe position to film.
pathways:
  - starting
steps:
  - text: 'CARE TEAM: the safety line for chest time, and where to sit. The usual line says "on a firm, flat surface", which does not fit a baby on a parent''s chest. (Placeholder: the care team fills this in.)'
  - text: Sit back in a safe, steady spot. Stay awake.
  - text: Lay your baby on your chest, tummy down.
  - text: Talk, sing or smile so your baby lifts their head to see you.
  - text: Keep one hand on your baby's back.
checks:
  - question: Does tummy time on your chest count?
    choices:
      - text: Yes, as long as your baby is awake and you are watching
        right: true
      - text: No, it only counts on the floor
    explain: Chest time can be a gentle start. You stay awake and keep a hand on your baby.
---

Baby awake, always watched.

Many babies like being close to you. Your face and voice give them a reason to lift their head.

This can be a good first step before the floor.

Talk to your baby's care team if your baby has tubes, wires or oxygen, before you try this.
`,Ne=`---
id: physically-difficult
version: 1
title: When Tummy Time Feels Physically Difficult for Your Baby
goal: What to try when tummy time is hard on your baby's body.
status: placeholder
order: 24
code: 4c
planned: true
illustration: idea
pathways:
  - core
opensAfter:
  - cues-to-pause-or-stop
  - comfort-and-movement
---
`,Pe=`---
id: positions-to-try
version: 5
title: Different Ways to Do Tummy Time
goal: Try tummy time on the floor and on your chest, and ask about your lap.
status: placeholder
order: 16
code: 3b
minutes: 4
illustration: chest
pathways:
  - core
opensAfter:
  - cues-ready-to-play
  - cues-to-pause-or-stop
  - safe-setup
screens:
  - type: intro
    picture: mat
    text: There is more than one way to do tummy time. Let's look at a few.
  - type: learn
    heading: On the floor
    text: |-
      Baby awake, always watched.

      Lay your baby on their tummy on a firm, flat surface, like a mat on the floor. Get down at your baby's eye level. Your face gives your baby a reason to look up.
    videoPlanned: About 20 seconds. A caregiver lies on the floor, face to face with a baby on a play mat.
  - type: learn
    heading: On your chest
    text: Lean back and lay your baby on your chest, tummy to tummy. Keep your hands on your baby. If you start to feel sleepy, lay your baby on their back in their sleep space.
    videoPlanned: About 20 seconds. A wide-awake caregiver leans back with the baby on their chest. The care team chooses the safe position to film.
  - type: learn
    heading: Across your lap
    text: Some families do tummy time with the baby lying across their lap. Ask your baby's care team if this fits your baby, and how to hold your baby.
    videoPlanned: About 20 seconds. A seated caregiver with a baby lying tummy down across their lap.
  - type: sort
    question: Is it tummy time?
    groups:
      - Tummy time
      - Not tummy time
    items:
      - picture: mat
        alt: A baby lies awake on their tummy on a play mat. A grown-up lies close by, watching.
        answer: Tummy time
        explain: Awake, on the tummy, and you are right there.
      - picture: chest
        alt: A grown-up leans back with a baby on their chest, tummy to tummy. Both are awake.
        answer: Tummy time
        explain: Tummy to tummy on your chest counts, while you are both awake.
      - picture: chest-asleep
        alt: A baby and a grown-up have both fallen asleep, the baby on the grown-up's chest.
        answer: Not tummy time
        explain: When either of you gets sleepy, lay your baby on their back in their sleep space.
  - type: remember
    panels:
      - heading: Many ways
        text: Floor or chest, and lap if the care team says so. Pick what works for you and your baby.
        picture: lap
    note: Whatever the spot, your baby is awake and you are watching.
  - type: try
    heading: Try a new spot
    picture: mat
    text: Pick a position you have not tried yet, the floor or your chest. Try it when your baby is awake and alert, and stay right there.
    careTeam: Which positions fit your baby, and how to hold your baby safely in each one.
  - type: finish
    picture: chest
    text: Now you have more ways to try. Mix them up and see what your baby likes.
---
`,Fe=`---
id: safe-setup
version: 4
title: Choosing a Safe Tummy-Time Environment
goal: Get a safe place ready before you start.
status: placeholder
order: 15
code: 3a
minutes: 2
illustration: mat
pathways:
  - core
opensAfter:
  - what-counts-as-tummy-time
screens:
  - type: intro
    picture: mat
  - type: learn
    text: |-
      Baby awake, always watched, on a firm, flat surface.

      A good spot makes tummy time safer and easier for both of you. The floor is often the best place.
    videoPlanned: A caregiver laying a blanket on the floor and placing the baby on it, step by step.
  - type: learn
    text: |-
      Never leave your baby alone on their tummy, not even for a moment. If you need to step away, take your baby with you.

      Talk to your baby's care team if you are not sure where to do tummy time at home.
  - type: steps
    steps:
      - text: Pick a firm, flat place, like a blanket on the floor.
      - text: Clear away pillows, soft toys and loose things.
      - text: Stay close enough to touch your baby the whole time.
  - type: steps
    steps:
      - text: If you get sleepy, stop. Put your baby on their back in their own sleep space.
  - type: check
    question: Which spot is best for tummy time?
    choices:
      - text: A blanket on the floor
        right: true
      - text: A soft pillow on the couch
      - text: The middle of a big bed
    explain: A firm, flat surface is safest. Soft things like pillows are not safe for tummy time.
  - type: check
    question: You start to feel sleepy during tummy time. What should you do?
    choices:
      - text: Stop, and put your baby on their back in their own sleep space
        right: true
      - text: Close your eyes for a minute
      - text: Keep going but turn on the TV
    explain: Tummy time needs you awake and watching. It is fine to stop and try again later.
  - type: finish
---
`,Ie=`---
id: small-wins
version: 3
title: Celebrating Small Wins and Setting the Next Step
goal: Celebrate what went well and pick one next step.
status: placeholder
order: 30
code: 5b
minutes: 3
illustration: path
pathways:
  - core
opensAfter:
  - what-progress-looks-like
screens:
  - type: intro
    picture: path
    text: Look back at what went well. Then pick one small next step.
  - type: learn
    heading: Notice what went well
    text: |-
      Baby awake, always watched, on a firm, flat surface.

      Think about your last tummy time. What went well for you?
  - type: learn
    heading: Your effort counts
    text: You showed up and you tried. A short try still counts. Every minute counts.
  - type: learn
    heading: Pick one next step
    text: Choose one small thing to try next. Keep it simple. Try a little after a diaper change or a bath.
  - type: learn
    heading: Share the good news
    text: Tell your family what went well. Other family members can take turns. Whoever is with your baby stays right there.
  - type: learn
    text: Talk to your baby's care team about what your baby is ready for.
  - type: steps
    steps:
      - text: "CARE TEAM: what a caregiver can notice and celebrate as their baby grows with tummy time. (Placeholder: the care team fills this in.)"
  - type: remember
    panels:
      - heading: Celebrate the try
        text: A short try still counts.
        picture: calm
    note: Log each try in the app. You will see the minutes add up.
  - type: check
    question: Your baby had a short tummy time. What can you celebrate?
    choices:
      - text: You tried, and a short try still counts
        right: true
      - text: Nothing, because it was too short
    explain: A short try still counts. Every minute counts.
  - type: try
    heading: One win, one next step
    picture: idea
    text: Think of one thing that went well. Then pick one small thing to try next. Write them both down on paper.
  - type: finish
    picture: welcome
    text: You are learning, one try at a time. Every minute counts.
---
`,Le=`---
id: spit-up
version: 3
title: If Your Baby Spits Up a Lot
goal: Plan tummy time around feedings.
status: placeholder
order: 65
minutes: 2
illustration: mat
pathways:
  - spit-up
steps:
  - text: Try tummy time when your baby is not just full from a feeding.
  - text: Keep a cloth nearby.
  - text: "CARE TEAM: how long to wait after a feeding. (Placeholder: the care team fills this in.)"
checks:
  - question: Your baby spits up a lot. When might tummy time go better?
    choices:
      - text: Not right after a feeding
        right: true
      - text: Right after a big feeding
    explain: A full tummy can make spit up more likely. Ask the care team how long to wait.
---

Baby awake, always watched, on a firm, flat surface.

Spit up is common in babies. Picking a good time can help tummy time go more smoothly.

Talk to your baby's care team if you are worried about spit up.
`,Re=`---
id: tubes-and-oxygen
version: 4
title: Tummy Time for Preterm Infants With Medical or Motor Considerations
goal: Know to get a plan from the care team first.
status: placeholder
order: 26
code: 4e
minutes: 2
illustration: tubes
pathways:
  - born-early
  - equipment
opensAfter:
  - born-early-positioning
  - physically-difficult
screens:
  - type: intro
    picture: tubes
  - type: learn
    text: |-
      Baby awake, always watched, on a firm, flat surface.

      Many babies born early come home with oxygen or a feeding tube. Tummy time may still be possible, with a plan from the care team.
  - type: learn
    text: This lesson is a placeholder. The steps here must come from your baby's care team.
  - type: learn
    text: Talk to your baby's care team before you start.
  - type: steps
    steps:
      - text: Ask your baby's care team if tummy time is OK for your baby.
      - text: Ask them to show you how, with your baby's tubes or oxygen.
  - type: steps
    steps:
      - text: "CARE TEAM: steps for tubes and oxygen. (Placeholder: the care team fills this in.)"
  - type: check
    question: Your baby comes home with oxygen. Before tummy time, you should...
    choices:
      - text: Ask the care team to show you how
        right: true
      - text: Figure it out on your own
    explain: The care team knows your baby's equipment and can show you a safe way.
  - type: finish
---
`,ze=`---
id: what-counts-as-tummy-time
version: 8
title: What Is Tummy Time?
goal: Tell tummy time apart from sleep, and try a little with your baby.
status: placeholder
order: 1
code: 1a
minutes: 5
illustration: mat
pathways:
  - core
screens:
  - type: intro
    picture: welcome
    photo:
      src: /media/lessons/what-counts-as-tummy-time/intro-floor.webp
      alt: story-1a-floor
      credit: Sample made with AI for TeleTummy
    text: Tummy time and sleep can look alike. Let's learn how to tell them apart.
  - type: learn
    heading: Awake to play. Back to sleep.
    picture: welcome
    text: |-
      Baby awake, always watched, on a firm, flat surface.

      - Tummy time is play on your baby's tummy while your baby is awake and you are watching.
      - It can be on a firm, flat surface like a mat on the floor, or with your baby on your chest.
      - When your baby gets sleepy, lay your baby on their back in their own safe sleep space.
    videoPlanned: About 30 seconds. Tummy time on the floor, then tummy to tummy on a caregiver's chest, then a sleepy baby laid on their back in a crib.
  - type: sort
    question: Is it tummy time, safe sleep, or neither?
    groups:
      - Tummy time
      - Safe sleep
      - Neither
    items:
      - picture: mat
        alt: A baby lies awake on their tummy on a play mat. A grown-up lies close by, watching.
        answer: Tummy time
        explain: Your baby is awake, on their tummy, and you are right there.
      - picture: crib
        alt: A baby sleeps on their back in a crib with nothing else in it.
        answer: Safe sleep
        explain: Asleep, on their back, in their own sleep space, with nothing loose in it.
      - picture: mat-asleep
        alt: A baby has fallen asleep on their tummy on a play mat.
        answer: Neither
        explain: Your baby fell asleep. Gently lay your baby on their back in their sleep space.
  - type: remember
    panels:
      - heading: Tummy to play
        text: Awake, on the tummy, and watched, on a firm, flat surface.
        picture: mat
      - heading: Back to sleep
        text: On the back, in their own sleep space, with nothing loose in it.
        picture: crib
        photo:
          src: /media/lessons/what-counts-as-tummy-time/remember-crib.webp
          alt: story-1a-crib
          credit: Sample made with AI for TeleTummy
    note: If your baby falls asleep during tummy time, lay your baby on their back in their sleep space.
  - type: try
    heading: Tummy to tummy
    picture: chest
    photo:
      src: /media/lessons/what-counts-as-tummy-time/try-chest.webp
      alt: story-1a-chest
      credit: Sample made with AI for TeleTummy
    text: |-
      - When your baby is awake and alert, lean back and lay your baby on your chest, tummy to tummy.
      - Keep your hands on your baby.
      - Talk or sing so your baby looks up at you.
      - If you start to feel sleepy, lay your baby on their back in their sleep space.
    careTeam: How long to try it at first, and how often.
  - type: finish
    picture: mat
    photo:
      src: /media/lessons/what-counts-as-tummy-time/finish-close.webp
      alt: story-1a-close
      credit: Sample made with AI for TeleTummy
    text: "Now you know what counts as tummy time. Remember: awake, on the tummy, and watched."
---
`,Be=`---
id: what-progress-looks-like
version: 1
title: What Progress Can Look Like
goal: Notice the small ways your baby is growing with tummy time.
status: placeholder
order: 29
code: 5a
planned: true
illustration: path
pathways:
  - core
opensAfter:
  - comfort-and-movement
---
`,Ve=`---
id: when-and-how-long
version: 6
title: Choosing a Good Time for Tummy Time
goal: Find good times for tummy time, and start with short tries.
status: placeholder
order: 10
code: 2c
minutes: 3
illustration: mat
pathways:
  - core
opensAfter:
  - what-counts-as-tummy-time
  - when-to-begin
screens:
  - type: intro
    picture: mat
    text: Every minute of tummy time counts. Let's find good times to try it.
  - type: learn
    heading: Pick a good time
    text: |-
      Baby awake, always watched, on a firm, flat surface.

      Try tummy time when your baby is awake and calm. After a diaper change or a nap can work well. Ask the care team how long to wait after a feeding.
    videoPlanned: About 30 seconds. A caregiver changes a diaper, then lays the awake, calm baby on a mat for a short try.
  - type: learn
    heading: Short and often
    text: Start with short tries. Stop before your baby gets upset. Small tries add up over the day.
  - type: remember
    panels:
      - heading: Awake and calm
        text: Pick a time when your baby is awake and calm, and you can stay right there.
        picture: mat
  - type: remember
    panels:
      - heading: Short and often
        text: Short tries add up. Every minute counts.
        picture: path
    note: Log each try in the app. You will see the minutes add up.
  - type: try
    heading: One short try
    picture: mat
    text: Pick a calm, awake moment today. Lay your baby on their tummy on a firm, flat surface, and stay right there. Stop before your baby gets upset.
    careTeam: How many minutes to start with, and how many times a day.
  - type: finish
    picture: welcome
    text: Nice work. Short tries add up. Every minute counts.
---
`,He=`---
id: when-baby-cries
version: 7
title: When Your Baby Cries or Resists Tummy Time
goal: Know what to try when your baby cries during tummy time.
status: placeholder
order: 22
code: 4a
minutes: 3
illustration: calm
pathways:
  - core
  - crying
opensAfter:
  - cues-to-pause-or-stop
  - comfort-and-movement
screens:
  - type: intro
    picture: calm
    text: Fussing is normal at first. It does not mean you are doing it wrong.
  - type: learn
    heading: Try one thing
    text: |-
      Baby awake, always watched, on a firm, flat surface.

      Get down on the floor, face to face. Talk or sing. Or move your baby to your chest or across your lap.
    videoPlanned: A caregiver calmly trying two ideas when the baby fusses, then picking the baby up and trying again later.
  - type: learn
    heading: It's OK to stop
    text: If your baby keeps crying, pick your baby up. Try again later, when your baby is calm. That still counts.
  - type: learn
    heading: Take care of you
    text: Tummy time is hard work for a small baby. It can be hard for you too. If you feel upset, it is OK to stop and take a breath.
  - type: learn
    text: Talk to your baby's care team if your baby cries a lot during tummy time.
  - type: remember
    panels:
      - heading: Try one thing
        text: Your face close, a song, or a new spot.
        picture: chest
  - type: remember
    panels:
      - heading: Stop and try later
        text: Pick your baby up. A short try still counts.
        picture: calm
    note: Use the "Baby crying?" button on the home screen any time for quick ideas.
  - type: try
    heading: Next time your baby fusses
    picture: calm
    text: Take one slow breath. Then try one idea. If the crying keeps going, pick your baby up and try again later.
    careTeam: When crying during tummy time is a reason to call.
  - type: finish
    picture: welcome
    text: Fussing is normal. You are helping your baby get stronger, one short try at a time.
---
`,Ue=`---
id: when-to-begin
version: 4
title: When Should Tummy Time Begin?
goal: Learn when to begin tummy time with your baby.
status: placeholder
order: 3
code: 1c
minutes: 2
illustration: lap
pathways:
  - core
opensAfter:
  - what-counts-as-tummy-time
screens:
  - type: intro
    picture: mat
  - type: steps
    steps:
      - text: Pick a time when your baby is awake and alert, and you can stay right there.
      - text: "CARE TEAM: when to start tummy time after your baby comes home."
  - type: steps
    steps:
      - text: Use a firm, flat surface, like a blanket on the floor.
      - text: "CARE TEAM: what to do if your baby came home with oxygen, a feeding tube, a monitor or a cast."
  - type: steps
    steps:
      - text: Talk to your baby's care team if you are not sure.
  - type: check
    question: When is a good time for a tummy time try?
    choices:
      - text: When your baby is awake and alert, and you are right there
        right: true
      - text: When your baby is falling asleep
      - text: When you need to step out of the room
    explain: Tummy time is always awake time, with you right there.
  - type: finish
---
`,We=`---
id: why-tummy-time
version: 5
title: Why Tummy Time Matters
goal: Know what tummy time is and how it helps your baby grow.
status: placeholder
order: 2
code: 1b
minutes: 2
illustration: idea
pathways:
  - core
screens:
  - type: intro
    picture: mat
  - type: learn
    text: |-
      Baby awake, always watched, on a firm, flat surface.

      "Back to sleep, tummy to play." Your baby sleeps on their back. When your baby is awake and you are with them, some time on the tummy helps them grow.
    videoPlanned: A short video of a caregiver and baby doing tummy time together on the floor.
  - type: learn
    text: Babies born early may need more time to get used to it. That is normal. Every minute counts.
  - type: learn
    text: Talk to your baby's care team about when your baby can start.
  - type: steps
    steps:
      - text: Tummy time is time your baby spends awake on their tummy while you watch.
      - text: Babies sleep on their back. Tummy time is for when they are awake.
  - type: steps
    steps:
      - text: It helps your baby build strong neck, back and arm muscles.
      - text: It also helps keep a flat spot from forming on the back of the head.
  - type: check
    question: When is tummy time?
    choices:
      - text: When your baby is awake and you are watching
        right: true
      - text: When your baby falls asleep
      - text: Only at night
    explain: Tummy time is always awake time, with you right there. Babies sleep on their back.
  - type: finish
---
`,Ge=Symbol.for(`yaml.alias`),Ke=Symbol.for(`yaml.document`),O=Symbol.for(`yaml.map`),qe=Symbol.for(`yaml.pair`),k=Symbol.for(`yaml.scalar`),Je=Symbol.for(`yaml.seq`),A=Symbol.for(`yaml.node.type`),Ye=e=>!!e&&typeof e==`object`&&e[A]===Ge,Xe=e=>!!e&&typeof e==`object`&&e[A]===Ke,Ze=e=>!!e&&typeof e==`object`&&e[A]===O,j=e=>!!e&&typeof e==`object`&&e[A]===qe,M=e=>!!e&&typeof e==`object`&&e[A]===k,Qe=e=>!!e&&typeof e==`object`&&e[A]===Je;function N(e){if(e&&typeof e==`object`)switch(e[A]){case O:case Je:return!0}return!1}function P(e){if(e&&typeof e==`object`)switch(e[A]){case Ge:case O:case k:case Je:return!0}return!1}var $e=e=>(M(e)||N(e))&&!!e.anchor,et=Symbol(`break visit`),tt=Symbol(`skip children`),nt=Symbol(`remove node`);function rt(e,t){let n=at(t);Xe(e)?it(null,e.contents,n,Object.freeze([e]))===nt&&(e.contents=null):it(null,e,n,Object.freeze([]))}rt.BREAK=et,rt.SKIP=tt,rt.REMOVE=nt;function it(e,t,n,r){let i=ot(e,t,n,r);if(P(i)||j(i))return st(e,r,i),it(e,i,n,r);if(typeof i!=`symbol`){if(N(t)){r=Object.freeze(r.concat(t));for(let e=0;e<t.items.length;++e){let i=it(e,t.items[e],n,r);if(typeof i==`number`)e=i-1;else if(i===et)return et;else i===nt&&(t.items.splice(e,1),--e)}}else if(j(t)){r=Object.freeze(r.concat(t));let e=it(`key`,t.key,n,r);if(e===et)return et;e===nt&&(t.key=null);let i=it(`value`,t.value,n,r);if(i===et)return et;i===nt&&(t.value=null)}}return i}function at(e){return typeof e==`object`&&(e.Collection||e.Node||e.Value)?Object.assign({Alias:e.Node,Map:e.Node,Scalar:e.Node,Seq:e.Node},e.Value&&{Map:e.Value,Scalar:e.Value,Seq:e.Value},e.Collection&&{Map:e.Collection,Seq:e.Collection},e):e}function ot(e,t,n,r){if(typeof n==`function`)return n(e,t,r);if(Ze(t))return n.Map?.(e,t,r);if(Qe(t))return n.Seq?.(e,t,r);if(j(t))return n.Pair?.(e,t,r);if(M(t))return n.Scalar?.(e,t,r);if(Ye(t))return n.Alias?.(e,t,r)}function st(e,t,n){let r=t[t.length-1];if(N(r))r.items[e]=n;else if(j(r))e===`key`?r.key=n:r.value=n;else if(Xe(r))r.contents=n;else{let e=Ye(r)?`alias`:`scalar`;throw Error(`Cannot replace node with ${e} parent`)}}var ct={"!":`%21`,",":`%2C`,"[":`%5B`,"]":`%5D`,"{":`%7B`,"}":`%7D`},lt=e=>e.replace(/[!,[\]{}]/g,e=>ct[e]),ut=class e{constructor(t,n){this.docStart=null,this.docEnd=!1,this.yaml=Object.assign({},e.defaultYaml,t),this.tags=Object.assign({},e.defaultTags,n)}clone(){let t=new e(this.yaml,this.tags);return t.docStart=this.docStart,t}atDocument(){let t=new e(this.yaml,this.tags);switch(this.yaml.version){case`1.1`:this.atNextDocument=!0;break;case`1.2`:this.atNextDocument=!1,this.yaml={explicit:e.defaultYaml.explicit,version:`1.2`},this.tags=Object.assign({},e.defaultTags)}return t}add(t,n){this.atNextDocument&&=(this.yaml={explicit:e.defaultYaml.explicit,version:`1.1`},this.tags=Object.assign({},e.defaultTags),!1);let r=t.trim().split(/[ \t]+/),i=r.shift();switch(i){case`%TAG`:{if(r.length!==2&&(n(0,`%TAG directive should contain exactly two parts`),r.length<2))return!1;let[e,t]=r;return this.tags[e]=t,!0}case`%YAML`:{if(this.yaml.explicit=!0,r.length!==1)return n(0,`%YAML directive should contain exactly one part`),!1;let[e]=r;if(e===`1.1`||e===`1.2`)return this.yaml.version=e,!0;{let t=/^\d+\.\d+$/.test(e);return n(6,`Unsupported YAML version ${e}`,t),!1}}default:return n(0,`Unknown directive ${i}`,!0),!1}}tagName(e,t){if(e===`!`)return`!`;if(e[0]!==`!`)return t(`Not a valid tag: ${e}`),null;if(e[1]===`<`){let n=e.slice(2,-1);return n===`!`||n===`!!`?(t(`Verbatim tags aren't resolved, so ${e} is invalid.`),null):(e[e.length-1]!==`>`&&t(`Verbatim tags must end with a >`),n)}let[,n,r]=e.match(/^(.*!)([^!]*)$/s);r||t(`The ${e} tag has no suffix`);let i=this.tags[n];if(i)try{return i+decodeURIComponent(r)}catch(e){return t(String(e)),null}return n===`!`?e:(t(`Could not resolve tag: ${e}`),null)}tagString(e){for(let[t,n]of Object.entries(this.tags))if(e.startsWith(n))return t+lt(e.substring(n.length));return e[0]===`!`?e:`!<${e}>`}toString(e){let t=this.yaml.explicit?[`%YAML ${this.yaml.version||`1.2`}`]:[],n=Object.entries(this.tags),r;if(e&&n.length>0&&P(e.contents)){let t={};rt(e.contents,(e,n)=>{P(n)&&n.tag&&(t[n.tag]=!0)}),r=Object.keys(t)}else r=[];for(let[i,a]of n)i===`!!`&&a===`tag:yaml.org,2002:`||e&&!r.some(e=>e.startsWith(a))||t.push(`%TAG ${i} ${a}`);return t.join(`
`)}};ut.defaultYaml={explicit:!1,version:`1.2`},ut.defaultTags={"!!":`tag:yaml.org,2002:`};function dt(e){if(/[\x00-\x19\s,[\]{}]/.test(e)){let t=`Anchor must not contain whitespace or control characters: ${JSON.stringify(e)}`;throw Error(t)}return!0}function ft(e){let t=new Set;return rt(e,{Value(e,n){n.anchor&&t.add(n.anchor)}}),t}function pt(e,t){for(let n=1;;++n){let r=`${e}${n}`;if(!t.has(r))return r}}function mt(e,t){let n=[],r=new Map,i=null;return{onAnchor:r=>{n.push(r),i??=ft(e);let a=pt(t,i);return i.add(a),a},setAnchors:()=>{for(let e of n){let t=r.get(e);if(typeof t==`object`&&t.anchor&&(M(t.node)||N(t.node)))t.node.anchor=t.anchor;else{let t=Error(`Failed to resolve repeated object (this should not happen)`);throw t.source=e,t}}},sourceObjects:r}}function ht(e,t,n,r){if(r&&typeof r==`object`){if(Array.isArray(r))for(let t=0,n=r.length;t<n;++t){let n=r[t],i=ht(e,r,String(t),n);i===void 0?delete r[t]:i!==n&&(r[t]=i)}else if(r instanceof Map)for(let t of Array.from(r.keys())){let n=r.get(t),i=ht(e,r,t,n);i===void 0?r.delete(t):i!==n&&r.set(t,i)}else if(r instanceof Set)for(let t of Array.from(r)){let n=ht(e,r,t,t);n===void 0?r.delete(t):n!==t&&(r.delete(t),r.add(n))}else for(let[t,n]of Object.entries(r)){let i=ht(e,r,t,n);i===void 0?delete r[t]:i!==n&&(r[t]=i)}}return e.call(t,n,r)}function F(e,t,n){if(Array.isArray(e))return e.map((e,t)=>F(e,String(t),n));if(e&&typeof e.toJSON==`function`){if(!n||!$e(e))return e.toJSON(t,n);let r={aliasCount:0,count:1,res:void 0};n.anchors.set(e,r),n.onCreate=e=>{r.res=e,delete n.onCreate};let i=e.toJSON(t,n);return n.onCreate&&n.onCreate(i),i}return typeof e==`bigint`&&!n?.keep?Number(e):e}var gt=class{constructor(e){Object.defineProperty(this,A,{value:e})}clone(){let e=Object.create(Object.getPrototypeOf(this),Object.getOwnPropertyDescriptors(this));return this.range&&(e.range=this.range.slice()),e}toJS(e,{mapAsMap:t,maxAliasCount:n,onAnchor:r,reviver:i}={}){if(!Xe(e))throw TypeError(`A document argument is required`);let a={anchors:new Map,doc:e,keep:!0,mapAsMap:t===!0,mapKeyWarned:!1,maxAliasCount:typeof n==`number`?n:100},o=F(this,``,a);if(typeof r==`function`)for(let{count:e,res:t}of a.anchors.values())r(t,e);return typeof i==`function`?ht(i,{"":o},``,o):o}},_t=class extends gt{constructor(e){super(Ge),this.source=e,Object.defineProperty(this,"tag",{set(){throw Error(`Alias nodes cannot have tags`)}})}resolve(e,t){if(t?.maxAliasCount===0)throw ReferenceError(`Alias resolution is disabled`);let n;t?.aliasResolveCache?n=t.aliasResolveCache:(n=[],rt(e,{Node:(e,t)=>{(Ye(t)||$e(t))&&n.push(t)}}),t&&(t.aliasResolveCache=n));let r;for(let e of n){if(e===this)break;e.anchor===this.source&&(r=e)}if(r&&t){let{anchors:e,doc:n,maxAliasCount:i}=t,a=e.get(r);if(a||=(F(r,null,t),e.get(r)),a?.res===void 0)throw ReferenceError(`This should not happen: Alias anchor was not resolved?`);if(i>=0&&(a.count+=1,a.aliasCount===0&&(a.aliasCount=vt(n,r,e)),a.count*a.aliasCount>i))throw ReferenceError(`Excessive alias count indicates a resource exhaustion attack`)}return r}toJSON(e,t){if(!t)return{source:this.source};let n=this.resolve(t.doc,t);if(!n){let e=`Unresolved alias (the anchor must be set before the alias): ${this.source}`;throw ReferenceError(e)}return t.anchors.get(n).res}toString(e,t,n){let r=`*${this.source}`;if(e){if(dt(this.source),e.options.verifyAliasOrder&&!e.anchors.has(this.source)){let e=`Unresolved alias (the anchor must be set before the alias): ${this.source}`;throw Error(e)}if(e.implicitKey)return`${r} `}return r}};function vt(e,t,n){if(Ye(t)){let r=t.resolve(e),i=n&&r&&n.get(r);return i?i.count*i.aliasCount:0}if(N(t)){let r=0;for(let i of t.items){let t=vt(e,i,n);t>r&&(r=t)}return r}if(j(t)){let r=vt(e,t.key,n),i=vt(e,t.value,n);return Math.max(r,i)}return 1}var yt=e=>!e||typeof e!=`function`&&typeof e!=`object`,I=class extends gt{constructor(e){super(k),this.value=e}toJSON(e,t){return t?.keep?this.value:F(this.value,e,t)}toString(){return String(this.value)}};I.BLOCK_FOLDED=`BLOCK_FOLDED`,I.BLOCK_LITERAL=`BLOCK_LITERAL`,I.PLAIN=`PLAIN`,I.QUOTE_DOUBLE=`QUOTE_DOUBLE`,I.QUOTE_SINGLE=`QUOTE_SINGLE`;var bt=`tag:yaml.org,2002:`;function xt(e,t,n){if(t){let e=n.filter(e=>e.tag===t),r=e.find(e=>!e.format)??e[0];if(!r)throw Error(`Tag ${t} not found`);return r}return n.find(t=>t.identify?.(e)&&!t.format)}function St(e,t,n){if(Xe(e)&&(e=e.contents),P(e))return e;if(j(e)){let t=n.schema[O].createNode?.(n.schema,null,n);return t.items.push(e),t}(e instanceof String||e instanceof Number||e instanceof Boolean||typeof BigInt<`u`&&e instanceof BigInt)&&(e=e.valueOf());let{aliasDuplicateObjects:r,onAnchor:i,onTagObj:a,schema:o,sourceObjects:s}=n,c;if(r&&e&&typeof e==`object`){if(c=s.get(e),c)return c.anchor??(c.anchor=i(e)),new _t(c.anchor);c={anchor:null,node:null},s.set(e,c)}t?.startsWith(`!!`)&&(t=bt+t.slice(2));let l=xt(e,t,o.tags);if(!l){if(e&&typeof e.toJSON==`function`&&(e=e.toJSON()),!e||typeof e!=`object`){let t=new I(e);return c&&(c.node=t),t}l=e instanceof Map?o[O]:Symbol.iterator in Object(e)?o[Je]:o[O]}a&&(a(l),delete n.onTagObj);let u=l?.createNode?l.createNode(n.schema,e,n):typeof l?.nodeClass?.from==`function`?l.nodeClass.from(n.schema,e,n):new I(e);return t?u.tag=t:l.default||(u.tag=l.tag),c&&(c.node=u),u}function Ct(e,t,n){let r=n;for(let e=t.length-1;e>=0;--e){let n=t[e];if(typeof n==`number`&&Number.isInteger(n)&&n>=0){let e=[];e[n]=r,r=e}else r=new Map([[n,r]])}return St(r,void 0,{aliasDuplicateObjects:!1,keepUndefined:!1,onAnchor:()=>{throw Error(`This should not happen, please report a bug.`)},schema:e,sourceObjects:new Map})}var wt=e=>e==null||typeof e==`object`&&!!e[Symbol.iterator]().next().done,Tt=class extends gt{constructor(e,t){super(e),Object.defineProperty(this,"schema",{value:t,configurable:!0,enumerable:!1,writable:!0})}clone(e){let t=Object.create(Object.getPrototypeOf(this),Object.getOwnPropertyDescriptors(this));return e&&(t.schema=e),t.items=t.items.map(t=>P(t)||j(t)?t.clone(e):t),this.range&&(t.range=this.range.slice()),t}addIn(e,t){if(wt(e))this.add(t);else{let[n,...r]=e,i=this.get(n,!0);if(N(i))i.addIn(r,t);else if(i===void 0&&this.schema)this.set(n,Ct(this.schema,r,t));else throw Error(`Expected YAML collection at ${n}. Remaining path: ${r}`)}}deleteIn(e){let[t,...n]=e;if(n.length===0)return this.delete(t);let r=this.get(t,!0);if(N(r))return r.deleteIn(n);throw Error(`Expected YAML collection at ${t}. Remaining path: ${n}`)}getIn(e,t){let[n,...r]=e,i=this.get(n,!0);return r.length===0?!t&&M(i)?i.value:i:N(i)?i.getIn(r,t):void 0}hasAllNullValues(e){return this.items.every(t=>{if(!j(t))return!1;let n=t.value;return n==null||e&&M(n)&&n.value==null&&!n.commentBefore&&!n.comment&&!n.tag})}hasIn(e){let[t,...n]=e;if(n.length===0)return this.has(t);let r=this.get(t,!0);return N(r)?r.hasIn(n):!1}setIn(e,t){let[n,...r]=e;if(r.length===0)this.set(n,t);else{let e=this.get(n,!0);if(N(e))e.setIn(r,t);else if(e===void 0&&this.schema)this.set(n,Ct(this.schema,r,t));else throw Error(`Expected YAML collection at ${n}. Remaining path: ${r}`)}}},Et=e=>e.replace(/^(?!$)(?: $)?/gm,`#`);function L(e,t){return/^\n+$/.test(e)?e.substring(1):t?e.replace(/^(?! *$)/gm,t):e}var Dt=(e,t,n)=>e.endsWith(`
`)?L(n,t):n.includes(`
`)?`
`+L(n,t):(e.endsWith(` `)?``:` `)+n,Ot=`flow`,kt=`block`,At=`quoted`;function jt(e,t,n=`flow`,{indentAtStart:r,lineWidth:i=80,minContentWidth:a=20,onFold:o,onOverflow:s}={}){if(!i||i<0)return e;i<a&&(a=0);let c=Math.max(1+a,1+i-t.length);if(e.length<=c)return e;let l=[],u={},d=i-t.length;typeof r==`number`&&(r>i-Math.max(2,a)?l.push(0):d=i-r);let f,p,m=!1,h=-1,g=-1,_=-1;n===`block`&&(h=Mt(e,h,t.length),h!==-1&&(d=h+c));for(let r;r=e[h+=1];){if(n===`quoted`&&r===`\\`){switch(g=h,e[h+1]){case`x`:h+=3;break;case`u`:h+=5;break;case`U`:h+=9;break;default:h+=1}_=h}if(r===`
`)n===`block`&&(h=Mt(e,h,t.length)),d=h+t.length+c,f=void 0;else{if(r===` `&&p&&p!==` `&&p!==`
`&&p!==`	`){let t=e[h+1];t&&t!==` `&&t!==`
`&&t!==`	`&&(f=h)}if(h>=d){if(f)l.push(f),d=f+c,f=void 0;else if(n===`quoted`){for(;p===` `||p===`	`;)p=r,r=e[h+=1],m=!0;let t=h>_+1?h-2:g-1;if(u[t])return e;l.push(t),u[t]=!0,d=t+c,f=void 0}else m=!0}}p=r}if(m&&s&&s(),l.length===0)return e;o&&o();let v=e.slice(0,l[0]);for(let r=0;r<l.length;++r){let i=l[r],a=l[r+1]||e.length;i===0?v=`\n${t}${e.slice(0,a)}`:(n===`quoted`&&u[i]&&(v+=`${e[i]}\\`),v+=`\n${t}${e.slice(i+1,a)}`)}return v}function Mt(e,t,n){let r=t,i=t+1,a=e[i];for(;a===` `||a===`	`;)if(t<i+n)a=e[++t];else{do a=e[++t];while(a&&a!==`
`);r=t,i=t+1,a=e[i]}return r}var Nt=(e,t)=>({indentAtStart:t?e.indent.length:e.indentAtStart,lineWidth:e.options.lineWidth,minContentWidth:e.options.minContentWidth}),Pt=e=>/^(%|---|\.\.\.)/m.test(e);function Ft(e,t,n){if(!t||t<0)return!1;let r=t-n,i=e.length;if(i<=r)return!1;for(let t=0,n=0;t<i;++t)if(e[t]===`
`){if(t-n>r)return!0;if(n=t+1,i-n<=r)return!1}return!0}function It(e,t){let n=JSON.stringify(e);if(t.options.doubleQuotedAsJSON)return n;let{implicitKey:r}=t,i=t.options.doubleQuotedMinMultiLineLength,a=t.indent||(Pt(e)?`  `:``),o=``,s=0;for(let e=0,t=n[e];t;t=n[++e])if(t===` `&&n[e+1]===`\\`&&n[e+2]===`n`&&(o+=n.slice(s,e)+`\\ `,e+=1,s=e,t=`\\`),t===`\\`)switch(n[e+1]){case`u`:{o+=n.slice(s,e);let t=n.substr(e+2,4);switch(t){case`0000`:o+=`\\0`;break;case`0007`:o+=`\\a`;break;case`000b`:o+=`\\v`;break;case`001b`:o+=`\\e`;break;case`0085`:o+=`\\N`;break;case`00a0`:o+=`\\_`;break;case`2028`:o+=`\\L`;break;case`2029`:o+=`\\P`;break;default:t.substr(0,2)===`00`?o+=`\\x`+t.substr(2):o+=n.substr(e,6)}e+=5,s=e+1}break;case`n`:if(r||n[e+2]===`"`||n.length<i)e+=1;else{for(o+=n.slice(s,e)+`

`;n[e+2]===`\\`&&n[e+3]===`n`&&n[e+4]!==`"`;)o+=`
`,e+=2;o+=a,n[e+2]===` `&&(o+=`\\`),e+=1,s=e+1}break;default:e+=1}return o=s?o+n.slice(s):n,r?o:jt(o,a,At,Nt(t,!1))}function Lt(e,t){if(t.options.singleQuote===!1||t.implicitKey&&e.includes(`
`)||/[ \t]\n|\n[ \t]/.test(e))return It(e,t);let n=t.indent||(Pt(e)?`  `:``),r=`'`+e.replace(/'/g,`''`).replace(/\n+/g,`$&\n${n}`)+`'`;return t.implicitKey?r:jt(r,n,Ot,Nt(t,!1))}function Rt(e,t){let{singleQuote:n}=t.options,r;if(n===!1)r=It;else{let t=e.includes(`"`),i=e.includes(`'`);r=t&&!i?Lt:i&&!t?It:n?Lt:It}return r(e,t)}var zt;try{zt=RegExp(`(^|(?<!
))
+(?!
|$)`,`g`)}catch{zt=/\n+(?!\n|$)/g}function Bt({comment:e,type:t,value:n},r,i,a){let{blockQuote:o,commentString:s,lineWidth:c}=r.options;if(!o||/\n[\t ]+$/.test(n))return Rt(n,r);let l=r.indent||(r.forceBlockIndent||Pt(n)?`  `:``),u=o===`literal`?!0:o===`folded`||t===I.BLOCK_FOLDED?!1:t===I.BLOCK_LITERAL||!Ft(n,c,l.length);if(!n)return u?`|
`:`>
`;let d,f;for(f=n.length;f>0;--f){let e=n[f-1];if(e!==`
`&&e!==`	`&&e!==` `)break}let p=n.substring(f),m=p.indexOf(`
`);m===-1?d=`-`:n===p||m!==p.length-1?(d=`+`,a&&a()):d=``,p&&=(n=n.slice(0,-p.length),p[p.length-1]===`
`&&(p=p.slice(0,-1)),p.replace(zt,`$&${l}`));let h=!1,g,_=-1;for(g=0;g<n.length;++g){let e=n[g];if(e===` `)h=!0;else if(e===`
`)_=g;else break}let v=n.substring(0,_<g?_+1:g);v&&=(n=n.substring(v.length),v.replace(/\n+/g,`$&${l}`));let y=(h?l?`2`:`1`:``)+d;if(e&&(y+=` `+s(e.replace(/ ?[\r\n]+/g,` `)),i&&i()),!u){let e=n.replace(/\n+/g,`
$&`).replace(/(?:^|\n)([\t ].*)(?:([\n\t ]*)\n(?![\n\t ]))?/g,`$1$2`).replace(/\n+/g,`$&${l}`),i=!1,a=Nt(r,!0);o!==`folded`&&t!==I.BLOCK_FOLDED&&(a.onOverflow=()=>{i=!0});let s=jt(`${v}${e}${p}`,l,kt,a);if(!i)return`>${y}\n${l}${s}`}return n=n.replace(/\n+/g,`$&${l}`),`|${y}\n${l}${v}${n}${p}`}function Vt(e,t,n,r){let{type:i,value:a}=e,{actualString:o,implicitKey:s,indent:c,indentStep:l,inFlow:u}=t;if(s&&a.includes(`
`)||u&&/[[\]{},]/.test(a))return Rt(a,t);if(/^[\n\t ,[\]{}#&*!|>'"%@`]|^[?-]$|^[?-][ \t]|[\n:][ \t]|[ \t]\n|[\n\t ]#|[\n\t :]$/.test(a))return s||u||!a.includes(`
`)?Rt(a,t):Bt(e,t,n,r);if(!s&&!u&&i!==I.PLAIN&&a.includes(`
`))return Bt(e,t,n,r);if(Pt(a)){if(c===``)return t.forceBlockIndent=!0,Bt(e,t,n,r);if(s&&c===l)return Rt(a,t)}let d=a.replace(/\n+/g,`$&\n${c}`);if(o){let e=e=>e.default&&e.tag!==`tag:yaml.org,2002:str`&&e.test?.test(d),{compat:n,tags:r}=t.doc.schema;if(r.some(e)||n?.some(e))return Rt(a,t)}return s?d:jt(d,c,Ot,Nt(t,!1))}function Ht(e,t,n,r){let{implicitKey:i,inFlow:a}=t,o=typeof e.value==`string`?e:Object.assign({},e,{value:String(e.value)}),{type:s}=e;s!==I.QUOTE_DOUBLE&&/[\x00-\x08\x0b-\x1f\x7f-\x9f\u{D800}-\u{DFFF}]/u.test(o.value)&&(s=I.QUOTE_DOUBLE);let c=e=>{switch(e){case I.BLOCK_FOLDED:case I.BLOCK_LITERAL:return i||a?Rt(o.value,t):Bt(o,t,n,r);case I.QUOTE_DOUBLE:return It(o.value,t);case I.QUOTE_SINGLE:return Lt(o.value,t);case I.PLAIN:return Vt(o,t,n,r);default:return null}},l=c(s);if(l===null){let{defaultKeyType:e,defaultStringType:n}=t.options,r=i&&e||n;if(l=c(r),l===null)throw Error(`Unsupported default string type ${r}`)}return l}function Ut(e,t){let n=Object.assign({blockQuote:!0,commentString:Et,defaultKeyType:null,defaultStringType:`PLAIN`,directives:null,doubleQuotedAsJSON:!1,doubleQuotedMinMultiLineLength:40,falseStr:`false`,flowCollectionPadding:!0,indentSeq:!0,lineWidth:80,minContentWidth:20,nullStr:`null`,simpleKeys:!1,singleQuote:null,trailingComma:!1,trueStr:`true`,verifyAliasOrder:!0},e.schema.toStringOptions,t),r;switch(n.collectionStyle){case`block`:r=!1;break;case`flow`:r=!0;break;default:r=null}return{anchors:new Set,doc:e,flowCollectionPadding:n.flowCollectionPadding?` `:``,indent:``,indentStep:typeof n.indent==`number`?` `.repeat(n.indent):`  `,inFlow:r,options:n}}function Wt(e,t){if(t.tag){let n=e.filter(e=>e.tag===t.tag);if(n.length>0)return n.find(e=>e.format===t.format)??n[0]}let n,r;if(M(t)){r=t.value;let i=e.filter(e=>e.identify?.(r));if(i.length>1){let e=i.filter(e=>e.test);e.length>0&&(i=e)}n=i.find(e=>e.format===t.format)??i.find(e=>!e.format)}else r=t,n=e.find(e=>e.nodeClass&&r instanceof e.nodeClass);if(!n){let e=r?.constructor?.name??(r===null?`null`:typeof r);throw Error(`Tag not resolved for ${e} value`)}return n}function Gt(e,t,{anchors:n,doc:r}){if(!r.directives)return``;let i=[],a=(M(e)||N(e))&&e.anchor;a&&dt(a)&&(n.add(a),i.push(`&${a}`));let o=e.tag??(t.default?null:t.tag);return o&&i.push(r.directives.tagString(o)),i.join(` `)}function Kt(e,t,n,r){if(j(e))return e.toString(t,n,r);if(Ye(e)){if(t.doc.directives)return e.toString(t);if(t.resolvedAliases?.has(e))throw TypeError(`Cannot stringify circular structure without alias nodes`);t.resolvedAliases?t.resolvedAliases.add(e):t.resolvedAliases=new Set([e]),e=e.resolve(t.doc)}let i,a=P(e)?e:t.doc.createNode(e,{onTagObj:e=>i=e});i??=Wt(t.doc.schema.tags,a);let o=Gt(a,i,t);o.length>0&&(t.indentAtStart=(t.indentAtStart??0)+o.length+1);let s=typeof i.stringify==`function`?i.stringify(a,t,n,r):M(a)?Ht(a,t,n,r):a.toString(t,n,r);return o?M(a)||s[0]===`{`||s[0]===`[`?`${o} ${s}`:`${o}\n${t.indent}${s}`:s}function qt({key:e,value:t},n,r,i){let{allNullValues:a,doc:o,indent:s,indentStep:c,options:{commentString:l,indentSeq:u,simpleKeys:d}}=n,f=P(e)&&e.comment||null;if(d){if(f)throw Error(`With simple keys, key nodes cannot have comments`);if(N(e)||!P(e)&&typeof e==`object`)throw Error(`With simple keys, collection cannot be used as a key value`)}let p=!d&&(!e||f&&t==null&&!n.inFlow||N(e)||(M(e)?e.type===I.BLOCK_FOLDED||e.type===I.BLOCK_LITERAL:typeof e==`object`));n=Object.assign({},n,{allNullValues:!1,implicitKey:!p&&(d||!a),indent:s+c});let m=!1,h=!1,g=Kt(e,n,()=>m=!0,()=>h=!0);if(!p&&!n.inFlow&&g.length>1024){if(d)throw Error(`With simple keys, single line scalar must not span more than 1024 characters`);p=!0}if(n.inFlow){if(a||t==null)return m&&r&&r(),g===``?`?`:p?`? ${g}`:g}else if(a&&!d||t==null&&p)return g=`? ${g}`,f&&!m?g+=Dt(g,n.indent,l(f)):h&&i&&i(),g;m&&(f=null),p?(f&&(g+=Dt(g,n.indent,l(f))),g=`? ${g}\n${s}:`):(g=`${g}:`,f&&(g+=Dt(g,n.indent,l(f))));let _,v,y;P(t)?(_=!!t.spaceBefore,v=t.commentBefore,y=t.comment):(_=!1,v=null,y=null,t&&typeof t==`object`&&(t=o.createNode(t))),n.implicitKey=!1,!p&&!f&&M(t)&&(n.indentAtStart=g.length+1),h=!1,!u&&c.length>=2&&!n.inFlow&&!p&&Qe(t)&&!t.flow&&!t.tag&&!t.anchor&&(n.indent=n.indent.substring(2));let b=!1,x=Kt(t,n,()=>b=!0,()=>h=!0),S=` `;if(f||_||v){if(S=_?`
`:``,v){let e=l(v);S+=`\n${L(e,n.indent)}`}x===``&&!n.inFlow?S===`
`&&y&&(S=`

`):S+=`\n${n.indent}`}else if(!p&&N(t)){let e=x[0],r=x.indexOf(`
`),i=r!==-1,a=n.inFlow??t.flow??t.items.length===0;if(i||!a){let t=!1;if(i&&(e===`&`||e===`!`)){let n=x.indexOf(` `);e===`&`&&n!==-1&&n<r&&x[n+1]===`!`&&(n=x.indexOf(` `,n+1)),(n===-1||r<n)&&(t=!0)}t||(S=`\n${n.indent}`)}}else(x===``||x[0]===`
`)&&(S=``);return g+=S+x,n.inFlow?b&&r&&r():y&&!b?g+=Dt(g,n.indent,l(y)):h&&i&&i(),g}function Jt(e,t){(e===`debug`||e===`warn`)&&console.warn(t)}var Yt=`<<`,R={identify:e=>e===Yt||typeof e==`symbol`&&e.description===Yt,default:`key`,tag:`tag:yaml.org,2002:merge`,test:/^<<$/,resolve:()=>Object.assign(new I(Symbol(Yt)),{addToJSMap:Zt}),stringify:()=>Yt},Xt=(e,t)=>(R.identify(t)||M(t)&&(!t.type||t.type===I.PLAIN)&&R.identify(t.value))&&e?.doc.schema.tags.some(e=>e.tag===R.tag&&e.default);function Zt(e,t,n){let r=$t(e,n);if(Qe(r))for(let n of r.items)Qt(e,t,n);else if(Array.isArray(r))for(let n of r)Qt(e,t,n);else Qt(e,t,r)}function Qt(e,t,n){let r=$t(e,n);if(!Ze(r))throw Error(`Merge sources must be maps or map aliases`);let i=r.toJSON(null,e,Map);for(let[e,n]of i)t instanceof Map?t.has(e)||t.set(e,n):t instanceof Set?t.add(e):Object.prototype.hasOwnProperty.call(t,e)||Object.defineProperty(t,e,{value:n,writable:!0,enumerable:!0,configurable:!0});return t}function $t(e,t){return e&&Ye(t)?t.resolve(e.doc,e):t}function en(e,t,{key:n,value:r}){if(P(n)&&n.addToJSMap)n.addToJSMap(e,t,r);else if(Xt(e,n))Zt(e,t,r);else{let i=F(n,``,e);if(t instanceof Map)t.set(i,F(r,i,e));else if(t instanceof Set)t.add(i);else{let a=tn(n,i,e),o=F(r,a,e);a in t?Object.defineProperty(t,a,{value:o,writable:!0,enumerable:!0,configurable:!0}):t[a]=o}}return t}function tn(e,t,n){if(t===null)return``;if(typeof t!=`object`)return String(t);if(P(e)&&n?.doc){let t=Ut(n.doc,{});t.anchors=new Set;for(let e of n.anchors.keys())t.anchors.add(e.anchor);t.inFlow=!0,t.inStringifyKey=!0;let r=e.toString(t);if(!n.mapKeyWarned){let e=JSON.stringify(r);e.length>40&&(e=e.substring(0,36)+`..."`),Jt(n.doc.options.logLevel,`Keys with collection values will be stringified due to JS Object restrictions: ${e}. Set mapAsMap: true to use object keys.`),n.mapKeyWarned=!0}return r}return JSON.stringify(t)}function nn(e,t,n){return new z(St(e,void 0,n),St(t,void 0,n))}var z=class e{constructor(e,t=null){Object.defineProperty(this,A,{value:qe}),this.key=e,this.value=t}clone(t){let{key:n,value:r}=this;return P(n)&&(n=n.clone(t)),P(r)&&(r=r.clone(t)),new e(n,r)}toJSON(e,t){return en(t,t?.mapAsMap?new Map:{},this)}toString(e,t,n){return e?.doc?qt(this,e,t,n):JSON.stringify(this)}};function rn(e,t,n){return(t.inFlow??e.flow?on:an)(e,t,n)}function an({comment:e,items:t},n,{blockItemPrefix:r,flowChars:i,itemIndent:a,onChompKeep:o,onComment:s}){let{indent:c,options:{commentString:l}}=n,u=Object.assign({},n,{indent:a,type:null}),d=!1,f=[];for(let e=0;e<t.length;++e){let i=t[e],o=null;if(P(i))!d&&i.spaceBefore&&f.push(``),sn(n,f,i.commentBefore,d),i.comment&&(o=i.comment);else if(j(i)){let e=P(i.key)?i.key:null;e&&(!d&&e.spaceBefore&&f.push(``),sn(n,f,e.commentBefore,d))}d=!1;let s=Kt(i,u,()=>o=null,()=>d=!0);o&&(s+=Dt(s,a,l(o))),d&&o&&(d=!1),f.push(r+s)}let p;if(f.length===0)p=i.start+i.end;else{p=f[0];for(let e=1;e<f.length;++e){let t=f[e];p+=t?`\n${c}${t}`:`
`}}return e?(p+=`
`+L(l(e),c),s&&s()):d&&o&&o(),p}function on({items:e},t,{flowChars:n,itemIndent:r}){let{indent:i,indentStep:a,flowCollectionPadding:o,options:{commentString:s}}=t;r+=a;let c=Object.assign({},t,{indent:r,inFlow:!0,type:null}),l=!1,u=0,d=[];for(let n=0;n<e.length;++n){let i=e[n],a=null;if(P(i))i.spaceBefore&&d.push(``),sn(t,d,i.commentBefore,!1),i.comment&&(a=i.comment);else if(j(i)){let e=P(i.key)?i.key:null;e&&(e.spaceBefore&&d.push(``),sn(t,d,e.commentBefore,!1),e.comment&&(l=!0));let n=P(i.value)?i.value:null;n?(n.comment&&(a=n.comment),n.commentBefore&&(l=!0)):i.value==null&&e?.comment&&(a=e.comment)}a&&(l=!0);let o=Kt(i,c,()=>a=null);l||=d.length>u||o.includes(`
`),n<e.length-1?o+=`,`:t.options.trailingComma&&(t.options.lineWidth>0&&(l||=d.reduce((e,t)=>e+t.length+2,2)+(o.length+2)>t.options.lineWidth),l&&(o+=`,`)),a&&(o+=Dt(o,r,s(a))),d.push(o),u=d.length}let{start:f,end:p}=n;if(d.length===0)return f+p;if(!l){let e=d.reduce((e,t)=>e+t.length+2,2);l=t.options.lineWidth>0&&e>t.options.lineWidth}if(l){let e=f;for(let t of d)e+=t?`\n${a}${i}${t}`:`
`;return`${e}\n${i}${p}`}return`${f}${o}${d.join(` `)}${o}${p}`}function sn({indent:e,options:{commentString:t}},n,r,i){if(r&&i&&(r=r.replace(/^\n+/,``)),r){let i=L(t(r),e);n.push(i.trimStart())}}function cn(e,t){let n=M(t)?t.value:t;for(let r of e)if(j(r)&&(r.key===t||r.key===n||M(r.key)&&r.key.value===n))return r}var B=class extends Tt{static get tagName(){return`tag:yaml.org,2002:map`}constructor(e){super(O,e),this.items=[]}static from(e,t,n){let{keepUndefined:r,replacer:i}=n,a=new this(e),o=(e,o)=>{if(typeof i==`function`)o=i.call(t,e,o);else if(Array.isArray(i)&&!i.includes(e))return;(o!==void 0||r)&&a.items.push(nn(e,o,n))};if(t instanceof Map)for(let[e,n]of t)o(e,n);else if(t&&typeof t==`object`)for(let e of Object.keys(t))o(e,t[e]);return typeof e.sortMapEntries==`function`&&a.items.sort(e.sortMapEntries),a}add(e,t){let n;n=j(e)?e:!e||typeof e!=`object`||!(`key`in e)?new z(e,e?.value):new z(e.key,e.value);let r=cn(this.items,n.key),i=this.schema?.sortMapEntries;if(r){if(!t)throw Error(`Key ${n.key} already set`);M(r.value)&&yt(n.value)?r.value.value=n.value:r.value=n.value}else if(i){let e=this.items.findIndex(e=>i(n,e)<0);e===-1?this.items.push(n):this.items.splice(e,0,n)}else this.items.push(n)}delete(e){let t=cn(this.items,e);return t?this.items.splice(this.items.indexOf(t),1).length>0:!1}get(e,t){let n=cn(this.items,e)?.value;return(!t&&M(n)?n.value:n)??void 0}has(e){return!!cn(this.items,e)}set(e,t){this.add(new z(e,t),!0)}toJSON(e,t,n){let r=n?new n:t?.mapAsMap?new Map:{};t?.onCreate&&t.onCreate(r);for(let e of this.items)en(t,r,e);return r}toString(e,t,n){if(!e)return JSON.stringify(this);for(let e of this.items)if(!j(e))throw Error(`Map items must all be pairs; found ${JSON.stringify(e)} instead`);return!e.allNullValues&&this.hasAllNullValues(!1)&&(e=Object.assign({},e,{allNullValues:!0})),rn(this,e,{blockItemPrefix:``,flowChars:{start:`{`,end:`}`},itemIndent:e.indent||``,onChompKeep:n,onComment:t})}},ln={collection:`map`,default:!0,nodeClass:B,tag:`tag:yaml.org,2002:map`,resolve(e,t){return Ze(e)||t(`Expected a mapping for this tag`),e},createNode:(e,t,n)=>B.from(e,t,n)},un=class extends Tt{static get tagName(){return`tag:yaml.org,2002:seq`}constructor(e){super(Je,e),this.items=[]}add(e){this.items.push(e)}delete(e){let t=dn(e);return typeof t==`number`&&this.items.splice(t,1).length>0}get(e,t){let n=dn(e);if(typeof n!=`number`)return;let r=this.items[n];return!t&&M(r)?r.value:r}has(e){let t=dn(e);return typeof t==`number`&&t<this.items.length}set(e,t){let n=dn(e);if(typeof n!=`number`)throw Error(`Expected a valid index, not ${e}.`);let r=this.items[n];M(r)&&yt(t)?r.value=t:this.items[n]=t}toJSON(e,t){let n=[];t?.onCreate&&t.onCreate(n);let r=0;for(let e of this.items)n.push(F(e,String(r++),t));return n}toString(e,t,n){return e?rn(this,e,{blockItemPrefix:`- `,flowChars:{start:`[`,end:`]`},itemIndent:(e.indent||``)+`  `,onChompKeep:n,onComment:t}):JSON.stringify(this)}static from(e,t,n){let{replacer:r}=n,i=new this(e);if(t&&Symbol.iterator in Object(t)){let e=0;for(let a of t){if(typeof r==`function`){let n=t instanceof Set?a:String(e++);a=r.call(t,n,a)}i.items.push(St(a,void 0,n))}}return i}};function dn(e){let t=M(e)?e.value:e;return t&&typeof t==`string`&&(t=Number(t)),typeof t==`number`&&Number.isInteger(t)&&t>=0?t:null}var fn={collection:`seq`,default:!0,nodeClass:un,tag:`tag:yaml.org,2002:seq`,resolve(e,t){return Qe(e)||t(`Expected a sequence for this tag`),e},createNode:(e,t,n)=>un.from(e,t,n)},pn={identify:e=>typeof e==`string`,default:!0,tag:`tag:yaml.org,2002:str`,resolve:e=>e,stringify(e,t,n,r){return t=Object.assign({actualString:!0},t),Ht(e,t,n,r)}},mn={identify:e=>e==null,createNode:()=>new I(null),default:!0,tag:`tag:yaml.org,2002:null`,test:/^(?:~|[Nn]ull|NULL)?$/,resolve:()=>new I(null),stringify:({source:e},t)=>typeof e==`string`&&mn.test.test(e)?e:t.options.nullStr},hn={identify:e=>typeof e==`boolean`,default:!0,tag:`tag:yaml.org,2002:bool`,test:/^(?:[Tt]rue|TRUE|[Ff]alse|FALSE)$/,resolve:e=>new I(e[0]===`t`||e[0]===`T`),stringify({source:e,value:t},n){return e&&hn.test.test(e)&&t===(e[0]===`t`||e[0]===`T`)?e:t?n.options.trueStr:n.options.falseStr}};function V({format:e,minFractionDigits:t,tag:n,value:r}){if(typeof r==`bigint`)return String(r);let i=typeof r==`number`?r:Number(r);if(!isFinite(i))return isNaN(i)?`.nan`:i<0?`-.inf`:`.inf`;let a=Object.is(r,-0)?`-0`:JSON.stringify(r);if(!e&&t&&(!n||n===`tag:yaml.org,2002:float`)&&/^-?\d/.test(a)&&!a.includes(`e`)){let e=a.indexOf(`.`);e<0&&(e=a.length,a+=`.`);let n=t-(a.length-e-1);for(;n-->0;)a+=`0`}return a}var gn={identify:e=>typeof e==`number`,default:!0,tag:`tag:yaml.org,2002:float`,test:/^(?:[-+]?\.(?:inf|Inf|INF)|\.nan|\.NaN|\.NAN)$/,resolve:e=>e.slice(-3).toLowerCase()===`nan`?NaN:e[0]===`-`?-1/0:1/0,stringify:V},_n={identify:e=>typeof e==`number`,default:!0,tag:`tag:yaml.org,2002:float`,format:`EXP`,test:/^[-+]?(?:\.[0-9]+|[0-9]+(?:\.[0-9]*)?)[eE][-+]?[0-9]+$/,resolve:e=>parseFloat(e),stringify(e){let t=Number(e.value);return isFinite(t)?t.toExponential():V(e)}},vn={identify:e=>typeof e==`number`,default:!0,tag:`tag:yaml.org,2002:float`,test:/^[-+]?(?:\.[0-9]+|[0-9]+\.[0-9]*)$/,resolve(e){let t=new I(parseFloat(e)),n=e.indexOf(`.`);return n!==-1&&e[e.length-1]===`0`&&(t.minFractionDigits=e.length-n-1),t},stringify:V},yn=e=>typeof e==`bigint`||Number.isInteger(e),bn=(e,t,n,{intAsBigInt:r})=>r?BigInt(e):parseInt(e.substring(t),n);function xn(e,t,n){let{value:r}=e;return yn(r)&&r>=0?n+r.toString(t):V(e)}var Sn={identify:e=>yn(e)&&e>=0,default:!0,tag:`tag:yaml.org,2002:int`,format:`OCT`,test:/^0o[0-7]+$/,resolve:(e,t,n)=>bn(e,2,8,n),stringify:e=>xn(e,8,`0o`)},Cn={identify:yn,default:!0,tag:`tag:yaml.org,2002:int`,test:/^[-+]?[0-9]+$/,resolve:(e,t,n)=>bn(e,0,10,n),stringify:V},wn={identify:e=>yn(e)&&e>=0,default:!0,tag:`tag:yaml.org,2002:int`,format:`HEX`,test:/^0x[0-9a-fA-F]+$/,resolve:(e,t,n)=>bn(e,2,16,n),stringify:e=>xn(e,16,`0x`)},Tn=[ln,fn,pn,mn,hn,Sn,Cn,wn,gn,_n,vn];function En(e){return typeof e==`bigint`||Number.isInteger(e)}var Dn=({value:e})=>JSON.stringify(e),On=[{identify:e=>typeof e==`string`,default:!0,tag:`tag:yaml.org,2002:str`,resolve:e=>e,stringify:Dn},{identify:e=>e==null,createNode:()=>new I(null),default:!0,tag:`tag:yaml.org,2002:null`,test:/^null$/,resolve:()=>null,stringify:Dn},{identify:e=>typeof e==`boolean`,default:!0,tag:`tag:yaml.org,2002:bool`,test:/^true$|^false$/,resolve:e=>e===`true`,stringify:Dn},{identify:En,default:!0,tag:`tag:yaml.org,2002:int`,test:/^-?(?:0|[1-9][0-9]*)$/,resolve:(e,t,{intAsBigInt:n})=>n?BigInt(e):parseInt(e,10),stringify:({value:e})=>En(e)?e.toString():JSON.stringify(e)},{identify:e=>typeof e==`number`,default:!0,tag:`tag:yaml.org,2002:float`,test:/^-?(?:0|[1-9][0-9]*)(?:\.[0-9]*)?(?:[eE][-+]?[0-9]+)?$/,resolve:e=>parseFloat(e),stringify:Dn}],kn=[ln,fn].concat(On,{default:!0,tag:``,test:/^/,resolve(e,t){return t(`Unresolved plain scalar ${JSON.stringify(e)}`),e}}),An={identify:e=>e instanceof Uint8Array,default:!1,tag:`tag:yaml.org,2002:binary`,resolve(e,t){if(typeof atob==`function`){let t=atob(e.replace(/[\n\r]/g,``)),n=new Uint8Array(t.length);for(let e=0;e<t.length;++e)n[e]=t.charCodeAt(e);return n}return t(`This environment does not support reading binary tags; either Buffer or atob is required`),e},stringify({comment:e,type:t,value:n},r,i,a){if(!n)return``;let o=n,s;if(typeof btoa==`function`){let e=``;for(let t=0;t<o.length;++t)e+=String.fromCharCode(o[t]);s=btoa(e)}else throw Error(`This environment does not support writing binary tags; either Buffer or btoa is required`);if(t??=I.BLOCK_LITERAL,t!==I.QUOTE_DOUBLE){let e=Math.max(r.options.lineWidth-r.indent.length,r.options.minContentWidth),n=Math.ceil(s.length/e),i=Array(n);for(let t=0,r=0;t<n;++t,r+=e)i[t]=s.substr(r,e);s=i.join(t===I.BLOCK_LITERAL?`
`:` `)}return Ht({comment:e,type:t,value:s},r,i,a)}};function jn(e,t){if(Qe(e))for(let n=0;n<e.items.length;++n){let r=e.items[n];if(!j(r)){if(Ze(r)){r.items.length>1&&t(`Each pair must have its own sequence indicator`);let e=r.items[0]||new z(new I(null));if(r.commentBefore&&(e.key.commentBefore=e.key.commentBefore?`${r.commentBefore}\n${e.key.commentBefore}`:r.commentBefore),r.comment){let t=e.value??e.key;t.comment=t.comment?`${r.comment}\n${t.comment}`:r.comment}r=e}e.items[n]=j(r)?r:new z(r)}}else t(`Expected a sequence for this tag`);return e}function Mn(e,t,n){let{replacer:r}=n,i=new un(e);i.tag=`tag:yaml.org,2002:pairs`;let a=0;if(t&&Symbol.iterator in Object(t))for(let e of t){typeof r==`function`&&(e=r.call(t,String(a++),e));let o,s;if(Array.isArray(e)){if(e.length===2)o=e[0],s=e[1];else throw TypeError(`Expected [key, value] tuple: ${e}`)}else if(e&&e instanceof Object){let t=Object.keys(e);if(t.length===1)o=t[0],s=e[o];else throw TypeError(`Expected tuple with one key, not ${t.length} keys`)}else o=e;i.items.push(nn(o,s,n))}return i}var Nn={collection:`seq`,default:!1,tag:`tag:yaml.org,2002:pairs`,resolve:jn,createNode:Mn},Pn=class e extends un{constructor(){super(),this.add=B.prototype.add.bind(this),this.delete=B.prototype.delete.bind(this),this.get=B.prototype.get.bind(this),this.has=B.prototype.has.bind(this),this.set=B.prototype.set.bind(this),this.tag=e.tag}toJSON(e,t){if(!t)return super.toJSON(e);let n=new Map;t?.onCreate&&t.onCreate(n);for(let e of this.items){let r,i;if(j(e)?(r=F(e.key,``,t),i=F(e.value,r,t)):r=F(e,``,t),n.has(r))throw Error(`Ordered maps must not include duplicate keys`);n.set(r,i)}return n}static from(e,t,n){let r=Mn(e,t,n),i=new this;return i.items=r.items,i}};Pn.tag=`tag:yaml.org,2002:omap`;var Fn={collection:`seq`,identify:e=>e instanceof Map,nodeClass:Pn,default:!1,tag:`tag:yaml.org,2002:omap`,resolve(e,t){let n=jn(e,t),r=[];for(let{key:e}of n.items)M(e)&&(r.includes(e.value)?t(`Ordered maps must not include duplicate keys: ${e.value}`):r.push(e.value));return Object.assign(new Pn,n)},createNode:(e,t,n)=>Pn.from(e,t,n)};function In({value:e,source:t},n){return t&&(e?Ln:Rn).test.test(t)?t:e?n.options.trueStr:n.options.falseStr}var Ln={identify:e=>e===!0,default:!0,tag:`tag:yaml.org,2002:bool`,test:/^(?:Y|y|[Yy]es|YES|[Tt]rue|TRUE|[Oo]n|ON)$/,resolve:()=>new I(!0),stringify:In},Rn={identify:e=>e===!1,default:!0,tag:`tag:yaml.org,2002:bool`,test:/^(?:N|n|[Nn]o|NO|[Ff]alse|FALSE|[Oo]ff|OFF)$/,resolve:()=>new I(!1),stringify:In},zn={identify:e=>typeof e==`number`,default:!0,tag:`tag:yaml.org,2002:float`,test:/^(?:[-+]?\.(?:inf|Inf|INF)|\.nan|\.NaN|\.NAN)$/,resolve:e=>e.slice(-3).toLowerCase()===`nan`?NaN:e[0]===`-`?-1/0:1/0,stringify:V},Bn={identify:e=>typeof e==`number`,default:!0,tag:`tag:yaml.org,2002:float`,format:`EXP`,test:/^[-+]?(?:[0-9][0-9_]*)?(?:\.[0-9_]*)?[eE][-+]?[0-9]+$/,resolve:e=>parseFloat(e.replace(/_/g,``)),stringify(e){let t=Number(e.value);return isFinite(t)?t.toExponential():V(e)}},Vn={identify:e=>typeof e==`number`,default:!0,tag:`tag:yaml.org,2002:float`,test:/^[-+]?(?:[0-9][0-9_]*)?\.[0-9_]*$/,resolve(e){let t=new I(parseFloat(e.replace(/_/g,``))),n=e.indexOf(`.`);if(n!==-1){let r=e.substring(n+1).replace(/_/g,``);r[r.length-1]===`0`&&(t.minFractionDigits=r.length)}return t},stringify:V},Hn=e=>typeof e==`bigint`||Number.isInteger(e);function Un(e,t,n,{intAsBigInt:r}){let i=e[0];if((i===`-`||i===`+`)&&(t+=1),e=e.substring(t).replace(/_/g,``),r){switch(n){case 2:e=`0b${e}`;break;case 8:e=`0o${e}`;break;case 16:e=`0x${e}`}let t=BigInt(e);return i===`-`?BigInt(-1)*t:t}let a=parseInt(e,n);return i===`-`?-1*a:a}function Wn(e,t,n){let{value:r}=e;if(Hn(r)){let e=r.toString(t);return r<0?`-`+n+e.substr(1):n+e}return V(e)}var Gn={identify:Hn,default:!0,tag:`tag:yaml.org,2002:int`,format:`BIN`,test:/^[-+]?0b[0-1_]+$/,resolve:(e,t,n)=>Un(e,2,2,n),stringify:e=>Wn(e,2,`0b`)},Kn={identify:Hn,default:!0,tag:`tag:yaml.org,2002:int`,format:`OCT`,test:/^[-+]?0[0-7_]+$/,resolve:(e,t,n)=>Un(e,1,8,n),stringify:e=>Wn(e,8,`0`)},qn={identify:Hn,default:!0,tag:`tag:yaml.org,2002:int`,test:/^[-+]?[0-9][0-9_]*$/,resolve:(e,t,n)=>Un(e,0,10,n),stringify:V},Jn={identify:Hn,default:!0,tag:`tag:yaml.org,2002:int`,format:`HEX`,test:/^[-+]?0x[0-9a-fA-F_]+$/,resolve:(e,t,n)=>Un(e,2,16,n),stringify:e=>Wn(e,16,`0x`)},Yn=class e extends B{constructor(t){super(t),this.tag=e.tag}add(e){let t;t=j(e)?e:e&&typeof e==`object`&&`key`in e&&`value`in e&&e.value===null?new z(e.key,null):new z(e,null),cn(this.items,t.key)||this.items.push(t)}get(e,t){let n=cn(this.items,e);return!t&&j(n)?M(n.key)?n.key.value:n.key:n}set(e,t){if(typeof t!=`boolean`)throw Error(`Expected boolean value for set(key, value) in a YAML set, not ${typeof t}`);let n=cn(this.items,e);n&&!t?this.items.splice(this.items.indexOf(n),1):!n&&t&&this.items.push(new z(e))}toJSON(e,t){return super.toJSON(e,t,Set)}toString(e,t,n){if(!e)return JSON.stringify(this);if(this.hasAllNullValues(!0))return super.toString(Object.assign({},e,{allNullValues:!0}),t,n);throw Error(`Set items must all have null values`)}static from(e,t,n){let{replacer:r}=n,i=new this(e);if(t&&Symbol.iterator in Object(t))for(let e of t)typeof r==`function`&&(e=r.call(t,e,e)),i.items.push(nn(e,null,n));return i}};Yn.tag=`tag:yaml.org,2002:set`;var Xn={collection:`map`,identify:e=>e instanceof Set,nodeClass:Yn,default:!1,tag:`tag:yaml.org,2002:set`,createNode:(e,t,n)=>Yn.from(e,t,n),resolve(e,t){if(Ze(e)){if(e.hasAllNullValues(!0))return Object.assign(new Yn,e);t(`Set items must all have null values`)}else t(`Expected a mapping for this tag`);return e}};function Zn(e,t){let n=e[0],r=n===`-`||n===`+`?e.substring(1):e,i=e=>t?BigInt(e):Number(e),a=r.replace(/_/g,``).split(`:`).reduce((e,t)=>e*i(60)+i(t),i(0));return n===`-`?i(-1)*a:a}function Qn(e){let{value:t}=e,n=e=>e;if(typeof t==`bigint`)n=e=>BigInt(e);else if(isNaN(t)||!isFinite(t))return V(e);let r=``;t<0&&(r=`-`,t*=n(-1));let i=n(60),a=[t%i];return t<60?a.unshift(0):(t=(t-a[0])/i,a.unshift(t%i),t>=60&&(t=(t-a[0])/i,a.unshift(t))),r+a.map(e=>String(e).padStart(2,`0`)).join(`:`).replace(/000000\d*$/,``)}var $n={identify:e=>typeof e==`bigint`||Number.isInteger(e),default:!0,tag:`tag:yaml.org,2002:int`,format:`TIME`,test:/^[-+]?[0-9][0-9_]*(?::[0-5]?[0-9])+$/,resolve:(e,t,{intAsBigInt:n})=>Zn(e,n),stringify:Qn},er={identify:e=>typeof e==`number`,default:!0,tag:`tag:yaml.org,2002:float`,format:`TIME`,test:/^[-+]?[0-9][0-9_]*(?::[0-5]?[0-9])+\.[0-9_]*$/,resolve:e=>Zn(e,!1),stringify:Qn},tr={identify:e=>e instanceof Date,default:!0,tag:`tag:yaml.org,2002:timestamp`,test:RegExp(`^([0-9]{4})-([0-9]{1,2})-([0-9]{1,2})(?:(?:t|T|[ \\t]+)([0-9]{1,2}):([0-9]{1,2}):([0-9]{1,2}(\\.[0-9]+)?)(?:[ \\t]*(Z|[-+][012]?[0-9](?::[0-9]{2})?))?)?$`),resolve(e){let t=e.match(tr.test);if(!t)throw Error(`!!timestamp expects a date, starting with yyyy-mm-dd`);let[,n,r,i,a,o,s]=t.map(Number),c=t[7]?Number((t[7]+`00`).substr(1,3)):0,l=Date.UTC(n,r-1,i,a||0,o||0,s||0,c),u=t[8];if(u&&u!==`Z`){let e=Zn(u,!1);Math.abs(e)<30&&(e*=60),l-=6e4*e}return new Date(l)},stringify:({value:e})=>e?.toISOString().replace(/(T00:00:00)?\.000Z$/,``)??``},nr=[ln,fn,pn,mn,Ln,Rn,Gn,Kn,qn,Jn,zn,Bn,Vn,An,R,Fn,Nn,Xn,$n,er,tr],rr=new Map([[`core`,Tn],[`failsafe`,[ln,fn,pn]],[`json`,kn],[`yaml11`,nr],[`yaml-1.1`,nr]]),ir={binary:An,bool:hn,float:vn,floatExp:_n,floatNaN:gn,floatTime:er,int:Cn,intHex:wn,intOct:Sn,intTime:$n,map:ln,merge:R,null:mn,omap:Fn,pairs:Nn,seq:fn,set:Xn,timestamp:tr},ar={"tag:yaml.org,2002:binary":An,"tag:yaml.org,2002:merge":R,"tag:yaml.org,2002:omap":Fn,"tag:yaml.org,2002:pairs":Nn,"tag:yaml.org,2002:set":Xn,"tag:yaml.org,2002:timestamp":tr};function or(e,t,n){let r=rr.get(t);if(r&&!e)return n&&!r.includes(R)?r.concat(R):r.slice();let i=r;if(!i){if(Array.isArray(e))i=[];else{let e=Array.from(rr.keys()).filter(e=>e!==`yaml11`).map(e=>JSON.stringify(e)).join(`, `);throw Error(`Unknown schema "${t}"; use one of ${e} or define customTags array`)}}if(Array.isArray(e))for(let t of e)i=i.concat(t);else typeof e==`function`&&(i=e(i.slice()));return n&&(i=i.concat(R)),i.reduce((e,t)=>{let n=typeof t==`string`?ir[t]:t;if(!n){let e=JSON.stringify(t),n=Object.keys(ir).map(e=>JSON.stringify(e)).join(`, `);throw Error(`Unknown custom tag ${e}; use one of ${n}`)}return e.includes(n)||e.push(n),e},[])}var sr=(e,t)=>e.key<t.key?-1:+(e.key>t.key),cr=class e{constructor({compat:e,customTags:t,merge:n,resolveKnownTags:r,schema:i,sortMapEntries:a,toStringDefaults:o}){this.compat=Array.isArray(e)?or(e,`compat`):e?or(null,e):null,this.name=typeof i==`string`&&i||`core`,this.knownTags=r?ar:{},this.tags=or(t,this.name,n),this.toStringOptions=o??null,Object.defineProperty(this,O,{value:ln}),Object.defineProperty(this,k,{value:pn}),Object.defineProperty(this,Je,{value:fn}),this.sortMapEntries=typeof a==`function`?a:a===!0?sr:null}clone(){let t=Object.create(e.prototype,Object.getOwnPropertyDescriptors(this));return t.tags=this.tags.slice(),t}};function lr(e,t){let n=[],r=t.directives===!0;if(t.directives!==!1&&e.directives){let t=e.directives.toString(e);t?(n.push(t),r=!0):e.directives.docStart&&(r=!0)}r&&n.push(`---`);let i=Ut(e,t),{commentString:a}=i.options;if(e.commentBefore){n.length!==1&&n.unshift(``);let t=a(e.commentBefore);n.unshift(L(t,``))}let o=!1,s=null;if(e.contents){if(P(e.contents)){if(e.contents.spaceBefore&&r&&n.push(``),e.contents.commentBefore){let t=a(e.contents.commentBefore);n.push(L(t,``))}i.forceBlockIndent=!!e.comment,s=e.contents.comment}let t=s?void 0:()=>o=!0,c=Kt(e.contents,i,()=>s=null,t);s&&(c+=Dt(c,``,a(s))),(c[0]===`|`||c[0]===`>`)&&n[n.length-1]===`---`?n[n.length-1]=`--- ${c}`:n.push(c)}else n.push(Kt(e.contents,i));if(e.directives?.docEnd){if(e.comment){let t=a(e.comment);t.includes(`
`)?(n.push(`...`),n.push(L(t,``))):n.push(`... ${t}`)}else n.push(`...`)}else{let t=e.comment;t&&o&&(t=t.replace(/^\n+/,``)),t&&((!o||s)&&n[n.length-1]!==``&&n.push(``),n.push(L(a(t),``)))}return n.join(`
`)+`
`}var ur=class e{constructor(e,t,n){this.commentBefore=null,this.comment=null,this.errors=[],this.warnings=[],Object.defineProperty(this,A,{value:Ke});let r=null;typeof t==`function`||Array.isArray(t)?r=t:n===void 0&&t&&(n=t,t=void 0);let i=Object.assign({intAsBigInt:!1,keepSourceTokens:!1,logLevel:`warn`,prettyErrors:!0,strict:!0,stringKeys:!1,uniqueKeys:!0,version:`1.2`},n);this.options=i;let{version:a}=i;n?._directives?(this.directives=n._directives.atDocument(),this.directives.yaml.explicit&&(a=this.directives.yaml.version)):this.directives=new ut({version:a}),this.setSchema(a,n),this.contents=e===void 0?null:this.createNode(e,r,n)}clone(){let t=Object.create(e.prototype,{[A]:{value:Ke}});return t.commentBefore=this.commentBefore,t.comment=this.comment,t.errors=this.errors.slice(),t.warnings=this.warnings.slice(),t.options=Object.assign({},this.options),this.directives&&(t.directives=this.directives.clone()),t.schema=this.schema.clone(),t.contents=P(this.contents)?this.contents.clone(t.schema):this.contents,this.range&&(t.range=this.range.slice()),t}add(e){dr(this.contents)&&this.contents.add(e)}addIn(e,t){dr(this.contents)&&this.contents.addIn(e,t)}createAlias(e,t){if(!e.anchor){let n=ft(this);e.anchor=!t||n.has(t)?pt(t||`a`,n):t}return new _t(e.anchor)}createNode(e,t,n){let r;if(typeof t==`function`)e=t.call({"":e},``,e),r=t;else if(Array.isArray(t)){let e=t.filter(e=>typeof e==`number`||e instanceof String||e instanceof Number).map(String);e.length>0&&(t=t.concat(e)),r=t}else n===void 0&&t&&(n=t,t=void 0);let{aliasDuplicateObjects:i,anchorPrefix:a,flow:o,keepUndefined:s,onTagObj:c,tag:l}=n??{},{onAnchor:u,setAnchors:d,sourceObjects:f}=mt(this,a||`a`),p={aliasDuplicateObjects:i??!0,keepUndefined:s??!1,onAnchor:u,onTagObj:c,replacer:r,schema:this.schema,sourceObjects:f},m=St(e,l,p);return o&&N(m)&&(m.flow=!0),d(),m}createPair(e,t,n={}){return new z(this.createNode(e,null,n),this.createNode(t,null,n))}delete(e){return dr(this.contents)?this.contents.delete(e):!1}deleteIn(e){return wt(e)?this.contents!=null&&(this.contents=null,!0):dr(this.contents)?this.contents.deleteIn(e):!1}get(e,t){return N(this.contents)?this.contents.get(e,t):void 0}getIn(e,t){return wt(e)?!t&&M(this.contents)?this.contents.value:this.contents:N(this.contents)?this.contents.getIn(e,t):void 0}has(e){return N(this.contents)?this.contents.has(e):!1}hasIn(e){return wt(e)?this.contents!==void 0:N(this.contents)?this.contents.hasIn(e):!1}set(e,t){this.contents==null?this.contents=Ct(this.schema,[e],t):dr(this.contents)&&this.contents.set(e,t)}setIn(e,t){wt(e)?this.contents=t:this.contents==null?this.contents=Ct(this.schema,Array.from(e),t):dr(this.contents)&&this.contents.setIn(e,t)}setSchema(e,t={}){typeof e==`number`&&(e=String(e));let n;switch(e){case`1.1`:this.directives?this.directives.yaml.version=`1.1`:this.directives=new ut({version:`1.1`}),n={resolveKnownTags:!1,schema:`yaml-1.1`};break;case`1.2`:case`next`:this.directives?this.directives.yaml.version=e:this.directives=new ut({version:e}),n={resolveKnownTags:!0,schema:`core`};break;case null:this.directives&&delete this.directives,n=null;break;default:{let t=JSON.stringify(e);throw Error(`Expected '1.1', '1.2' or null as first argument, but found: ${t}`)}}if(t.schema instanceof Object)this.schema=t.schema;else if(n)this.schema=new cr(Object.assign(n,t));else throw Error(`With a null YAML version, the { schema: Schema } option is required`)}toJS({json:e,jsonArg:t,mapAsMap:n,maxAliasCount:r,onAnchor:i,reviver:a}={}){let o={anchors:new Map,doc:this,keep:!e,mapAsMap:n===!0,mapKeyWarned:!1,maxAliasCount:typeof r==`number`?r:100},s=F(this.contents,t??``,o);if(typeof i==`function`)for(let{count:e,res:t}of o.anchors.values())i(t,e);return typeof a==`function`?ht(a,{"":s},``,s):s}toJSON(e,t){return this.toJS({json:!0,jsonArg:e,mapAsMap:!1,onAnchor:t})}toString(e={}){if(this.errors.length>0)throw Error(`Document with errors cannot be stringified`);if(`indent`in e&&(!Number.isInteger(e.indent)||Number(e.indent)<=0)){let t=JSON.stringify(e.indent);throw Error(`"indent" option must be a positive integer, not ${t}`)}return lr(this,e)}};function dr(e){if(N(e))return!0;throw Error(`Expected a YAML collection as document contents`)}var fr=class extends Error{constructor(e,t,n,r){super(),this.name=e,this.code=n,this.message=r,this.pos=t}},pr=class extends fr{constructor(e,t,n){super(`YAMLParseError`,e,t,n)}},mr=class extends fr{constructor(e,t,n){super(`YAMLWarning`,e,t,n)}},hr=(e,t)=>n=>{if(n.pos[0]===-1)return;n.linePos=n.pos.map(e=>t.linePos(e));let{line:r,col:i}=n.linePos[0];n.message+=` at line ${r}, column ${i}`;let a=i-1,o=e.substring(t.lineStarts[r-1],t.lineStarts[r]).replace(/[\n\r]+$/,``);if(a>=60&&o.length>80){let e=Math.min(a-39,o.length-79);o=`…`+o.substring(e),a-=e-1}if(o.length>80&&(o=o.substring(0,79)+`…`),r>1&&/^ *$/.test(o.substring(0,a))){let n=e.substring(t.lineStarts[r-2],t.lineStarts[r-1]);n.length>80&&(n=n.substring(0,79)+`…
`),o=n+o}if(/[^ ]/.test(o)){let e=1,t=n.linePos[1];t?.line===r&&t.col>i&&(e=Math.max(1,Math.min(t.col-i,80-a)));let s=` `.repeat(a)+`^`.repeat(e);n.message+=`:\n\n${o}\n${s}\n`}};function gr(e,{flow:t,indicator:n,next:r,offset:i,onError:a,parentIndent:o,startOnNewline:s}){let c=!1,l=s,u=s,d=``,f=``,p=!1,m=!1,h=null,g=null,_=null,v=null,y=null,b=null,x=null;for(let i of e)switch(m&&=(i.type!==`space`&&i.type!==`newline`&&i.type!==`comma`&&a(i.offset,`MISSING_CHAR`,`Tags and anchors must be separated from the next token by white space`),!1),h&&=(l&&i.type!==`comment`&&i.type!==`newline`&&a(h,`TAB_AS_INDENT`,`Tabs are not allowed as indentation`),null),i.type){case`space`:!t&&(n!==`doc-start`||r?.type!==`flow-collection`)&&i.source.includes(`	`)&&(h=i),u=!0;break;case`comment`:{u||a(i,`MISSING_CHAR`,`Comments must be separated from other tokens by white space characters`);let e=i.source.substring(1)||` `;d?d+=f+e:d=e,f=``,l=!1;break}case`newline`:l?d?d+=i.source:b&&n===`seq-item-ind`||(c=!0):f+=i.source,l=!0,p=!0,(g||_)&&(v=i),u=!0;break;case`anchor`:g&&a(i,`MULTIPLE_ANCHORS`,`A node can have at most one anchor`),i.source.endsWith(`:`)&&a(i.offset+i.source.length-1,`BAD_ALIAS`,`Anchor ending in : is ambiguous`,!0),g=i,x??=i.offset,l=!1,u=!1,m=!0;break;case`tag`:_&&a(i,`MULTIPLE_TAGS`,`A node can have at most one tag`),_=i,x??=i.offset,l=!1,u=!1,m=!0;break;case n:(g||_)&&a(i,`BAD_PROP_ORDER`,`Anchors and tags must be after the ${i.source} indicator`),b&&a(i,`UNEXPECTED_TOKEN`,`Unexpected ${i.source} in ${t??`collection`}`),b=i,l=n===`seq-item-ind`||n===`explicit-key-ind`,u=!1;break;case`comma`:if(t){y&&a(i,`UNEXPECTED_TOKEN`,`Unexpected , in ${t}`),y=i,l=!1,u=!1;break}default:a(i,`UNEXPECTED_TOKEN`,`Unexpected ${i.type} token`),l=!1,u=!1}let S=e[e.length-1],ee=S?S.offset+S.source.length:i;return m&&r&&r.type!==`space`&&r.type!==`newline`&&r.type!==`comma`&&(r.type!==`scalar`||r.source!==``)&&a(r.offset,`MISSING_CHAR`,`Tags and anchors must be separated from the next token by white space`),h&&(l&&h.indent<=o||r?.type===`block-map`||r?.type===`block-seq`)&&a(h,`TAB_AS_INDENT`,`Tabs are not allowed as indentation`),{comma:y,found:b,spaceBefore:c,comment:d,hasNewline:p,anchor:g,tag:_,newlineAfterProp:v,end:ee,start:x??ee}}function _r(e){if(!e)return null;switch(e.type){case`alias`:case`scalar`:case`double-quoted-scalar`:case`single-quoted-scalar`:if(e.source.includes(`
`))return!0;if(e.end){for(let t of e.end)if(t.type===`newline`)return!0}return!1;case`flow-collection`:for(let t of e.items){for(let e of t.start)if(e.type===`newline`)return!0;if(t.sep){for(let e of t.sep)if(e.type===`newline`)return!0}if(_r(t.key)||_r(t.value))return!0}return!1;default:return!0}}function vr(e,t,n){if(t?.type===`flow-collection`){let r=t.end[0];r.indent===e&&(r.source===`]`||r.source===`}`)&&_r(t)&&n(r,`BAD_INDENT`,`Flow end indicator should be more indented than parent`,!0)}}function yr(e,t,n){let{uniqueKeys:r}=e.options;if(r===!1)return!1;let i=typeof r==`function`?r:(e,t)=>e===t||M(e)&&M(t)&&e.value===t.value;return t.some(e=>i(e.key,n))}var br=`All mapping items must start at the same column`;function xr({composeNode:e,composeEmptyNode:t},n,r,i,a){let o=new((a?.nodeClass)??B)(n.schema);n.atRoot&&=!1;let s=r.offset,c=null;for(let a of r.items){let{start:l,key:u,sep:d,value:f}=a,p=gr(l,{indicator:`explicit-key-ind`,next:u??d?.[0],offset:s,onError:i,parentIndent:r.indent,startOnNewline:!0}),m=!p.found;if(m){if(u&&(u.type===`block-seq`?i(s,`BLOCK_AS_IMPLICIT_KEY`,`A block sequence may not be used as an implicit map key`):`indent`in u&&u.indent!==r.indent&&i(s,`BAD_INDENT`,br)),!p.anchor&&!p.tag&&!d){c=p.end,p.comment&&(o.comment?o.comment+=`
`+p.comment:o.comment=p.comment);continue}(p.newlineAfterProp||_r(u))&&i(u??l[l.length-1],`MULTILINE_IMPLICIT_KEY`,`Implicit keys need to be on a single line`)}else p.found?.indent!==r.indent&&i(s,`BAD_INDENT`,br);n.atKey=!0;let h=p.end,g=u?e(n,u,p,i):t(n,h,l,null,p,i);n.schema.compat&&vr(r.indent,u,i),n.atKey=!1,yr(n,o.items,g)&&i(h,`DUPLICATE_KEY`,`Map keys must be unique`);let _=gr(d??[],{indicator:`map-value-ind`,next:f,offset:g.range[2],onError:i,parentIndent:r.indent,startOnNewline:!u||u.type===`block-scalar`});if(s=_.end,_.found){m&&(f?.type===`block-map`&&!_.hasNewline&&i(s,`BLOCK_AS_IMPLICIT_KEY`,`Nested mappings are not allowed in compact mappings`),n.options.strict&&p.start<_.found.offset-1024&&i(g.range,`KEY_OVER_1024_CHARS`,`The : indicator must be at most 1024 chars after the start of an implicit block mapping key`));let c=f?e(n,f,_,i):t(n,s,d,null,_,i);n.schema.compat&&vr(r.indent,f,i),s=c.range[2];let l=new z(g,c);n.options.keepSourceTokens&&(l.srcToken=a),o.items.push(l)}else{m&&i(g.range,`MISSING_CHAR`,`Implicit map keys need to be followed by map values`),_.comment&&(g.comment?g.comment+=`
`+_.comment:g.comment=_.comment);let e=new z(g);n.options.keepSourceTokens&&(e.srcToken=a),o.items.push(e)}}return c&&c<s&&i(c,`IMPOSSIBLE`,`Map comment with trailing content`),o.range=[r.offset,s,c??s],o}function Sr({composeNode:e,composeEmptyNode:t},n,r,i,a){let o=new((a?.nodeClass)??un)(n.schema);n.atRoot&&=!1,n.atKey&&=!1;let s=r.offset,c=null;for(let{start:a,value:l}of r.items){let u=gr(a,{indicator:`seq-item-ind`,next:l,offset:s,onError:i,parentIndent:r.indent,startOnNewline:!0});if(!u.found){if(u.anchor||u.tag||l)l?.type===`block-seq`?i(u.end,`BAD_INDENT`,`All sequence items must start at the same column`):i(s,`MISSING_CHAR`,`Sequence item without - indicator`);else{c=u.end,u.comment&&(o.comment=u.comment);continue}}let d=l?e(n,l,u,i):t(n,u.end,a,null,u,i);n.schema.compat&&vr(r.indent,l,i),s=d.range[2],o.items.push(d)}return o.range=[r.offset,s,c??s],o}function Cr(e,t,n,r){let i=``;if(e){let a=!1,o=``;for(let s of e){let{source:e,type:c}=s;switch(c){case`space`:a=!0;break;case`comment`:{n&&!a&&r(s,`MISSING_CHAR`,`Comments must be separated from other tokens by white space characters`);let t=e.substring(1)||` `;i?i+=o+t:i=t,o=``;break}case`newline`:i&&(o+=e),a=!0;break;default:r(s,`UNEXPECTED_TOKEN`,`Unexpected ${c} at node end`)}t+=e.length}}return{comment:i,offset:t}}var wr=`Block collections are not allowed within flow collections`,Tr=e=>e&&(e.type===`block-map`||e.type===`block-seq`);function Er({composeNode:e,composeEmptyNode:t},n,r,i,a){let o=r.start.source===`{`,s=o?`flow map`:`flow sequence`,c=new((a?.nodeClass)??(o?B:un))(n.schema);c.flow=!0;let l=n.atRoot;l&&(n.atRoot=!1),n.atKey&&=!1;let u=r.offset+r.start.source.length;for(let a=0;a<r.items.length;++a){let l=r.items[a],{start:d,key:f,sep:p,value:m}=l,h=gr(d,{flow:s,indicator:`explicit-key-ind`,next:f??p?.[0],offset:u,onError:i,parentIndent:r.indent,startOnNewline:!1});if(!h.found){if(!h.anchor&&!h.tag&&!p&&!m){a===0&&h.comma?i(h.comma,`UNEXPECTED_TOKEN`,`Unexpected , in ${s}`):a<r.items.length-1&&i(h.start,`UNEXPECTED_TOKEN`,`Unexpected empty item in ${s}`),h.comment&&(c.comment?c.comment+=`
`+h.comment:c.comment=h.comment),u=h.end;continue}!o&&n.options.strict&&_r(f)&&i(f,`MULTILINE_IMPLICIT_KEY`,`Implicit keys of flow sequence pairs need to be on a single line`)}if(a===0)h.comma&&i(h.comma,`UNEXPECTED_TOKEN`,`Unexpected , in ${s}`);else if(h.comma||i(h.start,`MISSING_CHAR`,`Missing , between ${s} items`),h.comment){let e=``;loop:for(let t of d)switch(t.type){case`comma`:case`space`:break;case`comment`:e=t.source.substring(1);break loop;default:break loop}if(e){let t=c.items[c.items.length-1];j(t)&&(t=t.value??t.key),t.comment?t.comment+=`
`+e:t.comment=e,h.comment=h.comment.substring(e.length+1)}}if(!o&&!p&&!h.found){let r=m?e(n,m,h,i):t(n,h.end,p,null,h,i);c.items.push(r),u=r.range[2],Tr(m)&&i(r.range,`BLOCK_IN_FLOW`,wr)}else{n.atKey=!0;let a=h.end,g=f?e(n,f,h,i):t(n,a,d,null,h,i);Tr(f)&&i(g.range,`BLOCK_IN_FLOW`,wr),n.atKey=!1;let _=gr(p??[],{flow:s,indicator:`map-value-ind`,next:m,offset:g.range[2],onError:i,parentIndent:r.indent,startOnNewline:!1});if(_.found){if(!o&&!h.found&&n.options.strict){if(p)for(let e of p){if(e===_.found)break;if(e.type===`newline`){i(e,`MULTILINE_IMPLICIT_KEY`,`Implicit keys of flow sequence pairs need to be on a single line`);break}}h.start<_.found.offset-1024&&i(_.found,`KEY_OVER_1024_CHARS`,`The : indicator must be at most 1024 chars after the start of an implicit flow sequence key`)}}else m&&(`source`in m&&m.source?.[0]===`:`?i(m,`MISSING_CHAR`,`Missing space after : in ${s}`):i(_.start,`MISSING_CHAR`,`Missing , or : between ${s} items`));let v=m?e(n,m,_,i):_.found?t(n,_.end,p,null,_,i):null;v?Tr(m)&&i(v.range,`BLOCK_IN_FLOW`,wr):_.comment&&(g.comment?g.comment+=`
`+_.comment:g.comment=_.comment);let y=new z(g,v);if(n.options.keepSourceTokens&&(y.srcToken=l),o){let e=c;yr(n,e.items,g)&&i(a,`DUPLICATE_KEY`,`Map keys must be unique`),e.items.push(y)}else{let e=new B(n.schema);e.flow=!0,e.items.push(y);let t=(v??g).range;e.range=[g.range[0],t[1],t[2]],c.items.push(e)}u=v?v.range[2]:_.end}}let d=o?`}`:`]`,[f,...p]=r.end,m=u;if(f?.source===d)m=f.offset+f.source.length;else{let e=s[0].toUpperCase()+s.substring(1),t=l?`${e} must end with a ${d}`:`${e} in block collection must be sufficiently indented and end with a ${d}`;i(u,l?`MISSING_CHAR`:`BAD_INDENT`,t),f&&f.source.length!==1&&p.unshift(f)}if(p.length>0){let e=Cr(p,m,n.options.strict,i);e.comment&&(c.comment?c.comment+=`
`+e.comment:c.comment=e.comment),c.range=[r.offset,m,e.offset]}else c.range=[r.offset,m,m];return c}function Dr(e,t,n,r,i,a){let o=n.type===`block-map`?xr(e,t,n,r,a):n.type===`block-seq`?Sr(e,t,n,r,a):Er(e,t,n,r,a),s=o.constructor;return i===`!`||i===s.tagName?(o.tag=s.tagName,o):(i&&(o.tag=i),o)}function Or(e,t,n,r,i){let a=r.tag,o=a?t.directives.tagName(a.source,e=>i(a,`TAG_RESOLVE_FAILED`,e)):null;if(n.type===`block-seq`){let{anchor:e,newlineAfterProp:t}=r,n=e&&a?e.offset>a.offset?e:a:e??a;n&&(!t||t.offset<n.offset)&&i(n,`MISSING_CHAR`,`Missing newline after block sequence props`)}let s=n.type===`block-map`?`map`:n.type===`block-seq`?`seq`:n.start.source===`{`?`map`:`seq`;if(!a||!o||o===`!`||o===B.tagName&&s===`map`||o===un.tagName&&s===`seq`)return Dr(e,t,n,i,o);let c=t.schema.tags.find(e=>e.tag===o&&e.collection===s);if(!c){let r=t.schema.knownTags[o];if(r?.collection===s)t.schema.tags.push(Object.assign({},r,{default:!1})),c=r;else return r?i(a,`BAD_COLLECTION_TYPE`,`${r.tag} used for ${s} collection, but expects ${r.collection??`scalar`}`,!0):i(a,`TAG_RESOLVE_FAILED`,`Unresolved tag: ${o}`,!0),Dr(e,t,n,i,o)}let l=Dr(e,t,n,i,o,c),u=c.resolve?.(l,e=>i(a,`TAG_RESOLVE_FAILED`,e),t.options)??l,d=P(u)?u:new I(u);return d.range=l.range,d.tag=o,c?.format&&(d.format=c.format),d}function kr(e,t,n){let r=t.offset,i=Ar(t,e.options.strict,n);if(!i)return{value:``,type:null,comment:``,range:[r,r,r]};let a=i.mode===`>`?I.BLOCK_FOLDED:I.BLOCK_LITERAL,o=t.source?jr(t.source):[],s=o.length;for(let e=o.length-1;e>=0;--e){let t=o[e][1];if(t===``||t===`\r`)s=e;else break}if(s===0){let e=i.chomp===`+`&&o.length>0?`
`.repeat(Math.max(1,o.length-1)):``,n=r+i.length;return t.source&&(n+=t.source.length),{value:e,type:a,comment:i.comment,range:[r,n,n]}}let c=t.indent+i.indent,l=t.offset+i.length,u=0;for(let t=0;t<s;++t){let[r,a]=o[t];if(a===``||a===`\r`)i.indent===0&&r.length>c&&(c=r.length);else{r.length<c&&n(l+r.length,`MISSING_CHAR`,`Block scalars with more-indented leading empty lines must use an explicit indentation indicator`),i.indent===0&&(c=r.length),u=t,c===0&&!e.atRoot&&n(l,`BAD_INDENT`,`Block scalar values in collections must be indented`);break}l+=r.length+a.length+1}for(let e=o.length-1;e>=s;--e)o[e][0].length>c&&(s=e+1);let d=``,f=``,p=!1;for(let e=0;e<u;++e)d+=o[e][0].slice(c)+`
`;for(let e=u;e<s;++e){let[t,r]=o[e];l+=t.length+r.length+1;let s=r[r.length-1]===`\r`;if(s&&(r=r.slice(0,-1)),r&&t.length<c){let e=`Block scalar lines must not be less indented than their ${i.indent?`explicit indentation indicator`:`first line`}`;n(l-r.length-(s?2:1),`BAD_INDENT`,e),t=``}a===I.BLOCK_LITERAL?(d+=f+t.slice(c)+r,f=`
`):t.length>c||r[0]===`	`?(f===` `?f=`
`:!p&&f===`
`&&(f=`

`),d+=f+t.slice(c)+r,f=`
`,p=!0):r===``?f===`
`?d+=`
`:f=`
`:(d+=f+r,f=` `,p=!1)}switch(i.chomp){case`-`:break;case`+`:for(let e=s;e<o.length;++e)d+=`
`+o[e][0].slice(c);d[d.length-1]!==`
`&&(d+=`
`);break;default:d+=`
`}let m=r+i.length+t.source.length;return{value:d,type:a,comment:i.comment,range:[r,m,m]}}function Ar({offset:e,props:t},n,r){if(t[0].type!==`block-scalar-header`)return r(t[0],`IMPOSSIBLE`,`Block scalar header not found`),null;let{source:i}=t[0],a=i[0],o=0,s=``,c=-1;for(let t=1;t<i.length;++t){let n=i[t];if(!s&&(n===`-`||n===`+`))s=n;else{let r=Number(n);!o&&r?o=r:c===-1&&(c=e+t)}}c!==-1&&r(c,`UNEXPECTED_TOKEN`,`Block scalar header includes extra characters: ${i}`);let l=!1,u=``,d=i.length;for(let e=1;e<t.length;++e){let i=t[e];switch(i.type){case`space`:l=!0;case`newline`:d+=i.source.length;break;case`comment`:n&&!l&&r(i,`MISSING_CHAR`,`Comments must be separated from other tokens by white space characters`),d+=i.source.length,u=i.source.substring(1);break;case`error`:r(i,`UNEXPECTED_TOKEN`,i.message),d+=i.source.length;break;default:{r(i,`UNEXPECTED_TOKEN`,`Unexpected token in block scalar header: ${i.type}`);let e=i.source;e&&typeof e==`string`&&(d+=e.length)}}}return{mode:a,indent:o,chomp:s,comment:u,length:d}}function jr(e){let t=e.split(/\n( *)/),n=t[0],r=n.match(/^( *)/),i=[r?.[1]?[r[1],n.slice(r[1].length)]:[``,n]];for(let e=1;e<t.length;e+=2)i.push([t[e],t[e+1]]);return i}function Mr(e,t,n){let{offset:r,type:i,source:a,end:o}=e,s,c,l=(e,t,i)=>n(r+e,t,i);switch(i){case`scalar`:s=I.PLAIN,c=Nr(a,l);break;case`single-quoted-scalar`:s=I.QUOTE_SINGLE,c=Pr(a,l);break;case`double-quoted-scalar`:s=I.QUOTE_DOUBLE,c=Ir(a,l);break;default:return n(e,`UNEXPECTED_TOKEN`,`Expected a flow scalar value, but found: ${i}`),{value:``,type:null,comment:``,range:[r,r+a.length,r+a.length]}}let u=r+a.length,d=Cr(o,u,t,n);return{value:c,type:s,comment:d.comment,range:[r,u,d.offset]}}function Nr(e,t){let n=``;switch(e[0]){case`	`:n=`a tab character`;break;case`,`:n=`flow indicator character ,`;break;case`%`:n=`directive indicator character %`;break;case`|`:case`>`:n=`block scalar indicator ${e[0]}`;break;case`@`:case"`":n=`reserved character ${e[0]}`}return n&&t(0,`BAD_SCALAR_START`,`Plain value cannot start with ${n}`),Fr(e)}function Pr(e,t){return(e[e.length-1]!==`'`||e.length===1)&&t(e.length,`MISSING_CHAR`,`Missing closing 'quote`),Fr(e.slice(1,-1)).replace(/''/g,`'`)}function Fr(e){let t=/(.*?)\r?\n/sy,n=t.exec(e);if(!n)return e;let r,i;try{r=RegExp(`(?<![ 	])[ 	]+$`),i=RegExp(`^[ 	]+|(?<![ 	])[ 	]+$`,`g`)}catch{r=/[ \t]+$/,i=/^[ \t]+|[ \t]+$/g}let a=n[1].replace(r,``),o=` `,s=t.lastIndex;for(;n=t.exec(e);){let e=n[1].replace(i,``);e===``?o===`
`?a+=o:o=`
`:(a+=o+e,o=` `),s=t.lastIndex}let c=/[ \t]*(.*)/sy;return c.lastIndex=s,n=c.exec(e),a+o+(n?.[1]??``)}function Ir(e,t){let n=``;for(let r=1;r<e.length-1;++r){let i=e[r];if(i!==`\r`||e[r+1]!==`
`){if(i===`
`){let{fold:t,offset:i}=Lr(e,r);n+=t,r=i}else if(i===`\\`){let i=e[++r],a=Rr[i];if(a)n+=a;else if(i===`
`)for(i=e[r+1];i===` `||i===`	`;)i=e[++r+1];else if(i===`\r`&&e[r+1]===`
`)for(i=e[++r+1];i===` `||i===`	`;)i=e[++r+1];else if(i===`x`||i===`u`||i===`U`){let a=i===`x`?2:i===`u`?4:8;n+=zr(e,r+1,a,t),r+=a}else{let i=e.substr(r-1,2);t(r-1,`BAD_DQ_ESCAPE`,`Invalid escape sequence ${i}`),n+=i}}else if(i===` `||i===`	`){let t=r,a=e[r+1];for(;a===` `||a===`	`;)a=e[++r+1];a!==`
`&&(a!==`\r`||e[r+2]!==`
`)&&(n+=r>t?e.slice(t,r+1):i)}else n+=i}}return(e[e.length-1]!==`"`||e.length===1)&&t(e.length,`MISSING_CHAR`,`Missing closing "quote`),n}function Lr(e,t){let n=``,r=e[t+1];for(;(r===` `||r===`	`||r===`
`||r===`\r`)&&(r!==`\r`||e[t+2]===`
`);)r===`
`&&(n+=`
`),t+=1,r=e[t+1];return n||=` `,{fold:n,offset:t}}var Rr={0:`\0`,a:`\x07`,b:`\b`,e:`\x1B`,f:`\f`,n:`
`,r:`\r`,t:`	`,v:`\v`,N:``,_:`\xA0`,L:`\u2028`,P:`\u2029`," ":` `,'"':`"`,"/":`/`,"\\":`\\`,"	":`	`};function zr(e,t,n,r){let i=e.substr(t,n),a=i.length===n&&/^[0-9a-fA-F]+$/.test(i)?parseInt(i,16):NaN;try{return String.fromCodePoint(a)}catch{let i=e.substr(t-2,n+2);return r(t-2,`BAD_DQ_ESCAPE`,`Invalid escape sequence ${i}`),i}}function Br(e,t,n,r){let{value:i,type:a,comment:o,range:s}=t.type===`block-scalar`?kr(e,t,r):Mr(t,e.options.strict,r),c=n?e.directives.tagName(n.source,e=>r(n,`TAG_RESOLVE_FAILED`,e)):null,l;l=e.options.stringKeys&&e.atKey?e.schema[k]:c?Vr(e.schema,i,c,n,r):t.type===`scalar`?Hr(e,i,t,r):e.schema[k];let u;try{let a=l.resolve(i,e=>r(n??t,`TAG_RESOLVE_FAILED`,e),e.options);u=M(a)?a:new I(a)}catch(e){let a=e instanceof Error?e.message:String(e);r(n??t,`TAG_RESOLVE_FAILED`,a),u=new I(i)}return u.range=s,u.source=i,a&&(u.type=a),c&&(u.tag=c),l.format&&(u.format=l.format),o&&(u.comment=o),u}function Vr(e,t,n,r,i){if(n===`!`)return e[k];let a=[];for(let t of e.tags)if(!t.collection&&t.tag===n){if(t.default&&t.test)a.push(t);else return t}for(let e of a)if(e.test?.test(t))return e;let o=e.knownTags[n];return o&&!o.collection?(e.tags.push(Object.assign({},o,{default:!1,test:void 0})),o):(i(r,`TAG_RESOLVE_FAILED`,`Unresolved tag: ${n}`,n!==`tag:yaml.org,2002:str`),e[k])}function Hr({atKey:e,directives:t,schema:n},r,i,a){let o=n.tags.find(t=>(t.default===!0||e&&t.default===`key`)&&t.test?.test(r))||n[k];if(n.compat){let e=n.compat.find(e=>e.default&&e.test?.test(r))??n[k];o.tag!==e.tag&&a(i,`TAG_RESOLVE_FAILED`,`Value may be parsed as either ${t.tagString(o.tag)} or ${t.tagString(e.tag)}`,!0)}return o}function Ur(e,t,n){if(t){n??=t.length;for(let r=n-1;r>=0;--r){let n=t[r];switch(n.type){case`space`:case`comment`:case`newline`:e-=n.source.length;continue}for(n=t[++r];n?.type===`space`;)e+=n.source.length,n=t[++r];break}}return e}var Wr={composeNode:Gr,composeEmptyNode:Kr};function Gr(e,t,n,r){let i=e.atKey,{spaceBefore:a,comment:o,anchor:s,tag:c}=n,l,u=!0;switch(t.type){case`alias`:l=qr(e,t,r),(s||c)&&r(t,`ALIAS_PROPS`,`An alias node must not specify any properties`);break;case`scalar`:case`single-quoted-scalar`:case`double-quoted-scalar`:case`block-scalar`:l=Br(e,t,c,r),s&&(l.anchor=s.source.substring(1));break;case`block-map`:case`block-seq`:case`flow-collection`:try{l=Or(Wr,e,t,n,r),s&&(l.anchor=s.source.substring(1))}catch(e){r(t,`RESOURCE_EXHAUSTION`,e instanceof Error?e.message:String(e))}break;default:r(t,`UNEXPECTED_TOKEN`,t.type===`error`?t.message:`Unsupported token (type: ${t.type})`),u=!1}return l??=Kr(e,t.offset,void 0,null,n,r),s&&l.anchor===``&&r(s,`BAD_ALIAS`,`Anchor cannot be an empty string`),i&&e.options.stringKeys&&(!M(l)||typeof l.value!=`string`||l.tag&&l.tag!==`tag:yaml.org,2002:str`)&&r(c??t,`NON_STRING_KEY`,`With stringKeys, all keys must be strings`),a&&(l.spaceBefore=!0),o&&(t.type===`scalar`&&t.source===``?l.comment=o:l.commentBefore=o),e.options.keepSourceTokens&&u&&(l.srcToken=t),l}function Kr(e,t,n,r,{spaceBefore:i,comment:a,anchor:o,tag:s,end:c},l){let u=Br(e,{type:`scalar`,offset:Ur(t,n,r),indent:-1,source:``},s,l);return o&&(u.anchor=o.source.substring(1),u.anchor===``&&l(o,`BAD_ALIAS`,`Anchor cannot be an empty string`)),i&&(u.spaceBefore=!0),a&&(u.comment=a,u.range[2]=c),u}function qr({options:e},{offset:t,source:n,end:r},i){let a=new _t(n.substring(1));a.source===``&&i(t,`BAD_ALIAS`,`Alias cannot be an empty string`),a.source.endsWith(`:`)&&i(t+n.length-1,`BAD_ALIAS`,`Alias ending in : is ambiguous`,!0);let o=t+n.length,s=Cr(r,o,e.strict,i);return a.range=[t,o,s.offset],s.comment&&(a.comment=s.comment),a}function Jr(e,t,{offset:n,start:r,value:i,end:a},o){let s=new ur(void 0,Object.assign({_directives:t},e)),c={atKey:!1,atRoot:!0,directives:s.directives,options:s.options,schema:s.schema},l=gr(r,{indicator:`doc-start`,next:i??a?.[0],offset:n,onError:o,parentIndent:0,startOnNewline:!0});l.found&&(s.directives.docStart=!0,i&&(i.type===`block-map`||i.type===`block-seq`)&&!l.hasNewline&&o(l.end,`MISSING_CHAR`,`Block collection cannot start on same line with directives-end marker`)),s.contents=i?Gr(c,i,l,o):Kr(c,l.end,r,null,l,o);let u=s.contents.range[2],d=Cr(a,u,!1,o);return d.comment&&(s.comment=d.comment),s.range=[n,u,d.offset],s}function Yr(e){if(typeof e==`number`)return[e,e+1];if(Array.isArray(e))return e.length===2?e:[e[0],e[1]];let{offset:t,source:n}=e;return[t,t+(typeof n==`string`?n.length:1)]}function Xr(e){let t=``,n=!1,r=!1;for(let i=0;i<e.length;++i){let a=e[i];switch(a[0]){case`#`:t+=(t===``?``:r?`

`:`
`)+(a.substring(1)||` `),n=!0,r=!1;break;case`%`:e[i+1]?.[0]!==`#`&&(i+=1),n=!1;break;default:n||(r=!0),n=!1}}return{comment:t,afterEmptyLine:r}}var Zr=class{constructor(e={}){this.doc=null,this.atDirectives=!1,this.prelude=[],this.errors=[],this.warnings=[],this.onError=(e,t,n,r)=>{let i=Yr(e);r?this.warnings.push(new mr(i,t,n)):this.errors.push(new pr(i,t,n))},this.directives=new ut({version:e.version||`1.2`}),this.options=e}decorate(e,t){let{comment:n,afterEmptyLine:r}=Xr(this.prelude);if(n){let i=e.contents;if(t)e.comment=e.comment?`${e.comment}\n${n}`:n;else if(r||e.directives.docStart||!i)e.commentBefore=n;else if(N(i)&&!i.flow&&i.items.length>0){let e=i.items[0];j(e)&&(e=e.key);let t=e.commentBefore;e.commentBefore=t?`${n}\n${t}`:n}else{let e=i.commentBefore;i.commentBefore=e?`${n}\n${e}`:n}}if(t){for(let t=0;t<this.errors.length;++t)e.errors.push(this.errors[t]);for(let t=0;t<this.warnings.length;++t)e.warnings.push(this.warnings[t])}else e.errors=this.errors,e.warnings=this.warnings;this.prelude=[],this.errors=[],this.warnings=[]}streamInfo(){return{comment:Xr(this.prelude).comment,directives:this.directives,errors:this.errors,warnings:this.warnings}}*compose(e,t=!1,n=-1){for(let t of e)yield*this.next(t);yield*this.end(t,n)}*next(e){switch(e.type){case`directive`:this.directives.add(e.source,(t,n,r)=>{let i=Yr(e);i[0]+=t,this.onError(i,`BAD_DIRECTIVE`,n,r)}),this.prelude.push(e.source),this.atDirectives=!0;break;case`document`:{let t=Jr(this.options,this.directives,e,this.onError);this.atDirectives&&!t.directives.docStart&&this.onError(e,`MISSING_CHAR`,`Missing directives-end/doc-start indicator line`),this.decorate(t,!1),this.doc&&(yield this.doc),this.doc=t,this.atDirectives=!1;break}case`byte-order-mark`:case`space`:break;case`comment`:case`newline`:this.prelude.push(e.source);break;case`error`:{let t=e.source?`${e.message}: ${JSON.stringify(e.source)}`:e.message,n=new pr(Yr(e),`UNEXPECTED_TOKEN`,t);this.atDirectives||!this.doc?this.errors.push(n):this.doc.errors.push(n);break}case`doc-end`:{if(!this.doc){this.errors.push(new pr(Yr(e),`UNEXPECTED_TOKEN`,`Unexpected doc-end without preceding document`));break}this.doc.directives.docEnd=!0;let t=Cr(e.end,e.offset+e.source.length,this.doc.options.strict,this.onError);if(this.decorate(this.doc,!0),t.comment){let e=this.doc.comment;this.doc.comment=e?`${e}\n${t.comment}`:t.comment}this.doc.range[2]=t.offset;break}default:this.errors.push(new pr(Yr(e),`UNEXPECTED_TOKEN`,`Unsupported token ${e.type}`))}}*end(e=!1,t=-1){if(this.doc)this.decorate(this.doc,!0),yield this.doc,this.doc=null;else if(e){let e=new ur(void 0,Object.assign({_directives:this.directives},this.options));this.atDirectives&&this.onError(t,`MISSING_CHAR`,`Missing directives-end indicator line`),e.range=[0,t,t],this.decorate(e,!1),yield e}}},Qr=Symbol(`break visit`),$r=Symbol(`skip children`),ei=Symbol(`remove item`);function ti(e,t){`type`in e&&e.type===`document`&&(e={start:e.start,value:e.value}),ni(Object.freeze([]),e,t)}ti.BREAK=Qr,ti.SKIP=$r,ti.REMOVE=ei,ti.itemAtPath=(e,t)=>{let n=e;for(let[e,r]of t){let t=n?.[e];if(t&&`items`in t)n=t.items[r];else return}return n},ti.parentCollection=(e,t)=>{let n=ti.itemAtPath(e,t.slice(0,-1)),r=t[t.length-1][0],i=n?.[r];if(i&&`items`in i)return i;throw Error(`Parent collection not found`)};function ni(e,t,n){let r=n(t,e);if(typeof r==`symbol`)return r;for(let i of[`key`,`value`]){let a=t[i];if(a&&`items`in a){for(let t=0;t<a.items.length;++t){let r=ni(Object.freeze(e.concat([[i,t]])),a.items[t],n);if(typeof r==`number`)t=r-1;else if(r===Qr)return Qr;else r===ei&&(a.items.splice(t,1),--t)}typeof r==`function`&&i===`key`&&(r=r(t,e))}}return typeof r==`function`?r(t,e):r}function ri(e){switch(e){case`﻿`:return`byte-order-mark`;case``:return`doc-mode`;case``:return`flow-error-end`;case``:return`scalar`;case`---`:return`doc-start`;case`...`:return`doc-end`;case``:case`
`:case`\r
`:return`newline`;case`-`:return`seq-item-ind`;case`?`:return`explicit-key-ind`;case`:`:return`map-value-ind`;case`{`:return`flow-map-start`;case`}`:return`flow-map-end`;case`[`:return`flow-seq-start`;case`]`:return`flow-seq-end`;case`,`:return`comma`}switch(e[0]){case` `:case`	`:return`space`;case`#`:return`comment`;case`%`:return`directive-line`;case`*`:return`alias`;case`&`:return`anchor`;case`!`:return`tag`;case`'`:return`single-quoted-scalar`;case`"`:return`double-quoted-scalar`;case`|`:case`>`:return`block-scalar-header`}return null}function H(e){switch(e){case void 0:case` `:case`
`:case`\r`:case`	`:return!0;default:return!1}}var ii=new Set(`0123456789ABCDEFabcdef`),ai=new Set(`0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-#;/?:@&=+$_.!~*'()`),oi=new Set(`,[]{}`),si=new Set(` ,[]{}
\r	`),ci=e=>!e||si.has(e),li=class{constructor(){this.atEnd=!1,this.blockScalarIndent=-1,this.blockScalarKeep=!1,this.buffer=``,this.flowKey=!1,this.flowLevel=0,this.indentNext=0,this.indentValue=0,this.lineEndPos=null,this.next=null,this.pos=0}*lex(e,t=!1){if(e){if(typeof e!=`string`)throw TypeError(`source is not a string`);this.buffer=this.buffer?this.buffer+e:e,this.lineEndPos=null}this.atEnd=!t;let n=this.next??`stream`;for(;n&&(t||this.hasChars(1));)n=yield*this.parseNext(n)}atLineEnd(){let e=this.pos,t=this.buffer[e];for(;t===` `||t===`	`;)t=this.buffer[++e];return!t||t===`#`||t===`
`||t===`\r`&&this.buffer[e+1]===`
`}charAt(e){return this.buffer[this.pos+e]}continueScalar(e){let t=this.buffer[e];if(this.indentNext>0){let n=0;for(;t===` `;)t=this.buffer[++n+e];if(t===`\r`){let t=this.buffer[n+e+1];if(t===`
`||!t&&!this.atEnd)return e+n+1}return t===`
`||n>=this.indentNext||!t&&!this.atEnd?e+n:-1}if(t===`-`||t===`.`){let t=this.buffer.substr(e,3);if((t===`---`||t===`...`)&&H(this.buffer[e+3]))return-1}return e}getLine(){let e=this.lineEndPos;return(typeof e!=`number`||e!==-1&&e<this.pos)&&(e=this.buffer.indexOf(`
`,this.pos),this.lineEndPos=e),e===-1?this.atEnd?this.buffer.substring(this.pos):null:(this.buffer[e-1]===`\r`&&--e,this.buffer.substring(this.pos,e))}hasChars(e){return this.pos+e<=this.buffer.length}setNext(e){return this.buffer=this.buffer.substring(this.pos),this.pos=0,this.lineEndPos=null,this.next=e,null}peek(e){return this.buffer.substr(this.pos,e)}*parseNext(e){switch(e){case`stream`:return yield*this.parseStream();case`line-start`:return yield*this.parseLineStart();case`block-start`:return yield*this.parseBlockStart();case`doc`:return yield*this.parseDocument();case`flow`:return yield*this.parseFlowCollection();case`quoted-scalar`:return yield*this.parseQuotedScalar();case`block-scalar`:return yield*this.parseBlockScalar();case`plain-scalar`:return yield*this.parsePlainScalar()}}*parseStream(){let e=this.getLine();if(e===null)return this.setNext(`stream`);if(e[0]===`﻿`&&(yield*this.pushCount(1),e=e.substring(1)),e[0]===`%`){let t=e.length,n=e.indexOf(`#`);for(;n!==-1;){let r=e[n-1];if(r===` `||r===`	`){t=n-1;break}n=e.indexOf(`#`,n+1)}for(;;){let n=e[t-1];if(n===` `||n===`	`)--t;else break}let r=(yield*this.pushCount(t))+(yield*this.pushSpaces(!0));return yield*this.pushCount(e.length-r),this.pushNewline(),`stream`}if(this.atLineEnd()){let t=yield*this.pushSpaces(!0);return yield*this.pushCount(e.length-t),yield*this.pushNewline(),`stream`}return yield``,yield*this.parseLineStart()}*parseLineStart(){let e=this.charAt(0);if(!e&&!this.atEnd)return this.setNext(`line-start`);if(e===`-`||e===`.`){if(!this.atEnd&&!this.hasChars(4))return this.setNext(`line-start`);let e=this.peek(3);if((e===`---`||e===`...`)&&H(this.charAt(3)))return yield*this.pushCount(3),this.indentValue=0,this.indentNext=0,e===`---`?`doc`:`stream`}return this.indentValue=yield*this.pushSpaces(!1),this.indentNext>this.indentValue&&!H(this.charAt(1))&&(this.indentNext=this.indentValue),yield*this.parseBlockStart()}*parseBlockStart(){let[e,t]=this.peek(2);if(!t&&!this.atEnd)return this.setNext(`block-start`);if((e===`-`||e===`?`||e===`:`)&&H(t)){let e=(yield*this.pushCount(1))+(yield*this.pushSpaces(!0));return this.indentNext=this.indentValue+1,this.indentValue+=e,`block-start`}return`doc`}*parseDocument(){yield*this.pushSpaces(!0);let e=this.getLine();if(e===null)return this.setNext(`doc`);let t=yield*this.pushIndicators();switch(e[t]){case`#`:yield*this.pushCount(e.length-t);case void 0:return yield*this.pushNewline(),yield*this.parseLineStart();case`{`:case`[`:return yield*this.pushCount(1),this.flowKey=!1,this.flowLevel=1,`flow`;case`}`:case`]`:return yield*this.pushCount(1),`doc`;case`*`:return yield*this.pushUntil(ci),`doc`;case`"`:case`'`:return yield*this.parseQuotedScalar();case`|`:case`>`:return t+=yield*this.parseBlockScalarHeader(),t+=yield*this.pushSpaces(!0),yield*this.pushCount(e.length-t),yield*this.pushNewline(),yield*this.parseBlockScalar();default:return yield*this.parsePlainScalar()}}*parseFlowCollection(){let e,t,n=-1;do e=yield*this.pushNewline(),e>0?(t=yield*this.pushSpaces(!1),this.indentValue=n=t):t=0,t+=yield*this.pushSpaces(!0);while(e+t>0);let r=this.getLine();if(r===null)return this.setNext(`flow`);if((n!==-1&&n<this.indentNext&&r[0]!==`#`||n===0&&(r.startsWith(`---`)||r.startsWith(`...`))&&H(r[3]))&&(n!==this.indentNext-1||this.flowLevel!==1||r[0]!==`]`&&r[0]!==`}`))return this.flowLevel=0,yield``,yield*this.parseLineStart();let i=0;for(;r[i]===`,`;)i+=yield*this.pushCount(1),i+=yield*this.pushSpaces(!0),this.flowKey=!1;switch(i+=yield*this.pushIndicators(),r[i]){case void 0:return`flow`;case`#`:return yield*this.pushCount(r.length-i),`flow`;case`{`:case`[`:return yield*this.pushCount(1),this.flowKey=!1,this.flowLevel+=1,`flow`;case`}`:case`]`:return yield*this.pushCount(1),this.flowKey=!0,--this.flowLevel,this.flowLevel?`flow`:`doc`;case`*`:return yield*this.pushUntil(ci),`flow`;case`"`:case`'`:return this.flowKey=!0,yield*this.parseQuotedScalar();case`:`:{let e=this.charAt(1);if(this.flowKey||H(e)||e===`,`)return this.flowKey=!1,yield*this.pushCount(1),yield*this.pushSpaces(!0),`flow`}default:return this.flowKey=!1,yield*this.parsePlainScalar()}}*parseQuotedScalar(){let e=this.charAt(0),t=this.buffer.indexOf(e,this.pos+1);if(e===`'`)for(;t!==-1&&this.buffer[t+1]===`'`;)t=this.buffer.indexOf(`'`,t+2);else for(;t!==-1;){let e=0;for(;this.buffer[t-1-e]===`\\`;)e+=1;if(e%2==0)break;t=this.buffer.indexOf(`"`,t+1)}let n=this.buffer.substring(0,t),r=n.indexOf(`
`,this.pos);if(r!==-1){for(;r!==-1;){let e=this.continueScalar(r+1);if(e===-1)break;r=n.indexOf(`
`,e)}r!==-1&&(t=r-(n[r-1]===`\r`?2:1))}if(t===-1){if(!this.atEnd)return this.setNext(`quoted-scalar`);t=this.buffer.length}return yield*this.pushToIndex(t+1,!1),this.flowLevel?`flow`:`doc`}*parseBlockScalarHeader(){this.blockScalarIndent=-1,this.blockScalarKeep=!1;let e=this.pos;for(;;){let t=this.buffer[++e];if(t===`+`)this.blockScalarKeep=!0;else if(t>`0`&&t<=`9`)this.blockScalarIndent=Number(t)-1;else if(t!==`-`)break}return yield*this.pushUntil(e=>H(e)||e===`#`)}*parseBlockScalar(){let e=this.pos-1,t=0,n;loop:for(let r=this.pos;n=this.buffer[r];++r)switch(n){case` `:t+=1;break;case`
`:e=r,t=0;break;case`\r`:{let e=this.buffer[r+1];if(!e&&!this.atEnd)return this.setNext(`block-scalar`);if(e===`
`)break}default:break loop}if(!n&&!this.atEnd)return this.setNext(`block-scalar`);if(t>=this.indentNext){this.indentNext=this.blockScalarIndent===-1?t:this.blockScalarIndent+(this.indentNext===0?1:this.indentNext);do{let t=this.continueScalar(e+1);if(t===-1)break;e=this.buffer.indexOf(`
`,t)}while(e!==-1);if(e===-1){if(!this.atEnd)return this.setNext(`block-scalar`);e=this.buffer.length}}let r=e+1;for(n=this.buffer[r];n===` `;)n=this.buffer[++r];if(n===`	`){for(;n===`	`||n===` `||n===`\r`||n===`
`;)n=this.buffer[++r];e=r-1}else if(!this.blockScalarKeep)do{let n=e-1,r=this.buffer[n];r===`\r`&&(r=this.buffer[--n]);let i=n;for(;r===` `;)r=this.buffer[--n];if(r===`
`&&n>=this.pos&&n+1+t>i)e=n;else break}while(1);return yield``,yield*this.pushToIndex(e+1,!0),yield*this.parseLineStart()}*parsePlainScalar(){let e=this.flowLevel>0,t=this.pos-1,n=this.pos-1,r;for(;r=this.buffer[++n];)if(r===`:`){let r=this.buffer[n+1];if(H(r)||e&&oi.has(r))break;t=n}else if(H(r)){let i=this.buffer[n+1];if(r===`\r`&&(i===`
`?(n+=1,r=`
`,i=this.buffer[n+1]):t=n),i===`#`||e&&oi.has(i))break;if(r===`
`){let e=this.continueScalar(n+1);if(e===-1)break;n=Math.max(n,e-2)}}else{if(e&&oi.has(r))break;t=n}return!r&&!this.atEnd?this.setNext(`plain-scalar`):(yield``,yield*this.pushToIndex(t+1,!0),e?`flow`:`doc`)}*pushCount(e){return e>0?(yield this.buffer.substr(this.pos,e),this.pos+=e,e):0}*pushToIndex(e,t){let n=this.buffer.slice(this.pos,e);return n?(yield n,this.pos+=n.length,n.length):(t&&(yield``),0)}*pushIndicators(){let e=0;loop:for(;;){switch(this.charAt(0)){case`!`:e+=yield*this.pushTag(),e+=yield*this.pushSpaces(!0);continue loop;case`&`:e+=yield*this.pushUntil(ci),e+=yield*this.pushSpaces(!0);continue loop;case`-`:case`?`:case`:`:{let t=this.flowLevel>0,n=this.charAt(1);if(H(n)||t&&oi.has(n)){t?this.flowKey&&=!1:this.indentNext=this.indentValue+1,e+=yield*this.pushCount(1),e+=yield*this.pushSpaces(!0);continue loop}}}break loop}return e}*pushTag(){if(this.charAt(1)===`<`){let e=this.pos+2,t=this.buffer[e];for(;!H(t)&&t!==`>`;)t=this.buffer[++e];return yield*this.pushToIndex(t===`>`?e+1:e,!1)}{let e=this.pos+1,t=this.buffer[e];for(;t;)if(ai.has(t))t=this.buffer[++e];else if(t===`%`&&ii.has(this.buffer[e+1])&&ii.has(this.buffer[e+2]))t=this.buffer[e+=3];else break;return yield*this.pushToIndex(e,!1)}}*pushNewline(){let e=this.buffer[this.pos];return e===`
`?yield*this.pushCount(1):e===`\r`&&this.charAt(1)===`
`?yield*this.pushCount(2):0}*pushSpaces(e){let t=this.pos-1,n;do n=this.buffer[++t];while(n===` `||e&&n===`	`);let r=t-this.pos;return r>0&&(yield this.buffer.substr(this.pos,r),this.pos=t),r}*pushUntil(e){let t=this.pos,n=this.buffer[t];for(;!e(n);)n=this.buffer[++t];return yield*this.pushToIndex(t,!1)}},ui=class{constructor(){this.lineStarts=[],this.addNewLine=e=>this.lineStarts.push(e),this.linePos=e=>{let t=0,n=this.lineStarts.length;for(;t<n;){let r=t+n>>1;this.lineStarts[r]<e?t=r+1:n=r}if(this.lineStarts[t]===e)return{line:t+1,col:1};if(t===0)return{line:0,col:e};let r=this.lineStarts[t-1];return{line:t,col:e-r+1}}}};function U(e,t){for(let n=0;n<e.length;++n)if(e[n].type===t)return!0;return!1}function di(e){for(let t=0;t<e.length;++t)switch(e[t].type){case`space`:case`comment`:case`newline`:break;default:return t}return-1}function fi(e){switch(e?.type){case`alias`:case`scalar`:case`single-quoted-scalar`:case`double-quoted-scalar`:case`flow-collection`:return!0;default:return!1}}function pi(e){switch(e.type){case`document`:return e.start;case`block-map`:{let t=e.items[e.items.length-1];return t.sep??t.start}case`block-seq`:return e.items[e.items.length-1].start;default:return[]}}function mi(e){if(e.length===0)return[];let t=e.length;loop:for(;--t>=0;)switch(e[t].type){case`doc-start`:case`explicit-key-ind`:case`map-value-ind`:case`seq-item-ind`:case`newline`:break loop}for(;e[++t]?.type===`space`;);return e.splice(t,e.length)}function hi(e,t){if(t.length<1e5)Array.prototype.push.apply(e,t);else for(let n=0;n<t.length;++n)e.push(t[n])}function gi(e){if(e.start.type===`flow-seq-start`)for(let t of e.items)t.sep&&!t.value&&!U(t.start,`explicit-key-ind`)&&!U(t.sep,`map-value-ind`)&&(t.key&&(t.value=t.key),delete t.key,fi(t.value)?t.value.end?hi(t.value.end,t.sep):t.value.end=t.sep:hi(t.start,t.sep),delete t.sep)}var _i=class{constructor(e){this.atNewLine=!0,this.atScalar=!1,this.indent=0,this.offset=0,this.onKeyLine=!1,this.stack=[],this.source=``,this.type=``,this.lexer=new li,this.onNewLine=e}*parse(e,t=!1){this.onNewLine&&this.offset===0&&this.onNewLine(0);for(let n of this.lexer.lex(e,t))yield*this.next(n);t||(yield*this.end())}*next(e){if(this.source=e,this.atScalar){this.atScalar=!1,yield*this.step(),this.offset+=e.length;return}let t=ri(e);if(!t){let t=`Not a YAML token: ${e}`;yield*this.pop({type:`error`,offset:this.offset,message:t,source:e}),this.offset+=e.length}else if(t===`scalar`)this.atNewLine=!1,this.atScalar=!0,this.type=`scalar`;else{switch(this.type=t,yield*this.step(),t){case`newline`:this.atNewLine=!0,this.indent=0,this.onNewLine&&this.onNewLine(this.offset+e.length);break;case`space`:this.atNewLine&&e[0]===` `&&(this.indent+=e.length);break;case`explicit-key-ind`:case`map-value-ind`:case`seq-item-ind`:this.atNewLine&&(this.indent+=e.length);break;case`doc-mode`:case`flow-error-end`:return;default:this.atNewLine=!1}this.offset+=e.length}}*end(){for(;this.stack.length>0;)yield*this.pop()}get sourceToken(){return{type:this.type,offset:this.offset,indent:this.indent,source:this.source}}*step(){let e=this.peek(1);if(this.type===`doc-end`&&e?.type!==`doc-end`){for(;this.stack.length>0;)yield*this.pop();this.stack.push({type:`doc-end`,offset:this.offset,source:this.source})}else{if(!e)return yield*this.stream();switch(e.type){case`document`:return yield*this.document(e);case`alias`:case`scalar`:case`single-quoted-scalar`:case`double-quoted-scalar`:return yield*this.scalar(e);case`block-scalar`:return yield*this.blockScalar(e);case`block-map`:return yield*this.blockMap(e);case`block-seq`:return yield*this.blockSequence(e);case`flow-collection`:return yield*this.flowCollection(e);case`doc-end`:return yield*this.documentEnd(e)}yield*this.pop()}}peek(e){return this.stack[this.stack.length-e]}*pop(e){let t=e??this.stack.pop();if(!t)yield{type:`error`,offset:this.offset,source:``,message:`Tried to pop an empty stack`};else if(this.stack.length===0)yield t;else{let e=this.peek(1);switch(t.type===`block-scalar`?t.indent=`indent`in e?e.indent:0:t.type===`flow-collection`&&e.type===`document`&&(t.indent=0),t.type===`flow-collection`&&gi(t),e.type){case`document`:e.value=t;break;case`block-scalar`:e.props.push(t);break;case`block-map`:{let n=e.items[e.items.length-1];if(n.value){e.items.push({start:[],key:t,sep:[]}),this.onKeyLine=!0;return}if(n.sep)n.value=t;else{Object.assign(n,{key:t,sep:[]}),this.onKeyLine=!n.explicitKey;return}break}case`block-seq`:{let n=e.items[e.items.length-1];n.value?e.items.push({start:[],value:t}):n.value=t;break}case`flow-collection`:{let n=e.items[e.items.length-1];!n||n.value?e.items.push({start:[],key:t,sep:[]}):n.sep?n.value=t:Object.assign(n,{key:t,sep:[]});return}default:yield*this.pop(),yield*this.pop(t)}if((e.type===`document`||e.type===`block-map`||e.type===`block-seq`)&&(t.type===`block-map`||t.type===`block-seq`)){let n=t.items[t.items.length-1];n&&!n.sep&&!n.value&&n.start.length>0&&di(n.start)===-1&&(t.indent===0||n.start.every(e=>e.type!==`comment`||e.indent<t.indent))&&(e.type===`document`?e.end=n.start:e.items.push({start:n.start}),t.items.splice(-1,1))}}}*stream(){switch(this.type){case`directive-line`:yield{type:`directive`,offset:this.offset,source:this.source};return;case`byte-order-mark`:case`space`:case`comment`:case`newline`:yield this.sourceToken;return;case`doc-mode`:case`doc-start`:{let e={type:`document`,offset:this.offset,start:[]};this.type===`doc-start`&&e.start.push(this.sourceToken),this.stack.push(e);return}}yield{type:`error`,offset:this.offset,message:`Unexpected ${this.type} token in YAML stream`,source:this.source}}*document(e){if(e.value)return yield*this.lineEnd(e);switch(this.type){case`doc-start`:di(e.start)===-1?e.start.push(this.sourceToken):(yield*this.pop(),yield*this.step());return;case`anchor`:case`tag`:case`space`:case`comment`:case`newline`:e.start.push(this.sourceToken);return}let t=this.startBlockValue(e);t?this.stack.push(t):yield{type:`error`,offset:this.offset,message:`Unexpected ${this.type} token in YAML document`,source:this.source}}*scalar(e){if(this.type===`map-value-ind`){let t=mi(pi(this.peek(2))),n;e.end?(n=e.end,n.push(this.sourceToken),delete e.end):n=[this.sourceToken];let r={type:`block-map`,offset:e.offset,indent:e.indent,items:[{start:t,key:e,sep:n}]};this.onKeyLine=!0,this.stack[this.stack.length-1]=r}else yield*this.lineEnd(e)}*blockScalar(e){switch(this.type){case`space`:case`comment`:case`newline`:e.props.push(this.sourceToken);return;case`scalar`:if(e.source=this.source,this.atNewLine=!0,this.indent=0,this.onNewLine){let e=this.source.indexOf(`
`)+1;for(;e!==0;)this.onNewLine(this.offset+e),e=this.source.indexOf(`
`,e)+1}yield*this.pop();break;default:yield*this.pop(),yield*this.step()}}*blockMap(e){let t=e.items[e.items.length-1];switch(this.type){case`newline`:if(this.onKeyLine=!1,t.value){let n=`end`in t.value?t.value.end:void 0;(Array.isArray(n)?n[n.length-1]:void 0)?.type===`comment`?n?.push(this.sourceToken):e.items.push({start:[this.sourceToken]})}else t.sep?t.sep.push(this.sourceToken):t.start.push(this.sourceToken);return;case`space`:case`comment`:if(t.value)e.items.push({start:[this.sourceToken]});else if(t.sep)t.sep.push(this.sourceToken);else{if(this.atIndentedComment(t.start,e.indent)){let n=e.items[e.items.length-2]?.value?.end;if(Array.isArray(n)){hi(n,t.start),n.push(this.sourceToken),e.items.pop();return}}t.start.push(this.sourceToken)}return}if(this.indent>=e.indent){let n=!this.onKeyLine&&this.indent===e.indent,r=n&&(t.sep||t.explicitKey)&&this.type!==`seq-item-ind`,i=[];if(r&&t.sep&&!t.value){let n=[];for(let r=0;r<t.sep.length;++r){let i=t.sep[r];switch(i.type){case`newline`:n.push(r);break;case`space`:break;case`comment`:i.indent>e.indent&&(n.length=0);break;default:n.length=0}}n.length>=2&&(i=t.sep.splice(n[1]))}switch(this.type){case`anchor`:case`tag`:r||t.value?(i.push(this.sourceToken),e.items.push({start:i}),this.onKeyLine=!0):t.sep?t.sep.push(this.sourceToken):t.start.push(this.sourceToken);return;case`explicit-key-ind`:!t.sep&&!t.explicitKey?(t.start.push(this.sourceToken),t.explicitKey=!0):r||t.value?(i.push(this.sourceToken),e.items.push({start:i,explicitKey:!0})):this.stack.push({type:`block-map`,offset:this.offset,indent:this.indent,items:[{start:[this.sourceToken],explicitKey:!0}]}),this.onKeyLine=!0;return;case`map-value-ind`:if(t.explicitKey){if(!t.sep){if(U(t.start,`newline`))Object.assign(t,{key:null,sep:[this.sourceToken]});else{let e=mi(t.start);this.stack.push({type:`block-map`,offset:this.offset,indent:this.indent,items:[{start:e,key:null,sep:[this.sourceToken]}]})}}else if(t.value)e.items.push({start:[],key:null,sep:[this.sourceToken]});else if(U(t.sep,`map-value-ind`))this.stack.push({type:`block-map`,offset:this.offset,indent:this.indent,items:[{start:i,key:null,sep:[this.sourceToken]}]});else if(fi(t.key)&&!U(t.sep,`newline`)){let e=mi(t.start),n=t.key,r=t.sep;r.push(this.sourceToken),delete t.key,delete t.sep,this.stack.push({type:`block-map`,offset:this.offset,indent:this.indent,items:[{start:e,key:n,sep:r}]})}else i.length>0?t.sep=t.sep.concat(i,this.sourceToken):t.sep.push(this.sourceToken)}else t.sep?t.value||r?e.items.push({start:i,key:null,sep:[this.sourceToken]}):U(t.sep,`map-value-ind`)?this.stack.push({type:`block-map`,offset:this.offset,indent:this.indent,items:[{start:[],key:null,sep:[this.sourceToken]}]}):t.sep.push(this.sourceToken):Object.assign(t,{key:null,sep:[this.sourceToken]});this.onKeyLine=!0;return;case`alias`:case`scalar`:case`single-quoted-scalar`:case`double-quoted-scalar`:{let n=this.flowScalar(this.type);r||t.value?(e.items.push({start:i,key:n,sep:[]}),this.onKeyLine=!0):t.sep?this.stack.push(n):(Object.assign(t,{key:n,sep:[]}),this.onKeyLine=!0);return}default:{let r=this.startBlockValue(e);if(r){if(r.type===`block-seq`){if(!t.explicitKey&&t.sep&&!U(t.sep,`newline`)){yield*this.pop({type:`error`,offset:this.offset,message:`Unexpected block-seq-ind on same line with key`,source:this.source});return}}else n&&e.items.push({start:i});this.stack.push(r);return}}}}yield*this.pop(),yield*this.step()}*blockSequence(e){let t=e.items[e.items.length-1];switch(this.type){case`newline`:if(t.value){let n=`end`in t.value?t.value.end:void 0;(Array.isArray(n)?n[n.length-1]:void 0)?.type===`comment`?n?.push(this.sourceToken):e.items.push({start:[this.sourceToken]})}else t.start.push(this.sourceToken);return;case`space`:case`comment`:if(t.value)e.items.push({start:[this.sourceToken]});else{if(this.atIndentedComment(t.start,e.indent)){let n=e.items[e.items.length-2]?.value?.end;if(Array.isArray(n)){hi(n,t.start),n.push(this.sourceToken),e.items.pop();return}}t.start.push(this.sourceToken)}return;case`anchor`:case`tag`:if(t.value||this.indent<=e.indent)break;t.start.push(this.sourceToken);return;case`seq-item-ind`:if(this.indent!==e.indent)break;t.value||U(t.start,`seq-item-ind`)?e.items.push({start:[this.sourceToken]}):t.start.push(this.sourceToken);return}if(this.indent>e.indent){let t=this.startBlockValue(e);if(t){this.stack.push(t);return}}yield*this.pop(),yield*this.step()}*flowCollection(e){let t=e.items[e.items.length-1];if(this.type===`flow-error-end`){let e;do yield*this.pop(),e=this.peek(1);while(e?.type===`flow-collection`)}else if(e.end.length===0){switch(this.type){case`comma`:case`explicit-key-ind`:!t||t.sep?e.items.push({start:[this.sourceToken]}):t.start.push(this.sourceToken);return;case`map-value-ind`:!t||t.value?e.items.push({start:[],key:null,sep:[this.sourceToken]}):t.sep?t.sep.push(this.sourceToken):Object.assign(t,{key:null,sep:[this.sourceToken]});return;case`space`:case`comment`:case`newline`:case`anchor`:case`tag`:!t||t.value?e.items.push({start:[this.sourceToken]}):t.sep?t.sep.push(this.sourceToken):t.start.push(this.sourceToken);return;case`alias`:case`scalar`:case`single-quoted-scalar`:case`double-quoted-scalar`:{let n=this.flowScalar(this.type);!t||t.value?e.items.push({start:[],key:n,sep:[]}):t.sep?this.stack.push(n):Object.assign(t,{key:n,sep:[]});return}case`flow-map-end`:case`flow-seq-end`:e.end.push(this.sourceToken);return}let n=this.startBlockValue(e);n?this.stack.push(n):(yield*this.pop(),yield*this.step())}else{let t=this.peek(2);if(t.type===`block-map`&&(this.type===`map-value-ind`&&t.indent===e.indent||this.type===`newline`&&!t.items[t.items.length-1].sep))yield*this.pop(),yield*this.step();else if(this.type===`map-value-ind`&&t.type!==`flow-collection`){let n=mi(pi(t));gi(e);let r=e.end.splice(1,e.end.length);r.push(this.sourceToken);let i={type:`block-map`,offset:e.offset,indent:e.indent,items:[{start:n,key:e,sep:r}]};this.onKeyLine=!0,this.stack[this.stack.length-1]=i}else yield*this.lineEnd(e)}}flowScalar(e){if(this.onNewLine){let e=this.source.indexOf(`
`)+1;for(;e!==0;)this.onNewLine(this.offset+e),e=this.source.indexOf(`
`,e)+1}return{type:e,offset:this.offset,indent:this.indent,source:this.source}}startBlockValue(e){switch(this.type){case`alias`:case`scalar`:case`single-quoted-scalar`:case`double-quoted-scalar`:return this.flowScalar(this.type);case`block-scalar-header`:return{type:`block-scalar`,offset:this.offset,indent:this.indent,props:[this.sourceToken],source:``};case`flow-map-start`:case`flow-seq-start`:return{type:`flow-collection`,offset:this.offset,indent:this.indent,start:this.sourceToken,items:[],end:[]};case`seq-item-ind`:return{type:`block-seq`,offset:this.offset,indent:this.indent,items:[{start:[this.sourceToken]}]};case`explicit-key-ind`:{this.onKeyLine=!0;let t=mi(pi(e));return t.push(this.sourceToken),{type:`block-map`,offset:this.offset,indent:this.indent,items:[{start:t,explicitKey:!0}]}}case`map-value-ind`:{this.onKeyLine=!0;let t=mi(pi(e));return{type:`block-map`,offset:this.offset,indent:this.indent,items:[{start:t,key:null,sep:[this.sourceToken]}]}}}return null}atIndentedComment(e,t){return this.type!==`comment`||this.indent<=t?!1:e.every(e=>e.type===`newline`||e.type===`space`)}*documentEnd(e){this.type!==`doc-mode`&&(e.end?e.end.push(this.sourceToken):e.end=[this.sourceToken],this.type===`newline`&&(yield*this.pop()))}*lineEnd(e){switch(this.type){case`comma`:case`doc-start`:case`doc-end`:case`flow-seq-end`:case`flow-map-end`:case`map-value-ind`:yield*this.pop(),yield*this.step();break;case`newline`:this.onKeyLine=!1;default:e.end?e.end.push(this.sourceToken):e.end=[this.sourceToken],this.type===`newline`&&(yield*this.pop())}}};function vi(e){let t=e.prettyErrors!==!1;return{lineCounter:e.lineCounter||t&&new ui||null,prettyErrors:t}}function yi(e,t={}){let{lineCounter:n,prettyErrors:r}=vi(t),i=new _i(n?.addNewLine),a=new Zr(t),o=null;for(let t of a.compose(i.parse(e),!0,e.length))if(!o)o=t;else if(o.options.logLevel!==`silent`){o.errors.push(new pr(t.range.slice(0,2),`MULTIPLE_DOCS`,`Source contains multiple documents; please use YAML.parseAllDocuments()`));break}return r&&n&&(o.errors.forEach(hr(e,n)),o.warnings.forEach(hr(e,n))),o}function bi(e,t,n){let r;typeof t==`function`?r=t:n===void 0&&t&&typeof t==`object`&&(n=t);let i=yi(e,n);if(!i)return null;if(i.warnings.forEach(e=>Jt(i.options.logLevel,e)),i.errors.length>0){if(i.options.logLevel!==`silent`)throw i.errors[0];i.errors=[]}return i.toJS(Object.assign({reviver:r},n))}function xi(e){try{return{ok:!0,value:bi(e)}}catch(e){return{ok:!1,errors:[`file: the settings at the top are not valid YAML (${e instanceof Error?e.message.split(`
`)[0]??`unreadable`:`unreadable`})`]}}}var Si=/^---\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n([\s\S]*))?$/;function Ci(e,t){let n=Si.exec(t.charCodeAt(0)===65279?t.slice(1):t);if(!n)return{ok:!1,errors:[`file: must start with a line of --- , the settings, and another line of ---`]};let r=xi(n[1]??``);if(!r.ok)return r;if(typeof r.value!=`object`||r.value===null||Array.isArray(r.value))return{ok:!1,errors:[`file: the settings at the top must be a list of name: value lines`]};let i=oe.safeParse({...r.value,body:(n[2]??``).trim()});if(!i.success)return{ok:!1,errors:l(i.error)};let a=e.replace(/^.*[\\/]/,``).replace(/\.md$/,``);return i.data.id===a?{ok:!0,value:i.data}:{ok:!1,errors:[`id: is "${i.data.id}" but the file is named "${a}.md". They must match`]}}function wi(e){let t=[],n=[];for(let[r,i]of Object.entries(e)){let e=Ci(r,i);e.ok?t.push(e.value):n.push({file:r,errors:e.errors})}return t.sort((e,t)=>e.order-t.order||e.id.localeCompare(t.id)),Ti(t,n)}function Ti(e,t){let n=new Set(e.map(e=>e.id)),r=new Map;for(let t of e){let e=t.opensAfter.filter(e=>!n.has(e));e.length>0&&r.set(t.id,`opensAfter: no lesson is called ${e.join(`, `)}`)}let i=new Map;for(let t of e)t.code!==void 0&&i.set(t.code,[...i.get(t.code)??[],t.id]);for(let[e,t]of i)if(!(t.length<2))for(let n of t)r.has(n)||r.set(n,`code: ${e} is used by ${t.join(` and `)}`);let a=new Set,o=!0;for(;o;){o=!1;for(let t of e)a.has(t.id)||r.has(t.id)||t.opensAfter.every(e=>a.has(e))&&(a.add(t.id),o=!0)}for(let t of e)!a.has(t.id)&&!r.has(t.id)&&r.set(t.id,`opensAfter: this lesson can never open, because a lesson it waits for can never open`);for(let[e,n]of r)t.push({file:`${e}.md`,errors:[n]});return{lessons:e.filter(e=>!r.has(e.id)),problems:t}}var Ei=wi(Object.assign({"../../../../content/lessons/born-early-positioning.md":xe,"../../../../content/lessons/comfort-and-movement.md":Se,"../../../../content/lessons/corrected-age.md":Ce,"../../../../content/lessons/cues-ready-to-play.md":we,"../../../../content/lessons/cues-to-pause-or-stop.md":Te,"../../../../content/lessons/different-starting-points.md":Ee,"../../../../content/lessons/feeling-confident.md":De,"../../../../content/lessons/first-tries.md":Oe,"../../../../content/lessons/fit-it-into-your-day.md":ke,"../../../../content/lessons/head-turns.md":Ae,"../../../../content/lessons/keep-it-going.md":je,"../../../../content/lessons/on-your-chest.md":Me,"../../../../content/lessons/physically-difficult.md":Ne,"../../../../content/lessons/positions-to-try.md":Pe,"../../../../content/lessons/safe-setup.md":Fe,"../../../../content/lessons/small-wins.md":Ie,"../../../../content/lessons/spit-up.md":Le,"../../../../content/lessons/tubes-and-oxygen.md":Re,"../../../../content/lessons/what-counts-as-tummy-time.md":ze,"../../../../content/lessons/what-progress-looks-like.md":Be,"../../../../content/lessons/when-and-how-long.md":Ve,"../../../../content/lessons/when-baby-cries.md":He,"../../../../content/lessons/when-to-begin.md":Ue,"../../../../content/lessons/why-tummy-time.md":We}));function Di(e,t,n,r=new Set([e.id])){let i=[];for(let a of e.opensAfter){if(n.includes(a)||r.has(a))continue;r.add(a);let e=t.find(e=>e.id===a);e?.planned?i.push(...Di(e,t,n,r)):i.push(a)}return i}function Oi(e,t,n){return!e.planned&&Di(e,n,t).length===0}function ki(e,t,n){if(n.includes(e.id))return{kind:`done`};if(e.planned)return{kind:`planned`};if(!Oi(e,n,t)){let r=Di(e,t,n);return{kind:`locked`,after:t.filter(e=>r.includes(e.id))}}return{kind:`open`}}function Ai(e,t){let n=e.filter(e=>!e.planned);return{done:n.filter(e=>t.includes(e.id)).length,total:n.length}}function ji(e,t,n){return e.find(e=>!t.includes(e.id)&&Oi(e,t,n))}function Mi(){let[e,t]=(0,E.useState)(!0),[n,r]=(0,E.useState)(void 0);return(0,E.useLayoutEffect)(()=>{let e=document.querySelector(`.app-header`);if(!e)return;let t=e.closest(`.app-scroll`),n=0,i=()=>{n=0;let i=t?t.getBoundingClientRect().top:0;r(Math.max(i,e.getBoundingClientRect().bottom))};i();let a=()=>{n||=window.requestAnimationFrame(i)};return t?.addEventListener(`scroll`,a,{passive:!0}),()=>{t?.removeEventListener(`scroll`,a),n&&window.cancelAnimationFrame(n)}},[]),(0,E.useEffect)(()=>{let e=window.setTimeout(()=>{t(!1)},3500);return()=>{window.clearTimeout(e)}},[]),e?(0,D.jsxs)(`div`,{className:`done-toast`,"aria-hidden":`true`,style:n===void 0?void 0:{top:`calc(${String(n)}px + var(--space-2))`},children:[(0,D.jsx)(`span`,{className:`done-toast__icon`,children:(0,D.jsx)(C,{name:`check`,size:20})}),w.lessons.doneToast]}):null}function Ni({videoUrl:e,captionsUrl:t,transcript:n,videoPlanned:r,scene:i,tone:a,headingId:o,onMedia:s}){return e&&t?(0,D.jsxs)(`section`,{className:`stack`,"aria-labelledby":o,children:[(0,D.jsx)(`h2`,{id:o,children:w.lessons.video}),(0,D.jsx)(`video`,{className:`lesson-video`,controls:!0,playsInline:!0,preload:`metadata`,src:ee(e),onPlay:()=>s?.(`play`),children:(0,D.jsx)(`track`,{kind:`captions`,src:ee(t),srcLang:`en`,label:w.lessons.captionsLabel,default:!0})}),n?(0,D.jsxs)(`details`,{className:`transcript`,onToggle:e=>{e.currentTarget.open&&s?.(`transcript`)},children:[(0,D.jsx)(`summary`,{children:w.lessons.transcript}),(0,D.jsx)(`p`,{children:n})]}):null]}):r?(0,D.jsxs)(`section`,{className:`video-slot`,"aria-labelledby":o,children:[(0,D.jsxs)(`div`,{className:`video-slot__poster`,"aria-hidden":`true`,children:[(0,D.jsx)(ue,{scene:i,tone:a}),(0,D.jsx)(`span`,{className:`video-slot__play`,children:(0,D.jsx)(C,{name:`play`,size:28})})]}),(0,D.jsxs)(`div`,{className:`video-slot__text`,children:[(0,D.jsx)(`h2`,{id:o,children:w.lessons.videoSoon}),(0,D.jsxs)(`p`,{children:[(0,D.jsx)(`strong`,{children:w.lessons.videoPlannedLabel}),` `,r]}),(0,D.jsxs)(`p`,{className:`fine-print`,children:[w.lessons.videoSoonBody,` `,w.lessons.captionsSoon]})]})]}):null}function Pi({scene:e,tone:t=0,photo:n,className:r,caption:i}){let[a,o]=(0,E.useState)(null),s=a!==null&&a===n?.src,c=[`photo-slot`,r].filter(Boolean).join(` `),l=n!==void 0&&!s;return(0,D.jsxs)(D.Fragment,{children:[(0,D.jsx)(`div`,{className:c,children:l?(0,D.jsx)(`img`,{className:`photo-slot__img`,src:n.src,alt:n.alt,loading:`lazy`,decoding:`async`,onError:()=>{o(n.src)}}):n===void 0?(0,D.jsx)(ue,{scene:e,tone:t}):(0,D.jsx)(ce,{scene:e,tone:t,alt:n.alt})}),l?i:null]})}function Fi({check:e,number:t,onAnswer:n}){let[r,i]=(0,E.useState)(null),a=(0,E.useId)(),o=r!==null&&e.choices[r]?.right===!0;return(0,D.jsxs)(`fieldset`,{className:`check`,children:[(0,D.jsxs)(`legend`,{className:`check__question`,children:[t===void 0?null:(0,D.jsx)(`span`,{className:`check__num`,"aria-hidden":`true`,children:t}),e.question]}),(0,D.jsx)(`div`,{className:`check__choices`,children:e.choices.map((e,t)=>{let o=r===t,s=o?e.right?` check__choice--right`:` check__choice--wrong`:``;return(0,D.jsxs)(`label`,{className:`check__choice${s}`,children:[(0,D.jsx)(`input`,{type:`radio`,name:a,className:`choice__input`,checked:o,onChange:()=>{i(t),n?.(t)}}),(0,D.jsx)(`span`,{className:`check__mark`,"aria-hidden":`true`,children:o?(0,D.jsx)(C,{name:e.right?`check`:`close`,size:16}):null}),(0,D.jsx)(`span`,{children:e.text})]},t)})}),(0,D.jsx)(`div`,{className:`check__feedback`,role:`status`,children:r===null?null:(0,D.jsxs)(`p`,{className:o?`check__result check__result--right`:`check__result`,children:[(0,D.jsx)(`strong`,{children:o?w.lessons.checkRight:w.lessons.checkNotQuite}),` `,o?e.explain:w.lessons.checkTryAnother]})})]})}function Ii({steps:e,first:t=1}){return(0,D.jsx)(`ol`,{className:`steps`,role:`list`,start:t===1?void 0:t,style:t===1?void 0:{counterReset:`step ${String(t-1)}`},children:e.map((e,t)=>e.text.startsWith(`CARE TEAM:`)?(0,D.jsx)(`li`,{className:`steps__item steps__item--gap`,children:(0,D.jsxs)(`p`,{children:[(0,D.jsxs)(`strong`,{children:[w.lessons.careTeamNote,`:`]}),` `,e.text.slice(10).trim()]})},t):(0,D.jsxs)(`li`,{className:`steps__item`,children:[(0,D.jsx)(`p`,{children:e.text}),e.image&&e.alt?(0,D.jsx)(`img`,{className:`step-image`,src:ee(e.image),alt:e.alt,loading:`lazy`}):null]},t))})}function Li(e){let t={lessonId:e.id,contentVersion:e.version};return{start:()=>{T({type:`lesson_start`,...t})},finish:()=>{T({type:`lesson_finish`,...t})},screen:e=>{T({type:`screen_view`,...t,screen:e})},answer:(e,n)=>{T({type:`check_answer`,...t,itemId:e,choice:`choice-${String(n+1)}`})},offered:()=>{T({type:`activity_offered`,...t})},choice:e=>{T({type:`activity_choice`,...t,choice:e})},how:e=>{T({type:`activity_how`,...t,how:e})},media:e=>{T({type:`media_action`,...t,action:e})}}}function Ri(){return(0,D.jsxs)(`span`,{className:`tag tag--draft`,children:[w.lessons.draftTag,(0,D.jsx)(`span`,{className:`visually-hidden`,children:w.lessons.draftTagRest})]})}function zi(e,t){if(!t)return 0;let n=e.findIndex(e=>e.type===t);return n<0?0:n}function Bi({lesson:e,screens:t,next:n,step:r=null}){let[i,a]=(0,E.useState)(()=>zi(t,r)),o=(0,E.useRef)(null),s=(0,E.useRef)(!1),c=t[i],l=(0,E.useMemo)(()=>Li(e),[e]);(0,E.useEffect)(()=>{l.start()},[l]),(0,E.useEffect)(()=>{l.screen(i+1)},[l,i]),(0,E.useEffect)(()=>{if(!s.current)return;let e=o.current??document.querySelector(`main h1`),t=e?.closest(`.app-scroll`);t&&(t.scrollTop=0),e?.focus()},[i]);let u=e=>{s.current=!0,a(Math.max(0,Math.min(t.length-1,e)))},d=()=>{u(i+1)};if(!c)return null;let p=e.order;return(0,D.jsxs)(f,{title:e.title,children:[(0,D.jsx)(Vi,{n:i+1,total:t.length,draft:e.status===`placeholder`}),(0,D.jsxs)(`div`,{className:`guided`,children:[c.type===`intro`?(0,D.jsxs)(`section`,{className:`guided__screen stack`,children:[(0,D.jsx)(Wi,{scene:c.picture??`welcome`,tone:p,photo:c.photo}),c.text?(0,D.jsx)(`p`,{className:`lead`,children:c.text}):(0,D.jsxs)(`section`,{className:`soft-card soft-card--teal`,children:[(0,D.jsx)(`h2`,{className:`kicker`,children:w.lessons.goal}),(0,D.jsx)(`p`,{className:`lead`,children:e.goal})]}),(0,D.jsx)(_,{block:!0,large:!0,onClick:d,children:w.guided.start})]}):null,c.type===`learn`?(0,D.jsx)(Ki,{screen:c,headingRef:o,tone:p,practiceNext:t[i+1]?.type===`sort`,onNext:d,onMedia:l.media}):null,c.type===`sort`?(0,D.jsx)(qi,{screen:c,headingRef:o,tone:p,onNext:d,onAnswer:(e,t)=>{l.answer(`picture-${String(e+1)}`,c.groups.indexOf(t))}},i):null,c.type===`remember`?(0,D.jsxs)(`section`,{className:`guided__screen stack`,children:[(0,D.jsx)(`h2`,{ref:o,tabIndex:-1,children:w.guided.rememberTitle}),(0,D.jsx)(`div`,{className:`remember`,children:c.panels.map((e,t)=>(0,D.jsxs)(`div`,{className:`remember__panel`,children:[e.picture||e.photo?(0,D.jsx)(Wi,{scene:e.picture??`welcome`,tone:p+t,photo:e.photo}):null,(0,D.jsx)(`h3`,{children:e.heading}),(0,D.jsx)(`p`,{children:e.text})]},t))}),c.note?(0,D.jsx)(v,{kind:`info`,children:c.note}):null,(0,D.jsx)(_,{block:!0,large:!0,onClick:d,children:w.guided.gotIt})]}):null,c.type===`steps`?(0,D.jsxs)(`section`,{className:`guided__screen stack`,children:[(0,D.jsx)(`h2`,{ref:o,tabIndex:-1,children:w.lessons.steps}),(0,D.jsx)(Ii,{steps:c.steps,first:Hi(t,i)+1}),(0,D.jsx)(_,{block:!0,large:!0,onClick:d,children:w.guided.next})]}):null,c.type===`check`?(0,D.jsx)(Ji,{screen:c,headingRef:o,onNext:d,onAnswer:e=>{l.answer(`check-${String(Ui(t,i))}`,e)}},i):null,c.type===`try`?(0,D.jsx)(Yi,{screen:c,lessonId:e.id,events:l,headingRef:o,tone:p,onNext:d}):null,c.type===`finish`?(0,D.jsx)(Zi,{screen:c,lesson:e,next:n,headingRef:o,tone:p,onFinish:l.finish}):null]}),i>0&&c.type!==`finish`?(0,D.jsx)(_,{variant:`secondary`,onClick:()=>{u(i-1)},children:w.guided.back}):null,e.status===`placeholder`?(0,D.jsx)(`div`,{className:`page-draft`,children:(0,D.jsx)(be,{draft:!0})}):null]})}function Vi({n:e,total:t,draft:n}){return(0,D.jsxs)(`div`,{className:`guided-progress`,children:[(0,D.jsxs)(`p`,{className:`guided-progress__text`,children:[(0,D.jsx)(`span`,{children:x(w.guided.progress,{n:e,total:t})}),n?(0,D.jsxs)(D.Fragment,{children:[` `,(0,D.jsx)(Ri,{})]}):null]}),(0,D.jsx)(se,{done:e-1,total:t})]})}function Hi(e,t){return e.slice(0,t).reduce((e,t)=>e+(t.type===`steps`?t.steps.length:0),0)}function Ui(e,t){return e.slice(0,t+1).filter(e=>e.type===`check`).length}function Wi({scene:e,tone:t,photo:n}){let r=n?w.photoAlt[n.alt]:void 0;return!n||!r?(0,D.jsx)(ue,{scene:e,tone:t}):(0,D.jsx)(`figure`,{className:`screen-photo`,children:(0,D.jsx)(Pi,{scene:e,tone:t,photo:{src:ee(n.src),alt:r},caption:(0,D.jsx)(`figcaption`,{className:`fine-print`,children:x(w.guided.photoCredit,{credit:n.credit})})})})}function Gi({text:t}){return(0,D.jsx)(D.Fragment,{children:e(t).map((e,t)=>{let n=ae(e);return n?(0,D.jsx)(`ul`,{className:`lesson-lines`,role:`list`,children:n.map((e,t)=>(0,D.jsx)(`li`,{children:e},t))},t):y(e)?(0,D.jsxs)(`p`,{className:`safety-line`,children:[(0,D.jsx)(C,{name:`check`,size:18}),(0,D.jsx)(`span`,{children:e})]},t):(0,D.jsx)(`p`,{className:`lead`,children:e},t)})})}function Ki({screen:e,headingRef:t,tone:n,practiceNext:r,onNext:i,onMedia:a}){let o=(0,E.useId)();return(0,D.jsxs)(`section`,{className:`guided__screen stack`,children:[e.heading?(0,D.jsx)(`h2`,{ref:t,tabIndex:-1,children:e.heading}):null,(0,D.jsx)(Gi,{text:e.text}),(0,D.jsx)(Ni,{videoUrl:e.videoUrl,captionsUrl:e.captionsUrl,transcript:e.transcript,videoPlanned:e.videoPlanned,scene:e.picture??`mat`,tone:n,headingId:o,onMedia:a}),(0,D.jsx)(_,{block:!0,large:!0,onClick:i,children:r?w.guided.practice:w.guided.next})]})}function qi({screen:e,headingRef:t,tone:n,onNext:r,onAnswer:i}){let[a,o]=(0,E.useState)(0),[s,c]=(0,E.useState)(null),l=(0,E.useId)(),u=e.items[a],d=(0,E.useRef)(null);if(!u)return null;let f=a===e.items.length-1,p=s===u.answer;return(0,D.jsxs)(`section`,{className:`guided__screen stack`,children:[(0,D.jsx)(`h2`,{ref:t,tabIndex:-1,children:e.question}),(0,D.jsx)(`p`,{ref:d,tabIndex:-1,className:`guided-progress__text`,children:x(w.guided.sortProgress,{n:a+1,total:e.items.length})}),(0,D.jsx)(ce,{className:`sort__picture`,scene:u.picture,tone:n+a,alt:u.alt}),(0,D.jsxs)(`fieldset`,{className:`check`,children:[(0,D.jsx)(`legend`,{className:`visually-hidden`,children:w.guided.sortPick}),(0,D.jsx)(`div`,{className:`check__choices`,children:e.groups.map(e=>{let t=s===e,n=t?e===u.answer?` check__choice--right`:` check__choice--wrong`:``;return(0,D.jsxs)(`label`,{className:`check__choice${n}`,children:[(0,D.jsx)(`input`,{type:`radio`,name:`${l}-${String(a)}`,className:`choice__input`,checked:t,onChange:()=>{c(e),i(a,e)}}),(0,D.jsx)(`span`,{className:`check__mark`,"aria-hidden":`true`,children:t?(0,D.jsx)(C,{name:p?`check`:`close`,size:16}):null}),(0,D.jsx)(`span`,{children:e})]},e)})}),(0,D.jsx)(`div`,{className:`check__feedback`,role:`status`,children:s===null?null:(0,D.jsxs)(`p`,{className:p?`check__result check__result--right`:`check__result`,children:[(0,D.jsx)(`strong`,{children:p?w.guided.sortRight:x(w.guided.sortAnswer,{answer:u.answer})}),` `,u.explain]})})]}),s===null?null:(0,D.jsx)(_,{block:!0,large:!0,onClick:()=>{f?r():(o(a+1),c(null),requestAnimationFrame(()=>d.current?.focus()))},children:f?w.guided.sortDone:w.guided.sortNext})]})}function Ji({screen:e,headingRef:t,onNext:n,onAnswer:r}){let[i,a]=(0,E.useState)(!1);return(0,D.jsxs)(`section`,{className:`guided__screen stack`,children:[(0,D.jsxs)(`div`,{children:[(0,D.jsx)(`h2`,{ref:t,tabIndex:-1,children:w.lessons.checkTitle}),(0,D.jsx)(`p`,{className:`fine-print`,children:w.lessons.checkIntro})]}),(0,D.jsx)(Fi,{check:e,onAnswer:e=>{a(!0),r(e)}}),i?(0,D.jsx)(_,{block:!0,large:!0,onClick:n,children:w.guided.next}):null]})}function Yi({screen:e,lessonId:t,events:n,headingRef:r,tone:i,onNext:a}){let[o,s]=(0,E.useState)(!1);(0,E.useEffect)(()=>{n.offered()},[n]);let c=(0,E.useRef)(null);(0,E.useEffect)(()=>{o&&c.current?.focus()},[o]);let l=e=>{h.saveActivity(t,`done`,e),e&&n.how(e),a()};return(0,D.jsxs)(`section`,{className:`guided__screen stack`,children:[(0,D.jsx)(`p`,{className:`kicker`,children:w.guided.tryKicker}),(0,D.jsx)(`h2`,{ref:r,tabIndex:-1,children:e.heading}),e.picture||e.photo?(0,D.jsx)(Wi,{scene:e.picture??`welcome`,tone:i,photo:e.photo}):null,(0,D.jsx)(Gi,{text:e.text}),e.careTeam?(0,D.jsxs)(`p`,{className:`steps__item steps__item--gap`,children:[(0,D.jsxs)(`strong`,{children:[w.lessons.careTeamNote,`:`]}),` `,e.careTeam]}):null,o?(0,D.jsx)(Xi,{headingRef:c,onPick:l,onSkip:()=>{l()}}):(0,D.jsxs)(`div`,{className:`stack`,children:[(0,D.jsxs)(_,{block:!0,large:!0,onClick:()=>{n.choice(`did-it`),s(!0)},children:[(0,D.jsx)(C,{name:`check`}),w.guided.tryDid]}),(0,D.jsx)(_,{block:!0,variant:`secondary`,onClick:()=>{h.saveActivity(t,`later`),n.choice(`later`),a()},children:w.guided.tryLater})]})]})}function Xi({headingRef:e,onPick:t,onSkip:n}){return(0,D.jsxs)(`div`,{className:`stack how`,children:[(0,D.jsx)(`h3`,{ref:e,tabIndex:-1,children:w.guided.howTitle}),S.map(e=>(0,D.jsx)(_,{block:!0,variant:`secondary`,onClick:()=>{t(e)},children:w.guided.how[e]},e)),(0,D.jsx)(_,{variant:`secondary`,onClick:n,children:w.guided.howSkip})]})}function Zi({screen:e,lesson:t,next:r,headingRef:i,tone:a,onFinish:o}){let{done:s,activities:c}=g(),l=s.includes(t.id),u=t.id===te,[d,f]=(0,E.useState)(!1),p=(0,E.useRef)(null);(0,E.useEffect)(()=>{d&&p.current?.focus()},[d]);let m=c[t.id];return(0,D.jsxs)(`section`,{className:`guided__screen stack`,children:[(0,D.jsx)(`h2`,{ref:i,tabIndex:-1,children:w.guided.finishTitle}),(0,D.jsx)(Wi,{scene:e.picture??`welcome`,tone:a,photo:e.photo}),e.text?(0,D.jsx)(`p`,{className:`lead`,children:e.text}):null,m?(0,D.jsx)(`p`,{className:`fine-print`,children:m.status===`later`?w.guided.savedLater:w.guided.savedDone}):null,(0,D.jsxs)(`div`,{className:`lesson-end stack`,children:[(0,D.jsxs)(`div`,{children:[l?(0,D.jsxs)(`p`,{ref:p,tabIndex:-1,className:d?`done-note done-note--pop`:`done-note`,children:[(0,D.jsx)(`span`,{className:`done-note__icon`,children:(0,D.jsx)(C,{name:`check`})}),w.lessons.markedDone]}):null,d?(0,D.jsx)(Mi,{}):null]}),l?null:(0,D.jsxs)(_,{block:!0,large:!0,onClick:()=>{h.markDone(t.id),o(),f(!0)},children:[(0,D.jsx)(C,{name:`check`}),w.guided.finish]}),l&&u?(0,D.jsxs)(n,{to:`/start-tummy-time`,appearance:`primary`,block:!0,large:!0,children:[(0,D.jsx)(C,{name:`timer`}),w.home.startTummyTime]}):null,r?(0,D.jsxs)(n,{to:`/lessons/${r.id}`,appearance:l&&!u?`primary`:`secondary`,block:!0,children:[w.lessons.next,`: `,r.title]}):null]}),(0,D.jsx)(`p`,{children:w.lessons.getHelp}),(0,D.jsx)(n,{to:`/when-to-call`,appearance:`secondary`,block:!0,children:w.nav.whenToCall}),(0,D.jsx)(n,{to:`/lessons`,children:w.lessons.backToList})]})}function Qi(e,t){T({type:`checkin_result`,lessonId:e,result:t})}function $i(e,t,n){for(let i of t){if(i.id===n)continue;let t=e[i.id];if(t?.status!==`later`||t.checkInClosed||r(i.id))continue;let a=i.screens?.find(e=>e.type===`try`);if(a)return{lesson:i,heading:a.heading}}return null}function ea({lessons:e,currentLessonId:t}){let{activities:r}=g(),[i]=(0,E.useState)(()=>b()?null:$i(r,e,t));(0,E.useEffect)(()=>{i&&(pe(),Qi(i.lesson.id,`shown`))},[i]);let[a,o]=(0,E.useState)(i!==null),[s,c]=(0,E.useState)(!1),l=(0,E.useRef)(null);if((0,E.useEffect)(()=>{s&&l.current?.focus()},[s]),!i)return null;let u=()=>{o(!1)},d=e=>{h.saveActivity(i.lesson.id,`done`,e),e&&T({type:`activity_how`,lessonId:i.lesson.id,contentVersion:i.lesson.version,how:e}),u()};return(0,D.jsx)(he,{open:a,onClose:u,title:w.guided.checkInTitle,closeLabel:w.guided.checkInClose,onCloseButton:()=>{h.closeCheckIn(i.lesson.id),Qi(i.lesson.id,`closed`)},children:s?(0,D.jsx)(Xi,{headingRef:l,onPick:d,onSkip:()=>{d()}}):(0,D.jsxs)(`div`,{className:`stack`,children:[(0,D.jsx)(`p`,{children:x(w.guided.checkInBody,{activity:i.heading})}),(0,D.jsx)(_,{block:!0,onClick:()=>{Qi(i.lesson.id,`yes`),c(!0)},children:w.guided.checkInYes}),(0,D.jsx)(_,{block:!0,variant:`secondary`,onClick:()=>{Qi(i.lesson.id,`not-yet`),u()},children:w.guided.checkInNotYet}),(0,D.jsx)(n,{to:`/lessons/${i.lesson.id}?step=try`,appearance:`secondary`,block:!0,onClick:()=>{Qi(i.lesson.id,`try-now`),u()},children:w.guided.checkInGo})]})})}function ta(e){let t=e.map(e=>e.title),n=t.pop();return n===void 0?``:t.length===0?n:`${t.join(w.lessons.listSeparator)}${w.lessons.and}${n}`}function na({after:e}){return(0,D.jsx)(D.Fragment,{children:e.map((t,r)=>(0,D.jsxs)(E.Fragment,{children:[r===0?null:r===e.length-1?w.lessons.and:w.lessons.listSeparator,(0,D.jsx)(n,{to:`/lessons/${t.id}`,children:t.title})]},t.id))})}function ra({lesson:e,state:t,index:n,next:r=!1}){let i=t.kind===`done`,a=(0,D.jsxs)(`span`,{className:`lesson-row__art`,children:[(0,D.jsx)(ue,{scene:e.illustration??`idea`,tone:e.order,sizes:`4.5rem`}),i?(0,D.jsx)(`span`,{className:`lesson-row__check`,children:(0,D.jsx)(C,{name:`check`,size:18})}):t.kind===`locked`||t.kind===`planned`?(0,D.jsx)(`span`,{className:`lesson-row__check lesson-row__lock`,children:(0,D.jsx)(C,{name:`lock`,size:18})}):(e.code??n)===void 0?null:(0,D.jsx)(`span`,{className:`lesson-row__num`,"aria-hidden":`true`,children:e.code??n})]});if(t.kind===`locked`||t.kind===`planned`)return(0,D.jsxs)(`div`,{className:`lesson-row lesson-row--locked`,children:[a,(0,D.jsxs)(`span`,{className:`lesson-row__text`,children:[(0,D.jsxs)(`span`,{className:`visually-hidden`,children:[w.lessons.lockedLabel,` `]}),(0,D.jsx)(`span`,{className:`lesson-row__title`,children:e.title}),(0,D.jsx)(`span`,{className:`lesson-row__meta`,children:t.kind===`planned`?w.lessons.comingSoon:x(w.lessons.opensAfter,{lessons:ta(t.after)})})]})]});let o=r&&!i;return(0,D.jsxs)(s,{to:`/lessons/${e.id}`,"aria-current":o?`step`:void 0,className:[`lesson-row`,i?`lesson-row--done`:``,o?`lesson-row--next`:``].filter(Boolean).join(` `),children:[a,(0,D.jsxs)(`span`,{className:`lesson-row__text`,children:[(0,D.jsx)(`span`,{className:`lesson-row__title`,children:e.title}),(0,D.jsxs)(`span`,{className:`lesson-row__meta`,children:[x(w.plan.minutes,{n:e.minutes}),i?(0,D.jsx)(`span`,{className:`tag tag--done`,children:w.lessons.doneTag}):null,e.status===`placeholder`?(0,D.jsx)(Ri,{}):null]})]}),(0,D.jsx)(C,{name:`arrowRight`})]})}var ia=(0,E.lazy)(()=>de(()=>import(`./LogRoutes-Bb3fYDHz.js`).then(e=>({default:e.GettingStartedLink})),__vite__mapDeps([0,1,2,3,4,5]),import.meta.url));function aa({lessons:e}){let t=g(),{done:r}=t,i=ne(t),o=i.length>0,s=ie()?.status===`signedIn`,c=(0,D.jsx)(n,{to:`/getting-started`,appearance:`primary`,children:w.lessons.setUpButton});if(e.length===0)return(0,D.jsx)(f,{title:w.lessons.title,children:(0,D.jsx)(a,{title:w.lessons.emptyTitle,body:w.lessons.emptyBody})});let l=o?me(i,e):[],u=e.filter(e=>!l.includes(e)),d=Ai(l,r),p=ji(l,r,e);return(0,D.jsxs)(f,{title:w.lessons.title,children:[o?(0,D.jsxs)(`section`,{className:`stack`,"aria-labelledby":`your-plan`,children:[(0,D.jsxs)(`div`,{className:`section-head`,children:[(0,D.jsx)(`h2`,{id:`your-plan`,children:w.lessons.yourPlan}),(0,D.jsx)(`p`,{className:`section-head__meta`,children:x(w.home.progress,{done:d.done,total:d.total})})]}),(0,D.jsx)(oa,{value:d.done,max:d.total}),(0,D.jsx)(`ol`,{className:`lesson-rows lesson-rows--journey`,role:`list`,children:l.map((t,n)=>(0,D.jsx)(`li`,{children:(0,D.jsx)(ra,{lesson:t,state:ki(t,e,r),index:n+1,next:t===p})},t.id))})]}):(0,D.jsxs)(`section`,{className:`soft-card soft-card--teal setup-card`,children:[(0,D.jsx)(ue,{scene:`path`,className:`setup-card__art`}),(0,D.jsxs)(`div`,{className:`stack`,children:[(0,D.jsx)(`p`,{children:w.lessons.setUp}),s?(0,D.jsx)(E.Suspense,{fallback:c,children:(0,D.jsx)(ia,{appearance:`primary`,children:w.lessons.setUpButton})}):c]})]}),u.length>0?(0,D.jsxs)(`section`,{className:`stack`,"aria-labelledby":`all-lessons`,children:[(0,D.jsx)(`h2`,{id:`all-lessons`,children:o?w.lessons.other:w.lessons.all}),(0,D.jsx)(`ul`,{className:`lesson-rows`,role:`list`,children:u.map(t=>(0,D.jsx)(`li`,{children:(0,D.jsx)(ra,{lesson:t,state:ki(t,e,r)})},t.id))})]}):null,_e(e)?(0,D.jsx)(`div`,{className:`page-draft`,children:(0,D.jsx)(be,{draft:!0})}):null]})}function oa({value:e,max:t}){return(0,D.jsx)(se,{done:e,total:t})}function sa(){return{async:!1,breaks:!1,extensions:null,gfm:!0,hooks:null,pedantic:!1,renderer:null,silent:!1,tokenizer:null,walkTokens:null}}var ca=sa();function la(e){ca=e}var ua={exec:()=>null};function da(e){let t=[];return n=>{let r=Math.max(0,Math.min(3,n-1)),i=t[r];return i||(i=e(r),t[r]=i),i}}function W(e,t=``){let n=typeof e==`string`?e:e.source,r={replace:(e,t)=>{let i=typeof t==`string`?t:t.source;return i=i.replace(G.caret,`$1`),n=n.replace(e,i),r},getRegex:()=>new RegExp(n,t)};return r}var fa=((e=``)=>{try{return!!RegExp(`(?<=1)(?<!1)`+e)}catch{return!1}})(),pa=`^ *([^\\n ].*)\\n {0,3}((?:\\| *)?:?-+:? *(?:\\| *:?-+:? *)*(?:\\| *)?)`,G={codeRemoveIndent:/^(?: {0,3}\t| {1,4})/gm,listInterruptsParagraph:/^ {0,3}(?:[*+-]|0{0,8}1[.)])[ \t]+[^ \t\n]/,outputLinkReplace:/\\([\[\]])/g,indentCodeCompensation:/^( {1,3})(?:`{3}|~{3})/,beginningSpace:/^[ \t]{1,3}/,endingHash:/#$/,startingSpaceChar:/^ /,endingSpaceChar:/ $/,endingSpaceTabChar:/[ \t]$/,nonSpaceChar:/[^ ]/,newLineCharGlobal:/\n/g,tabCharGlobal:/\t/g,leadingSpaceTab:/^[ \t]+/,multipleSpaceGlobal:/\s+/g,multipleSpaceTabGlobal:/[ \t\r\n]+/g,blankLine:/^[ \t]*$/,doubleBlankLine:/\n[ \t]*\n[ \t]*$/,textIndentedContinuation:/^(?:\n(?: {4}| {0,3}\t)[ \t]*[^ \t\n][^\n]*)+/,blockquoteStart:/^ {0,3}>/,blockquoteSetextReplace:/\n {0,3}((?:=+|-+)[ \t]*)(?=\n|$)/g,blockquoteSetextReplace2:/^ {0,3}>[ \t]?/gm,blockquoteMarkerWhitespace:/^( {0,3}>)(\t[ \t]*)/gm,blockquoteFenceOpen:/^ {0,3}(`{3,}(?=[^`]*$)|~{3,})/,blockquoteFenceClose:/^ {0,3}(`{3,}|~{3,})[ \t]*$/,blockquoteListItemStart:/^ {0,3}(?:[*+-]|\d{1,9}[.)])(?:[ \t]|$)/,nestedBlockMarker:/^ {0,3}(?:(?:[*+-]|\d{1,9}[.)])(?: |$)|> ?)/,listReplaceNesting:/^ {1,4}(?=( {4})*[^ ])/g,listIsTask:/^\[[ xX]\][ \t]+\S/,listReplaceTask:/^\[[ xX]\][ \t]+/,listTaskCheckbox:/\[[ xX]\]/,anyLine:/\n.*\n/,hrefBrackets:/^<(.*)>$/,tableHeader:RegExp(pa+`(?:\\n|$)`),tableDelimiter:/[:|]/,tableAlignChars:/^\||\| *$/g,tableRowBlankLine:/\n[ \t]*$/,tableAlignRight:/^ *-+: *$/,tableAlignCenter:/^ *:-+: *$/,tableAlignLeft:/^ *:-+ *$/,startATag:/^<a /i,endATag:/^<\/a>/i,startPreScriptTag:/^<(pre|code|kbd|script)(\s|>)/i,endPreScriptTag:/^<\/(pre|code|kbd|script)(\s|>)/i,startAngleBracket:/^</,endAngleBracket:/>$/,pedanticHrefTitle:/^([^'"]*[^\s])\s+(['"])(.*)\2/,unicodeAlphaNumeric:/[\p{L}\p{N}]/u,numericCharacterReference:/&#(?:(\d{1,7})|[Xx]([A-Fa-f0-9]{1,6}));/,numericCharacterReferenceOrAmpersand:/&#(?:(\d{1,7})|[Xx]([A-Fa-f0-9]{1,6}));|&(?!(#\d{1,7}|#[Xx][a-fA-F0-9]{1,6}|\w+);)/g,escapeTest:/[&<>"']/,escapeReplace:/[&<>"']/g,escapeTestNoEncode:/[<>"']|&(?!(#\d{1,7}|#[Xx][a-fA-F0-9]{1,6}|\w+);)/,escapeReplaceNoEncode:/[<>"']|&(?!(#\d{1,7}|#[Xx][a-fA-F0-9]{1,6}|\w+);)/g,caret:/(^|[^\[])\^/g,percentDecode:/%25/g,findPipe:/\|/g,splitPipe:/ \|/,slashPipe:/\\\|/g,carriageReturn:/\r\n|\r/g,spaceLine:/^ +$/gm,notSpaceStart:/^\S*/,endingNewline:/\n$/,listItemRegex:e=>RegExp(`^( {0,3}${e})((?:[	 ][^\\n]*)?(?:\\n|$))`),nextBulletRegex:da(e=>RegExp(`^ {0,${e}}(?:[*+-]|\\d{1,9}[.)])((?:[ 	][^\\n]*)?(?:\\n|$))`)),hrRegex:da(e=>RegExp(`^ {0,${e}}((?:-[ 	]*){3,}|(?:_[ 	]*){3,}|(?:\\*[ 	]*){3,})(?:\\n+|$)`)),fencesBeginRegex:da(e=>RegExp(`^ {0,${e}}(?:\`{3,}(?=[^\`\\n]*(?:\\n|$))|~~~)`)),headingBeginRegex:da(e=>RegExp(`^ {0,${e}}#{1,6}(?:\\s|$)`)),pedanticHeadingBeginRegex:da(e=>RegExp(`^ {0,${e}}#`)),htmlBeginRegex:da(e=>RegExp(`^ {0,${e}}(?:</?(?:${ba})(?:[ \\t]+|$|/?>)|<(?:(?:script|pre|style|textarea)(?:[\\s>]|$)|!--)|<\\?|<![A-Za-z]|<!\\[CDATA\\[)`,`i`)),blockquoteBeginRegex:da(e=>RegExp(`^ {0,${e}}>`)),nestedContainerMarkers:/^(?: {0,3}(?:(?:[*+-]|\d{1,9}[.)])[ \t]+|>[ \t]?))+/},ma=/^(?:[ \t]*(?:\n|$))+/,ha=/^((?: {4}| {0,3}\t)[^\n]+(?:\n(?:[ \t]*(?:\n|$))*)?)+/,ga=/^ {0,3}(`{3,}(?=[^`\n]*(?:\n|$))|~{3,})([^\n]*)(?:\n|$)(?:|([\s\S]*?)(?:\n|$))(?: {0,3}(?:(?=`)\1`*|(?=~)\1~*)[ \t]*(?=\n|$)|$)/,_a=/^ {0,3}((?:-[\t ]*){3,}|(?:_[ \t]*){3,}|(?:\*[ \t]*){3,})(?:\n+|$)/,va=/^ {0,3}(#{1,6})(?=\s|$)(.*)(?:\n+|$)/,ya=/ {0,3}(?:[*+-]|\d{1,9}[.)])/,ba=`address|article|aside|base|basefont|blockquote|body|caption|center|col|colgroup|dd|details|dialog|dir|div|dl|dt|fieldset|figcaption|figure|footer|form|frame|frameset|h[1-6]|head|header|hr|html|iframe|legend|li|link|main|menu|menuitem|meta|nav|noframes|ol|optgroup|option|p|param|search|section|summary|table|tbody|td|tfoot|th|thead|title|tr|track|ul`,xa=W(` {0,3}(?:</?(?:tag)(?:[ \\t]+|\\n|/?>)|<(?:(?:script|pre|style|textarea)(?:[\\s>]|$)|!--)|<\\?|<![A-Za-z]|<!\\[CDATA\\[)`).replace(`tag`,ba).getRegex(),Sa=/^(?!bull |blockCode|fences|blockquote|heading|html|table)((?:.|\n(?![ \t]*\n|bull |fences|blockquote|heading|hr|html|table))+?)\n {0,3}(=+|-+)[ \t]*(?:\n+|$)/,Ca=W(Sa).replace(/bull/g,ya).replace(/blockCode/g,/(?: {4}| {0,3}\t)/).replace(/fences/g,/ {0,3}(?:`{3,}(?=[^`\n]*(?:\n|$))|~{3,})/).replace(/blockquote/g,/ {0,3}>/).replace(/heading/g,/ {0,3}#{1,6}(?:\s|$)/).replace(/hr/g,/ {0,3}(?:(?:-[\t ]*){3,}|(?:_[ \t]*){3,}|(?:\*[ \t]*){3,})(?:\n+|$)/).replace(/\|table/g,``).replace(/html/g,xa).getRegex(),wa=W(Sa).replace(/bull/g,ya).replace(/blockCode/g,/(?: {4}| {0,3}\t)/).replace(/fences/g,/ {0,3}(?:`{3,}(?=[^`\n]*(?:\n|$))|~{3,})/).replace(/blockquote/g,/ {0,3}>/).replace(/heading/g,/ {0,3}#{1,6}(?:\s|$)/).replace(/hr/g,/ {0,3}(?:(?:-[\t ]*){3,}|(?:_[ \t]*){3,}|(?:\*[ \t]*){3,})(?:\n+|$)/).replace(/table/g,/ {0,3}\|?(?:[:\- ]*\|)+[\:\- ]*\n/).replace(/html/g,xa).getRegex(),Ta=/^([^\n]+(?:\n(?!hr|heading|lheading|blockquote|fences|list|html|table|[ \t]+\n)[^\n]+)*)/,Ea=/^[^\n]+/,Da=/(?!\s*\])(?:\\[\s\S]|[^\[\]\\\n]|\n(?![ \t]*\n))+/,Oa=W(/^ {0,3}\[(label)\]: *(?:\n[ \t]*)?([^<\s][^\s]*|<(?:\\.|[^\n<>\\])*>)(?:(?: +(?:\n[ \t]*)?| *\n[ \t]*)(title))? *(?:\n+|$)/).replace(`label`,Da).replace(`title`,/(?:"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\\n]|\n(?!\n))*'|\((?:\\[\s\S]|[^()\\])*\))/).getRegex(),ka=W(/^(bull)([ \t][^\n]*?)?(?:\n|$)/).replace(/bull/g,ya).getRegex(),Aa=/<!--(?:-?>|[\s\S]*?(?:-->|$))/,ja=W(`^ {0,3}(?:<(script|pre|style|textarea)[\\s>][\\s\\S]*?(?:</\\1>[^\\n]*\\n*|$)|comment[^\\n]*(\\n+|$)|<\\?[\\s\\S]*?(?:\\?>[^\\n]*\\n*|$)|<![A-Z][\\s\\S]*?(?:>[^\\n]*\\n*|$)|<!\\[CDATA\\[[\\s\\S]*?(?:\\]\\]>[^\\n]*\\n*|$)|</?(tag)(?:[ \\t]+|\\n|/?>|$)[\\s\\S]*?(?:(?:\\n[ 	]*)+\\n|$)|<(?!(?:script|pre|style|textarea)(?![a-z0-9-]))([a-z][a-z0-9-]*)(?:attribute)*?[ \\t]*/?>(?=[ \\t]*(?:\\n|$))[\\s\\S]*?(?:(?:\\n[ 	]*)+\\n|$)|</[a-z][a-z0-9-]*\\s*>(?=[ \\t]*(?:\\n|$))[\\s\\S]*?(?:(?:\\n[ 	]*)+\\n|$))`,`i`).replace(`comment`,Aa).replace(`tag`,ba).replace(`attribute`,/[ \t]+[a-zA-Z:_][\w.:-]*(?:[ \t]*=[ \t]*"[^"\n]*"|[ \t]*=[ \t]*'[^'\n]*'|[ \t]*=[ \t]*[^\s"'=<>`]+)?/).getRegex(),Ma=e=>W(Ta).replace(`hr`,_a).replace(`heading`,` {0,3}#{1,6}(?:\\s|$)`).replace(`|lheading`,``).replace(`|table`,``).replace(`blockquote`,` {0,3}>`).replace(`fences`," {0,3}(?:`{3,}(?=[^`\\n]*(?:\\n|$))|~~~)[^\\n]*(?:\\n|$)").replace(`list`,e).replace(`html`,xa).getRegex(),Na=Ma(G.listInterruptsParagraph),Pa=Ma(/ {0,3}(?:[*+-]|\d{1,9}[.)])(?:[ \t]|\n|$)/),Fa=/ {0,3}> ?(?:(?!blank)(paragraph)|[^\n]*)(?:\n|$)/,Ia={blockquote:W(/^(first)(?:next)*/).replace(`first`,W(Fa).replace(`blank`,/[ \t]*(?:\n|$)| {4}/).getRegex()).replace(`next`,W(Fa).replace(`blank`,/[ \t]*(?:\n|$)/).getRegex()).replace(/paragraph/g,Pa).getRegex(),code:ha,def:Oa,fences:ga,heading:va,hr:_a,html:ja,lheading:Ca,list:ka,newline:ma,paragraph:Na,table:ua,text:Ea},La=W(pa+`(?:\\n((?:(?! *\\n|hr|heading|blockquote|code|fences|list|html).*(?:\\n|$))*)\\n*|$)`).replace(`hr`,_a).replace(`heading`,` {0,3}#{1,6}(?:\\s|$)`).replace(`blockquote`,` {0,3}>`).replace(`code`,`(?: {4}| {0,3}	)[^\\n]`).replace(`fences`," {0,3}(?:`{3,}(?=[^`\\n]*(?:\\n|$))|~~~)[^\\n]*(?:\\n|$)").replace(`list`,` {0,3}(?:[*+-]|0{0,8}1[.)])[ \\t]`).replace(`html`,xa).getRegex(),Ra={...Ia,lheading:wa,table:La,paragraph:W(Ta).replace(`hr`,_a).replace(`heading`,` {0,3}#{1,6}(?:\\s|$)`).replace(`|lheading`,``).replace(`table`,G.tableHeader).replace(`blockquote`,` {0,3}>`).replace(`fences`," {0,3}(?:`{3,}(?=[^`\\n]*(?:\\n|$))|~~~)[^\\n]*(?:\\n|$)").replace(`list`,G.listInterruptsParagraph).replace(`html`,xa).getRegex()},za={...Ia,html:W(`^ *(?:comment(?: *\\n|\\s*$)|<(tag)[\\s\\S]+?</\\1>(?: *\\n{2,}|\\s*$)|<tag(?:"[^"]*"|'[^']*'|\\s[^'"/>\\s]*)*?/?>(?: *\\n{2,}|\\s*$))`).replace(`comment`,Aa).replace(/tag/g,`(?!(?:a|em|strong|small|s|cite|q|dfn|abbr|data|time|code|var|samp|kbd|sub|sup|i|b|u|mark|ruby|rt|rp|bdi|bdo|span|br|wbr|ins|del|img)\\b)\\w+(?!:|[^\\w\\s@]*@)\\b`).getRegex(),def:/^ *\[([^\]]+)\]: *<?([^\s>]+)>?(?: +(["(][^\n]+[")]))? *(?:\n+|$)/,heading:/^(#{1,6})(.*)(?:\n+|$)/,fences:ua,lheading:/^(.+?)\n {0,3}(=+|-+) *(?:\n+|$)/,paragraph:W(Ta).replace(`hr`,_a).replace(`heading`,` *#{1,6} *[^
]`).replace(`|table`,``).replace(`blockquote`,` {0,3}>`).replace(`|fences`,``).replace(`|list`,``).replace(`|html`,``).replace(`|tag`,``).replace(`lheading`,Ca).getRegex()},Ba=/^\\([!"#$%&'()*+,\-./:;<=>?@\[\]\\^_`{|}~])/,Va=/^(`+)([^`]|[^`][\s\S]*?[^`])\1(?!`)/,Ha=/^( {2,}|\\)\n(?!\s*$)[ \t]*/,Ua=/^(`+|[^`])(?:(?= {2,}\n)|[\s\S]*?(?:(?=[\\<!\[`*_]|\b_|$)|[^ ](?= {2,}\n)))/,K=/[\p{P}\p{S}]/u,Wa=/[\s\p{P}\p{S}]/u,Ga=/[^\s\p{P}\p{S}]/u,Ka=W(/^((?![*_])punctSpace)/,`u`).replace(/punctSpace/g,Wa).getRegex(),qa=/[\p{Pi}\p{Ps}"']/u,Ja=/(?!~)[\p{P}\p{S}]/u,Ya=/(?!~)[\s\p{P}\p{S}]/u,Xa=/(?:[^\s\p{P}\p{S}]|~)/u,Za=W(/link|precode-code|html/,`g`).replace(`link`,/\[(?:[^\[\]`]|(?<a>`+)[^`]+\k<a>(?!`))*?\]\((?:\\[\s\S]|[^\\\(\)]|\((?:\\[\s\S]|[^\\\(\)])*\))*\)/).replace(`precode-`,fa?"(?<!`)()":"(^^|[^`])").replace(`code`,/(?<b>`+)[^`]+\k<b>(?!`)/).replace(`html`,/<(?! )[^<>]*?>/).getRegex(),Qa=/^(?:\*+(?:((?!\*)punct)|([^\s*]))?)|^_+(?:((?!_)punct)|([^\s_]))?/,$a=W(Qa,`u`).replace(/punct/g,K).getRegex(),eo=W(Qa,`u`).replace(/punct/g,Ja).getRegex(),to=W(/^(?:\*+(?:((?!\*)(?!openQuote)punct)|([^\s*]))?)|^_+(?:((?!_)(?!openQuote)punct)|([^\s_]))?/,`u`).replace(/openQuote/g,qa).replace(/punct/g,K).getRegex(),no=`^[^_*]*?__[^_*]*?\\*[^_*]*?(?=__)|[^*]+(?=[^*])|(?!\\*)punct(\\*+)(?=[\\s]|$)|notPunctSpace(\\*+)(?!\\*)(?=punctSpace|$)|(?!\\*)punctSpace(\\*+)(?=notPunctSpace)|[\\s](\\*+)(?!\\*)(?=punct)|(?!\\*)punct(\\*+)(?!\\*)(?=punct)|notPunctSpace(\\*+)(?=notPunctSpace)`,ro=W(no,`gu`).replace(/notPunctSpace/g,Ga).replace(/punctSpace/g,Wa).replace(/punct/g,K).getRegex(),io=W(no,`gu`).replace(/notPunctSpace/g,Xa).replace(/punctSpace/g,Ya).replace(/punct/g,Ja).getRegex(),ao=W(`^[^_*]*?__[^_*]*?\\*[^_*]*?(?=__)|[^*]+(?=[^*])|(?!\\*)punct(\\*+)(?=[\\s]|$)|notPunctSpace(\\*+)(?!\\*)(?=punctSpace|$)|(?!\\*)[\\s](\\*+)(?=notPunctSpace)|[\\s](\\*+)(?!\\*)(?=punct)|(?!\\*)punct(\\*+)(?!\\*)(?=punct)|(?:(?!\\*)punct|notPunctSpace)(\\*+)(?!\\*)(?=notPunctSpace)`,`gu`).replace(/notPunctSpace/g,Ga).replace(/punctSpace/g,Wa).replace(/punct/g,K).getRegex(),oo=W(`^[^_*]*?\\*\\*[^_*]*?_[^_*]*?(?=\\*\\*)|[^_]+(?=[^_])|(?!_)punct(_+)(?=[\\s]|$)|notPunctSpace(_+)(?!_)(?=punctSpace|$)|(?!_)punctSpace(_+)(?=notPunctSpace)|[\\s](_+)(?!_)(?=punct)|(?!_)punct(_+)(?!_)(?=punct)`,`gu`).replace(/notPunctSpace/g,Ga).replace(/punctSpace/g,Wa).replace(/punct/g,K).getRegex(),so=W(`^[^_*]*?\\*\\*[^_*]*?_[^_*]*?(?=\\*\\*)|[^_]+(?=[^_])|(?!_)punct(_+)(?=[\\s]|$)|notPunctSpace(_+)(?!_)(?=punctSpace|$)|(?!_)[\\s](_+)(?=notPunctSpace)|[\\s](_+)(?!_)(?=punct)|(?!_)punct(_+)(?!_)(?=punct)|(?:(?!_)punct|notPunctSpace)(_+)(?!_)(?=notPunctSpace)`,`gu`).replace(/notPunctSpace/g,Ga).replace(/punctSpace/g,Wa).replace(/punct/g,K).getRegex(),co=W(/^~~?(?:((?!~)punct)|[^\s~])/,`u`).replace(/punct/g,K).getRegex(),lo=W(`^[^~]+(?=[^~])|(?!~)punct(~~?)(?=[\\s]|$)|notPunctSpace(~~?)(?!~)(?=punctSpace|$)|(?!~)punctSpace(~~?)(?=notPunctSpace)|[\\s](~~?)(?!~)(?=punct)|(?!~)punct(~~?)(?!~)(?=punct)|notPunctSpace(~~?)(?=notPunctSpace)`,`gu`).replace(/notPunctSpace/g,Ga).replace(/punctSpace/g,Wa).replace(/punct/g,K).getRegex(),uo=W(/\\(punct)/,`gu`).replace(/punct/g,K).getRegex(),fo=W(/(`+)(?:[^`]|[^`][\s\S]*?[^`])\1(?!`)|`+|\\(punct)/,`gu`).replace(/punct/g,K).getRegex(),po=W(/^<(scheme:[^\s\x00-\x1f<>]*|email)>/).replace(`scheme`,/[a-zA-Z][a-zA-Z0-9+.-]{1,31}/).replace(`email`,/[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+(@)[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+(?![-_])/).getRegex(),mo=W(Aa).replace(`(?:-->|$)`,`-->`).getRegex(),ho=W(`^comment|^</[a-zA-Z][a-zA-Z0-9-]*\\s*>|^<[a-zA-Z][a-zA-Z0-9-]*(?:attribute)*?\\s*/?>|^<\\?[\\s\\S]*?\\?>|^<![a-zA-Z]+\\s[\\s\\S]*?>|^<!\\[CDATA\\[[\\s\\S]*?\\]\\]>`).replace(`comment`,mo).replace(`attribute`,/\s+[a-zA-Z:_][\w.:-]*(?:\s*=\s*"[^"]*"|\s*=\s*'[^']*'|\s*=\s*[^\s"'=<>`]+)?/).getRegex(),go=/\[(?:\\[\s\S]|[^\[\]\\])*\]/,_o=W(/(?:\[(?:brackets|\\[\s\S]|[^\[\]\\])*\]|\\[\s\S]|`+(?!`)[^`]*?`+(?!`)|``+(?=\])|[^\[\]\\`])*?/).replace(`brackets`,go).getRegex(),vo=/\\[^ \t\n\x00-\x1f]|\\(?=[ \t\n])|[^ \t\n\x00-\x1f\\()]/,yo=W(/\((?:char)*\)/).replace(`char`,vo).getRegex(),bo=W(/\((?:char|p1)*\)/).replace(`char`,vo).replace(`p1`,yo).getRegex(),xo=W(/\((?:char|p2)*\)/).replace(`char`,vo).replace(`p2`,bo).getRegex(),So=W(/(?!<)(?:char|p3)+/).replace(`char`,vo).replace(`p3`,xo).getRegex(),Co=W(/^!?\[(label)\]\([ \t\n]*(href)(?:(?:[ \t]+(?:\n[ \t]*)?|\n[ \t]*)(title))?[ \t\n]*\)/).replace(`label`,_o).replace(`href`,W(/<(?:\\.|[^\n<>\\])*>|bareHref|(?=\))/).replace(`bareHref`,So).getRegex()).replace(`title`,/"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'|\((?:\\[\s\S]|[^)\\])*\)/).getRegex(),wo=W(/^!?\[(label)\]\[(ref)\]/).replace(`label`,_o).replace(`ref`,Da).getRegex(),To=W(/^!?\[(ref)\](?:\[\])?/).replace(`ref`,Da).getRegex(),Eo=/(?!\s*\])(?:\\[\s\S]|[^\[\]\\]){1,999}/,Do=W(/(?:[^\[\]\\`]*(?:\[(?:brackets|\\[\s\S]|[^\[\]\\])*\]|\\[\s\S]|`+(?!`)[^`]*?`+(?!`)|``+(?=\]))){0,999}?[^\[\]\\`]*?/).replace(`brackets`,go).getRegex(),Oo=W(`reflink|nolink(?!\\()`,`g`).replace(`reflink`,W(/^!?\[(label)\]\[(ref)\]/).replace(`label`,Do).replace(`ref`,Eo).getRegex()).replace(`nolink`,W(/^!?\[(ref)\](?:\[\])?/).replace(`ref`,Eo).getRegex()).getRegex(),ko=/[hH][tT][tT][pP][sS]?|[fF][tT][pP]/,Ao=W(/(?:mailto:email|xmpp:email(?:\/[A-Za-z0-9@.]+)?)/).replace(/email/g,/[A-Za-z0-9._+-]+@[a-zA-Z0-9-_]+(?:\.[a-zA-Z0-9-_]*[a-zA-Z0-9])+(?![\w-])/).getRegex(),jo={_backpedal:ua,anyPunctuation:uo,anyPunctuationOutsideCode:fo,autolink:po,blockSkip:Za,br:Ha,code:Va,del:ua,delLDelim:ua,delRDelim:ua,emStrongLDelim:$a,emStrongRDelimAst:ro,emStrongRDelimUnd:oo,escape:Ba,link:Co,nolink:To,punctuation:Ka,reflink:wo,reflinkSearch:Oo,tag:ho,text:Ua,url:ua},Mo={...jo,emStrongLDelim:to,emStrongRDelimAst:ao,emStrongRDelimUnd:so,link:W(/^!?\[(label)\]\((.*?)\)/).replace(`label`,_o).getRegex(),reflink:W(/^!?\[(label)\]\s*\[([^\]]*)\]/).replace(`label`,_o).getRegex()},No={...jo,emStrongRDelimAst:io,emStrongLDelim:eo,delLDelim:co,delRDelim:lo,url:W(/^emailProtocol|^((?:protocol):\/\/|www\.)(?:[a-zA-Z0-9\-]+\.?)+[^\s<]*|^email/).replace(`emailProtocol`,Ao).replace(`protocol`,ko).replace(`email`,/[A-Za-z0-9._+-]+(@)[a-zA-Z0-9-_]+(?:\.[a-zA-Z0-9-_]*[a-zA-Z0-9])+(?![\w-])/).getRegex(),_backpedal:/(?:[^?!.,:;*_'"~()&]+|\([^)]*\)|&(?![a-zA-Z0-9]+;$)|[?!.,:;*_'"~)]+(?!$))+/,del:/^(~~?)(?=[^\s~])((?:\\[\s\S]|[^\\])*?(?:\\[\s\S]|[^\s~\\]))\1(?=[^~]|$)/,text:W(/^(?:[A-Za-z0-9.+-]+(?=@)|[^a-zA-Z0-9](?=emailProtocol)|(`+|~+|[^`~])(?:(?=[`~])|(?= {2,}\n)|(?=[a-zA-Z0-9.!#$%&'*+\/=?_`{\|}~-]+@)|[\s\S]*?(?:(?=[\\<!\[`*~_]|\b_|protocol:\/\/|wwwStart|$)|[^ ](?= {2,}\n)|[^a-zA-Z0-9](?=emailProtocol)|[^a-zA-Z0-9.!#$%&'*+\/=?_`{\|}~-](?=[a-zA-Z0-9.!#$%&'*+\/=?_`{\|}~-]+@))))/).replace(`protocol`,ko).replace(/emailProtocol/g,/(?:mailto|xmpp):/).replace(`wwwStart`,fa?`(?<![^\\s*_~(])www\\.`:`www\\.`).getRegex()},Po={...No,br:W(Ha).replace(`{2,}`,`*`).getRegex(),text:W(No.text).replace(`\\b_`,`\\b_| {2,}\\n`).replace(/\{2,\}/g,`*`).getRegex()},Fo={normal:Ia,gfm:Ra,pedantic:za},Io={normal:jo,gfm:No,breaks:Po,pedantic:Mo},Lo={"&":`&amp;`,"<":`&lt;`,">":`&gt;`,'"':`&quot;`,"'":`&#39;`},Ro=e=>Lo[e];function q(e,t){if(t){if(G.escapeTest.test(e))return e.replace(G.escapeReplace,Ro)}else if(G.escapeTestNoEncode.test(e))return e.replace(G.escapeReplaceNoEncode,Ro);return e}function zo(e){return G.numericCharacterReference.test(e)?e.replace(G.numericCharacterReferenceOrAmpersand,(e,t,n)=>{if(t===void 0&&n===void 0)return`&amp;`;let r=t===void 0?Number.parseInt(n,16):Number.parseInt(t,10);return r===0||r>1114111||r>=55296&&r<=57343?`\uFFFD`:r===38?`&amp;`:String.fromCodePoint(r)}):e}function Bo(e){try{e=encodeURI(e).replace(G.percentDecode,`%`)}catch{return null}return e}function Vo(e,t){let n=e.replace(G.findPipe,(e,t,n)=>{let r=!1,i=t;for(;--i>=0&&n[i]===`\\`;)r=!r;return r?`|`:` |`}).split(G.splitPipe),r=0;if(n[0].trim()||n.shift(),n.length>0&&!n.at(-1)?.trim()&&n.pop(),t){if(n.length>t)n.splice(t);else for(;n.length<t;)n.push(``)}for(;r<n.length;r++)n[r]=n[r].trim().replace(G.slashPipe,`|`);return n}function J(e,t,n){let r=e.length;if(r===0)return``;let i=0;for(;i<r;){let a=e.charAt(r-i-1);if(a===t&&!n)i++;else if(a!==t&&n)i++;else break}return e.slice(0,r-i)}function Ho(e){let t=e.split(`
`),n=t.length-1;for(;n>=0&&G.blankLine.test(t[n]);)n--;return t.length-n<=2?e:t.slice(0,n+1).join(`
`)}function Uo(e,t=!1){let n=t?G.multipleSpaceGlobal:G.multipleSpaceTabGlobal;return e.trim().replace(n,` `).toLowerCase().toUpperCase().toLowerCase()}function Wo(e,t){if(e.indexOf(t[0])===-1&&e.indexOf(t[1])===-1)return-1;let n=0;for(let r=0;r<e.length;r++)if(e[r]===`\\`)r++;else if(e[r]===t[0])n++;else if(e[r]===t[1]&&(n--,n<0))return r;return n>0?-2:-1}var Go=new WeakMap;function Ko(e){let t={"*":-1,_:-1},n=-1,r=e.length;for(let i=0;i<r;i++){let a=e[i];if(a!==`*`&&a!==`_`&&a!==`~`)continue;let o=i===0?`
`:e[i-1],s=i+1;for(;s<r&&e[s]===a;)s++;o!==` `&&o!==`	`&&o!==`
`&&o!==`\r`&&o!==`\f`&&(a===`~`?n=i:t[a]=i),i=s-1}return{maskedSrc:e,lastPossibleEmStrongCloserIndex:t,lastPossibleDelCloserIndex:n}}function qo(e,t){let n=Ko(t),r=Go.get(e);r?r.push(n):Go.set(e,[n])}function Jo(e){let t=Go.get(e);t&&(t.pop(),t.length===0&&Go.delete(e))}function Yo(e,t,n){let r=Go.get(e)?.at(-1);return r&&r.maskedSrc===t?r.lastPossibleEmStrongCloserIndex[n]:Ko(t).lastPossibleEmStrongCloserIndex[n]}function Xo(e,t){let n=Go.get(e)?.at(-1);return n&&n.maskedSrc===t?n.lastPossibleDelCloserIndex:Ko(t).lastPossibleDelCloserIndex}function Zo(e,t=0){let n=t,r=``;for(let t of e)if(t===`	`){let e=4-n%4;r+=` `.repeat(e),n+=e}else r+=t,n++;return r}function Qo(e){let t,n=!1;return e.map(e=>{if(n)return e;let{depth:r,expanded:i,keptIndent:a,content:o}=$o(e,t?.depth??1/0);if(t?.depth!==r&&(t=void 0),t){let e=G.blockquoteFenceClose.exec(o)?.[1];return!e||e[0]!==t.marker[0]||e.length<t.marker.length?a:(t=void 0,i)}if(n=G.blockquoteListItemStart.test(o),n)return e;let s=G.blockquoteFenceOpen.exec(o)?.[1];return s&&(t={marker:s,depth:r}),i}).join(`
`)}function $o(e,t){let n=0,r=0,i=0,a=0,o=``;for(;i<t;){let t=n,s=r;for(;e[t]===` `||e[t]===`	`;)s+=es(e[t],s),t++;if(e[t]!==`>`||s-a>3)break;o+=` `.repeat(s-r)+`>`,i++,n=t+1,r=s+1,a=e[n]===` `||e[n]===`	`?r+1:r}if(i===0)return{depth:i,expanded:e,keptIndent:e,content:e};let s=``,c=``;for(;(e[n]===` `||e[n]===`	`)&&r<a+4;){let t=es(e[n],r);s+=` `.repeat(t),c+=r<a&&t>1?` `.repeat(t):e[n],r+=t,n++}let l=e.slice(n);return{depth:i,expanded:o+s+l,keptIndent:o+c+l,content:` `.repeat(Math.max(0,r-a))+l}}function es(e,t){return e===`	`?4-t%4:1}function ts(e,t){let n=``;for(let r=0;r<e.length;r++){if(e[r]==="`"){let i=t.inline.code.exec(e.slice(r));if(i){n+=i[0],r+=i[0].length-1;continue}}e[r]===`\\`&&(e[r+1]===`[`||e[r+1]===`]`)?(n+=e[r+1],r++):n+=e[r]}return n}function ns(e,t,n,r,i){let a=t.href,o=t.title||null,s=ts(e[1],i),c=e[0].charAt(0)===`!`,l=r.state.inLink,u=r.state.linkEmitted,d=r.state.inRawBlock;r.state.inLink=!0,r.state.linkEmitted=!1;let f=r.inlineTokens(s),p=r.state.linkEmitted;if(r.state.linkEmitted=u,r.state.inLink=l,!c){if(p){r.state.inRawBlock=d;return}r.state.linkEmitted=!0}return{type:c?`image`:`link`,raw:n,href:a,title:o,text:s,tokens:f}}function rs(e,t,n,r){let i=e.match(n.other.indentCodeCompensation);if(i===null)return t;let a=i[1].length;return t.split(`
`).map(t=>{let i=t.match(n.other.beginningSpace);if(i===null)return t;let[o]=i,s=o.indexOf(`	`);if(s!==-1&&s<a){if(r)return` `.repeat(4-a)+t.slice(s+1);if(e[a]===`~`)return t}return t.slice(Math.min(o.length,a))}).join(`
`)}function is(e,t,n,r){if(!t.includes(`<`))return!1;for(let i=0;i<t.length;i++){if(t[i]===`\\`){i++;continue}if(t[i]==="`"){let e=r.inline.code.exec(t.slice(i));if(e){i+=e[0].length-1;continue}}if(t[i]!==`<`)continue;let a=e.slice(n+i),o=r.inline.tag.exec(a)||r.inline.autolink.exec(a);if(o){if(o[0].length>t.length-i)return!0;i+=o[0].length-1}}return!1}var as=class{options;rules;lexer;constructor(e){this.options=e||ca}space(e){let t=this.rules.block.newline.exec(e);if(t&&t[0].length>0)return{type:`space`,raw:t[0]}}code(e){let t=this.rules.block.code.exec(e);if(t){let e=this.options.pedantic?t[0]:Ho(t[0]);return{type:`code`,raw:e,codeBlockStyle:`indented`,text:e.replace(this.rules.other.codeRemoveIndent,``)}}}fences(e){let t=this.rules.block.fences.exec(e);if(t){let e=t[0],n=rs(e,t[3]||``,this.rules,this.lexer.state.top&&!this.lexer.state.inBlockquote);t[3]!==void 0&&(n===``||n.endsWith(`
`))&&(n+=`
`);let r=t[2];if(r){let e=0,t=r.length;for(;e<t&&(r[e]===` `||r[e]===`	`);)e++;for(;t>e&&(r[t-1]===` `||r[t-1]===`	`);)t--;r=r.slice(e,t).replace(this.rules.inline.anyPunctuation,`$1`)}return{type:`code`,raw:e,lang:r,text:n}}}heading(e){let t=this.rules.block.heading.exec(e);if(t){let e=t[2].trim();if(this.rules.other.endingHash.test(e)){let t=J(e,`#`);(this.options.pedantic||!t||this.rules.other.endingSpaceTabChar.test(t))&&(e=t.trim())}return{type:`heading`,raw:J(t[0],`
`),depth:t[1].length,text:e,tokens:this.lexer.inline(e)}}}hr(e){let t=this.rules.block.hr.exec(e);if(t)return{type:`hr`,raw:J(t[0],`
`)}}blockquote(e){let t=this.rules.block.blockquote.exec(e);if(t){let e=J(t[0],`
`).split(`
`),n=``,r=``,i=[];for(;e.length>0;){let t=!1,a=[],o=0;for(;o<e.length;o++)if(this.rules.other.blockquoteStart.test(e[o]))a.push(e[o]),t=!0;else if(!t)a.push(e[o]);else break;e=e.slice(o);let s=a.join(`
`),c=(this.lexer.state.top&&!this.lexer.state.inBlockquote&&s.includes(`	`)?Qo(a):s).replace(this.rules.other.blockquoteMarkerWhitespace,(e,t,n)=>n.startsWith(` `)?t+` `+n.slice(1):t+Zo(n,t.length)).replace(this.rules.other.blockquoteSetextReplace,`
    $1`).replace(this.rules.other.blockquoteSetextReplace2,``);n=n?`${n}
${s}`:s,r=r?`${r}
${c}`:c;let l=this.lexer.state.top,u=this.lexer.state.inBlockquote,d=this.lexer.state.lastToken;if(this.lexer.state.top=!0,this.lexer.state.inBlockquote=!0,this.lexer.blockTokens(c,i,!0),this.lexer.state.top=l,this.lexer.state.inBlockquote=u,e.length===0)break;let f=i.at(-1);if(f?.type===`code`||f?.type===`heading`||f?.type===`hr`||f?.type===`html`||f?.type===`table`)break;if(f?.type===`blockquote`){let t=f,a=e.join(`
`),o=t.raw+`
`+a.replace(this.rules.other.blockquoteSetextReplace2,``);this.lexer.state.inBlockquote=!0,this.lexer.state.lastToken=i.at(-2);let s=this.blockquote(o);this.lexer.state.inBlockquote=u,this.lexer.state.lastToken=d,i[i.length-1]=s;let c=o.substring(s.raw.length).replace(/^\n/,``),l=c?c.split(`
`).length:0,p=l?e.slice(0,-l):e;if(p.length>0&&(n=`${n}
${p.join(`
`)}`),r=r.substring(0,r.length-t.text.length)+s.text,e=e.slice(p.length),e.length>0&&this.rules.other.blockquoteStart.test(e[0]))continue;break}if(f?.type===`list`){let t=f,a=t.raw+`
`+e.join(`
`);this.lexer.state.inBlockquote=!0,this.lexer.state.lastToken=i.at(-2);let o=this.list(a);this.lexer.state.top=l,this.lexer.state.inBlockquote=u,this.lexer.state.lastToken=d,i[i.length-1]=o;let s=o.raw.length>t.raw.length?a.slice(t.raw.length+1,o.raw.length).split(`
`).length:0;if(s>0){let t=e.slice(0,s).join(`
`);n=`${n}
${t}`,r=`${r}
${t}`}if(e=e.slice(s),e.length>0&&!this.rules.other.blockquoteStart.test(e[0]))break}}return{type:`blockquote`,raw:n,tokens:i,text:r}}}list(e){let t=this.rules.block.list.exec(e);if(t){if(!this.options.pedantic&&this.lexer.state.lastToken?.type===`text`&&!this.rules.other.listInterruptsParagraph.test(e))return;let n=e,r=()=>n.length-e.length,i=t[1].trim(),a=i.length>1,o={type:`list`,raw:``,ordered:a,start:a?+i.slice(0,-1):``,loose:!1,items:[]};i=a?`\\d{1,9}\\${i.slice(-1)}`:`\\${i}`,this.options.pedantic&&(i=a?i:`[*+-]`);let s=this.rules.other.listItemRegex(i),c=!1;for(;e;){let i=!1,a=``;if(!(t=s.exec(e))||this.rules.block.hr.test(e))break;let l=r();e=e.substring(t[0].length);let u=t[2].split(`
`,1)[0],d=t[1].length,f=this.options.pedantic?Zo(u,d):u.replace(this.rules.other.leadingSpaceTab,e=>Zo(e,d)),p=e.split(`
`,1)[0],m=!f.trim(),h=0;if(this.options.pedantic?(h=2,a=f.trimStart()):m?h=d+1:(h=f.search(this.rules.other.nonSpaceChar),h=h>4?1:h,a=f.slice(h),f=a,h+=d),m&&this.rules.other.blankLine.test(p)&&(e=e.substring(p.length+1),i=!0),!i){let t=this.rules.other.nextBulletRegex(h),n=this.rules.other.hrRegex(h),r=this.rules.other.fencesBeginRegex(h),i=this.options.pedantic?this.rules.other.pedanticHeadingBeginRegex(h):this.rules.other.headingBeginRegex(h),o=this.rules.other.htmlBeginRegex(h),s=this.rules.other.blockquoteBeginRegex(h),c=!1;for(;e;){let l=e.split(`
`,1)[0],u;if(p=l,this.options.pedantic?(p=p.replace(this.rules.other.listReplaceNesting,`  `),u=p):u=p.replace(this.rules.other.leadingSpaceTab,e=>Zo(e)),r.test(p)||i.test(p)||o.test(p)||s.test(p)||t.test(p)||n.test(p))break;if(u.search(this.rules.other.nonSpaceChar)>=h||!p.trim())a+=`
`+u.slice(h),c=!1;else{if(m)break;let e=f;if(!this.options.pedantic&&!a.includes(`
`)&&!f.includes(`	`)){let t;for(;!n.test(e)&&(t=this.rules.other.nestedBlockMarker.exec(e));)e=e.slice(t[0].length);if(!e.trim())break}if(e.replace(this.rules.other.tabCharGlobal,`    `).search(this.rules.other.nonSpaceChar)>=4||r.test(e)||i.test(e)||o.test(e)||n.test(e))break;if(!this.options.pedantic&&!c){let e=f.replace(this.rules.other.nestedContainerMarkers,``);if(this.rules.block.fences.test(e)||this.rules.block.heading.test(e)||this.rules.block.hr.test(e))break}let t=!this.options.pedantic&&/^ {0,3}(?:=+|-+) *$/.test(p)&&this.rules.block.lheading.test(`${f}
${p}`)?`    ${u.replace(/^ {0,3}/,``)}`:p,s=!this.options.pedantic&&!c&&u.startsWith(`    `)?this.rules.block.list.exec(f):null;if(s?.[2]){let e=s[1].length,n=s[2].replace(this.rules.other.leadingSpaceTab,t=>Zo(t,e)),r=n.search(this.rules.other.nonSpaceChar);r>0&&r<=4&&!this.rules.other.nestedBlockMarker.test(n.slice(r))&&u.search(this.rules.other.nonSpaceChar)>=e+r&&this.rules.other.listInterruptsParagraph.test(u.slice(e+r))&&(t=`    ${u}`)}a+=`
`+t,c=!0}m=!p.trim(),e=e.substring(l.length+1),f=u.slice(h)}}let g=n.slice(l,r());o.loose||(c?o.loose=!0:this.rules.other.doubleBlankLine.test(g)&&(c=!0)),o.items.push({type:`list_item`,raw:g,task:!!this.options.gfm&&this.rules.other.listIsTask.test(a),loose:!1,text:a,tokens:[]})}let l=o.items.at(-1);if(l)l.raw=l.raw.trimEnd(),l.text=l.text.trimEnd();else return;o.raw=n.slice(0,r()).trimEnd();let u=[],d=this.lexer.state.top;for(let e of o.items)if(this.lexer.state.top=!1,u.push(this.lexer.inlineQueue.length),e.tokens=this.lexer.blockTokens(e.text,[]),!o.loose){let t=e.tokens.filter(e=>e.type===`space`);o.loose=t.length>0&&t.some(e=>this.rules.other.anyLine.test(e.raw))}this.lexer.state.top=d;for(let e=0;e<o.items.length;e++){let t=o.items[e],n=t.tokens[0];if(t.task&&(n?.type===`text`||n?.type===`paragraph`)){t.text=t.text.replace(this.rules.other.listReplaceTask,``),n.raw=n.raw.replace(this.rules.other.listReplaceTask,``),n.text=n.text.replace(this.rules.other.listReplaceTask,``);let r=this.lexer.inlineQueue;for(let t=u[e];t<r.length;t++)if(r[t].tokens===n.tokens){r[t].src=r[t].src.replace(this.rules.other.listReplaceTask,``);break}let i=this.rules.other.listTaskCheckbox.exec(t.raw);if(i){let e={type:`checkbox`,raw:i[0]+` `,checked:i[0]!==`[ ]`};t.checked=e.checked,o.loose?t.tokens[0]&&[`paragraph`,`text`].includes(t.tokens[0].type)&&`tokens`in t.tokens[0]&&t.tokens[0].tokens?(t.tokens[0].raw=e.raw+t.tokens[0].raw,t.tokens[0].text=e.raw+t.tokens[0].text,t.tokens[0].tokens.unshift(e)):t.tokens.unshift({type:`paragraph`,raw:e.raw,text:e.raw,tokens:[e]}):t.tokens.unshift(e)}}else t.task&&=!1}if(o.loose)for(let e of o.items){e.loose=!0;for(let t of e.tokens)t.type===`text`&&(t.type=`paragraph`)}return o}}html(e){let t=this.rules.block.html.exec(e);if(t){if(this.lexer.state.lastToken?.type===`paragraph`&&!this.rules.other.htmlBeginRegex(4).test(e))return;let n=Ho(t[0]);return{type:`html`,block:!0,raw:n,pre:t[1]===`pre`||t[1]===`script`||t[1]===`style`,text:n}}}def(e){let t=this.rules.block.def.exec(e);if(t){if(!this.rules.other.startAngleBracket.test(t[2])&&Wo(t[2],`()`)!==-1)return;let e=Uo(t[1],this.options.pedantic),n=t[2]?t[2].replace(this.rules.other.hrefBrackets,`$1`).replace(this.rules.inline.anyPunctuation,`$1`):``,r=t[3]?t[3].substring(1,t[3].length-1).replace(this.rules.inline.anyPunctuation,`$1`):t[3];return{type:`def`,tag:e,raw:J(t[0],`
`),href:n,title:r}}}table(e){let t,n;if(this.options.gfm&&!this.options.pedantic){let r=this.rules.other.tableHeader.exec(e);if(!r||!this.rules.other.tableDelimiter.test(r[2])||(t=Vo(r[1]),n=r[2].replace(this.rules.other.tableAlignChars,``).split(`|`),t.length!==n.length))return}let r=this.rules.block.table.exec(e);if(!r||!this.rules.other.tableDelimiter.test(r[2]))return;t??=Vo(r[1]),n??=r[2].replace(this.rules.other.tableAlignChars,``).split(`|`);let i=r[3]?.trim()?r[3].replace(this.rules.other.tableRowBlankLine,``).split(`
`):[],a={type:`table`,raw:J(r[0],`
`),header:[],align:[],rows:[]};if(t.length===n.length){for(let e of n)this.rules.other.tableAlignRight.test(e)?a.align.push(`right`):this.rules.other.tableAlignCenter.test(e)?a.align.push(`center`):this.rules.other.tableAlignLeft.test(e)?a.align.push(`left`):a.align.push(null);for(let e=0;e<t.length;e++)a.header.push({text:t[e],tokens:this.lexer.inline(t[e]),header:!0,align:a.align[e]});for(let e of i)a.rows.push(Vo(e,a.header.length).map((e,t)=>({text:e,tokens:this.lexer.inline(e),header:!1,align:a.align[t]})));return a}}lheading(e){let t=this.rules.block.lheading.exec(e);if(t){let e=t[1].trim();return{type:`heading`,raw:J(t[0],`
`),depth:t[2].charAt(0)===`=`?1:2,text:e,tokens:this.lexer.inline(e)}}}paragraph(e){let t=this.rules.block.paragraph.exec(e);if(t){let e=t[1].charAt(t[1].length-1)===`
`?t[1].slice(0,-1):t[1];return{type:`paragraph`,raw:t[0],text:e,tokens:this.lexer.inline(e)}}}text(e){let t=this.rules.block.text.exec(e);if(t){let n=t[0],r=t[0],i=this.rules.other.textIndentedContinuation.exec(e.slice(n.length));return i&&(n+=i[0],r+=i[0].replace(this.rules.other.codeRemoveIndent,``)),{type:`text`,raw:n,text:r,tokens:this.lexer.inline(r)}}}escape(e){if(e.charCodeAt(0)!==92)return;let t=this.rules.inline.escape.exec(e);if(t)return{type:`escape`,raw:t[0],text:t[1]}}tag(e){if(e.charCodeAt(0)!==60)return;let t=this.rules.inline.tag.exec(e);if(t)return!this.lexer.state.inLink&&this.rules.other.startATag.test(t[0])?this.lexer.state.inLink=!0:this.lexer.state.inLink&&this.rules.other.endATag.test(t[0])&&(this.lexer.state.inLink=!1),!this.lexer.state.inRawBlock&&this.rules.other.startPreScriptTag.test(t[0])?this.lexer.state.inRawBlock=!0:this.lexer.state.inRawBlock&&this.rules.other.endPreScriptTag.test(t[0])&&(this.lexer.state.inRawBlock=!1),{type:`html`,raw:t[0],inLink:this.lexer.state.inLink,inRawBlock:this.lexer.state.inRawBlock,block:!1,text:t[0]}}link(e){if(this.lexer.state.linkParenPossible===!1)return;let t=e.charCodeAt(0);if(t!==91&&t!==33)return;let n=this.rules.inline.link.exec(e);if(n){let t=n[0].charAt(0)===`!`?2:1;if(!this.options.pedantic&&is(e,n[1],t,this.rules))return;let r=n[2].trim();if(!this.options.pedantic&&this.rules.other.startAngleBracket.test(r)){if(!this.rules.other.endAngleBracket.test(r))return;let e=J(r.slice(0,-1),`\\`);if((r.length-e.length)%2==0)return}else{let e=Wo(n[2],`()`);if(e===-2)return;if(e>-1){let t=(n[0].indexOf(`!`)===0?5:4)+n[1].length+e;n[2]=n[2].substring(0,e),n[0]=n[0].substring(0,t).trim(),n[3]=``}}let i=J(n[0].slice(0,-1),`\\`);if((n[0].length-i.length)%2==0)return;let a=n[2],o=``;if(this.options.pedantic){let e=this.rules.other.pedanticHrefTitle.exec(a);e&&(a=e[1],o=e[3])}else o=n[3]?n[3].slice(1,-1):``;return this.options.pedantic&&(a=a.trim()),this.rules.other.startAngleBracket.test(a)&&(a=this.options.pedantic&&!this.rules.other.endAngleBracket.test(r)?a.slice(1):a.slice(1,-1)),ns(n,{href:a&&a.replace(this.rules.inline.anyPunctuation,`$1`),title:o&&o.replace(this.rules.inline.anyPunctuation,`$1`)},n[0],this.lexer,this.rules)}}reflink(e,t){let n=e.charCodeAt(0);if(n!==91&&n!==33)return;let r;if((r=this.rules.inline.reflink.exec(e))||(r=this.rules.inline.nolink.exec(e))){let n=r[0].charAt(0)===`!`?2:1;if(!this.options.pedantic&&is(e,r[1],n,this.rules))return;let i=t[Uo(r[2]||r[1],this.options.pedantic)];if(!i){let e=r[0].charAt(0);return{type:`text`,raw:e,text:e}}return ns(r,i,r[0],this.lexer,this.rules)}}emStrong(e,t,n=``){let r=this.rules.inline.emStrongLDelim.exec(e);if(!r||!r[1]&&!r[2]&&!r[3]&&!r[4])return;let i=r[0][0],a=n===i,o=t.length-e.length,s=o;for(;!this.options.pedantic&&s>0&&t[s-1]===i;)s--;let c=[...t.slice(Math.max(0,s-2),s)].at(-1)??``,l=c===`*`||c===`_`||!!this.rules.inline.punctuation.exec(c);s<o&&(n=c);let u=s<o?l:n===`*`||n===`_`||!!this.rules.inline.punctuation.exec(n);if(r[4]&&n.match(this.rules.other.unicodeAlphaNumeric))return;let d=r[1]||r[3]||``;if(!d||!n||u){let n=[...r[0]].length-1,u,f,p=n,m=0,h=o-s+n,g=!this.options.pedantic&&!!c.trim()&&(!!d||i===`*`&&!l);if(i!==`*`&&i!==`_`)return;let _=i===`*`?this.rules.inline.emStrongRDelimAst:this.rules.inline.emStrongRDelimUnd,v=Yo(this,t,i),y=t.length-e.length+n;if(v<y)return;t=t.slice(-1*e.length+n);let b=v-y;for(_.lastIndex=0;(r=_.exec(t))!==null&&!(r.index>b);){if(u=r[1]||r[2]||r[3]||r[4]||r[5]||r[6],!u)continue;f=[...u].length;let t=f>p-n;if(r[3]||r[4]){p+=f;continue}if((r[5]||r[6]||g&&t)&&h%3&&!((h+f)%3)){if(a&&(r[5]||r[6]))break;m+=f;continue}if(p-=f,p>0)continue;f=Math.min(f,f+p+m);let i=[...r[0]][0].length,o=e.slice(0,n+r.index+i+f);if(Math.min(n,f)%2){let e=o.slice(1,-1);return{type:`em`,raw:o,text:e,tokens:this.lexer.inlineTokens(e)}}let s=o.slice(2,-2);return{type:`strong`,raw:o,text:s,tokens:this.lexer.inlineTokens(s)}}}}codespan(e){if(e.charCodeAt(0)!==96)return;let t=this.rules.inline.code.exec(e);if(t){let e=t[2].replace(this.rules.other.newLineCharGlobal,` `),n=this.rules.other.nonSpaceChar.test(e),r=this.rules.other.startingSpaceChar.test(e)&&this.rules.other.endingSpaceChar.test(e);return n&&r&&(e=e.substring(1,e.length-1)),{type:`codespan`,raw:t[0],text:e}}}br(e){let t=e.charCodeAt(0);if(t!==32&&t!==92&&t!==10)return;let n=this.rules.inline.br.exec(e);if(n)return{type:`br`,raw:n[0]}}del(e,t,n=``){if(e.charCodeAt(0)!==126)return;let r=this.rules.inline.delLDelim.exec(e);if(r&&(!r[1]||!n||this.rules.inline.punctuation.exec(n))){let n=[...r[0]].length-1,i,a,o=n,s=this.rules.inline.delRDelim,c=Xo(this,t),l=t.length-e.length+n;if(c<l)return;t=t.slice(-1*e.length+n);let u=c-l;for(s.lastIndex=0;(r=s.exec(t))!==null&&!(r.index>u);){if(i=r[1]||r[2]||r[3]||r[4]||r[5]||r[6],!i||(a=[...i].length,a!==n))continue;if(r[3]||r[4]){o+=a;continue}if(o-=a,o>0)continue;a=Math.min(a,a+o);let t=[...r[0]][0].length,s=e.slice(0,n+r.index+t+a),c=s.slice(n,-n);return{type:`del`,raw:s,text:c,tokens:this.lexer.inlineTokens(c)}}}}autolink(e){if(e.charCodeAt(0)!==60)return;let t=this.rules.inline.autolink.exec(e);if(t){let e,n;return t[2]===`@`?(e=t[1],n=`mailto:`+e):(e=t[1],n=e),{type:`link`,raw:t[0],text:e,href:n,autolink:!0,tokens:[{type:`text`,raw:e,text:e}]}}}url(e){let t;if(t=this.rules.inline.url.exec(e)){let e,n;if(t[2]===`@`)e=t[0],n=`mailto:`+e;else{let r;do r=t[0],t[0]=this.rules.inline._backpedal.exec(t[0])?.[0]??``;while(r!==t[0]);e=t[0],n=t[1]===`www.`?`http://`+t[0]:t[0]}return{type:`link`,raw:t[0],text:e,href:n,autolink:!0,tokens:[{type:`text`,raw:e,text:e}]}}}inlineText(e){let t=this.rules.inline.text.exec(e);if(t){let e=this.lexer.state.inRawBlock;return{type:`text`,raw:t[0],text:e?t[0]:zo(t[0]),escaped:e}}}},Y=class e{tokens;options;state;inlineQueue;tokenizer;constructor(e){this.tokens=[],this.tokens.links=Object.create(null),this.options=e||ca,this.options.tokenizer=this.options.tokenizer||new as,this.tokenizer=this.options.tokenizer,this.tokenizer.options=this.options,this.tokenizer.lexer=this,this.inlineQueue=[],this.state={inLink:!1,inRawBlock:!1,linkEmitted:!1,linkParenPossible:!0,top:!0,inBlockquote:!1};let t={other:G,block:Fo.normal,inline:Io.normal};this.options.pedantic?(t.block=Fo.pedantic,t.inline=Io.pedantic):this.options.gfm&&(t.block=Fo.gfm,t.inline=this.options.breaks?Io.breaks:Io.gfm),this.tokenizer.rules=t}static get rules(){return{block:Fo,inline:Io}}static lex(t,n){return new e(n).lex(t)}static lexInline(t,n){let r=new e(n);return t.includes(`\r`)&&(t=t.replace(G.carriageReturn,`
`)),r.inlineTokens(t)}lex(e){e=e.replace(G.carriageReturn,`
`),this.blockTokens(e,this.tokens);for(let e=0;e<this.inlineQueue.length;e++){let t=this.inlineQueue[e];this.state.inRawBlock=!1,this.inlineTokens(t.src,t.tokens)}return this.inlineQueue=[],this.tokens}blockTokens(e,t=[],n=!1){this.tokenizer.lexer=this;let r=this.state.lastToken;this.options.pedantic&&(e=e.replace(G.tabCharGlobal,`    `).replace(G.spaceLine,``));let i=1/0,a,o=this.options.gfm&&!this.options.pedantic&&this.tokenizer.paragraph===as.prototype.paragraph;for(;e;){if(e.length<i)i=e.length;else{this.infiniteLoopError(e.charCodeAt(0));break}this.state.lastToken=t.at(-1);let r;if(this.options.extensions?.block?.some(n=>(r=n.call({lexer:this},e,t))?(e=e.substring(r.raw.length),t.push(r),!0):!1))continue;if(r=this.tokenizer.space(e)){e=e.substring(r.raw.length);let n=t.at(-1);r.raw.length===1&&n!==void 0?n.raw+=`
`:t.push(r);continue}if(r=this.tokenizer.code(e)){e=e.substring(r.raw.length);let n=t.at(-1);n?.type===`paragraph`||n?.type===`text`?(n.raw+=(n.raw.endsWith(`
`)?``:`
`)+r.raw,n.text+=`
`+r.text,this.inlineQueue.at(-1).src=n.text):t.push(r);continue}if((r=this.tokenizer.fences(e))||(r=this.tokenizer.heading(e))||(r=this.tokenizer.hr(e))||(r=this.tokenizer.blockquote(e))||(r=this.tokenizer.list(e))||(r=this.tokenizer.html(e))){e=e.substring(r.raw.length),t.push(r);continue}if(r=this.tokenizer.def(e)){e=e.substring(r.raw.length);let n=t.at(-1);n?.type===`paragraph`||n?.type===`text`?(n.raw+=(n.raw.endsWith(`
`)?``:`
`)+r.raw,n.text+=`
`+r.raw,this.inlineQueue.at(-1).src=n.text):(this.tokens.links[r.tag]||(this.tokens.links[r.tag]={href:r.href,title:r.title}),t.push(r));continue}if((r=this.tokenizer.table(e))||(r=this.tokenizer.lheading(e))){e=e.substring(r.raw.length),t.push(r);continue}let s=e;if(this.options.extensions?.startBlock){let t=1/0,n=e.slice(1),r;this.options.extensions.startBlock.forEach(e=>{r=e.call({lexer:this},n),typeof r==`number`&&r>=0&&(t=Math.min(t,r))}),t<1/0&&t>=0&&(s=e.substring(0,t+1))}if(this.state.top&&(r=this.tokenizer.paragraph(s))){let i=t.at(-1);(n||i===a&&o)&&i?.type===`paragraph`?(i.raw+=(i.raw.endsWith(`
`)?``:`
`)+r.raw,i.text+=`
`+r.text,this.inlineQueue.pop(),this.inlineQueue.at(-1).src=i.text,a=i):(t.push(r),a=r),n=s.length!==e.length,e=e.substring(r.raw.length)}else if(r=this.tokenizer.text(e)){e=e.substring(r.raw.length);let n=t.at(-1);n?.type===`text`?(n.raw+=(n.raw.endsWith(`
`)?``:`
`)+r.raw,n.text+=`
`+r.text,this.inlineQueue.pop(),this.inlineQueue.at(-1).src=n.text):t.push(r)}else if(e){this.infiniteLoopError(e.charCodeAt(0));break}}return this.state.top=!0,this.state.lastToken=r,t}inline(e,t=[]){return this.inlineQueue.push({src:e,tokens:t}),t}linkInText(e){if(!e.includes(`[`))return!1;let t=this.tokenizer.rules.inline.link;for(let n of e.matchAll(this.tokenizer.rules.inline.blockSkip))if(t.test(n[0])&&e.charAt(n.index-1)!==`!`)return!0;for(let t of e.matchAll(this.tokenizer.rules.inline.reflinkSearch)){let e=t[0],n=e.lastIndexOf(`[`);if(e.charAt(0)!==`!`&&Object.hasOwn(this.tokens.links,Uo(e.slice(n+1,-1),this.options.pedantic))&&!(n>1&&this.linkInText(e.slice(1,n-1))))return!0}return!1}inlineTokens(e,t=[]){this.tokenizer.lexer=this;let n=this.state.linkParenPossible;this.state.linkParenPossible=e.includes(`)`);try{return this.#e(e,t)}finally{this.state.linkParenPossible=n}}#e(e,t){let n=e.includes(`*`)||e.includes(`_`)||e.includes(`~`),r=n||this.options.hooks?.emStrongMask||this.tokenizer.emStrong!==as.prototype.emStrong||this.tokenizer.del!==as.prototype.del?this.#r(e):e;if(!n)return this.#t(e,r,t);qo(this.tokenizer,r);try{return this.#t(e,r,t)}finally{Jo(this.tokenizer)}}#t(e,t,n){let r=!1,i=``,a=1/0;for(;e;){if(e.length<a)a=e.length;else{this.infiniteLoopError(e.charCodeAt(0));break}r||(i=``),r=!1;let o;if(this.options.extensions?.inline?.some(t=>(o=t.call({lexer:this},e,n))?(e=e.substring(o.raw.length),n.push(o),!0):!1))continue;if((o=this.tokenizer.escape(e))||(o=this.tokenizer.tag(e))||(o=this.tokenizer.link(e))){e=e.substring(o.raw.length),n.push(o);continue}if(o=this.tokenizer.reflink(e,this.tokens.links)){e=e.substring(o.raw.length);let t=n.at(-1);o.type===`text`&&t?.type===`text`?(t.raw+=o.raw,t.text+=o.text):n.push(o);continue}let s=e[0];if(s===`*`||s===`_`){let a=t.length-e.length;if(Yo(this.tokenizer,t,s)<=a){let t=1;for(;t<e.length&&e.charCodeAt(t)===s.charCodeAt(0);)t++;let a=e.substring(0,t),o=n.at(-1);o?.type===`text`&&!o.escaped?(o.raw+=a,o.text+=a):n.push({type:`text`,raw:a,text:a,escaped:!1}),e=e.substring(t),i=s,r=!0;continue}}else if(s===`~`){let a=t.length-e.length;if(Xo(this.tokenizer,t)<=a){let t=1;for(;t<e.length&&e.charCodeAt(t)===126;)t++;let a=e.substring(0,t),o=n.at(-1);o?.type===`text`&&!o.escaped?(o.raw+=a,o.text+=a):n.push({type:`text`,raw:a,text:a,escaped:!1}),e=e.substring(t),i=s,r=!0;continue}}if((o=this.tokenizer.emStrong(e,t,i))||(o=this.tokenizer.codespan(e))||(o=this.tokenizer.br(e))||(o=this.tokenizer.del(e,t,i))||(o=this.tokenizer.autolink(e))||!this.state.inLink&&(o=this.tokenizer.url(e))){e=e.substring(o.raw.length),n.push(o);continue}let c=e;if(this.options.extensions?.startInline){let t=1/0,n=e.slice(1),r;this.options.extensions.startInline.forEach(e=>{r=e.call({lexer:this},n),typeof r==`number`&&r>=0&&(t=Math.min(t,r))}),t<1/0&&t>=0&&(c=e.substring(0,t+1))}if(o=this.tokenizer.inlineText(c)){e=e.substring(o.raw.length),o.raw.slice(-1)!==`_`&&(i=o.raw.slice(-1)),r=!0;let t=n.at(-1);t?.type===`text`?(t.raw+=o.raw,t.text+=o.text):n.push(o)}else if(e){this.infiniteLoopError(e.charCodeAt(0));break}}return n}#n(e){let{blockSkip:t,tag:n,autolink:r}=this.tokenizer.rules.inline,i=``,a=0,o;for(t.lastIndex=0;o=t.exec(e);){let s=o.index+(o[2]?o[2].length:0),c=o.index+o[0].length;if(e.charAt(s)===`<`){let i=e.slice(s),a=n.exec(i)||r.exec(i);if(!a){t.lastIndex=s+1;continue}c=s+a[0].length,t.lastIndex=c}i+=e.slice(a,s)+`[`+`a`.repeat(c-s-2)+`]`,a=c}return i+e.slice(a)}#r(e){let t=e;if(this.tokens.links&&e.includes(`[`)){let e=this.tokenizer.rules.inline.reflinkSearch,n=t=>{let r=t.lastIndexOf(`[`);if(!Object.hasOwn(this.tokens.links,Uo(t.slice(r+1,-1),this.options.pedantic)))return t;if(r>1&&t.charAt(0)!==`!`){let i=t.slice(1,r-1);if(this.linkInText(i))return`[`+i.replace(e,n)+`][`+`a`.repeat(t.length-r-2)+`]`}return`[`+`a`.repeat(t.length-2)+`]`};t=t.replace(e,n)}return t=t.replace(this.tokenizer.rules.inline.anyPunctuationOutsideCode,(e,t,n)=>n?`+`.repeat(e.length):t?t+e.slice(t.length,-t.length).replace(/`/g,`+`)+t:e),t=this.#n(t),t=this.options.hooks?.emStrongMask?.call({lexer:this},t)??t,t}infiniteLoopError(e){let t=`Infinite loop on byte: `+e;if(this.options.silent)console.error(t);else throw Error(t)}};function os(e,t=!1){let n;for(let r=0;r<e.length;r++){let i=e[r],a=i;if(i.type===`codespan`||i.type===`escape`||t&&i.type===`text`){let e=q(i.text,!0);e!==i.text&&(a={...i,text:e})}else if(i.type===`link`&&i.autolink){let e=q(i.text,!0),t=i.tokens,n=t&&(t.length===1&&t[0].type===`text`&&t[0].text===i.text?e===i.text?t:[{...t[0],text:e}]:os(t,!0));(e!==i.text||n!==t)&&(a=n===t?{...i,text:e}:{...i,text:e,tokens:n})}else if(`tokens`in i&&i.tokens){let e=os(i.tokens,t);e!==i.tokens&&(a={...i,tokens:e})}a===i?n&&n.push(i):(n||=e.slice(0,r),n.push(a))}return n||e}var ss=class{options;parser;constructor(e){this.options=e||ca}space(e){return``}code({text:e,lang:t,escaped:n}){let r=(t||``).trim().match(G.notSpaceStart)?.[0],i=e?e.replace(G.endingNewline,``)+`
`:``;return r?`<pre><code class="language-`+q(r)+`">`+(n?i:q(i,!0))+`</code></pre>
`:`<pre><code>`+(n?i:q(i,!0))+`</code></pre>
`}blockquote({tokens:e}){return`<blockquote>
${this.parser.parse(e)}</blockquote>
`}html({text:e}){return e}def(e){return``}heading({tokens:e,depth:t}){return`<h${t}>${this.parser.parseInline(e)}</h${t}>
`}hr(e){return`<hr>
`}list(e){let t=e.ordered,n=e.start,r=``;for(let t=0;t<e.items.length;t++){let n=e.items[t];r+=this.listitem(n)}let i=t?`ol`:`ul`,a=t&&n!==1?` start="`+n+`"`:``;return`<`+i+a+`>
`+r+`</`+i+`>
`}listitem(e){return`<li>${this.parser.parse(e.tokens)}</li>
`}checkbox({checked:e}){return`<input `+(e?`checked="" `:``)+`disabled="" type="checkbox"> `}paragraph({tokens:e}){return`<p>${this.parser.parseInline(e)}</p>
`}table(e){let t=``,n=``;for(let t=0;t<e.header.length;t++)n+=this.tablecell(e.header[t]);t+=this.tablerow({text:n});let r=``;for(let t=0;t<e.rows.length;t++){let i=e.rows[t];n=``;for(let e=0;e<i.length;e++)n+=this.tablecell(i[e]);r+=this.tablerow({text:n})}return r&&=`<tbody>${r}</tbody>`,`<table>
<thead>
`+t+`</thead>
`+r+`</table>
`}tablerow({text:e}){return`<tr>
${e}</tr>
`}tablecell(e){let t=this.parser.parseInline(e.tokens),n=e.header?`th`:`td`;return(e.align?`<${n} align="${e.align}">`:`<${n}>`)+t+`</${n}>
`}strong({tokens:e}){return`<strong>${this.parser.parseInline(e)}</strong>`}em({tokens:e}){return`<em>${this.parser.parseInline(e)}</em>`}codespan({text:e}){return`<code>${q(e,!0)}</code>`}br(e){return`<br>`}del({tokens:e}){return`<del>${this.parser.parseInline(e)}</del>`}link({href:e,title:t,text:n,tokens:r,autolink:i}){let a=i?q(n,!0):this.parser.parseInline(r),o=Bo(e);if(o===null)return a;e=q(o,i);let s=`<a href="`+e+`"`;return t&&(s+=` title="`+q(t)+`"`),s+=`>`+a+`</a>`,s}image({href:e,title:t,text:n,tokens:r}){r&&(n=this.parser.parseInline(os(r),this.parser.textRenderer));let i=Bo(e);if(i===null)return q(n);e=i;let a=`<img src="${q(e)}" alt="${q(n)}"`;return t&&(a+=` title="${q(t)}"`),a+=`>`,a}text(e){return`tokens`in e&&e.tokens?this.parser.parseInline(e.tokens):`escaped`in e&&e.escaped?e.text:q(e.text)}},cs=class{parser;strong({text:e,tokens:t}){return t?this.parser.parseInline(t,this):e}em({text:e,tokens:t}){return t?this.parser.parseInline(t,this):e}codespan({text:e}){return e}del({text:e,tokens:t}){return t?this.parser.parseInline(t,this):e}html({text:e}){return e}text({text:e}){return e}link({text:e,tokens:t}){return t?this.parser.parseInline(t,this):e}image({text:e,tokens:t}){return t?this.parser.parseInline(t,this):e}br(){return`
`}checkbox({raw:e}){return e}},X=class e{options;renderer;textRenderer;constructor(e){this.options=e||ca,this.options.renderer=this.options.renderer||new ss,this.renderer=this.options.renderer,this.renderer.options=this.options,this.renderer.parser=this,this.textRenderer=new cs,this.textRenderer.parser=this}static parse(t,n){return new e(n).parse(t)}static parseInline(t,n){return new e(n).parseInline(t)}parse(e){this.renderer.parser=this;let t=``;for(let n=0;n<e.length;n++){let r=e[n],i=this.options.extensions?.renderers;if(i&&Object.hasOwn(i,r.type)&&i[r.type]){let e=r,n=i[e.type].call({parser:this},e);if(n!==!1||![`space`,`hr`,`heading`,`code`,`table`,`blockquote`,`list`,`checkbox`,`html`,`def`,`paragraph`,`text`].includes(e.type)){t+=n===!1?``:n??``;continue}}let a=r;switch(a.type){case`space`:t+=this.renderer.space(a);break;case`hr`:t+=this.renderer.hr(a);break;case`heading`:t+=this.renderer.heading(a);break;case`code`:t+=this.renderer.code(a);break;case`table`:t+=this.renderer.table(a);break;case`blockquote`:t+=this.renderer.blockquote(a);break;case`list`:t+=this.renderer.list(a);break;case`checkbox`:t+=this.renderer.checkbox(a);break;case`html`:t+=this.renderer.html(a);break;case`def`:t+=this.renderer.def(a);break;case`paragraph`:t+=this.renderer.paragraph(a);break;case`text`:t+=this.renderer.text(a);break;default:{let e=`Token with "`+a.type+`" type was not found.`;if(this.options.silent)return console.error(e),``;throw Error(e)}}}return t}parseInline(e,t=this.renderer){this.renderer.parser=this;let n=``;for(let r=0;r<e.length;r++){let i=e[r],a=this.options.extensions?.renderers;if(a&&Object.hasOwn(a,i.type)&&a[i.type]){let e=a[i.type].call({parser:this},i);if(e!==!1||![`escape`,`html`,`link`,`image`,`checkbox`,`strong`,`em`,`codespan`,`br`,`del`,`text`].includes(i.type)){n+=e===!1?``:e??``;continue}}let o=i;switch(o.type){case`escape`:n+=t.text(o);break;case`html`:n+=t.html(o);break;case`link`:n+=t.link(o);break;case`image`:n+=t.image(o);break;case`checkbox`:n+=t.checkbox(o);break;case`strong`:n+=t.strong(o);break;case`em`:n+=t.em(o);break;case`codespan`:n+=t.codespan(o);break;case`br`:n+=t.br(o);break;case`del`:n+=t.del(o);break;case`text`:n+=t.text(o);break;default:{let e=`Token with "`+o.type+`" type was not found.`;if(this.options.silent)return console.error(e),``;throw Error(e)}}}return n}},ls=class{options;block;constructor(e){this.options=e||ca}static passThroughHooks=new Set([`preprocess`,`postprocess`,`processAllTokens`,`emStrongMask`]);static passThroughHooksRespectAsync=new Set([`preprocess`,`postprocess`,`processAllTokens`]);preprocess(e){return e}postprocess(e){return e}processAllTokens(e){return e}emStrongMask(e){return e}provideLexer(e=this.block){return e?Y.lex:Y.lexInline}provideParser(e=this.block){return e?X.parse:X.parseInline}};function Z(e,t){if(Array.isArray(t))for(let n=0;n<t.length;n++)e.push(t[n]);else e.push(t)}var us=new class{defaults=sa();options=this.setOptions;parse=this.parseMarkdown(!0);parseInline=this.parseMarkdown(!1);Parser=X;Renderer=ss;TextRenderer=cs;Lexer=Y;Tokenizer=as;Hooks=ls;constructor(...e){this.use(...e)}walkTokens(e,t){let n=[];for(let r of e)switch(Z(n,t.call(this,r)),r.type){case`table`:{let e=r;for(let r of e.header)Z(n,this.walkTokens(r.tokens,t));for(let r of e.rows)for(let e of r)Z(n,this.walkTokens(e.tokens,t));break}case`list`:{let e=r;Z(n,this.walkTokens(e.items,t));break}default:{let e=r;this.defaults.extensions?.childTokens?.[e.type]?this.defaults.extensions.childTokens[e.type].forEach(r=>{if(e[r]){let i=e[r].flat(1/0);Z(n,this.walkTokens(i,t))}}):e.tokens&&Z(n,this.walkTokens(e.tokens,t))}}return n}use(...e){let t=this.defaults.extensions||{renderers:Object.create(null),childTokens:Object.create(null)};return e.forEach(e=>{let n={...e};if(n.async=this.defaults.async||n.async||!1,e.extensions&&(e.extensions.forEach(e=>{if(!e.name)throw Error(`extension name required`);if(`renderer`in e&&e.renderer){let n=e.renderer,r=t.renderers[e.name];r?t.renderers[e.name]=function(...e){let t=n.apply(this,e);return t===!1&&(t=r.apply(this,e)),t}:t.renderers[e.name]=n}if(`tokenizer`in e&&e.tokenizer){if(!e.level||e.level!==`block`&&e.level!==`inline`)throw Error(`extension level must be 'block' or 'inline'`);let n=t[e.level];n?n.unshift(e.tokenizer):t[e.level]=[e.tokenizer],e.start&&(e.level===`block`?t.startBlock?t.startBlock.push(e.start):t.startBlock=[e.start]:e.level===`inline`&&(t.startInline?t.startInline.push(e.start):t.startInline=[e.start]))}`childTokens`in e&&e.childTokens&&(t.childTokens[e.name]=e.childTokens)}),n.extensions=t),e.renderer){let t=this.defaults.renderer||new ss(this.defaults);for(let n in e.renderer){if(!(n in t))throw Error(`renderer '${n}' does not exist`);if([`options`,`parser`].includes(n))continue;let r=n,i=e.renderer[r];if(i===void 0)continue;let a=t[r];t[r]=(...e)=>{let n=i.apply(t,e);return n===!1&&(n=a.apply(t,e)),n===!1?``:n??``}}n.renderer=t}if(e.tokenizer){let t=this.defaults.tokenizer||new as(this.defaults);for(let n in e.tokenizer){if(!(n in t))throw Error(`tokenizer '${n}' does not exist`);if([`options`,`rules`,`lexer`].includes(n))continue;let r=n,i=e.tokenizer[r];if(i===void 0)continue;let a=t[r];t[r]=(...e)=>{let n=i.apply(t,e);return n===!1&&(n=a.apply(t,e)),n}}n.tokenizer=t}if(e.hooks){let t=this.defaults.hooks||new ls;for(let n in e.hooks){if(!(n in t))throw Error(`hook '${n}' does not exist`);if([`options`,`block`].includes(n))continue;let r=n,i=e.hooks[r];if(i===void 0)continue;let a=t[r];t[r]=ls.passThroughHooks.has(n)?e=>{if(t.options.async&&ls.passThroughHooksRespectAsync.has(n))return(async()=>{let n=await i.call(t,e);return a.call(t,n)})();let r=i.call(t,e);return a.call(t,r)}:(...e)=>{if(t.options.async)return(async()=>{let n=await i.apply(t,e);return n===!1&&(n=await a.apply(t,e)),n})();let n=i.apply(t,e);return n===!1&&(n=a.apply(t,e)),n}}n.hooks=t}if(e.walkTokens){let t=this.defaults.walkTokens,r=e.walkTokens;n.walkTokens=function(e){let n=[];return Z(n,r.call(this,e)),t&&Z(n,t.call(this,e)),n}}this.defaults={...this.defaults,...n}}),this}setOptions(e){return this.defaults={...this.defaults,...e},this}lexer(e,t){return Y.lex(e,t??this.defaults)}parser(e,t){return X.parse(e,t??this.defaults)}parseMarkdown(e){return(t,n)=>{let r={...n},i={...this.defaults,...r},a=this.onError(!!i.silent,!!i.async);if(this.defaults.async===!0&&r.async===!1)return a(Error(`marked(): The async option was set to true by an extension. Remove async: false from the parse options object to return a Promise.`));if(typeof t>`u`||t===null)return a(Error(`marked(): input parameter is undefined or null`));if(typeof t!=`string`)return a(Error(`marked(): input parameter is of type `+Object.prototype.toString.call(t)+`, string expected`));if(i.hooks&&(i.hooks.options=i,i.hooks.block=e),i.async)return(async()=>{let n=i.hooks?await i.hooks.preprocess(t):t,r=await(i.hooks?await i.hooks.provideLexer(e):e?Y.lex:Y.lexInline)(n,i),a=i.hooks?await i.hooks.processAllTokens(r):r;i.walkTokens&&await Promise.all(this.walkTokens(a,i.walkTokens));let o=await(i.hooks?await i.hooks.provideParser(e):e?X.parse:X.parseInline)(a,i);return i.hooks?await i.hooks.postprocess(o):o})().catch(a);try{i.hooks&&(t=i.hooks.preprocess(t));let n=(i.hooks?i.hooks.provideLexer(e):e?Y.lex:Y.lexInline)(t,i);i.hooks&&(n=i.hooks.processAllTokens(n)),i.walkTokens&&this.walkTokens(n,i.walkTokens);let r=(i.hooks?i.hooks.provideParser(e):e?X.parse:X.parseInline)(n,i);return i.hooks&&(r=i.hooks.postprocess(r)),r}catch(e){return a(e)}}}onError(e,t){return n=>{let r=n instanceof Error?n:Error(String(n));if(r.message+=`
Please report this to https://github.com/markedjs/marked.`,e){let e=`<p>An error occurred:</p><pre>`+q(r.message+``,!0)+`</pre>`;return t?Promise.resolve(e):e}if(t)return Promise.reject(r);throw r}}};function Q(e,t){return us.parse(e,t)}function ds(e,t){return us.parseInline(e,t)}Q.options=Q.setOptions=function(e){return us.setOptions(e),Q.defaults=us.defaults,la(Q.defaults),Q},Q.getDefaults=sa,Q.defaults=ca;function fs(...e){return us.use(...e),Q.defaults=us.defaults,la(Q.defaults),Q}Q.use=fs,Q.walkTokens=function(e,t){return us.walkTokens(e,t)},Q.parseInline=ds,Q.Parser=X,Q.parser=X.parse,Q.Renderer=ss,Q.TextRenderer=cs,Q.Lexer=Y,Q.lexer=Y.lex,Q.Tokenizer=as,Q.Hooks=ls,Q.parse=Q,Q.options,Q.setOptions,Q.walkTokens,Q.parseInline,X.parse,Y.lex;function ps(e){if(/^\/(?![/\\])/.test(e))return e;try{let t=new URL(e);return[`https:`,`mailto:`,`tel:`].includes(t.protocol)?t.href:null}catch{return null}}function $(e){return ms(e??[])}function ms(e){return e.map((e,t)=>hs(e,t))}function hs(e,t){switch(e.type){case`space`:return null;case`paragraph`:return(0,D.jsx)(`p`,{children:$(e.tokens)},t);case`heading`:{let{depth:n,tokens:r}=e,i=[`h2`,`h2`,`h3`,`h4`,`h5`,`h6`,`h6`][Math.min(n,6)]??`h6`;return(0,D.jsx)(i,{children:$(r)},t)}case`list`:{let n=e,r=n.ordered?`ol`:`ul`;return(0,D.jsx)(r,{children:n.items.map((e,t)=>(0,D.jsx)(`li`,{children:ms(e.tokens)},t))},t)}case`blockquote`:return(0,D.jsx)(`blockquote`,{children:ms(e.tokens)},t);case`hr`:return(0,D.jsx)(`hr`,{},t);case`code`:return(0,D.jsx)(`pre`,{children:(0,D.jsx)(`code`,{children:e.text})},t);case`codespan`:return(0,D.jsx)(`code`,{children:e.text},t);case`strong`:return(0,D.jsx)(`strong`,{children:$(e.tokens)},t);case`em`:return(0,D.jsx)(`em`,{children:$(e.tokens)},t);case`br`:return(0,D.jsx)(`br`,{},t);case`text`:{let{tokens:n,text:r}=e;return n?(0,D.jsx)(`span`,{children:$(n)},t):r}case`link`:{let r=e,i=ps(r.href);return i===null?(0,D.jsx)(`span`,{children:$(r.tokens)},t):i.startsWith(`/`)?(0,D.jsx)(n,{to:i,children:$(r.tokens)},t):(0,D.jsx)(`a`,{className:`link`,href:i,rel:`noopener noreferrer`,children:$(r.tokens)},t)}case`image`:return e.text;default:return e.raw}}function gs({source:e}){return(0,D.jsx)(`div`,{className:`markdown stack`,children:ms(Y.lex(e))})}function _s({lesson:e,next:t}){let{done:r}=g(),i=r.includes(e.id),[a,o]=(0,E.useState)(!1),s=(0,E.useRef)(null),c=(0,E.useMemo)(()=>Li(e),[e]);return(0,E.useEffect)(()=>{c.start()},[c]),(0,E.useEffect)(()=>{a&&s.current?.focus()},[a]),(0,D.jsxs)(f,{title:e.title,children:[(0,D.jsxs)(`figure`,{className:`lesson-hero`,children:[(0,D.jsx)(Pi,{scene:e.illustration??`idea`,tone:e.order}),(0,D.jsxs)(`figcaption`,{className:`lesson-hero__meta`,children:[(0,D.jsxs)(`span`,{children:[(0,D.jsx)(C,{name:`clock`,size:18}),` `,x(w.lessons.minutes,{n:e.minutes})]}),e.status===`placeholder`?(0,D.jsx)(Ri,{}):null]})]}),(0,D.jsxs)(`section`,{className:`soft-card soft-card--teal`,children:[(0,D.jsx)(`h2`,{className:`kicker`,children:w.lessons.goal}),(0,D.jsx)(`p`,{className:`lead`,children:e.goal})]}),(0,D.jsx)(Ni,{videoUrl:e.videoUrl,captionsUrl:e.captionsUrl,transcript:e.transcript,videoPlanned:e.videoPlanned,scene:e.illustration??`idea`,tone:e.order+1,headingId:`lesson-video`,onMedia:c.media}),(0,D.jsx)(`div`,{className:`lesson-body`,children:(0,D.jsx)(gs,{source:e.body})}),e.steps.length>0?(0,D.jsxs)(`section`,{className:`stack`,"aria-labelledby":`lesson-steps`,children:[(0,D.jsx)(`h2`,{id:`lesson-steps`,children:w.lessons.steps}),(0,D.jsx)(Ii,{steps:e.steps})]}):null,e.checks.length>0?(0,D.jsxs)(`section`,{className:`stack`,"aria-labelledby":`lesson-checks`,children:[(0,D.jsxs)(`div`,{children:[(0,D.jsx)(`h2`,{id:`lesson-checks`,children:w.lessons.checkTitle}),(0,D.jsx)(`p`,{className:`fine-print`,children:w.lessons.checkIntro})]}),e.checks.map((t,n)=>(0,D.jsx)(Fi,{check:t,number:n+1,onAnswer:e=>{c.answer(`check-${String(n+1)}`,e)}},`${e.id}-${String(n)}`))]}):null,(0,D.jsxs)(`div`,{className:`lesson-end stack`,children:[(0,D.jsxs)(`div`,{children:[i?(0,D.jsxs)(`p`,{ref:s,tabIndex:-1,className:a?`done-note done-note--pop`:`done-note`,children:[(0,D.jsx)(`span`,{className:`done-note__icon`,children:(0,D.jsx)(C,{name:`check`})}),w.lessons.markedDone]}):null,a?(0,D.jsx)(Mi,{}):null]}),i?null:(0,D.jsxs)(_,{block:!0,large:!0,onClick:()=>{h.markDone(e.id),c.finish(),o(!0)},children:[(0,D.jsx)(C,{name:`check`}),w.lessons.markDone]}),t?(0,D.jsxs)(n,{to:`/lessons/${t.id}`,appearance:i?`primary`:`secondary`,block:!0,children:[w.lessons.next,`: `,t.title]}):null]}),(0,D.jsx)(`p`,{children:w.lessons.getHelp}),(0,D.jsx)(n,{to:`/when-to-call`,appearance:`secondary`,block:!0,children:w.nav.whenToCall}),(0,D.jsx)(n,{to:`/lessons`,children:w.lessons.backToList}),e.status===`placeholder`?(0,D.jsx)(`div`,{className:`page-draft`,children:(0,D.jsx)(be,{draft:!0})}):null]})}function vs({lesson:e,lessons:t,done:r,start:i}){let a=ki(e,t,r),o=a.kind===`locked`?a.after:[];return(0,D.jsxs)(f,{title:e.title,eyebrow:w.lessons.lockedTitle,children:[(0,D.jsx)(`p`,{children:e.planned?w.lessons.plannedBody:x(w.lessons.lockedBody,{lessons:ta(o)})}),i?(0,D.jsx)(n,{to:`/lessons/${i.id}`,appearance:`primary`,block:!0,children:x(w.lessons.lockedGo,{title:i.title})}):null,(0,D.jsx)(n,{to:`/lessons`,children:w.lessons.backToList})]})}function ys({lessons:e}){let t=g(),{done:r}=t,i=ne(t);if(i.length===0)return null;let a=me(i,e),o=Ai(a,r),s=ji(a,r,e),c=s?[]:a.flatMap(t=>{let n=ki(t,e,r);return n.kind===`locked`&&n.after.length>0?[{lesson:t,after:n.after}]:[]}),[l=``,u=``]=w.lessons.opensAfter.split(`{lessons}`),d=(0,D.jsxs)(D.Fragment,{children:[(0,D.jsx)(oa,{value:o.done,max:o.total}),(0,D.jsx)(`p`,{className:`next-card__count`,children:x(w.home.progress,{done:o.done,total:o.total})})]});return(0,D.jsx)(`section`,{className:s?`next-card next-card--lesson`:`next-card`,"aria-labelledby":`next-title`,children:s?(0,D.jsxs)(D.Fragment,{children:[(0,D.jsx)(ue,{scene:s.illustration??`idea`,tone:s.order,sizes:`6.5rem`}),(0,D.jsxs)(`div`,{className:`next-card__body`,children:[(0,D.jsx)(`h2`,{id:`next-title`,className:`next-card__kicker`,children:w.home.nextTitle}),(0,D.jsx)(`p`,{className:`next-card__title`,id:`next-lesson-title`,children:s.title}),(0,D.jsxs)(`p`,{className:`next-card__meta`,children:[(0,D.jsx)(`span`,{children:x(w.plan.minutes,{n:s.minutes})}),s.status===`placeholder`?(0,D.jsx)(Ri,{}):null]}),(0,D.jsxs)(n,{to:`/lessons/${s.id}`,appearance:`primary`,className:`next-card__start`,"aria-describedby":`next-lesson-title`,children:[(0,D.jsx)(C,{name:`play`,filled:!0}),w.home.startLesson]}),(0,D.jsx)(`p`,{className:`next-card__count`,children:x(w.home.progress,{done:o.done,total:o.total})})]})]}):o.done<o.total?(0,D.jsxs)(D.Fragment,{children:[(0,D.jsx)(`h2`,{id:`next-title`,children:w.home.nextTitle}),d,(0,D.jsx)(`p`,{children:w.home.moreComing}),(0,D.jsx)(`ul`,{className:`next-card__waiting`,role:`list`,children:c.map(({lesson:e,after:t})=>(0,D.jsxs)(`li`,{children:[(0,D.jsx)(`span`,{className:`next-card__title`,children:e.title}),(0,D.jsxs)(`span`,{children:[l,(0,D.jsx)(na,{after:t}),u]})]},e.id))})]}):(0,D.jsxs)(D.Fragment,{children:[(0,D.jsx)(`h2`,{id:`next-title`,children:w.home.nextTitle}),d,(0,D.jsx)(`p`,{children:w.home.allDone})]})})}function bs({lessons:e}){let t=g(),{done:r}=t,i=ne(t),a=i.length>0?me(i,e):[],o=a.length>0?a:e;if(o.length===0)return null;let s=a.length>0?ji(a,r,e):void 0,c=s?o.indexOf(s):0,l=Math.max(0,Math.min(c-2,o.length-4)),u=o.slice(l,l+4);return(0,D.jsxs)(`section`,{className:`stack your-lessons`,"aria-labelledby":`journey-title`,children:[(0,D.jsxs)(`div`,{className:`section-head`,children:[(0,D.jsx)(`h2`,{id:`journey-title`,children:w.home.journeyTitle}),(0,D.jsx)(n,{to:`/lessons`,className:`section-head__link`,children:w.home.seeAllLessons})]}),(0,D.jsx)(`ol`,{className:`lesson-rows lesson-rows--journey`,role:`list`,children:u.map((t,n)=>(0,D.jsx)(`li`,{children:a.length>0?(0,D.jsx)(ra,{lesson:t,state:ki(t,e,r),index:l+n+1,next:t===s}):(0,D.jsx)(ra,{lesson:t,state:ki(t,e,r)})},t.id))})]})}function xs({lessons:e}){let t=g(),r=ie()?.status===`signedIn`,{done:i}=t,a=ne(t),o=fe(t);if(a.length===0)return(0,D.jsx)(d,{to:`/getting-started`,replace:!0});let s=me(a,e),c=ji(s,i,e)??s[0],l=o?(0,D.jsx)(ws,{answers:o}):null,u=r&&(Object.keys(t.babyAnswers).length>0||t.pickedBabyId!==null);return(0,D.jsxs)(f,{title:w.plan.title,children:[(0,D.jsx)(ue,{scene:`path`,className:`hero-art`}),(0,D.jsx)(`p`,{className:`lead`,children:w.plan.intro}),(0,D.jsx)(v,{kind:`info`,children:w.plan.draft}),u?(0,D.jsx)(E.Suspense,{fallback:l,children:(0,D.jsx)(Ss,{single:l})}):l,(0,D.jsxs)(`section`,{className:`stack`,"aria-labelledby":`plan-lessons`,children:[(0,D.jsx)(`h2`,{id:`plan-lessons`,children:w.plan.lessonsTitle}),(0,D.jsx)(`ol`,{className:`lesson-rows lesson-rows--journey`,role:`list`,children:s.map((t,n)=>(0,D.jsx)(`li`,{children:(0,D.jsx)(ra,{lesson:t,state:ki(t,e,i),index:n+1,next:t===c})},t.id))})]}),c?(0,D.jsx)(n,{to:`/lessons/${c.id}`,appearance:`primary`,block:!0,large:!0,children:i.length===0?w.plan.startFirst:w.plan.continue}):null,u?(0,D.jsx)(E.Suspense,{fallback:(0,D.jsx)(n,{to:`/getting-started`,children:w.plan.change}),children:(0,D.jsx)(Cs,{children:w.plan.change})}):(0,D.jsx)(n,{to:`/getting-started`,children:w.plan.change}),_e(s)?(0,D.jsx)(`div`,{className:`page-draft`,children:(0,D.jsx)(be,{draft:!0})}):null]})}var Ss=(0,E.lazy)(()=>de(()=>import(`./LogRoutes-Bb3fYDHz.js`).then(e=>({default:e.PlanAges})),__vite__mapDeps([0,1,2,3,4,5]),import.meta.url)),Cs=(0,E.lazy)(()=>de(()=>import(`./LogRoutes-Bb3fYDHz.js`).then(e=>({default:e.GettingStartedLink})),__vite__mapDeps([0,1,2,3,4,5]),import.meta.url));function ws({answers:e}){let t=re(e.profile,u(e.week));return(0,D.jsxs)(`section`,{className:`soft-card soft-card--sun stack`,"aria-labelledby":`corrected-title`,children:[(0,D.jsx)(`h2`,{id:`corrected-title`,children:w.plan.correctedTitle}),(0,D.jsx)(`p`,{className:`big-number`,children:t.long}),t.short?(0,D.jsx)(`p`,{children:w.plan.correctedRough}):null,(0,D.jsx)(`p`,{className:`fine-print`,children:w.plan.correctedWhat})]})}function Ts(){return(0,D.jsx)(aa,{lessons:Ei.lessons})}function Es(){let{id:e}=o(),[t]=c(),n=g(),{done:r}=n,i=ne(n),a=Ei.lessons,s=a.find(t=>t.id===e);if(!s)return(0,D.jsx)(le,{});if(!r.includes(s.id)&&!Oi(s,r,a)){let e=i.length>0?me(i,a):a;return(0,D.jsx)(vs,{lesson:s,lessons:a,done:r,start:ji(e,r,a)})}let l=i.length>0?me(i,a):[],u=l.some(e=>e.id===s.id)?l:a,d=u.findIndex(e=>e.id===s.id),f=ji(u.slice(d+1),r,a)??ji(u.filter(e=>e.id!==s.id),r,a);return(0,D.jsxs)(D.Fragment,{children:[s.screens?(0,D.jsx)(Bi,{lesson:s,screens:s.screens,next:f,step:t.get(`step`)},`${s.id}-${t.get(`step`)??``}`):(0,D.jsx)(_s,{lesson:s,next:f},s.id),(0,D.jsx)(ea,{lessons:a,currentLessonId:s.id},`check-in-${s.id}`)]})}function Ds(){return(0,D.jsx)(xs,{lessons:Ei.lessons})}function Os(){return(0,D.jsx)(ys,{lessons:Ei.lessons})}function ks(){return(0,D.jsx)(bs,{lessons:Ei.lessons})}function As(){return(0,D.jsx)(be,{draft:_e(Ei.lessons)})}export{As as DraftBadgeRoute,Es as LessonRoute,Ts as LessonsRoute,Os as NextLessonRoute,ks as YourLessonsRoute,Ds as YourPlanRoute};