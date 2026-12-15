import { afterEach, describe, expect, it, vi } from "vitest";
import {
  canAddByHandOnIos,
  isIos,
  isIosInApp,
  isStandalone,
  platformOf,
  promptKind,
  promptMemory,
} from "./rules";
import type { PromptFacts } from "./rules";

// Made-up but real-shaped user agents.
const UA = {
  iphoneSafari:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
  iphoneChrome:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1",
  // The Google app on an iPhone: keeps "Safari/" but adds "GSA/"; its Share menu cannot add to
  // the home screen.
  iphoneGoogleApp:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) GSA/350.0.712345678 Mobile/15E148 Safari/604.1",
  ipadGoogleApp:
    "Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) GSA/350.0.712345678 Mobile/15E148 Safari/604.1",
  // Another app's built-in browser: no "Safari/" token, and no Share menu to add from.
  iphoneInApp:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 SomeApp/1.0",
  ipad: "Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1",
  // iPadOS 13 and later ask for the desktop site and say they are a Mac.
  mac: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15",
  android:
    "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
  windows:
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0",
};

describe("which device", () => {
  it("knows an iPhone, an iPad, and an iPad that says it is a Mac", () => {
    expect(isIos({ userAgent: UA.iphoneSafari })).toBe(true);
    expect(isIos({ userAgent: UA.ipad })).toBe(true);
    expect(isIos({ userAgent: UA.mac, maxTouchPoints: 5 })).toBe(true);
    expect(isIos({ userAgent: UA.mac, maxTouchPoints: 0 })).toBe(false);
    expect(isIos({ userAgent: UA.mac })).toBe(false);
    expect(isIos({ userAgent: UA.android, maxTouchPoints: 5 })).toBe(false);
  });

  it("picks the iPhone, Android or computer steps", () => {
    expect(platformOf({ userAgent: UA.iphoneChrome })).toBe("iphone");
    expect(platformOf({ userAgent: UA.mac, maxTouchPoints: 5 })).toBe("iphone");
    expect(platformOf({ userAgent: UA.android })).toBe("android");
    expect(platformOf({ userAgent: UA.windows })).toBe("computer");
    expect(platformOf({ userAgent: UA.mac, maxTouchPoints: 0 })).toBe("computer");
  });

  it("on an iPhone, a browser can add the page by hand, but another app's built-in browser cannot", () => {
    expect(canAddByHandOnIos({ userAgent: UA.iphoneSafari })).toBe(true);
    expect(canAddByHandOnIos({ userAgent: UA.iphoneChrome })).toBe(true);
    expect(canAddByHandOnIos({ userAgent: UA.ipad })).toBe(true);
    expect(canAddByHandOnIos({ userAgent: UA.iphoneInApp })).toBe(false);
    expect(canAddByHandOnIos({ userAgent: UA.iphoneGoogleApp })).toBe(false);
    expect(canAddByHandOnIos({ userAgent: UA.ipadGoogleApp })).toBe(false);
    expect(canAddByHandOnIos({ userAgent: UA.android })).toBe(false);
    expect(canAddByHandOnIos({ userAgent: UA.windows })).toBe(false);
  });

  it("the Google app on an iPhone gets the open-in-Safari card; Chrome for iOS keeps the steps", () => {
    expect(isIosInApp({ userAgent: UA.iphoneGoogleApp })).toBe(true);
    expect(canAddByHandOnIos({ userAgent: UA.iphoneGoogleApp })).toBe(false);
    // Chrome for iOS has had Add to Home Screen in its Share menu since iOS 16.4, so it is not
    // sent away to Safari.
    expect(isIosInApp({ userAgent: UA.iphoneChrome })).toBe(false);
    expect(canAddByHandOnIos({ userAgent: UA.iphoneChrome })).toBe(true);
    // "GSA/" alone means nothing off an iPhone or iPad.
    expect(isIosInApp({ userAgent: `${UA.android} GSA/350.0` })).toBe(false);
  });

  it("knows another app's built-in browser on an iPhone, and nothing else as one", () => {
    expect(isIosInApp({ userAgent: UA.iphoneInApp })).toBe(true);
    expect(isIosInApp({ userAgent: UA.iphoneGoogleApp })).toBe(true);
    expect(isIosInApp({ userAgent: UA.ipadGoogleApp })).toBe(true);
    expect(isIosInApp({ userAgent: UA.iphoneSafari })).toBe(false);
    expect(isIosInApp({ userAgent: UA.iphoneChrome })).toBe(false);
    expect(isIosInApp({ userAgent: UA.android })).toBe(false);
    expect(isIosInApp({ userAgent: UA.windows })).toBe(false);
  });
});

