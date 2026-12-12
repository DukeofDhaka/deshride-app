import { fireEvent, render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import App from '../App';
import { timeOf } from '../components/RideCard';
import { TranslationProvider } from '../i18n';
import { loadRideDraft } from '../lib/store';
import { rideDateKey, rideDayOffset, rideDeparture, tomorrowKey } from '../lib/time';
import { fillPostRideForm } from './helpers';

describe('Bangladesh ride calendar', () => {
  it('interprets the same departure input as Bangladesh time on any device', () => {
    expect(rideDeparture('2027-01-15', '07:00').toISOString()).toBe('2027-01-15T01:00:00.000Z');
    expect(timeOf('2027-01-15T01:00:00.000Z', 'en')).toBe('07:00');
  });

  it('shows the Bangladesh date after midnight and preserves series wall time', () => {
    const first = '2027-01-14T18:30:00.000Z';
    expect(rideDateKey(first)).toBe('2027-01-15');
    const second = rideDayOffset(first, '2027-01-22');
    expect(second.toISOString()).toBe('2027-01-21T18:30:00.000Z');
    expect(timeOf(second.toISOString(), 'en')).toBe('00:30');
  });

  it('rejects impossible date or time inputs rather than normalizing them', () => {
    expect(rideDeparture('2027-02-30', '07:00').getTime()).toBeNaN();
    expect(rideDeparture('2027-01-15', '24:00').getTime()).toBeNaN();
    expect(rideDeparture('2027-01-15', '').getTime()).toBeNaN();
  });

  it('saves the correct absolute departure through the post-ride form', () => {
    render(<TranslationProvider><MemoryRouter initialEntries={['/post']}><App /></MemoryRouter></TranslationProvider>);
    fillPostRideForm();
    const day = tomorrowKey();
    fireEvent.change(document.getElementById('post-date')!, { target: { value: day } });
    fireEvent.change(document.getElementById('post-time')!, { target: { value: '07:00' } });
    fireEvent.submit(document.querySelector('form.post-form')!);
    expect(loadRideDraft()?.departure).toBe(`${day}T01:00:00.000Z`);
  });
});
