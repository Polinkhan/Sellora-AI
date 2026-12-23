/** Whether buyers can see a shop and order from it: not closed by us, and its plan hasn't run out. */
export const isOpen = (shop: { status: string; subscription: { status: string } | null }) => shop.status === 'active' && shop.subscription?.status !== 'expired';
/** The same, as a database filter. */
export const OPEN = { status: 'active' as const, NOT: { subscription: { status: 'expired' as const } } };
