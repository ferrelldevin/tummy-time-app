# A fuller sample family: four weeks, three caregivers

The demo's sample family now has four made-up weeks of tummy time instead of one. Sessions start at one to three minutes twice a day and grow to four to eight minutes four times a day, with three days off along the way, so the log and its week chart look like a real family's progress. A third made-up caregiver, Alex, joins Jordan and Nana: mornings are Jordan's, afternoons Nana's, evenings Alex's.

**Where this stands.** Demo build only. Made-up data, no new stored fields, no real build change. Checked with unit tests, lint, types and the demo build; the demo browser checks run in CI.

## 1. What was built

| Change | Where |
|---|---|
| The sample log is worked out from three small tables (hours by week, minutes by week, days off) instead of one hand-typed week | `apps/web/src/demo/sample-data.ts` (`sampleLog`, `SAMPLE_DAYS`) |
| Alex added to `SAMPLE_CAREGIVERS` | same file |
| `upgradeSampleFamily`: a demo saved by an older build gets the current sample family on its next visit | `apps/web/src/demo/demo-server.ts` |
| Tests for the log's shape and for the upgrade | `src/demo/sample-data.test.ts`, `src/demo/demo-server.test.ts` |
| The demo guide | `docs/demo.md` |

## 2. Why

A one-week log can't show what the app is for: tummy time that builds over weeks. Four weeks, with sessions that get longer and more frequent and a few missed days, gives the client and testers something real-looking to read in the log without any real baby's data.

## 3. Step by step

1. **Tables, not a list.** `HOURS_BY_WEEK` says when sessions happen each week, `MINUTES_BY_WEEK` says how long they run (a day's sessions step from the low number to the high one), and `SKIPPED_DAYS` lists the days with none. `PLAN` is built from them once when the file loads, so it is the same on every visit.
2. **Placed relative to now.** `sampleLog(now)` turns each plan line into an entry: that many days before `now`, at that hour. The existing `refreshSampleWeek` keeps sliding the log forward each new day, as before.
3. **Who logged it.** `caregiverFor(hour)` gives mornings to Jordan, 1 PM to 6 PM to Nana, and 6 PM on to Alex.
4. **Old saved demos.** A browser that ran the one-week demo has it saved in `localStorage`. On load, `upgradeSampleFamily` checks whether the sample family has all three sample caregivers. If not, it replaces the sample entries with the current log, adds the missing caregivers, and keeps anything the viewer added (their own entries, caregivers or owner sign-in) and leaves the sample entries they deleted deleted. Each replaced entry gets a rev above the family's last one, so a phone that already synced pulls the change. It changes nothing once the family is current, so it runs at most once.

## 4. Build it yourself

Change a number in one of the three tables in `sample-data.ts`, run `npx vitest run src/demo` in `apps/web`, then `pnpm build:demo` and open the demo. Sign in with the sample family's code and PIN from About.

## 5. Run it

```
cd apps/web
npx vitest run src/demo
cd ../.. && pnpm build:demo
```

Written with AI assistance and reviewed by Devin Ferrell.
