# Hearing from families, including the ones who stop using the app

A short research note for the team and the client. It answers one question from the first weekly call: what is the best way to hear from families, including the ones who quietly stop?

## Bottom line

- **Once a family stops opening the app, the app cannot ask them why.** It holds no email or phone number on purpose. Plan for that, do not fight it.
- **So we listen in three places at once:** short questions inside the app while families still use it, the usage record itself (built and switched off), and the care team, who still sees families after they stop opening the app.
- **Asking anyone who has stopped needs the IRB first,** plus a contact list kept apart from all study data. Nothing in this note is built or turned on before that.

## What the research says

| Finding | Source |
|---|---|
| Losing people is normal for health apps, so it has to be measured, not treated as a failure. Two different losses: families who stop answering questions (dropout) and families who still answer but stopped using the app (non-use). Report both as curves over time. | Eysenbach, "The Law of Attrition", JMIR 2005 |
| The shape of the curve is a clue. Eysenbach describes an L-shaped curve as a rapid weed-out, a steady curve as constant loss, and an S-shaped curve as curiosity, then rejection, then a stable core of users. | Same |
| In a survey of 209 health-app users, the top reasons for quitting were losing interest (31.6%), trying several apps and keeping one (21.5%), and missing features (18.7%). Hard to use was 8.6%. | Mustafa et al., Healthcare 2022 |
| In an information app for parents after a preterm birth (e-TOP, 58 families), most use came in the first two weeks, with a second smaller peak around weeks 11 to 17. Fathers were the biggest gap: 32% used it. Feedback came from several places: a "Was this information helpful?" yes/no with a comment box on each page, a usability survey, think-aloud sessions and interviews. The think-aloud sessions and interviews produced the concrete improvement ideas. | Flierman et al., 2025 |

## What this means for TeleTummy

### 1. While families are still using it (no study needed for the plain version)
- **One tap, one question, at the end of a lesson:** "Was this helpful?" with a few fixed choices. It would follow the same pattern as the existing "How did it go?" question after activities (four fixed choices).
- **A check-in timed to the drop-off:** the research shows interest fades after the first couple of weeks. The existing check-in (it asks once about an activity saved for later) can carry one extra question at that point: "Is the app still useful to you?" with fixed choices, including "Not really" and "I'm busy".
- **Fixed choices only.** No free-text boxes: people type names and health details into them. If the client wants open comments, that is a recorded, IRB-reviewed decision.
- **Today these answers stay on the phone** (like the "How did it go?" answers). Using them for research waits for the IRB, and storing them on the server needs a data-map row first.

### 2. The usage record (built, switched off)
- The research event spine already records visits, lesson starts and finishes, and check-in answers, but only after the IRB approves and a caregiver consents.
- With it on, we can draw the two attrition curves the research asks for: how many families still open the app each week, and how many still answer check-ins. That shows *when* families drift away without asking anyone.
- Each lesson carries a content version, so we can tell whether a lesson change helped families stay.

### 3. After they stop (IRB first)
- **Through the care team:** NICU follow-up and early-intervention visits still see these families. A two-question card a nurse can ask ("Are you still using TeleTummy? If not, what got in the way?") reaches people the app cannot. This needs the client and the care team, not code.
- **An opt-in recontact list:** at consent, a family may say "you can contact me later". That list is kept apart from every study table and never joined to them (data map, "Not in any study table"). A short exit survey goes to those families only. This needs a new data-map row and the IRB's approval.
- **Fathers and other caregivers:** each caregiver picks who they are at consent, so non-use can be seen per caregiver, not just per family. If fathers drop off here too, that is a design question, not a data one.

## Questions for the client

1. Would one "Was this helpful?" tap at the end of each lesson feel right, or too much?
2. Does the care team see these families after discharge, and could a nurse ask two short questions?
3. Do you want families to be able to opt in to being contacted later? (This shapes the IRB application.)
4. Which matters more to learn first: *when* families stop, or *why*?

## Sources

- Eysenbach G. The Law of Attrition. J Med Internet Res. 2005;7(1):e11. https://www.jmir.org/2005/1/e11
- Mustafa AS, Ali N, Dhillon JS, Alkawsi G, Baashar Y. User Engagement and Abandonment of mHealth: A Cross-Sectional Survey. Healthcare (Basel). 2022;10(2):221. https://pmc.ncbi.nlm.nih.gov/articles/PMC8872344/
- Flierman M, et al. An Information App (e-TOP) to Support Parents' Information Needs During the First Year at Home After Preterm Birth: Development and Usability Study. 2025. https://pmc.ncbi.nlm.nih.gov/articles/PMC12543213/

---

Researched and drafted with AI assistance (Claude); reviewed and owned by the team.
