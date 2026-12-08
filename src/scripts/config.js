// All option lists in one place. Feel free to add instruments, setups or mistakes.

export const INSTRUMENTS = ['EURUSD', 'GBPUSD', 'GBPJPY', 'USDCHF','USDCAD', 'NZDUSD', 'AUDUSD', 'USDJPY', 'USDCAD', 'XAUUSD'];

export const SESSIONS = ['Asia', 'London', 'New York', 'Late NY'];

export const SETUPS = ['FVG + OTE', 'Fractal Model', 'ORB', 'Other'];

// Mistakes you want to track (checkboxes in the form)
export const MISTAKES = [
  'Entered too early',
  'Overtrading',
  'Moved stop',
  'Exited too early',
  'Outside session',
  'No confirmation',
];

// Lifecycle of a trade: pending → open → closed, or pending → unfilled.
// Only "closed" trades count towards R, win rate and the equity curve.
export const STATUSES = {
  pending: { label: 'Pending', hint: 'Order placed, waiting for a fill', badge: 'border-accent/50 text-accent' },
  open: { label: 'Open', hint: 'Filled, trade is running', badge: 'border-sky-400/50 text-sky-400' },
  closed: { label: 'Closed', hint: 'Exited, result is final', badge: 'border-line text-muted' },
  unfilled: { label: 'Unfilled', hint: 'Never filled or cancelled', badge: 'border-line text-muted line-through' },
};

// Statuses you can pick when adding a trade ("unfilled" is set later from the table)
export const FORM_STATUSES = ['pending', 'open', 'closed'];

// Your rule: max trades per day. The dashboard warns when you go over it.
export const MAX_TRADES_PER_DAY = 2;

// Below this value (in R) a trade counts as break-even
export const BREAKEVEN_THRESHOLD = 0.1;

export const CURRENCY = 'EUR';
export const LOCALE = 'en-US';
