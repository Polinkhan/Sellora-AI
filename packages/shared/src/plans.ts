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
  customDomain: boolean;
};

export const PLAN_FEATURES: Record<Plan, PlanFeatures> = {
  basic: {
    monthly: 49_900, yearly: 499_000, credits: 0, shops: 1, products: 30, ordersPerMonth: 300, staff: 1, couriers: 1, smsCodes: 0,
    ai: false, facebookPages: false, whatsapp: 'off', fullOrderChecks: false, marketing: false, customDomain: false,
  },
  starter: {
    monthly: 99_900, yearly: 999_000, credits: 150, shops: 1, products: 200, ordersPerMonth: 1500, staff: 2, couriers: null, smsCodes: 300,
    ai: true, facebookPages: true, whatsapp: 'notifications', fullOrderChecks: true, marketing: false, customDomain: false,
  },
  growth: {
    monthly: 199_900, yearly: 1_999_000, credits: 400, shops: 2, products: 1000, ordersPerMonth: 5000, staff: 5, couriers: null, smsCodes: 1000,
    ai: true, facebookPages: true, whatsapp: 'inbox', fullOrderChecks: true, marketing: false, customDomain: true,
  },
  pro: {
    monthly: 399_900, yearly: 3_999_000, credits: 1000, shops: 5, products: null, ordersPerMonth: null, staff: 15, couriers: null, smsCodes: 2000,
    ai: true, facebookPages: true, whatsapp: 'campaigns', fullOrderChecks: true, marketing: true, customDomain: true,
  },
};

export const PLAN_NAMES: Record<Plan, string> = { basic: 'Basic', starter: 'Starter', growth: 'Growth', pro: 'Pro' };

type Both = { en: string; bn: string };
/** What each plan adds, for the price list on the website and in the console. */
export const PLAN_POINTS: Record<Plan, { intro: Both; points: Both[] }> = {
  basic: {
    intro: { en: 'A shop and order book, without AI', bn: 'এআই ছাড়া দোকান আর অর্ডার খাতা' },
    points: [
      { en: '30 products, 300 orders a month', bn: '৩০টি পণ্য, মাসে ৩০০ অর্ডার' },
      { en: 'Ready-made page designs', bn: 'তৈরি পেজ ডিজাইন' },
      { en: 'One courier', bn: 'একটি কুরিয়ার' },
      { en: '1 staff member', bn: '১ জন স্টাফ' },
    ],
  },
  starter: {
    intro: { en: 'AI builds the shop and the posts', bn: 'দোকান আর পোস্ট বানায় এআই' },
    points: [
      { en: '150 AI credits a month', bn: 'মাসে ১৫০ এআই ক্রেডিট' },
      { en: '200 products, 1,500 orders a month', bn: '২০০টি পণ্য, মাসে ১,৫০০ অর্ডার' },
      { en: 'Publish to your Facebook Page', bn: 'নিজের ফেসবুক পেজে পোস্ট' },
      { en: 'Order messages on WhatsApp', bn: 'WhatsApp-এ অর্ডারের খবর' },
      { en: 'Fake-order checks, 300 SMS codes', bn: 'ভুয়া অর্ডার যাচাই, ৩০০ এসএমএস কোড' },
      { en: 'All couriers, 2 staff members', bn: 'সব কুরিয়ার, ২ জন স্টাফ' },
    ],
  },
  growth: {
    intro: { en: 'For a team that answers buyers', bn: 'যে টিম ক্রেতার সাথে কথা বলে' },
    points: [
      { en: '400 AI credits a month', bn: 'মাসে ৪০০ এআই ক্রেডিট' },
      { en: '2 shops, 1,000 products in each', bn: '২টি দোকান, প্রতিটিতে ১,০০০ পণ্য' },
      { en: '5,000 orders a month', bn: 'মাসে ৫,০০০ অর্ডার' },
      { en: 'WhatsApp inbox for the whole team', bn: 'পুরো টিমের জন্য WhatsApp ইনবক্স' },
      { en: 'Your own domain', bn: 'নিজের ডোমেইন' },
      { en: '1,000 SMS codes, 5 staff members', bn: '১,০০০ এসএমএস কোড, ৫ জন স্টাফ' },
    ],
  },
  pro: {
    intro: { en: 'Marketing that runs by itself', bn: 'নিজে নিজে চলা মার্কেটিং' },
    points: [
      { en: '1,000 AI credits a month', bn: 'মাসে ১,০০০ এআই ক্রেডিট' },
      { en: '5 shops, no limit on products and orders', bn: '৫টি দোকান, পণ্য ও অর্ডারের সীমা নেই' },
      { en: 'Content calendar', bn: 'কনটেন্ট ক্যালেন্ডার' },
      { en: 'Automatic replies to comments and Messenger', bn: 'কমেন্ট ও মেসেঞ্জারে নিজে নিজে উত্তর' },
      { en: 'WhatsApp campaigns to past buyers', bn: 'আগের ক্রেতাদের কাছে WhatsApp ক্যাম্পেইন' },
      { en: 'Sales reports, 2,000 SMS codes, 15 staff members', bn: 'বিক্রির রিপোর্ট, ২,০০০ এসএমএস কোড, ১৫ জন স্টাফ' },
    ],
  },
};
