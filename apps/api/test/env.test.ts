import { describe, expect, it } from "vitest";
import { EnvError, loadEnv } from "../src/env.js";
import {
  authRateLimits,
  DEFAULT_AUTH_RATE_LIMITS,
  DEFAULT_RATE_LIMIT,
  globalRateLimit,
} from "../src/http/security.js";

describe("loadEnv", () => {
  it("accepts a complete environment and fills defaults", () => {
    const env = loadEnv({ API_PORT: "3001" });
    expect(env).toEqual({
      API_PORT: 3001,
      API_HOST: "127.0.0.1",
      LOG_LEVEL: "info",
      API_TRUST_PROXY_HOPS: 0,
    });
  });

  it("refuses to start when a required variable is missing, naming it", () => {
    expect(() => loadEnv({})).toThrow(EnvError);
    expect(() => loadEnv({})).toThrow(/API_PORT: missing/);
    expect(() => loadEnv({})).toThrow(/\.env\.example/);
  });

  it("refuses a value that is not valid", () => {
    expect(() => loadEnv({ API_PORT: "not-a-port" })).toThrow(/API_PORT/);
    expect(() => loadEnv({ API_PORT: "3001", LOG_LEVEL: "loud" })).toThrow(/LOG_LEVEL/);
    expect(() => loadEnv({ API_PORT: "3001", API_TRUST_PROXY_HOPS: "-1" })).toThrow(
      /API_TRUST_PROXY_HOPS/,
    );
  });
});

// The browser tests sign up more families from one address than a real server allows in an
// hour. AUTH_SIGN_UP_MAX gives the test API its own budget; production never runs with it.
describe("authRateLimits (AUTH_SIGN_UP_MAX)", () => {
  const HOUR_MS = 60 * 60_000;

  it("without it, every NODE_ENV keeps the production limits: 20 sign-ups an hour", () => {
    for (const nodeEnv of ["production", "development", "test", undefined]) {
      const limits = authRateLimits(loadEnv({ API_PORT: "3001" }), nodeEnv);
      expect(limits).toEqual(DEFAULT_AUTH_RATE_LIMITS);
      expect(limits.signUp).toEqual({ max: 20, timeWindowMs: HOUR_MS });
      expect(limits.signIn).toEqual({ max: 10, timeWindowMs: 60_000 });
    }
    // Blank, as a copied .env file may have it, is the same as not set.
    const blank = loadEnv({ API_PORT: "3001", AUTH_SIGN_UP_MAX: "" });
    expect(authRateLimits(blank, "production")).toEqual(DEFAULT_AUTH_RATE_LIMITS);
  });

  it("under NODE_ENV=test it raises only the number of sign-ups, not the window or sign-in", () => {
    const env = loadEnv({ API_PORT: "3001", AUTH_SIGN_UP_MAX: "200" });
    expect(authRateLimits(env, "test")).toEqual({
      signIn: { max: 10, timeWindowMs: 60_000 },
      signUp: { max: 200, timeWindowMs: HOUR_MS },
    });
    // The shared defaults are not changed by it.
    expect(DEFAULT_AUTH_RATE_LIMITS.signUp.max).toBe(20);
  });

  it("anywhere but NODE_ENV=test the API refuses to start, naming the setting", () => {
    const env = loadEnv({ API_PORT: "3001", AUTH_SIGN_UP_MAX: "200" });
    for (const nodeEnv of ["production", "development", "", undefined]) {
      expect(() => authRateLimits(env, nodeEnv)).toThrow(EnvError);
      expect(() => authRateLimits(env, nodeEnv)).toThrow(/AUTH_SIGN_UP_MAX/);
      expect(() => authRateLimits(env, nodeEnv)).toThrow(/only runs when NODE_ENV is test/);
    }
  });

  it("refuses a value that is not a whole number above 0", () => {
    for (const value of ["0", "-5", "2.5", "lots"]) {
      expect(() => loadEnv({ API_PORT: "3001", AUTH_SIGN_UP_MAX: value })).toThrow(
        /AUTH_SIGN_UP_MAX/,
      );
    }
  });
});

// Every browser test reaches the API from 127.0.0.1, two at a time, so the suite shares the 300
// requests a minute a real server allows one address. API_RATE_LIMIT_MAX gives the test API its
// own budget; production never runs with it.
describe("globalRateLimit (API_RATE_LIMIT_MAX)", () => {
  it("without it, every NODE_ENV keeps the production limit: 300 a minute", () => {
    for (const nodeEnv of ["production", "development", "test", undefined]) {
      expect(globalRateLimit(loadEnv({ API_PORT: "3001" }), nodeEnv)).toEqual({
        max: 300,
        timeWindowMs: 60_000,
      });
    }
    const blank = loadEnv({ API_PORT: "3001", API_RATE_LIMIT_MAX: "" });
    expect(globalRateLimit(blank, "production")).toEqual(DEFAULT_RATE_LIMIT);
  });

  it("under NODE_ENV=test it raises only the number of requests, not the window", () => {
    const env = loadEnv({ API_PORT: "3001", API_RATE_LIMIT_MAX: "3000" });
    expect(globalRateLimit(env, "test")).toEqual({ max: 3000, timeWindowMs: 60_000 });
    expect(DEFAULT_RATE_LIMIT.max).toBe(300);
  });

  it("anywhere but NODE_ENV=test the API refuses to start, naming the setting", () => {
    const env = loadEnv({ API_PORT: "3001", API_RATE_LIMIT_MAX: "3000" });
    for (const nodeEnv of ["production", "development", "", undefined]) {
      expect(() => globalRateLimit(env, nodeEnv)).toThrow(EnvError);
      expect(() => globalRateLimit(env, nodeEnv)).toThrow(/API_RATE_LIMIT_MAX/);
      expect(() => globalRateLimit(env, nodeEnv)).toThrow(/only runs when NODE_ENV is test/);
    }
  });

  it("refuses a value that is not a whole number above 0", () => {
    for (const value of ["0", "-5", "2.5", "lots"]) {
      expect(() => loadEnv({ API_PORT: "3001", API_RATE_LIMIT_MAX: value })).toThrow(
        /API_RATE_LIMIT_MAX/,
      );
    }
  });
});
