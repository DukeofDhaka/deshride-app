import { RIDE_TIME_ZONE } from "../lib/time";
import { useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { getPaymentMethod } from "../data/paymentMethods";
import { formatBDT, stopTimes } from "../lib/geo";
import {
  bookingFare,
  cancelMyBooking,
  confirmReleaseAndRate,
  getBooking,
  getRide,
  liveDriverRating,
  refundPolicy,
  reportNoShow,
  useStoreValue
} from "../lib/store";
import { friendlyError } from "../lib/errors";
import { useTranslation } from "../i18n";
import { Avatar } from "../components/Avatar";
import { Icon } from "../components/Icons";
import { RouteTimeline } from "../components/RouteTimeline";
import { TripSafety } from "../components/TripSafety";
import { PayInAppNotice } from "../components/PayInAppNotice";
import { StarPicker } from "../components/StarPicker";
import { ReportButton } from "../components/ReportDialog";
import { localeFor, timeOf } from "../components/RideCard";
import { useTimeLeft } from "../hooks/useTimeLeft";

type Step = { key: string; label: string; hint?: string };

// One page for a rider's booking across its whole life: the confirmation
// right after booking (?new=1), then the trip status, chat, safety tools,
// cancellation and finally rating the driver.
export function TripPage() {
  const { bookingId } = useParams();
  const [params] = useSearchParams();
  const isNew = params.get("new") === "1";
  const { language, t } = useTranslation();
  const lang = language === "bn" ? "bn" : "en";
  const timeLeft = useTimeLeft();
  useStoreValue(() => `${localStorage.getItem("deshride.bookings.v1")}|${localStorage.getItem("deshride.rides.v1")}`);
  const [, bump] = useState(0);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [justRated, setJustRated] = useState<number | null>(null);

  useEffect(() => {
    const onChange = () => bump((n) => n + 1);
    window.addEventListener("deshride-state-change", onChange);
    return () => window.removeEventListener("deshride-state-change", onChange);
  }, []);

  const booking = bookingId ? getBooking(bookingId) : undefined;
  const ride = booking ? getRide(booking.rideId) : undefined;

  if (!booking || !ride) {
    return (
      <section className="page">
        <div className="empty-state">
          <h1>{t("tripNotFound")}</h1>
          <p>{t("tripNotFoundBody")}</p>
          <Link className="primary-button" to="/rides">
            {t("myRides")}
          </Link>
        </div>
      </section>
    );
  }

  const route = [ride.from, ...(ride.stops ?? []), ride.to];
  const pickupIdx = booking.pickupIdx ?? 0;
  const dropoffIdx = booking.dropoffIdx ?? route.length - 1;
  const times = stopTimes(ride);
  const fare = bookingFare(booking, ride);
  const total = fare * booking.seats;
  const departed = Date.now() >= Date.parse(ride.departure);
  const accepted = booking.status === "accepted";
  const ended = ["declined", "expired", "cancelled"].includes(booking.status) || ride.status === "cancelled";
  const rating = liveDriverRating(ride);
  const method = getPaymentMethod(booking.payMethod);
  const methodLabel = method.labelKey ? t(method.labelKey) : method.label;
  const policy = refundPolicy(ride.departure);
  const hasMoney = ["held", "releasing", "released", "refunded"].includes(booking.payStatus);
  const canCancel =
    !ended && (booking.status === "pending" || (accepted && booking.payStatus === "held" && !departed));
  const canRate = booking.payStatus === "releasing" && !booking.noShow;
  const rated = justRated ?? booking.rating ?? null;
  const day = new Date(ride.departure).toLocaleDateString(localeFor(language), {
    timeZone: RIDE_TIME_ZONE,
    weekday: "long",
    day: "numeric",
    month: "long"
  });

  const steps: Step[] = [
    { key: "booked", label: booking.viaRequest ? t("stepRequested") : t("stepBooked") },
    { key: "confirmed", label: t("stepConfirmed"), hint: t("stepConfirmedHint") },
    { key: "travel", label: t("stepTravel"), hint: day },
    { key: "rate", label: t("stepRate"), hint: t("stepRateHint") }
  ];
  const current =
    booking.payStatus === "released"
      ? 4
      : booking.payStatus === "releasing"
        ? 3
        : accepted
          ? 2
          : 1;

  let headTitle = t("yourTrip");
  let headBody = "";
  if (ended) {
    headTitle =
      booking.status === "declined"
        ? t("tripDeclinedTitle")
        : booking.status === "expired"
          ? t("tripExpiredTitle")
          : ride.status === "cancelled" && booking.status !== "cancelled"
            ? t("tripRideCancelledTitle")
            : t("tripCancelledTitle");
    headBody = booking.payStatus === "refunded" ? t("tripRefundedBody") : t("tripNoChargeBody");
  } else if (booking.status === "pending") {
    headTitle = isNew ? t("requestSentTitle") : t("waitingTitle");
    headBody = t("requestSentBody", { driver: ride.driver.name.split(" ")[0], left: timeLeft(booking.expiresAt) ?? "" });
  } else if (booking.payStatus === "held") {
    headTitle = isNew ? t("bookedTitle") : t("seatConfirmedTitle");
    headBody = t("bookedBody", { fare: formatBDT(total, lang) });
  } else if (canRate) {
    headTitle = t("tripDoneTitle");
    headBody = t("tripDoneBody", { driver: ride.driver.name.split(" ")[0] });
  } else if (booking.payStatus === "released") {
    headTitle = t("tripCompleteTitle");
    headBody = t("tripCompleteBody");
  }

  const tone = ended ? "muted" : booking.status === "pending" ? "wait" : "good";

  return (
    <section className="page page--trip">
      <div className={`trip-hero trip-hero--${tone}${isNew && !ended ? " trip-hero--new" : ""}`}>
        <span className="trip-hero__icon" aria-hidden="true">
          <Icon name={ended ? "flag" : booking.status === "pending" ? "clock" : "check"} size={28} strokeWidth={2.6} />
        </span>
        <div>
          <h1>{headTitle}</h1>
          {headBody && <p>{headBody}</p>}
        </div>
      </div>

      {notice && (
        <div className="banner banner--warn" role="alert">
          {notice}
        </div>
      )}

      <div className="detail-grid">
        <div className="detail-main">
          {!ended && (
            <ol className="trip-steps" aria-label={t("tripProgress")}>
              {steps.map((s, i) => {
                const state = i < current ? "done" : i === current ? "now" : "todo";
                return (
                  <li key={s.key} className={`trip-steps__item trip-steps__item--${state}`}>
                    <span className="trip-steps__dot" aria-hidden="true">
                      {state === "done" ? <Icon name="check" size={14} strokeWidth={3} /> : (i + 1).toLocaleString(localeFor(language))}
                    </span>
                    <span className="trip-steps__text">
                      <strong>{s.label}</strong>
                      {s.hint && state !== "todo" && <small>{s.hint}</small>}
                    </span>
                  </li>
                );
              })}
            </ol>
          )}

          <div className="ticket">
            <div className="ticket__head">
              <span className="ticket__date">
                <Icon name="calendar" size={16} /> {day}
              </span>
              <span className={`chip chip--${tone === "muted" ? "muted" : tone}`}>
                {booking.status === "pending"
                  ? t("waitingForDriver")
                  : accepted
                    ? t("confirmed")
                    : booking.status === "expired"
                      ? t("expiredChip")
                      : booking.status === "cancelled"
                        ? t("cancelledChip")
                        : t("notAccepted")}
              </span>
            </div>
            <RouteTimeline
              size="full"
              stops={[
                {
                  time: timeOf(times[pickupIdx], language),
                  place: route[pickupIdx].name,
                  note: accepted ? route[pickupIdx].note : t("exactSpotAfterConfirm"),
                  badge: t("yourPickup")
                },
                {
                  time: timeOf(times[dropoffIdx], language),
                  place: route[dropoffIdx].name,
                  note: accepted ? route[dropoffIdx].note : undefined,
                  badge: t("yourDropoff")
                }
              ]}
            />
            <div className="ticket__tear" aria-hidden="true" />
            <div className="ticket__driver">
              <Avatar name={ride.driver.name} accent={ride.driver.accent} photo={ride.driver.photo} />
              <div>
                <strong>
                  {ride.driver.name}
                  {ride.driver.verified && <Icon name="tick" size={15} className="icon verified-tick" title={t("verifiedDriver")} />}
                </strong>
                <span>
                  {rating ? `${rating.toFixed(1)}★ · ` : ""}
                  {ride.car}
                  {accepted && ride.driver.plate ? ` · ${ride.driver.plate}` : ""}
                </span>
              </div>
            </div>
            <dl className="ticket__facts">
              <div>
                <dt>{t("seats")}</dt>
                <dd>{booking.seats.toLocaleString(localeFor(language))}</dd>
              </div>
              <div>
                <dt>{t("paidWith")}</dt>
                <dd>{methodLabel}</dd>
              </div>
              <div>
                <dt>{t("totalFare")}</dt>
                <dd>{formatBDT(total, lang)}</dd>
              </div>
            </dl>
            <p className="ticket__money">
              <Icon name="wallet" size={16} />
              {booking.payStatus === "unpaid" && t("moneyUnpaid")}
              {booking.payStatus === "held" && t("moneyHeld")}
              {booking.payStatus === "releasing" && t("moneyReleasing")}
              {booking.payStatus === "released" && t("moneyReleased")}
              {booking.payStatus === "refunded" &&
                t("moneyRefunded", { pct: booking.refundPct ?? 100 })}
            </p>
          </div>

          {canRate && (
            <div className="rate-card">
              <h2>{t("rateHeading", { driver: ride.driver.name.split(" ")[0] })}</h2>
              <p>{t("rateBody")}</p>
              <StarPicker
                size="lg"
                onRate={(stars) => {
                  confirmReleaseAndRate(booking.id, stars);
                  setJustRated(stars);
                }}
              />
              <button type="button" className="secondary-link" onClick={() => confirmReleaseAndRate(booking.id, null)}>
                {t("confirmWithoutRating")}
              </button>
            </div>
          )}
          {!canRate && rated && (
            <div className="rate-card rate-card--done">
              <h2>{t("thanksForRating")}</h2>
              <p>{t("youRatedDriver", { stars: rated, driver: ride.driver.name.split(" ")[0] })}</p>
            </div>
          )}
        </div>

        <aside className="detail-aside">
          <div className="booking-card">
            {accepted && ride.status === "active" && (
              <Link className="primary-button primary-button--full" to={`/chat/${booking.id}`}>
                <Icon name="chat" size={18} /> {t("messageDriver")}
              </Link>
            )}
            {booking.status === "pending" && <p className="detail-note">{t("pendingChatNote")}</p>}
            {accepted && ride.status === "active" && <TripSafety ride={ride} />}
            {hasMoney && (
              <Link className="secondary-link secondary-link--button" to={`/receipt/${booking.id}`}>
                <Icon name="receipt" size={16} /> {t("receipt")}
              </Link>
            )}
            <Link className="secondary-link secondary-link--button" to={`/ride/${ride.id}`}>
              {t("viewRide")}
            </Link>
            {ended && (
              <Link
                className="primary-button primary-button--full"
                to={`/results?from=${encodeURIComponent(ride.from.district)}&to=${encodeURIComponent(ride.to.district)}`}
              >
                {t("findAnotherRide")}
              </Link>
            )}
            {accepted &&
              departed &&
              !booking.noShow &&
              (booking.payStatus === "held" || booking.payStatus === "releasing") && (
                <button
                  type="button"
                  className="ghost-button"
                  onClick={() => {
                    const err = reportNoShow(booking.id, "driver");
                    setNotice(err ? friendlyError(new Error(err), t) : null);
                  }}
                >
                  {t("driverNoShow")}
                </button>
              )}
            {canCancel &&
              (confirmCancel ? (
                <div className="cancel-confirm" role="group" aria-label={t("cancelRequest")}>
                  <p>
                    {booking.payStatus === "held"
                      ? t("cancelConfirmPaid", { policy: t(policy.labelKey) })
                      : t("cancelConfirmFree")}
                  </p>
                  <div className="cancel-confirm__buttons">
                    <button
                      type="button"
                      className="ghost-button ghost-button--danger"
                      onClick={() => {
                        const err = cancelMyBooking(booking.id);
                        setConfirmCancel(false);
                        setNotice(err ? friendlyError(new Error(err), t) : null);
                      }}
                    >
                      {t("yesCancel")}
                    </button>
                    <button type="button" className="ghost-button" onClick={() => setConfirmCancel(false)}>
                      {t("keepBooking")}
                    </button>
                  </div>
                </div>
              ) : (
                <button type="button" className="ghost-button ghost-button--danger" onClick={() => setConfirmCancel(true)}>
                  {booking.status === "pending" ? t("withdrawRequest") : t("cancelBooking")}
                </button>
              ))}
            <ReportButton targetId={ride.driver.id} targetName={ride.driver.name} bookingId={booking.id} />
          </div>
          <PayInAppNotice />
          <Link className="secondary-link" to="/rides">
            {t("allMyRides")} →
          </Link>
        </aside>
      </div>
    </section>
  );
}
