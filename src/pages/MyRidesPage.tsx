import { RIDE_TIME_ZONE } from "../lib/time";
import { useEffect, useState } from "react";
import { DriverReviewNotice } from "../components/DriverReviewNotice";
import { StarPicker } from "../components/StarPicker";
import { useTimeLeft } from "../hooks/useTimeLeft";
import { flushSync } from "react-dom";
import { Link, useSearchParams } from "react-router-dom";
import type { Booking, Ride } from "../types";
import { getPaymentMethod } from "../data/paymentMethods";
import { formatBDT } from "../lib/geo";
import {
  acceptedBookings,
  bookingFare,
  cancelRide,
  cancelRideSeries,
  closeRideRequest,
  completeRide,
  getProfile,
  getRide,
  myBookings,
  myRideRequests,
  myRides,
  passengerRating,
  pendingRequests,
  ratePassenger,
  reportNoShow,
  seatsLeft,
  updateBookingStatus,
  useStoreValue
} from "../lib/store";
import { useTranslation } from "../i18n";
import { Avatar } from "../components/Avatar";
import { Icon } from "../components/Icons";
import { ReportButton } from "../components/ReportDialog";
import { DriverTrustStats } from "../components/DriverTrustStats";
import { PayInAppNotice } from "../components/PayInAppNotice";

function formatDeparture(iso: string, language: string): string {
  return new Date(iso).toLocaleString(language === "bn" ? "bn-BD" : "en-GB", {
    timeZone: RIDE_TIME_ZONE,
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23"
  });
}

function paymentLabel(methodId: string, t: (key: string) => string): string {
  const method = getPaymentMethod(methodId);
  return method.labelKey ? t(method.labelKey) : method.label;
}

function segmentLabel(b: Booking, ride: Ride): string | null {
  if (b.pickupIdx === undefined || b.dropoffIdx === undefined) return null;
  const route = [ride.from, ...(ride.stops ?? []), ride.to];
  return `${route[b.pickupIdx]?.name} → ${route[b.dropoffIdx]?.name}`;
}

// Time left on an unanswered request: "11h 59m" / "১১ ঘ. ৫৯ মি.".
function GuestRating({ guestId }: { guestId: string }) {
  const { t } = useTranslation();
  const r = passengerRating(guestId);
  return (
    <span className="chip chip--muted">
      {r.avg ? `${r.avg.toFixed(1)}★ · ${r.count}` : t("newPassenger")}
    </span>
  );
}

