export type PaymentMethodId = "bkash" | "nagad" | "card" | "cash";

// No payment gateway is connected yet, so by default riders pay the driver in
// cash at pickup and the app shows no bKash, Nagad or card options. Set
// VITE_PAYMENTS_LIVE=true only once real in-app payments work.
export const PAYMENTS_LIVE = import.meta.env.VITE_PAYMENTS_LIVE === "true";

export interface PaymentMethod {
  id: PaymentMethodId;
  label: string;
  labelKey?: string;
  hint: string;
  hintKey: string;
  confirmationNote: string;
  confirmationNoteKey: string;
}

// With live payments, every method settles into escrow: DeshRide holds the fare when the driver
// accepts, and releases it to the driver only after the trip completes.
export const PAYMENT_METHODS: PaymentMethod[] = [
  {
    id: "bkash",
    label: "bKash",
    hint: "বিকাশ থেকে পেমেন্ট",
    hintKey: "paymentBkashHint",
    confirmationNote:
      "ড্রাইভার গ্রহণ করলে বিকাশ পেমেন্ট অনুমোদন করবেন। টাকা দেশরাইডের কাছে জমা থাকবে — ট্রিপ শেষে ড্রাইভার পাবেন।",
    confirmationNoteKey: "paymentBkashConfirmation"
  },
  {
    id: "nagad",
    label: "Nagad",
    hint: "নগদ থেকে পেমেন্ট",
    hintKey: "paymentNagadHint",
    confirmationNote:
      "ড্রাইভার গ্রহণ করলে নগদ পেমেন্ট অনুমোদন করবেন। টাকা দেশরাইডের কাছে জমা থাকবে — ট্রিপ শেষে ড্রাইভার পাবেন।",
    confirmationNoteKey: "paymentNagadConfirmation"
  },
  {
    id: "card",
    label: "কার্ড",
    labelKey: "paymentCardLabel",
    hint: "ভিসা বা মাস্টারকার্ড",
    hintKey: "paymentCardHint",
    confirmationNote:
      "ড্রাইভার গ্রহণ করলে কার্ডে চার্জ হবে। ভাড়া দেশরাইডের কাছে জমা থাকবে — ট্রিপ শেষে ড্রাইভার পাবেন।",
    confirmationNoteKey: "paymentCardConfirmation"
  }
];

export const CASH_METHOD: PaymentMethod = {
  id: "cash",
  label: "নগদ টাকা",
  labelKey: "paymentCashLabel",
  hint: "পিকআপের সময় ড্রাইভারকে",
  hintKey: "paymentCashHint",
  confirmationNote: "পিকআপের সময় অ্যাপে দেখানো ভাড়াটাই ড্রাইভারকে নগদ টাকায় দিন। আগে থেকে কোনো টাকা পাঠাবেন না।",
  confirmationNoteKey: "paymentCashConfirmation"
};

// The methods a rider can choose when booking.
export const BOOKABLE_METHODS: PaymentMethod[] = PAYMENTS_LIVE ? PAYMENT_METHODS : [CASH_METHOD];
export const DEFAULT_PAY_METHOD: PaymentMethodId = BOOKABLE_METHODS[0].id;

export function getPaymentMethod(id: string | null): PaymentMethod {
  if (id === "cash") return CASH_METHOD;
  return PAYMENT_METHODS.find((method) => method.id === id) ?? BOOKABLE_METHODS[0];
}
