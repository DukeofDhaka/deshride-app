import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import App from '../App';
import { TranslationProvider } from '../i18n';
import * as store from '../lib/store';

describe('account deletion', () => {
  it('clears everything DeshRide keeps on the phone', async () => {
    store.saveProfile({ ...store.getProfile(), name: 'Rina', phone: '01711000000' });
    localStorage.setItem('unrelated.key', 'keep');
    await store.deleteMyAccount();
    const left = Object.keys(localStorage).filter((k) => k.startsWith('deshride.'));
    expect(left).toEqual([]);
    expect(localStorage.getItem('unrelated.key')).toBe('keep');
  });

  it('asks for confirmation on the profile page before deleting', () => {
    localStorage.setItem('deshride.lang.v1', 'en');
    render(
      <TranslationProvider>
        <MemoryRouter initialEntries={['/profile']}>
          <App />
        </MemoryRouter>
      </TranslationProvider>
    );
    fireEvent.click(screen.getByRole('button', { name: 'Delete my account' }));
    expect(screen.getByText(/can't be undone/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Yes, delete permanently' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'No, keep it' }));
    expect(screen.getByRole('button', { name: 'Delete my account' })).toBeTruthy();
  });
});
