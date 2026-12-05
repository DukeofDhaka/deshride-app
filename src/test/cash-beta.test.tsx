import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

// PAYMENTS_LIVE is read when modules load, so load fresh copies with it off.
describe('cash beta (in-app payments not live)', () => {
  beforeAll(() => {
    vi.stubEnv('VITE_PAYMENTS_LIVE', 'false');
    vi.resetModules();
  });
  afterAll(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it('offers only cash and takes no commission', async () => {
    const pay = await import('../data/paymentMethods');
    const store = await import('../lib/store');
    expect(pay.PAYMENTS_LIVE).toBe(false);
    expect(pay.BOOKABLE_METHODS.map((m) => m.id)).toEqual(['cash']);
    expect(pay.DEFAULT_PAY_METHOD).toBe('cash');
    expect(store.COMMISSION_RATE).toBe(0);
  });

  it('shows cash at pickup on the ride page instead of bKash, Nagad or card', async () => {
    localStorage.setItem('deshride.lang.v1', 'en');
    const { MemoryRouter } = await import('react-router-dom');
    const { default: App } = await import('../App');
    const { TranslationProvider } = await import('../i18n');
    render(
      <TranslationProvider>
        <MemoryRouter initialEntries={['/ride/ride-seed-1']}>
          <App />
        </MemoryRouter>
      </TranslationProvider>
    );
    expect(await screen.findByRole('radio', { name: /Cash/ })).toBeTruthy();
    expect(screen.queryByRole('radio', { name: /bKash/ })).toBeNull();
    expect(screen.getAllByText(/never send money in advance/i).length).toBeGreaterThan(0);
  });
});
