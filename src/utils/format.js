// Small formatting and safety helpers

export const safeUrl = (u) => (typeof u === 'string' && /^(https?:|blob:)/i.test(u) ? u : '');

export const fmt = (n) =>
  Number(n || 0).toLocaleString('en-BD', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
