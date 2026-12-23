/** What each plan includes. See docs/MASTERPLAN.md, Subscription plans. Prices are paisa. */
export const PLANS = ['basic', 'starter', 'growth', 'pro'] as const;
export type Plan = (typeof PLANS)[number];

export type PlanFeatures = {
  monthly: number;
  yearly: number;
  /** AI credits each month. */
  credits: number;
  shops: number;
  /** Null = no limit. */
  products: number | null;
  ordersPerMonth: number | null;
  /** People besides the owner. */
  staff: number;
  /** How many couriers can be connected at once. Null = all of them. */
  couriers: number | null;
  /** SMS codes to buyers each month. */
  smsCodes: number;
  ai: boolean;
  facebookPages: boolean;
  whatsapp: 'off' | 'notifications' | 'inbox' | 'campaigns';
  /** Phone codes, history from other shops and risk levels. Basic keeps the form checks and its own history. */
  fullOrderChecks: boolean;
  marketing: boolean;
};

export const PLAN_FEATURES: Record<Plan, PlanFeatures> = {
  basic: {
    monthly: 49_900, yearly: 499_000, credits: 0, shops: 1, products: 30, ordersPerMonth: 300, staff: 1, couriers: 1, smsCodes: 0,
    ai: false, facebookPages: false, whatsapp: 'off', fullOrderChecks: false, marketing: false,
  },
  starter: {
    monthly: 99_900, yearly: 999_000, credits: 150, shops: 1, products: 200, ordersPerMonth: 1500, staff: 2, couriers: null, smsCodes: 300,
    ai: true, facebookPages: true, whatsapp: 'notifications', fullOrderChecks: true, marketing: false,
  },
  growth: {
    monthly: 199_900, yearly: 1_999_000, credits: 400, shops: 2, products: 1000, ordersPerMonth: 5000, staff: 5, couriers: null, smsCodes: 1000,
    ai: true, facebookPages: true, whatsapp: 'inbox', fullOrderChecks: true, marketing: false,
  },
  pro: {
    monthly: 399_900, yearly: 3_999_000, credits: 1000, shops: 5, products: null, ordersPerMonth: null, staff: 15, couriers: null, smsCodes: 2000,
    ai: true, facebookPages: true, whatsapp: 'campaigns', fullOrderChecks: true, marketing: true,
  },
};

export const PLAN_NAMES: Record<Plan, string> = { basic: 'Basic', starter: 'Starter', growth: 'Growth', pro: 'Pro' };
