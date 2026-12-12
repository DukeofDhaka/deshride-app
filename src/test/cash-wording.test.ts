// In the cash beta no screen may promise escrow, refunds or in-app payment:
// riders pay the driver in cash at pickup and DeshRide never holds money.
import { describe, expect, it, vi } from "vitest";

describe("cash beta wording", () => {
  it("has no escrow, refund or pay-in-app promises in either language", async () => {
    vi.resetModules();
    vi.stubEnv("VITE_PAYMENTS_LIVE", "false");
    const { translationsForTests } = await import("../i18n");
    const escrow = {
      en: /releas|escrow|refund|held by|charged|bkash|nagad|pay(ment)? in the app|in-app pay|all payments/i,
      bn: /রিলিজ|রিফান্ড|ফেরত পাবেন|বিকাশ|নগদ বা বিকাশ|অ্যাপে পেমেন্ট|পেমেন্ট অ্যাপে|সব পেমেন্ট/
    };
    // Only shown with live payments (payment pickers, payout wallet, the
    // prototype note), or warnings that name bKash to say "never in advance".
    const allowed = new Set([
      "prototypePaymentNote",
      "paymentBkashHint",
      "paymentBkashConfirmation",
      "paymentNagadHint",
      "paymentNagadConfirmation",
      "paymentCardConfirmation",
      "errorPayoutNumber",
      "payoutHint",
      "payInAppNotice",
      "paymentTypingWarning"
    ]);
    const offenders: string[] = [];
    for (const lang of ["en", "bn"] as const) {
      for (const [key, value] of Object.entries(translationsForTests[lang])) {
        if (!allowed.has(key) && escrow[lang].test(value)) offenders.push(`${lang}.${key}: ${value}`);
      }
    }
    vi.unstubAllEnvs();
    expect(offenders).toEqual([]);
  });
});
