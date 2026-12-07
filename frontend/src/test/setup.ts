import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

const previouslyFocusedElements = new WeakMap<
  HTMLDialogElement,
  HTMLElement | null
>();

HTMLDialogElement.prototype.showModal = function () {
  previouslyFocusedElements.set(
    this,
    document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null,
  );
  this.setAttribute('open', '');
  this.querySelector<HTMLElement>('button:not([disabled])')?.focus();
};

HTMLDialogElement.prototype.close = function () {
  this.removeAttribute('open');
  const previouslyFocusedElement = previouslyFocusedElements.get(this);
  if (previouslyFocusedElement?.isConnected) previouslyFocusedElement.focus();
};

afterEach(() => {
  cleanup();
});
