/** The order this browser looked at last, until the tab is closed. Never in the address, because it holds a phone number. */
const KEY = 'sellora-order';
export type Tracked = { number: number; phone: string };

export function rememberOrder(order: Tracked) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(order));
  } catch {
    // Private windows may refuse. The buyer types it in then.
  }
}

export function lastOrder(): Tracked | null {
  try {
    const saved = JSON.parse(sessionStorage.getItem(KEY) ?? 'null');
    return saved && typeof saved.number === 'number' && typeof saved.phone === 'string' ? saved : null;
  } catch {
    return null;
  }
}
