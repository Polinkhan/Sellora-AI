/** Whether buyers can see a shop and order from it: not closed by us or its owner, and its plan hasn't run out. */
export const isOpen = (shop: { status: string; deleteAt: Date | null; subscription: { status: string } | null }) => shop.status === 'active' && !shop.deleteAt && shop.subscription?.status !== 'expired';
/** The same, as a database filter. */
export const OPEN = { status: 'active' as const, deleteAt: null, NOT: { subscription: { status: 'expired' as const } } };
