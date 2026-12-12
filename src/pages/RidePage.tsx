import { RIDE_TIME_ZONE } from "../lib/time";
import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { friendlyError } from "../lib/errors";
import { BOOKABLE_METHODS, DEFAULT_PAY_METHOD, PAYMENTS_LIVE, getPaymentMethod, type PaymentMethodId } from "../data/paymentMethods";
import { estimateDuration, formatBDT, routeKm, segmentFare, stopTimes } from "../lib/geo";
import {
  containsContactInfo,
  driverStatus,
  getProfile,
  getRide,
  isSignedUp,
  liveDriverRating,
  myBookingForRide,
  pendingRequests,
  requestBooking,
  routeIndices,
  seatsLeft
} from "../lib/store";
import { DriverReviewNotice } from "../components/DriverReviewNotice";
import { useTranslation } from "../i18n";
import { Icon, type IconName } from "../components/Icons";
import { RouteTimeline } from "../components/RouteTimeline";
import { TripSafety } from "../components/TripSafety";
import { localeFor, timeOf } from "../components/RideCard";
import { DriverProfileCard } from "../components/DriverProfileCard";
import { PayInAppNotice } from "../components/PayInAppNotice";

function formatDeparture(iso: string, language: string): string {
  return new Date(iso).toLocaleString(localeFor(language), {
    timeZone: RIDE_TIME_ZONE,
    weekday: "long",
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit"
  });
}

const RULE_ICONS: Record<string, IconName> = {
  ruleNoSmoking: "nosmoke",
  ruleHighwayAc: "snow",
  ruleMusicOk: "music",
  ruleMaxThreeBack: "seat",
  ruleWomenFrontSeat: "women"
};

function luggageLabel(luggage: string, t: (key: string) => string): string {
  const keyByValue: Record<string, string> = {
    small: "luggageValueSmall",
    medium: "luggageValueMedium",
    large: "luggageValueLarge"
  };
  const key = keyByValue[luggage];
  return key ? t(key) : luggage;
}

// What the rider chose before being sent to sign up, restored on return.
const DRAFT_KEY = "deshride.booking-draft.v1";
interface BookingDraft {
  rideId: string;
  seats: number;
  payMethod: PaymentMethodId;
  message: string;
}

function readDraft(rideId: string | undefined): BookingDraft | null {
  try {
    const d = JSON.parse(sessionStorage.getItem(DRAFT_KEY) || "null") as BookingDraft | null;
    return d && d.rideId === rideId ? d : null;
  } catch {
    return null;
  }
}

