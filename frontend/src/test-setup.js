import { vi } from 'vitest';
Object.defineProperty(HTMLDialogElement.prototype, 'showModal', { value() { this.setAttribute('open', ''); } });
Object.defineProperty(HTMLDialogElement.prototype, 'close', { value() { this.removeAttribute('open'); } });
window.scrollTo = vi.fn();
URL.createObjectURL = vi.fn(() => 'blob:test-captions');
URL.revokeObjectURL = vi.fn();

Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: vi.fn(async () => {}) } });
