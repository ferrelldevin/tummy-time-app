import { expect, test, type Route } from "@playwright/test";
import { sidewaysOverflow } from "./layout";

/**
 * Sign-in answers that arrive late, in a real browser (walkthrough 63). The real app runs, but
 * the answers about the session come from this test, so it can hold one back for as long as it
 * likes. Nothing here reaches the API's sign-in or its database. The same rules are tested one by
 * one in src/session.order.test.tsx.
 */

// A service worker's own requests cannot be answered by the test, so it is left out here.
test.use({ serviceWorkers: "block" });

const me = {
  signedIn: true,
  phonesSignedIn: 1,
  role: "family",
  codePhones: 1,
  pinSet: true,
  ownerSignIn: null,
  // Made up, and already past "Who is using this phone?".
  caregiver: {
    id: "0d3e5a10-0000-4000-8000-c0000000000a",
    name: "Sam",
    relationship: "other-family",
    isOwner: false,
    basicsDone: true,
  },
};

const yes = (route: Route) => route.fulfill({ status: 200, json: me });
const no = (route: Route) =>
  route.fulfill({ status: 401, json: { error: { code: "unauthorized", message: "Sign in." } } });

for (const size of [
  { width: 360, height: 740 },
  { width: 390, height: 844 },
  { width: 1280, height: 800 },
]) {
  test(`${String(size.width)} px: an old session check that answers late changes nothing after a new sign-in`, async ({
    page,
  }) => {
    await page.setViewportSize(size);
    /** Every GET /api/me, in order. Asks 2 and 4 are the checks of a sync 401: held back. */
    const asks: Route[] = [];
    let syncs = 0;
    await page.route(/\/api\/me$/, async (route) => {
      asks.push(route);
      if (asks.length === 1 || asks.length === 3) await yes(route);
    });
    await page.route(/\/api\/logs/, async (route) => {
      syncs += 1;
      await no(route);
    });
    await page.route(/\/api\/auth\/sign-out$/, (route) =>
      route.fulfill({ status: 200, json: { signedOut: true } }),
    );
    await page.route(/\/api\/auth\/sign-in\/finish$/, (route) =>
      route.fulfill({ status: 200, json: { signedIn: true } }),
    );
    const held = (n: number): Route => {
      const route = asks[n - 1];
      if (route === undefined) throw new Error("That ask has not been made.");
      return route;
    };

    // Signed in; sync gets a 401 and the check of it is slow.
    await page.goto("/account");
    await expect(page.getByRole("heading", { level: 1, name: "Your account" })).toBeVisible();
    await expect.poll(() => asks.length).toBe(2);

    // Sign out: the screen says what the person chose.
    await page.getByRole("button", { name: "Sign out on this phone" }).click();
    await expect(page.getByText("You are signed out on this phone.")).toBeVisible();
    expect(await sidewaysOverflow(page)).toBeLessThanOrEqual(0);

    // Sign in again without reloading, so the old check is still out.
    await page.getByRole("main").getByRole("link", { name: "Sign in", exact: true }).click();
    await page.getByRole("link", { name: "Sign in with a family code" }).click();
    await page.getByLabel("Family code", { exact: true }).fill("ABCD EFGH JKMN");
    await page.getByLabel("PIN", { exact: true }).fill("482915");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Log" })).toBeVisible();
    await expect.poll(() => asks.length).toBe(4);

    // The old check says no. The phone stays signed in.
    await no(held(2));
    await page.waitForTimeout(300);
    await expect(page.getByRole("heading", { level: 1, name: "Log" })).toBeVisible();

    // Home starts sync again, which gets a 401 while the new check is out: no second check.
    const before = syncs;
    await page.getByRole("link", { name: "Home", exact: true }).first().click();
    await expect.poll(() => syncs).toBeGreaterThan(before);
    await page.waitForTimeout(300);
    expect(asks.length).toBe(4);

    // The new check says no: this session did end.
    await no(held(4));
    await expect(
      page.getByText("Sign in to keep a log of tummy time.", { exact: false }),
    ).toBeVisible();
    expect(asks.length).toBe(4);
  });
}