function DrivingRide({
  ride,
  onError
}: {
  ride: Ride;
  onError: (msg: string | null) => void;
}) {
  const { language, t } = useTranslation();
  const lang = language === "bn" ? "bn" : "en";
  const timeLeft = useTimeLeft();
  const requests = pendingRequests(ride.id);
  const confirmed = acceptedBookings(ride.id);
  const heldTotal = confirmed
    .filter((b) => b.payStatus === "held")
    .reduce((sum, b) => sum + b.seats * bookingFare(b, ride), 0);
  const done = ride.status === "completed";
  const departed = Date.now() >= Date.parse(ride.departure);
  const [confirmCancel, setConfirmCancel] = useState(false);

  return (
    <div className="manage-card">
      <div className="manage-card__head">
        <div>
          <strong>
            {ride.from.name} → {ride.to.name}
          </strong>
          <span>
            {formatDeparture(ride.departure, language)} · {formatBDT(ride.pricePerSeat, lang)}
            {t("perSeatShort")} ·{" "}
            {done ? t("tripDone") : t("seatsEmpty", { left: seatsLeft(ride), total: ride.seatsTotal })}
          </span>
        </div>
        <div className="manage-card__actions">
          {done && <span className="chip chip--good">{t("paymentReleased")}</span>}
          <Link className="secondary-link" to={`/ride/${ride.id}`}>
            {t("view")}
          </Link>
          {!done && !confirmCancel && (
            <button type="button" className="ghost-button ghost-button--danger" onClick={() => setConfirmCancel(true)}>
              {t("cancelRide")}
            </button>
          )}
        </div>
      </div>

      {!done && confirmCancel && (
        <div className="banner banner--warn" role="alertdialog">
          <p>{confirmed.length > 0 ? t("cancelRideConfirmBooked", { count: confirmed.length }) : t("cancelRideConfirm")}</p>
          <span className="manage-card__actions">
            <button
              type="button"
              className="ghost-button ghost-button--danger"
              onClick={() => {
                setConfirmCancel(false);
                cancelRide(ride.id);
              }}
            >
              {t("cancelRideYes")}
            </button>
            <button type="button" className="ghost-button" onClick={() => setConfirmCancel(false)}>
              {t("keepRide")}
            </button>
          </span>
        </div>
      )}

      {confirmed.map((b) => {
        const seg = segmentLabel(b, ride);
        return (
          <div key={b.id} className="guest-row">
            <span className="guest-row__who">
              <Avatar name={b.guestName} size="sm" accent="#476a8a" />
              <strong>✓ {b.guestName}</strong>
              <GuestRating guestId={b.guestId} />
              <span className="request-meta">
                {t("seatsCount", { count: b.seats })} · {paymentLabel(b.payMethod, t)}
                {seg && ` · ${seg}`}
              </span>
              <span
                className={`chip ${
                  b.noShow ? "chip--danger" : b.payStatus === "released" ? "chip--good" : b.payStatus === "releasing" ? "chip--wait" : "chip--held"
                }`}
              >
                {b.noShow === "guest"
                  ? t("noShowGuestChip")
                  : b.noShow === "driver"
                    ? t("refundedChip")
                    : b.payStatus === "released"
                      ? t("paidToYou")
                      : b.payStatus === "releasing"
                        ? t("paymentReleasing")
                        : b.payStatus === "refunded"
                          ? t("refundedChip")
                          : t("heldByDeshRide")}
              </span>
            </span>
            <span className="manage-card__actions">
              {!done && ride.status === "active" && (
                <Link className="primary-button" to={`/chat/${b.id}`}>
                  {t("message")}
                </Link>
              )}
              {departed && !b.noShow && b.payStatus === "held" && (
                <button
                  type="button"
                  className="ghost-button"
                  onClick={() => onError(reportNoShow(b.id, "guest"))}
                >
                  {t("guestNoShow")}
                </button>
              )}
              {done && !b.noShow && !b.driverRating && (
                <span className="rate-release">
                  <span className="detail-note">{t("ratePassenger", { name: b.guestName })}</span>
                  <StarPicker onRate={(stars) => onError(ratePassenger(b.id, stars))} />
                </span>
              )}
              {b.driverRating && <span className="chip chip--muted">{t("youRated", { stars: b.driverRating })}</span>}
              <ReportButton targetId={b.guestId} targetName={b.guestName} bookingId={b.id} compact />
            </span>
          </div>
        );
      })}

      {!done && !departed && heldTotal > 0 && <p className="detail-note">{t("completeAfterDeparture")}</p>}
      {/* A trip can only be marked done once it has left (the server refuses earlier). */}
      {!done && departed && heldTotal > 0 && (
        <button type="button" className="primary-button" onClick={() => completeRide(ride.id)}>
          {t("completeTripRelease", { amount: formatBDT(heldTotal, lang) })}
        </button>
      )}

      {!done &&
        (requests.length > 0 ? (
          <div className="stack">
            {requests.map((b) => {
              const seg = segmentLabel(b, ride);
              return (
                <div key={b.id} className="request-row">
                  <span>
                    <span>
                      {t("wantsSeatsPay", {
                        name: b.guestName,
                        seats: b.seats,
                        method: paymentLabel(b.payMethod, t)
                      })}{" "}
                      <GuestRating guestId={b.guestId} />
                    </span>
                    {seg && (
                      <span className="request-meta">
                        {seg} · {formatBDT(bookingFare(b, ride), lang)}
                        {t("perSeatShort")}
                      </span>
                    )}
                    <DriverTrustStats userId={b.guestId} compact />
                    {b.message && (
                      <em className="request-note">
                        {t("passengerNote")} “{b.message}”
                      </em>
                    )}
                    <span className="request-meta">
                      <Icon name="clock" size={13} /> {t("expiresIn", { left: timeLeft(b.expiresAt) ?? "" })}
                    </span>
                    <PayInAppNotice compact />
                  </span>
                  <span className="request-row__actions">
                    <button
                      type="button"
                      className="ghost-button ghost-button--good"
                      onClick={() => onError(updateBookingStatus(b.id, "accepted"))}
                    >
                      {t("accept")}
                    </button>
                    <button
                      type="button"
                      className="ghost-button"
                      onClick={() => onError(updateBookingStatus(b.id, "declined"))}
                    >
                      {t("decline")}
                    </button>
                    <ReportButton targetId={b.guestId} targetName={b.guestName} bookingId={b.id} compact />
                  </span>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="detail-note">{t("noPendingRequests")}</p>
        ))}
    </div>
  );
}

function TripRow({
  booking,
  ride,
  timeLeft
}: {
  booking: Booking;
  ride: Ride;
  timeLeft: (iso?: string) => string | null;
}) {
  const { language, t } = useTranslation();
  const lang = language === "bn" ? "bn" : "en";
  const locale = language === "bn" ? "bn-BD" : "en-GB";
  const dep = new Date(ride.departure);
  const fare = bookingFare(booking, ride);
  const seg = segmentLabel(booking, ride);
  const tone =
    booking.status === "accepted" ? "good" : booking.status === "pending" ? "wait" : "muted";
  const label =
    booking.payStatus === "releasing"
      ? t("rateNowChip")
      : booking.payStatus === "released"
        ? t("completedChip")
        : booking.status === "pending"
          ? t("waitingForDriver")
          : booking.status === "accepted"
            ? t("confirmed")
            : booking.status === "expired"
              ? t("expiredChip")
              : t("notAccepted");
  return (
    <div className={`trip-row trip-row--${tone}`}>
      <Link className="trip-row__main" to={`/booking/${booking.id}`}>
        <span className="trip-row__date" aria-hidden="true">
          <b>{dep.toLocaleDateString(locale, { timeZone: RIDE_TIME_ZONE, day: "numeric" })}</b>
          <small>{dep.toLocaleDateString(locale, { timeZone: RIDE_TIME_ZONE, month: "short" })}</small>
        </span>
        <span className="trip-row__body">
          <strong>{seg ?? `${ride.from.name} → ${ride.to.name}`}</strong>
          <span>
            {formatDeparture(ride.departure, language)} · {t("seatsCount", { count: booking.seats })} ·{" "}
            {formatBDT(fare * booking.seats, lang)}
          </span>
          {booking.status === "pending" && booking.expiresAt ? (
            <span className="request-meta">
              <Icon name="clock" size={13} /> {t("driverHasUntil", { left: timeLeft(booking.expiresAt) ?? "" })}
            </span>
          ) : (
            <span className="request-meta">
              {t("driverPrefix")} {ride.driver.name}
              {booking.payStatus === "held" && t("fareHeld")}
              {booking.payStatus === "refunded" &&
                t("refunded", { pct: booking.refundPct && booking.refundPct < 100 ? `${booking.refundPct}% ` : "" })}
            </span>
          )}
        </span>
        <span className={`chip chip--${tone}`}>{label}</span>
      </Link>
      {ride.status === "active" && booking.status === "accepted" && booking.payStatus === "held" && (
        <div className="trip-row__actions">
          <Link className="primary-button" to={`/chat/${booking.id}`}>
            <Icon name="chat" size={16} /> {t("message")}
          </Link>
          <Link className="secondary-link" to={`/booking/${booking.id}`}>
            {t("tripDetails")} →
          </Link>
        </div>
      )}
    </div>
  );
}

export function MyRidesPage() {
  const { language, t } = useTranslation();
  const lang = language === "bn" ? "bn" : "en";
  const [error, setError] = useState<string | null>(null);
  // Re-render whenever rides, bookings or requests change.
  useStoreValue(
    () =>
      `${localStorage.getItem("deshride.bookings.v1")}|${localStorage.getItem("deshride.rides.v1")}|${localStorage.getItem("deshride.ride-requests.v1")}|${localStorage.getItem("deshride.guest-ratings.v1")}`
  );
  const timeLeft = useTimeLeft();
  // Store writes from elsewhere (another tab, a sweep) repaint immediately.
  const [, bump] = useState(0);
  useEffect(() => {
    const onChange = () => flushSync(() => bump((n) => n + 1));
    window.addEventListener("deshride-state-change", onChange);
    return () => window.removeEventListener("deshride-state-change", onChange);
  }, []);

  const me = getProfile().id;
  const driving = myRides();
  const requested = myBookings().filter((b) => getRide(b.rideId)?.driver.id !== me);
  const seatRequests = myRideRequests();

  // Riding first: most people open this tab to check a trip they booked.
  // Drivers with requests waiting land on Driving, where the action is.
  const [params, setParams] = useSearchParams();
  const needsAnswer = driving.some((r) => r.status === "active" && pendingRequests(r.id).length > 0);
  const tabParam = params.get("tab");
  const tab: "riding" | "driving" =
    tabParam === "riding" || tabParam === "driving"
      ? tabParam
      : needsAnswer || (requested.length === 0 && driving.length > 0)
        ? "driving"
        : "riding";
  const setTab = (next: "riding" | "driving") => setParams({ tab: next }, { replace: true });

  const withRide = requested
    .map((booking) => ({ booking, ride: getRide(booking.rideId) }))
    .filter((x): x is { booking: Booking; ride: Ride } => Boolean(x.ride));
  const isUpcoming = ({ booking, ride }: { booking: Booking; ride: Ride }) =>
    (booking.status === "pending" || booking.status === "accepted") &&
    ride.status === "active" &&
    Date.now() < Date.parse(ride.departure) + 12 * 3600 * 1000 &&
    booking.payStatus !== "releasing" &&
    booking.payStatus !== "released";
  const upcoming = withRide
    .filter(isUpcoming)
    .sort((a, b) => a.ride.departure.localeCompare(b.ride.departure));
  const past = withRide.filter((x) => !isUpcoming(x));
  const toRate = withRide.filter(({ booking }) => booking.payStatus === "releasing" && !booking.noShow);

  // Group rides posted as a repeating series under one heading.
  const singles = driving.filter((r) => !r.seriesId);
  const series = new Map<string, Ride[]>();
  for (const r of driving) {
    if (r.seriesId) series.set(r.seriesId, [...(series.get(r.seriesId) ?? []), r]);
  }

  return (
    <section className="page">
      <div className="search-banner">
        <h1>{t("myRidesTitle")}</h1>
        <p>{t("myRidesSubtitle")}</p>
      </div>

      <div className="seg-tabs" role="tablist" aria-label={t("myRidesTitle")}>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "riding"}
          className={`seg-tabs__tab${tab === "riding" ? " seg-tabs__tab--active" : ""}`}
          onClick={() => setTab("riding")}
        >
          <Icon name="ticket" size={16} /> {t("ridingTab")}
          {upcoming.length + toRate.length > 0 && <span className="seg-tabs__count">{(upcoming.length + toRate.length).toLocaleString(language === "bn" ? "bn-BD" : "en")}</span>}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "driving"}
          className={`seg-tabs__tab${tab === "driving" ? " seg-tabs__tab--active" : ""}`}
          onClick={() => setTab("driving")}
        >
          <Icon name="car" size={16} /> {t("drivingTab")}
          {needsAnswer && <i className="seg-tabs__dot" aria-label={t("requestsWaiting")} />}
        </button>
      </div>

      {error && <div className="banner banner--warn">{error}</div>}

      {tab === "driving" && <DriverReviewNotice />}
      {tab === "driving" && (
      <div className="detail-panel">
        <div className="series-head">
          <h2>{t("drivingSection")}</h2>
          {driving.length > 0 && (
            <Link className="secondary-link" to="/earnings">
              <Icon name="coins" size={16} /> {t("earningsLink")}
            </Link>
          )}
        </div>
        {driving.length === 0 && (
          <p className="detail-note">
            {t("noDriving")} <Link className="secondary-link" to="/post">{t("firstRideLink")}</Link>
          </p>
        )}
        <div className="stack">
          {[...series.entries()].map(([id, rides]) => (
            <div key={id} className="stack">
              <div className="series-head">
                <h3>
                  <Icon name="repeat" size={16} /> {t("seriesTitle", { count: rides.length })}
                </h3>
                {rides.some((r) => r.status === "active" && Date.parse(r.departure) > Date.now()) && (
                  <button
                    type="button"
                    className="ghost-button ghost-button--danger"
                    onClick={() => cancelRideSeries(id)}
                  >
                    {t("cancelSeries")}
                  </button>
                )}
              </div>
              {rides.map((ride) => (
                <DrivingRide key={ride.id} ride={ride} onError={setError} />
              ))}
            </div>
          ))}
          {singles.map((ride) => (
            <DrivingRide key={ride.id} ride={ride} onError={setError} />
          ))}
        </div>
      </div>
      )}

      {tab === "riding" && (
        <>
          {toRate.map(({ booking, ride }) => (
            <Link key={booking.id} className="rate-callout" to={`/booking/${booking.id}`}>
              <span className="rate-callout__stars" aria-hidden="true">★★★★★</span>
              <span>
                <strong>{t("rateCalloutTitle", { driver: ride.driver.name.split(" ")[0] })}</strong>
                <small>
                  {ride.from.name} → {ride.to.name}
                </small>
              </span>
              <Icon name="back" size={18} className="icon icon--flip" />
            </Link>
          ))}

          {requested.length === 0 && seatRequests.length === 0 && (
            <div className="empty-state empty-state--rider">
              <span className="empty-state__icon" aria-hidden="true">
                <Icon name="ticket" size={30} />
              </span>
              <h2>{t("noTripsTitle")}</h2>
              <p>{t("noTripsBody")}</p>
              <Link className="cta-button" to="/">
                <Icon name="search" size={18} /> {t("findRide")}
              </Link>
            </div>
          )}

          {upcoming.length > 0 && (
            <div className="detail-panel">
              <h2>{t("upcomingTrips")}</h2>
              <div className="stack">
                {upcoming.map(({ booking, ride }) => (
                  <TripRow key={booking.id} booking={booking} ride={ride} timeLeft={timeLeft} />
                ))}
              </div>
            </div>
          )}

          {past.length > 0 && (
            <div className="detail-panel">
              <h2>{t("pastTrips")}</h2>
              <div className="stack">
                {past.map(({ booking, ride }) => (
                  <TripRow key={booking.id} booking={booking} ride={ride} timeLeft={timeLeft} />
                ))}
              </div>
            </div>
          )}
        </>
      )}

      {tab === "riding" && seatRequests.length > 0 && (
        <div className="detail-panel">
          <h2>{t("mySeatRequests")}</h2>
          <div className="stack">
            {seatRequests.map((req) => (
              <div key={req.id} className="manage-card">
                <div className="manage-card__head">
                  <div>
                    <strong>
                      {req.from.name} → {req.to.name}
                    </strong>
                    <span>
                      {new Date(`${req.date}T12:00:00`).toLocaleDateString(language === "bn" ? "bn-BD" : "en-GB", {
                        weekday: "short",
                        day: "numeric",
                        month: "short"
                      })}{" "}
                      · {t("seatsCount", { count: req.seats })}
                    </span>
                  </div>
                  <button type="button" className="ghost-button" onClick={() => closeRideRequest(req.id)}>
                    {t("closeRequest")}
                  </button>
                </div>
                {req.offers.length === 0 ? (
                  <p className="detail-note">{t("noOffersYet")}</p>
                ) : (
                  <ul className="list-rows">
                    {req.offers.map((o) => {
                      const r = getRide(o.rideId);
                      if (!r) return null;
                      return (
                        <li key={o.rideId}>
                          <span>
                            <strong>{r.driver.name}</strong> · {formatDeparture(r.departure, language)} ·{" "}
                            {formatBDT(r.pricePerSeat, lang)}
                          </span>
                          <Link
                            className="primary-button"
                            to={`/ride/${r.id}?from=${encodeURIComponent(req.from.district)}&to=${encodeURIComponent(req.to.district)}`}
                          >
                            {t("viewOffer")}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
