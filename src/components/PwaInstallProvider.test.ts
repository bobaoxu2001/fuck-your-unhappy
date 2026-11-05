import { describe, expect, it } from "vitest";
import {
  MIN_COMPLETED_ROUNDS_BEFORE_INSTALL,
  isPwaInstallEligible,
} from "./PwaInstallProvider";

describe("PWA install eligibility", () => {
  it("never becomes eligible before the second completed round", () => {
    expect(MIN_COMPLETED_ROUNDS_BEFORE_INSTALL).toBe(2);
    expect(isPwaInstallEligible({
      completedRounds: 1,
      installed: false,
      promptAvailable: true,
    })).toBe(false);
  });

  it("requires a browser prompt and hides after installation", () => {
    expect(isPwaInstallEligible({
      completedRounds: 2,
      installed: false,
      promptAvailable: true,
    })).toBe(true);
    expect(isPwaInstallEligible({
      completedRounds: 2,
      installed: false,
      promptAvailable: false,
    })).toBe(false);
    expect(isPwaInstallEligible({
      completedRounds: 10,
      installed: true,
      promptAvailable: true,
    })).toBe(false);
  });

  it("supports manual iOS instructions without weakening the two-round gate", () => {
    expect(isPwaInstallEligible({
      completedRounds: 1,
      installed: false,
      manualInstallAvailable: true,
      promptAvailable: false,
    })).toBe(false);
    expect(isPwaInstallEligible({
      completedRounds: 2,
      installed: false,
      manualInstallAvailable: true,
      promptAvailable: false,
    })).toBe(true);
  });
});
