type Data = { ids?: string[]; value?: number; items?: number };

/** Reports an event to the seller's Facebook Pixel. Does nothing in shops without one. Never sends buyer details. */
export function track(event: 'PageView' | 'ViewContent' | 'AddToCart' | 'InitiateCheckout' | 'Purchase', { ids, value, items }: Data = {}) {
  const { fbq } = window as Window & { fbq?: (...args: unknown[]) => void };
  fbq?.('track', event, {
    ...(ids ? { content_ids: ids, content_type: 'product' } : {}),
    ...(value !== undefined ? { value: value / 100, currency: 'BDT' } : {}),
    ...(items ? { num_items: items } : {}),
  });
}
