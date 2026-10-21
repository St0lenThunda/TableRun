/**
 * @file helpStore.test.ts
 * @description Unit tests for Help, Support, and Feedback store.
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { useHelpStore, SUPPORT_EMAIL } from '../helpStore';

describe('Help & Support Store', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it('exports the designated support recipient email', () => {
    expect(SUPPORT_EMAIL).toBe('antonio.moses79+tablerunsupport@gmail.com');
  });

  it('initializes with modal closed and default SUGGESTION category', () => {
    const store = useHelpStore();
    expect(store.isOpen).toBe(false);
    expect(store.selectedCategory).toBe('SUGGESTION');
  });

  it('opens modal with specified category', () => {
    const store = useHelpStore();
    store.openModal('PROBLEM');

    expect(store.isOpen).toBe(true);
    expect(store.selectedCategory).toBe('PROBLEM');
  });

  it('closes modal correctly', () => {
    const store = useHelpStore();
    store.openModal('QUESTION');
    expect(store.isOpen).toBe(true);

    store.closeModal();
    expect(store.isOpen).toBe(false);
  });

  it('toggles modal state and updates category', () => {
    const store = useHelpStore();
    expect(store.isOpen).toBe(false);

    store.toggleModal('PROBLEM');
    expect(store.isOpen).toBe(true);
    expect(store.selectedCategory).toBe('PROBLEM');

    store.toggleModal();
    expect(store.isOpen).toBe(false);
  });
});
