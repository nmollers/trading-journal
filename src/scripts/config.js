// Alle keuzelijsten op één plek. Voeg hier gerust instrumenten, setups of fouten toe.

export const INSTRUMENTS = ['EURUSD', 'GBPUSD', 'GBPJPY', 'USDCHF','USDCAD', 'NZDUSD', 'AUDUSD', 'USDJPY', 'USDCAD', 'XAUUSD'];

export const SESSIONS = ['Asia', 'London', 'New York', 'Late NY'];

export const SETUPS = ['FVG + OTE', 'Fractal Model', 'ORB', 'Anders'];

// Fouten die je wilt bijhouden (vinkjes in het formulier)
export const MISTAKES = [
  'Te vroeg ingestapt',
  'Overtrading',
  'Stop verschoven',
  'Te vroeg uitgestapt',
  'Buiten sessie',
  'Geen bevestiging',
];

// Jouw regel: maximaal zoveel trades per dag. Het dashboard waarschuwt als je erboven zit.
export const MAX_TRADES_PER_DAY = 2;

// Onder deze waarde (in R) telt een trade als break-even
export const BREAKEVEN_THRESHOLD = 0.1;

export const CURRENCY = 'EUR';