export function RidePage() {
  const { rideId } = useParams();
  const [params] = useSearchParams();
  const justPosted = params.get("posted") === "1";
  const welcome = params.get("welcome");
  const location = useLocation();

  const { language, t } = useTranslation();
  const lang = language === "bn" ? "bn" : "en";
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    const handleStateChange = () => setRefresh((n) => n + 1);
    window.addEventListener("deshride-state-change", handleStateChange);
    return () => window.removeEventListener("deshride-state-change", handleStateChange);
  }, []);
  const [draft] = useState(() => readDraft(rideId));
  const [seats, setSeats] = useState(draft?.seats ?? 1);
  const [payMethod, setPayMethod] = useState<PaymentMethodId>(
    draft && BOOKABLE_METHODS.some((m) => m.id === draft.payMethod) ? draft.payMethod : DEFAULT_PAY_METHOD
  );
  const [message, setMessage] = useState(draft?.message ?? "");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();
  const [showMsgWarning, setShowMsgWarning] = useState(false);

  const ride = rideId ? getRide(rideId) : undefined;
  const profile = getProfile();

  if (!ride) {
    return (
      <section className="page">
        <div className="empty-state">
          <h1>{t("rideNotFound")}</h1>
          <p>{t("rideNotFoundBody")}</p>
          <Link className="primary-button" to="/">
            {t("backToSearch")}
          </Link>
        </div>
      </section>
    );
  }

  const myBooking = myBookingForRide(ride.id);
  const isMine = ride.driver.id === profile.id && !myBooking;
  const left = seatsLeft(ride);
  const rating = liveDriverRating(ride);
  const route = [ride.from, ...(ride.stops ?? []), ride.to];
  const km = routeKm(route);
  const requests = isMine ? pendingRequests(ride.id) : [];
  void refresh;

  // A search for part of the route (e.g. Cumilla → Chattogram on a Dhaka →
  // Chattogram ride) books just that stretch at a proportional fare.
  const wanted = routeIndices(ride, params.get("from") ?? undefined, params.get("to") ?? undefined);
  const segment =
    wanted && (wanted.pickupIdx > 0 || wanted.dropoffIdx < route.length - 1) ? wanted : null;
  const farePerSeat = segment ? segmentFare(ride, segment.pickupIdx, segment.dropoffIdx) : ride.pricePerSeat;

  const times = stopTimes(ride);

  function handleRequest(event: React.FormEvent) {
    event.preventDefault();
    if (submitting) return;
    setError(null);
    if (seats > left) {
      setError(t("errorSeatsLeft"));
      return;
    }
    // Booking needs a name and a verified number: send the rider to sign up,
    // keeping what they picked here for when they come back.
    if (!isSignedUp(profile)) {
      const d: BookingDraft = { rideId: ride!.id, seats, payMethod, message };
      try {
        sessionStorage.setItem(DRAFT_KEY, JSON.stringify(d));
      } catch {
        // storage unavailable: the rider just re-picks after signing up
      }
      const back = `${location.pathname}${location.search}`.replace(/[?&]welcome=[^&]*/, "");
      navigate(`/signup?next=${encodeURIComponent(back)}`);
      return;
    }
    setSubmitting(true);
    try {
      const booking = requestBooking(ride!.id, seats, payMethod, message, segment ?? undefined);
      try {
        sessionStorage.removeItem(DRAFT_KEY);
      } catch {
        // ignore
      }
      navigate(`/booking/${booking.id}?new=1`);
    } catch (e) {
      setError(friendlyError(e, t));
      setSubmitting(false);
      setRefresh((n) => n + 1);
    }
  }

  const departed = Date.parse(ride.departure) <= Date.now();
  const closed = ride.status !== "active" || departed;
  const showBookBar = !isMine && !myBooking && left > 0 && !closed;
  const confirmed = myBooking?.status === "accepted";

  return (
    <section className={`page page--ride${showBookBar ? " page--with-bookbar" : ""}`}>
      {justPosted && driverStatus() !== "pending" && (
        <div className="banner banner--good">
          {t("rideLive", { from: ride.from.district, to: ride.to.district })}
        </div>
      )}
      {ride.driver.id === getProfile().id && <DriverReviewNotice />}

      {welcome && !myBooking && (
        <div className="banner banner--good" role="status">
          {t("signupWelcome", { name: welcome })}
        </div>
      )}

      <div className="ride-head">
        <span className="section-kicker">{t("rideDetails")}</span>
        <h1>
          {ride.from.name} → {ride.to.name}
        </h1>
        <p className="hero__lead">
          {formatDeparture(ride.departure, language)} · {t("kmApprox", { km: km.toLocaleString(localeFor(language)) })} ·{" "}
          {estimateDuration(km, lang)}
        </p>
      </div>

      <div className="detail-grid">
        <div className="detail-main">
          <div className="detail-panel">
            <h2>{t("pickupDropoff")}</h2>
            <RouteTimeline
              size="full"
              stops={route.map((spot, i) => ({
                time: timeOf(times[i], language),
                place: spot.name,
                note: spot.note || (i === 0 || i === route.length - 1 ? t("sharedAfterBooking") : undefined),
                badge:
                  segment && i === segment.pickupIdx
                    ? t("yourPickup")
                    : segment && i === segment.dropoffIdx
                      ? t("yourDropoff")
                      : undefined
              }))}
            />
          </div>

          <div className="facts-row">
            <div>
              <strong>{left.toLocaleString(localeFor(language))}</strong>
              <span>{t("seatsLeftShort")}</span>
            </div>
            <div>
              <strong>{rating ? `${rating.toFixed(1)}★` : t("newDriver")}</strong>
              <span>{t("tripsCount", { count: ride.driver.trips })}</span>
            </div>
            <div>
              <strong>{formatBDT(farePerSeat, lang)}</strong>
              <span>{segment ? t("yourSegment") : t("perSeat")}</span>
            </div>
          </div>

          <DriverProfileCard ride={ride} showPlate={confirmed} />

          {ride.note && (
            <p className="driver-quote">
              <strong>{ride.driver.name.split(" ")[0]}:</strong> “{ride.note}”
            </p>
          )}

          <div className="detail-panel">
            <h2>{t("tripRules")}</h2>
            <ul className="rule-list">
              <li>
                <Icon name="car" />
                {ride.car}
              </li>
              <li>
                <Icon name="bag" />
                {t("luggagePrefix")} {luggageLabel(ride.luggage, t)}
              </li>
              {ride.rules.map((rule) => (
                <li key={rule}>
                  <Icon name={RULE_ICONS[rule] ?? "tick"} />
                  {t(rule)}
                </li>
              ))}
            </ul>
            {ride.instantBook && (
              <p className="detail-note">
                <span className="chip chip--flash">
                  <Icon name="bolt" size={12} /> {t("instantBook")}
                </span>{" "}
                {t("instantBookHint")}
              </p>
            )}
          </div>
        </div>

        <aside className="detail-aside">
          {isMine ? (
            <div className="booking-card">
              <div>
                <span className="booking-card__label">{t("yourRide")}</span>
                <strong>{formatBDT(ride.pricePerSeat, lang)}</strong>
              </div>
              <p>
                {requests.length > 0
                  ? t("pendingRequestsWaiting", { count: requests.length })
                  : t("noRequestsYet")}
              </p>
              <Link className="primary-button primary-button--full" to="/rides">
                {t("manageRequests")}
              </Link>
            </div>
          ) : myBooking ? (
            <div className="booking-card">
              <div>
                <span className="booking-card__label">{t("yourRequest")}</span>
                <strong>{t("seatsCount", { count: myBooking.seats })}</strong>
              </div>
              <p>
                {t("status")}{" "}
                <span
                  className={`chip ${
                    myBooking.status === "accepted"
                      ? "chip--good"
                      : myBooking.status === "pending"
                        ? "chip--wait"
                        : "chip--muted"
                  }`}
                >
                  {myBooking.status === "pending"
                    ? t("waitingForDriver")
                    : myBooking.status === "accepted"
                      ? t("confirmedYouIn")
                      : t("notAccepted")}
                </span>
              </p>
              <p>{t(getPaymentMethod(myBooking.payMethod).confirmationNoteKey)}</p>
              <PayInAppNotice />
              {confirmed && ride.status === "active" && (
                <Link className="primary-button primary-button--full" to={`/chat/${myBooking.id}`}>
                  {t("message")}
                </Link>
              )}
              {confirmed && ride.status === "active" && <TripSafety ride={ride} />}
              <Link className="secondary-link secondary-link--button" to={`/booking/${myBooking.id}`}>
                {t("viewYourTrip")}
              </Link>
            </div>
          ) : closed ? (
            <div className="booking-card booking-card--closed">
              <div>
                <span className="booking-card__label">{t("rideClosedLabel")}</span>
                <strong>{ride.status === "cancelled" ? t("rideCancelledTitle") : t("rideLeftTitle")}</strong>
              </div>
              <p>{t("rideClosedBody")}</p>
              <Link
                className="primary-button primary-button--full"
                to={`/results?from=${encodeURIComponent(ride.from.district)}&to=${encodeURIComponent(ride.to.district)}`}
              >
                {t("findAnotherRide")}
              </Link>
            </div>
          ) : left === 0 ? (
            <div className="booking-card">
              <div>
                <span className="booking-card__label">{t("rideFull")}</span>
                <strong>{t("zeroSeats")}</strong>
              </div>
              {error && (
                <div className="form-error form-error--box" role="alert">
                  <Icon name="flag" size={16} />
                  <span>{error}</span>
                </div>
              )}
              <p>{t("allSeatsTaken")}</p>
              <Link
                className="secondary-link secondary-link--button"
                to={`/results?from=${encodeURIComponent(ride.from.district)}&to=${encodeURIComponent(ride.to.district)}`}
              >
                {t("findAnotherRide")}
              </Link>
            </div>
          ) : (
            <form className="booking-card" id="book" onSubmit={handleRequest}>
              <div>
                <span className="booking-card__label">{t("requestSeats")}</span>
                <strong>{formatBDT(farePerSeat * seats, lang)}</strong>
              </div>
              {segment && (
                <p className="segment-note">
                  {t("segmentNote", {
                    from: route[segment.pickupIdx].name,
                    to: route[segment.dropoffIdx].name,
                    price: formatBDT(farePerSeat, lang)
                  })}
                </p>
              )}

              <div className="field">
                <label className="field__label" htmlFor="req-seats">
                  {t("seats")}
                </label>
                <select
                  id="req-seats"
                  className="field__input"
                  value={seats}
                  onChange={(e) => setSeats(Number(e.target.value))}
                >
                  {Array.from({ length: left }, (_, i) => i + 1).map((n) => (
                    <option key={n} value={n}>
                      {n.toLocaleString(localeFor(language))}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label className="field__label" htmlFor="req-msg">
                  {t("msgToDriver")}
                </label>
                <textarea
                  id="req-msg"
                  className="field__input field__input--area"
                  value={message}
                  placeholder={t("msgPlaceholder")}
                  onChange={(e) => {
                    const val = e.target.value;
                    setMessage(val);
                    setShowMsgWarning(containsContactInfo(val));
                  }}
                />
                {showMsgWarning && <div className="banner banner--warn">{t("phoneWarning")}</div>}
              </div>

              <div className="pay-options" role="radiogroup" aria-label={t("paymentMethodLabel")}>
                {BOOKABLE_METHODS.map((method) => (
                  <button
                    key={method.id}
                    type="button"
                    role="radio"
                    aria-checked={payMethod === method.id}
                    className={`pay-option${payMethod === method.id ? " pay-option--active" : ""}`}
                    onClick={() => setPayMethod(method.id)}
                  >
                    <strong>{method.labelKey ? t(method.labelKey) : method.label}</strong>
                    <span>{t(method.hintKey)}</span>
                  </button>
                ))}
              </div>

              {error && (
                <div className="form-error form-error--box" role="alert">
                  <Icon name="flag" size={16} />
                  <span>{error}</span>
                </div>
              )}

              <PayInAppNotice />
              {isSignedUp(profile) ? (
                <button className="cta-button cta-button--full" type="submit" disabled={submitting}>
                  {ride.instantBook && <Icon name="bolt" size={16} />}
                  {ride.instantBook ? t("bookNow") : t("requestToBook")}
                </button>
              ) : (
                <div className="signup-prompt">
                  <button className="cta-button cta-button--full" type="submit">
                    {t("signUpToBook")}
                  </button>
                  <p>{t("signUpToBookHint")}</p>
                </div>
              )}
              {PAYMENTS_LIVE && <p className="detail-note">{t("prototypePaymentNote")}</p>}
            </form>
          )}
        </aside>
      </div>

      {showBookBar && (
        <div className="bookbar">
          <div>
            <strong>{formatBDT(farePerSeat * seats, lang)}</strong>
            <span>{t("seatsForPrice", { seats, method: (() => { const m = getPaymentMethod(payMethod); return m.labelKey ? t(m.labelKey) : m.label; })() })}</span>
          </div>
          <button
            type="button"
            className="cta-button"
            onClick={() => {
              const form = document.getElementById("book");
              form?.scrollIntoView?.({ behavior: "smooth", block: "start" });
              form?.querySelector<HTMLElement>("select, input, textarea")?.focus({ preventScroll: true });
            }}
          >
            {t("bookSeat")}
          </button>
        </div>
      )}
    </section>
  );
}
