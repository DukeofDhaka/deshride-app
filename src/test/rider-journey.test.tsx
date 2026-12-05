import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import App from '../App';
import { TranslationProvider } from '../i18n';
import * as store from '../lib/store';
import type { Ride } from '../types';

function renderApp(route = '/') {
  return render(
    <TranslationProvider>
      <MemoryRouter initialEntries={[route]}>
        <App />
      </MemoryRouter>
    </TranslationProvider>
  );
}

function rides(): Ride[] {
  return JSON.parse(localStorage.getItem('deshride.rides.v1') || '[]');
}

function signUp() {
  store.getProfile();
  store.completeSignup('Nadia Islam', '01712 345 678');
}

beforeEach(() => sessionStorage.clear());

describe('Rider sign-up', () => {
  it('accepts Bangladeshi mobile numbers in common formats', () => {
    expect(store.normalizeBdPhone('01712345678')).toBe('01712345678');
    expect(store.normalizeBdPhone('+880 1712-345678')).toBe('01712345678');
    expect(store.normalizeBdPhone('8801912345678')).toBe('01912345678');
    expect(store.normalizeBdPhone('01212345678')).toBeNull();
    expect(store.normalizeBdPhone('0171234567')).toBeNull();
  });

  it('a new device is not signed up until the phone is verified', () => {
    expect(store.getProfile().verified.phone).toBe(false);
    expect(store.isSignedUp()).toBe(false);
    signUp();
    const p = store.getProfile();
    expect(p.phone).toBe('01712345678');
    expect(p.verified.phone).toBe(true);
    expect(store.isSignedUp()).toBe(true);
  });

  it('booking sends a new rider to sign up, then back to the ride with their choices kept', () => {
    store.ensureSeed();
    renderApp('/ride/ride-seed-2');
    fireEvent.change(screen.getByLabelText('Seats'), { target: { value: '2' } });
    fireEvent.click(screen.getByRole('button', { name: 'Sign up to book' }));
    expect(screen.getByRole('heading', { name: 'Create your account' })).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Full name'), { target: { value: 'Nadia Islam' } });
    fireEvent.change(screen.getByLabelText('Mobile number'), { target: { value: '12345' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send code' }));
    expect(screen.getByText(/Enter a Bangladeshi mobile number/)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Mobile number'), { target: { value: '01712345678' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send code' }));
    const code = screen.getByRole('status').textContent!.match(/\d{6}/)![0];
    fireEvent.change(screen.getByLabelText('Code'), { target: { value: '000000' } });
    fireEvent.click(screen.getByRole('button', { name: 'Verify and continue' }));
    expect(screen.getByText(/code doesn't match/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Code'), { target: { value: code } });
    fireEvent.click(screen.getByRole('button', { name: 'Verify and continue' }));

    expect(screen.getByText(/Welcome, Nadia!/)).toBeInTheDocument();
    expect((screen.getByLabelText('Seats') as HTMLSelectElement).value).toBe('2');
    fireEvent.click(screen.getByRole('button', { name: 'Request to book' }));
    expect(screen.getByRole('heading', { name: 'Request sent!' })).toBeInTheDocument();
    expect(store.myBookings()[0].seats).toBe(2);
  });

  it('an instant booking shows the confirmation with a way to message the driver', () => {
    store.ensureSeed();
    signUp();
    renderApp('/ride/ride-seed-1');
    fireEvent.click(screen.getByRole('button', { name: /Book now/ }));
    expect(screen.getByRole('heading', { name: "You're booked!" })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Message the driver' })).toBeInTheDocument();
    const mine = store.myNotifications();
    expect(mine[0].kind).toBe('bookingConfirmed');
    expect(store.unreadCount()).toBe(0);
  });
});

describe('Ride page', () => {
  it('a ride that has already left cannot be booked', () => {
    store.ensureSeed();
    const moved = rides().map((r) =>
      r.id === 'ride-seed-3' ? { ...r, departure: new Date(Date.now() - 3600000).toISOString() } : r
    );
    localStorage.setItem('deshride.rides.v1', JSON.stringify(moved));
    renderApp('/ride/ride-seed-3');
    expect(screen.getByText('Bookings closed')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Sign up to book' })).not.toBeInTheDocument();
  });
});

describe('Demo mode keeps the journey alive', () => {
  it('re-posts demo rides once the seeded ones are in the past', () => {
    store.ensureSeed();
    const past = rides().map((r) => ({ ...r, departure: new Date(Date.now() - 3 * 86400000).toISOString() }));
    localStorage.setItem('deshride.rides.v1', JSON.stringify(past));
    expect(store.listUpcomingRides()).toHaveLength(0);
    store.ensureSeed();
    expect(store.listUpcomingRides()).toHaveLength(5);
    // The old copies stay, so past bookings still find their ride.
    expect(rides()).toHaveLength(10);
    store.ensureSeed();
    expect(rides()).toHaveLength(10);
  });

  it('a demo driver answers a request, then finishes the trip so the rider can rate', () => {
    store.ensureSeed();
    signUp();
    const b = store.requestBooking('ride-seed-2', 1, 'bkash');
    store.sweepLifecycle(Date.now() + 1000);
    expect(store.getBooking(b.id)!.status).toBe('pending');
    store.sweepLifecycle(Date.now() + store.DEMO_REPLY_MS + 1000);
    expect(store.getBooking(b.id)!.status).toBe('accepted');
    expect(store.myNotifications().some((n) => n.kind === 'requestAccepted')).toBe(true);

    // The trip happens: move its departure to 8 hours ago, past arrival.
    const moved = rides().map((r) =>
      r.id === 'ride-seed-2' ? { ...r, departure: new Date(Date.now() - 8 * 3600000).toISOString() } : r
    );
    localStorage.setItem('deshride.rides.v1', JSON.stringify(moved));
    store.sweepLifecycle();
    expect(store.getRide('ride-seed-2')!.status).toBe('completed');
    expect(store.getBooking(b.id)!.payStatus).toBe('releasing');
    expect(store.myNotifications().some((n) => n.kind === 'rateTrip')).toBe(true);
    // The rider isn't credited with the demo driver's trip.
    expect(store.getStats().driverTrips).toBe(0);
    expect(store.getStats().seatsFilled).toBe(0);
  });

  it('only the seeded demo drivers reply on their own', () => {
    const ride = store.createRide({
      from: { name: 'Dhaka', district: 'Dhaka', lat: 23.75, lng: 90.38 },
      to: { name: 'Sylhet', district: 'Sylhet', lat: 24.9, lng: 91.87 },
      departure: new Date(Date.now() + 2 * 86400000).toISOString(),
      seatsTotal: 2,
      pricePerSeat: 1000,
      car: 'Axio',
      luggage: 'small',
      rules: []
    });
    const all = rides().map((r) => (r.id === ride.id ? { ...r, driver: { ...r.driver, id: 'someone-real' } } : r));
    localStorage.setItem('deshride.rides.v1', JSON.stringify(all));
    const b = store.requestBooking(ride.id, 1, 'bkash');
    store.sweepLifecycle(Date.now() + store.DEMO_REPLY_MS + 1000);
    expect(store.getBooking(b.id)!.status).toBe('pending');
  });
});

describe('Search by area', () => {
  it('keeps the area in the title and shows how far each pickup is', () => {
    store.ensureSeed();
    const tomorrow = new Date(Date.now() + 86400000);
    const key = `${tomorrow.getFullYear()}-${String(tomorrow.getMonth() + 1).padStart(2, '0')}-${String(tomorrow.getDate()).padStart(2, '0')}`;
    renderApp(`/results?from=Dhaka&to=Sylhet&date=${key}&seats=1&fromArea=Uttara&fromLat=23.8759&fromLng=90.3795`);
    expect(screen.getByRole('heading', { name: 'Uttara → Sylhet' })).toBeInTheDocument();
    expect(screen.getByText(/km from Uttara/)).toBeInTheDocument();
  });

  it('an empty route points the rider to a seat request first', () => {
    renderApp('/results?from=Rangpur&to=Barishal&seats=1');
    expect(screen.getByRole('heading', { name: /No rides on Rangpur → Barishal yet/ })).toBeInTheDocument();
    const links = screen.getAllByRole('link', { name: 'Post a seat request' });
    expect(links[0].getAttribute('href')).toContain('/requests?from=Rangpur');
  });
});

describe('Profile', () => {
  it('asks a new rider to finish signing up and shows the phone as unverified', () => {
    renderApp('/profile');
    expect(screen.getByRole('heading', { name: 'Finish signing up' })).toBeInTheDocument();
    expect(screen.getByText(/not verified yet/)).toBeInTheDocument();
  });

  it('changing the number means verifying it again', () => {
    signUp();
    renderApp('/profile');
    expect(screen.queryByRole('heading', { name: 'Finish signing up' })).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Phone'), { target: { value: '01812345678' } });
    act(() => {
      fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    });
    expect(store.getProfile().verified.phone).toBe(false);
  });
});
