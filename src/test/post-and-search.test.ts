import { describe, expect, it } from 'vitest';
import { searchPlaces } from '../data/gazetteer';
import { createRide, listUpcomingRides, loadRideDraft, returnRideInput, saveRideDraft } from '../lib/store';

describe('place search ranking', () => {
  it('lists Dhaka and its own areas before places that only share the division', () => {
    const results = searchPlaces('Dhaka', 8);
    expect(results[0].name).toBe('Dhaka');
    for (const place of results) {
      expect(place.district ?? place.name).toBe('Dhaka');
    }
  });

  it('still finds a district by a prefix', () => {
    expect(searchPlaces('Sylh', 3)[0].name).toBe('Sylhet');
  });
});

describe('return trip', () => {
  const outbound = {
    from: { name: 'Dhaka', district: 'Dhaka', lat: 23.75, lng: 90.38 },
    to: { name: 'Rajshahi', district: 'Rajshahi', lat: 24.37, lng: 88.6 },
    stops: [{ name: 'Bogura', district: 'Bogura', lat: 24.85, lng: 89.37 }],
    departure: new Date(Date.now() + 2 * 86400000).toISOString(),
    seatsTotal: 3,
    pricePerSeat: 900,
    car: 'Toyota Axio',
    luggage: 'medium' as const,
    rules: [],
    instantBook: false
  };

  it('reverses the route and stops', () => {
    const back = returnRideInput(outbound, new Date(Date.now() + 3 * 86400000).toISOString());
    expect(back.from.name).toBe('Rajshahi');
    expect(back.to.name).toBe('Dhaka');
    expect(back.stops?.map((s) => s.name)).toEqual(['Bogura']);
  });

  it('keeps the return departure in a first-time driver\'s saved draft', () => {
    const returnDeparture = new Date(Date.now() + 3 * 86400000).toISOString();
    saveRideDraft({ ...outbound, returnDeparture });
    const draft = loadRideDraft();
    expect(draft?.returnDeparture).toBe(returnDeparture);
    const { returnDeparture: back, seriesDates: _s, ...ride } = draft!;
    createRide(ride);
    createRide(returnRideInput(ride, back!));
    const routes = listUpcomingRides().map((r) => `${r.from.name}→${r.to.name}`);
    expect(routes).toContain('Dhaka→Rajshahi');
    expect(routes).toContain('Rajshahi→Dhaka');
  });
});
