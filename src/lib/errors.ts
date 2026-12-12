// The store and the server both refuse with short English sentences (the
// server's come from `raise exception` in supabase/migrations). Riders read
// Bangla first, so the UI looks each one up here and shows the translated
// line; anything unknown falls back to a generic "try again" message rather
// than raw text.
const KNOWN: Record<string, string> = {
  "seats requested must be greater than zero": "errSeatsZero",
  "ride not found": "errRideGone",
  "you can't book your own ride": "errOwnRide",
  "you can't book this ride": "errBlocked",
  "this ride has already left": "errRideLeft",
  "you already have a request on this ride": "errAlreadyRequested",
  "not enough seats left": "errSeatsTaken",
  "set up your profile first": "errProfileFirst",
  "sign in first": "errSignIn",
  "request not found": "errRequestGone",
  "booking not found": "errRequestGone",
  "this chat is closed": "errChatClosed",
  "message is empty": "errMessageEmpty",
  "this trip hasn't started yet": "errTripNotStarted",
  "not connected": "errNotConnected",
  "your driver profile is still being checked": "errDriverInReview"
};

export function errorKey(message: string): string | null {
  const norm = message.trim().replace(/[.!]+$/, "").toLowerCase();
  return KNOWN[norm] ?? null;
}

export function friendlyError(err: unknown, t: (key: string) => string): string {
  const message = err instanceof Error ? err.message : String(err ?? "");
  if (/failed to fetch|network|timeout/i.test(message)) return t("errNetwork");
  const key = errorKey(message);
  return key ? t(key) : t("errGeneric");
}
