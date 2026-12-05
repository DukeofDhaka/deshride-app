import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, beforeEach } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import App from '../App';
import { TranslationProvider } from '../i18n';
import * as store from '../lib/store';
import { errorKey, friendlyError } from '../lib/errors';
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

function seedRide(overrides: Partial<Ride> = {}): Ride {
  const ride: Ride = {
    id: `ride-rj-${Math.random().toString(36).slice(2, 8)}`,
    driver: { id: 'drv-rj', name: 'Karim Uddin', rating: 4.7, trips: 20, accent: '#2f6f64' },
    from: { name: 'Dhaka', district: 'Dhaka', lat: 23.75, lng: 90.38 },
    to: { name: 'Rajshahi', district: 'Rajshahi', lat: 24.37, lng: 88.6 },
    departure: new Date(Date.now() + 2 * 24 * 3600 * 1000).toISOString(),
    seatsTotal: 3,
    pricePerSeat: 900,
    car: 'Toyota Allion',
    luggage: 'medium',
    rules: [],
    status: 'active',
    instantBook: true,
    createdAt: new Date().toISOString(),
    ...overrides
  };
  const rides = JSON.parse(localStorage.getItem('deshride.rides.v1') || '[]');
  localStorage.setItem('deshride.rides.v1', JSON.stringify([...rides, ride]));
  return ride;
}

describe('rider journey', () => {
  beforeEach(() => {
    store.saveProfile({ ...store.getProfile(), name: 'Ayesha' });
  });

  it('booking an Instant Book ride opens the confirmation page', () => {
    const ride = seedRide();
    renderApp(`/ride/${ride.id}`);
    fireEvent.click(screen.getByRole('button', { name: 'Book now' }));
    expect(screen.getByRole('heading', { name: "You're booked!" })).toBeInTheDocument();
    expect(screen.getByText('Message the driver')).toBeInTheDocument();
  });

  it('a request ride confirms with "Request sent" and no chat yet', () => {
    const ride = seedRide({ instantBook: false });
    renderApp(`/ride/${ride.id}`);
    fireEvent.click(screen.getByRole('button', { name: /request to book/i }));
    expect(screen.getByRole('heading', { name: 'Request sent!' })).toBeInTheDocument();
    expect(screen.queryByText('Message the driver')).toBeNull();
  });

  it('asks for a name next to the field instead of failing silently', () => {
    store.saveProfile({ ...store.getProfile(), name: '' });
    const ride = seedRide();
    renderApp(`/ride/${ride.id}`);
    fireEvent.click(screen.getByRole('button', { name: 'Book now' }));
    const input = document.getElementById('guest-name')!;
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(store.myBookingForRide(ride.id)).toBeUndefined();
  });

  it('does not offer booking on a ride that has left or was cancelled', () => {
    const left = seedRide({ departure: new Date(Date.now() - 3600 * 1000).toISOString() });
    renderApp(`/ride/${left.id}`);
    expect(screen.getByText('This ride has left')).toBeInTheDocument();
    expect(document.getElementById('book')).toBeNull();
  });

  it('refuses to book a cancelled ride in the store too', () => {
    const ride = seedRide({ status: 'cancelled' });
    expect(() => store.requestBooking(ride.id, 1, 'bkash')).toThrow('Ride not found');
  });

  it('rating from the trip page releases the fare', () => {
    const ride = seedRide();
    const booking = store.requestBooking(ride.id, 1, 'bkash');
    store.completeRide(ride.id);
    renderApp(`/booking/${booking.id}`);
    fireEvent.click(screen.getAllByRole('radio', { name: /5/ })[0]);
    expect(store.getBooking(booking.id)?.payStatus).toBe('released');
    expect(screen.getByText('Thanks for rating!')).toBeInTheDocument();
  });

  it('an empty route offers an alert and a seat request, not "post a ride"', () => {
    renderApp('/results?from=Bandarban&to=Panchagarh&seats=1');
    expect(screen.getByRole('heading', { name: /No rides on Bandarban → Panchagarh yet/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Alert me/ })).toBeInTheDocument();
    expect(screen.getAllByText('Post a seat request').length).toBeGreaterThan(0);
  });

  it('My rides lists upcoming trips under Riding', () => {
    const ride = seedRide();
    store.requestBooking(ride.id, 1, 'bkash');
    renderApp('/rides');
    expect(screen.getByRole('tab', { name: /Riding/ })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText('Upcoming')).toBeInTheDocument();
  });
});

describe('error messages', () => {
  it('maps server and store refusals to translation keys', () => {
    expect(errorKey('Not enough seats left.')).toBe('errSeatsTaken');
    expect(errorKey("You can't book your own ride.")).toBe('errOwnRide');
    expect(errorKey('This ride has already left.')).toBe('errRideLeft');
  });

  it('never shows raw unknown text', () => {
    const t = (k: string) => k;
    expect(friendlyError(new Error('duplicate key value violates unique constraint'), t)).toBe('errGeneric');
    expect(friendlyError(new Error('Failed to fetch'), t)).toBe('errNetwork');
  });
});