describe("already installed", () => {
  const media = (matches: boolean) => vi.fn((query: string) => ({ matches, query }));

  it("opened from an iPhone home screen (navigator.standalone)", () => {
    expect(isStandalone({ navigator: { userAgent: UA.iphoneSafari, standalone: true } })).toBe(
      true,
    );
  });

  it("opened as an app (display-mode: standalone)", () => {
    const matchMedia = media(true);
    expect(isStandalone({ navigator: { userAgent: UA.android }, matchMedia })).toBe(true);
    expect(matchMedia).toHaveBeenCalledWith("(display-mode: standalone)");
  });

  it("in a browser tab, or where matchMedia is missing, it is not", () => {
    expect(isStandalone({ navigator: { userAgent: UA.android }, matchMedia: media(false) })).toBe(
      false,
    );
    expect(isStandalone({ navigator: { userAgent: UA.android, standalone: false } })).toBe(false);
  });
});

describe("which card shows on Home", () => {
  const ready: PromptFacts = {
    onHome: true,
    standalone: false,
    installedNow: false,
    dismissed: false,
    didSomething: true,
    canInstall: true,
    iosByHand: false,
    iosInApp: false,
  };

  it("the browser's offer, once the person has done something this visit, on Home", () => {
    expect(promptKind(ready)).toBe("install");
  });

  it.each([
    ["not on Home", { onHome: false }],
    ["already on the home screen", { standalone: true }],
    ["installed while open", { installedNow: true }],
    ["after Not now", { dismissed: true }],
    ["before the person does something this visit (never on first paint)", { didSomething: false }],
  ] as const)("nothing %s", (_why, change) => {
    expect(promptKind({ ...ready, ...change })).toBeNull();
    expect(promptKind({ ...ready, ...change, canInstall: false, iosByHand: true })).toBeNull();
    expect(promptKind({ ...ready, ...change, canInstall: false, iosInApp: true })).toBeNull();
  });

  it("the iPhone steps where a page cannot install itself", () => {
    expect(promptKind({ ...ready, canInstall: false, iosByHand: true })).toBe("iphone");
  });

  it("the browser's own offer wins over the iPhone steps", () => {
    expect(promptKind({ ...ready, iosByHand: true })).toBe("install");
  });

  it("inside another app's browser on an iPhone: open in Safari first", () => {
    expect(promptKind({ ...ready, canInstall: false, iosInApp: true })).toBe("openInSafari");
  });

  it("nothing where the browser does neither (the demo in Chrome, Firefox on a computer)", () => {
    expect(promptKind({ ...ready, canInstall: false, iosByHand: false })).toBeNull();
  });
});

describe("memory while the app is open", () => {
  afterEach(() => {
    promptMemory.reset();
  });

  it("remembers Not now, tells listeners once, and stores nothing", () => {
    const listener = vi.fn();
    const stop = promptMemory.subscribe(listener);
    const keys = () => Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i));
    const before = keys();
    expect(promptMemory.dismissed()).toBe(false);
    promptMemory.dismiss();
    promptMemory.dismiss();
    expect(promptMemory.dismissed()).toBe(true);
    expect(listener).toHaveBeenCalledTimes(1);
    expect(keys()).toEqual(before);
    expect(sessionStorage.length).toBe(0);
    stop();
  });
});
