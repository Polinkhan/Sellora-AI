import type { Language } from '@sellora/shared';

/** Words of the public website. English lives at /, Bangla at /bn. */
const en = {
  title: 'Sellora AI: one photo, a shop that takes orders',
  description: 'For online sellers in Bangladesh. One product photo becomes a shop page, Facebook posts and an order form, with courier booking in the same place.',
  nav: { pricing: 'Prices', help: 'Help', signIn: 'Sign in', start: 'Start free', menu: 'Main' },
  other: 'বাংলা',
  hero: {
    title: 'One photo.\nOpen for business.',
    text: 'Sellora AI turns a product photo into a shop page, Facebook posts and an order form. Then it helps you check every order and book the courier.',
    start: 'Try it free for {days} days',
    prices: 'See prices',
    note: 'No card needed. {credits} AI credits included.',
    phone: 'A sample shop page for a saree, on a phone',
    order: 'New order from Khulna',
    cash: '{price} when it arrives',
    pause: 'Stop the film',
    play: 'Play the film',
  },
  photo: {
    title: 'Shot on a bed. Shown in a studio.',
    text: 'Drag across the photo. The AI lifts your product out of the phone picture and sets it in clean light.',
    before: 'Your photo',
    after: 'In your shop',
    slider: 'Compare your photo with the one in the shop',
  },
  page: {
    title: 'Two lines in.\nA whole page out.',
    text: 'Write what you know about the product, in Bangla or English. You get the headline, the details, the delivery charge and the order form, and you can change every word.',
    sent: 'Green cotton jamdani, gold border. Blouse piece included. 2450 taka.',
    sentBy: 'What the seller writes',
    seen: 'What buyers see',
    look: 'Look',
    hint: 'This page is real. Scroll it, or choose another look.',
  },
  looks: { simple: 'Simple', launch: 'Launch', boutique: 'Boutique', everyday: 'Everyday' },
  goods: { title: 'Whatever you sell.', items: { jhumka: 'Jewellery', honey: 'Food', bag: 'Bags', shoe: 'Shoes', cup: 'Home' } },
  door: { title: 'Cash on delivery, with fewer surprises.', text: 'Most buyers here pay at the door. So the work that decides your profit happens between the order and the knock.' },
  tiles: {
    check: {
      title: 'Know which order to call first.',
      text: 'Refused parcels, repeated orders, a form filled in too fast. You see the reason, and you decide.',
      order: 'Order 1042', level: 'High risk', reasons: ['Refused 2 of the last 3 parcels', 'Third order in one hour', 'No house or road in the address'], call: 'Call', advance: 'Ask for an advance',
    },
    confirm: { title: 'One tap confirms it.', text: 'On WhatsApp, or with a code by SMS.', name: 'Nusrat', shop: 'Rupkotha', item: 'Jamdani saree' },
    courier: { title: 'The courier is one button away.', text: 'Pathao, Steadfast and RedX. Print the label, follow the parcel, and see the cash they still owe you.' },
    posts: { title: 'Posts that sound like your shop.', text: 'In Bangla, English or both, published now or at the hour your buyers order most.', caption: 'For the days that call for a saree. Green cotton jamdani, gold border, blouse piece included. ৳2,450, pay when it reaches you.', shop: 'Rupkotha', when: 'Tomorrow, 8:00 pm' },
    inbox: { title: '“Price?” Answered at 2 am.', text: 'Comments and Messenger get the price, the delivery charge and the link at once. Complaints wait for you.', ask: 'Price? Is the blouse piece included?', answer: 'Yes, it is included. The saree is ৳2,450 and delivery to Khulna is ৳130. You can order here: rupkotha.sellora.ai' },
    report: { title: 'See which post sold.', text: 'Every post has its own link, so you know where the next taka should go.', bars: ['Jamdani, Friday evening', 'Eid collection', 'New colours'], orders: 'orders' },
    note: 'Names and numbers in these pictures are samples.',
  },
  loss: {
    title: 'What do returned parcels cost you?',
    text: 'You pay for the trip out, the trip back and the packing. Move the numbers to match your month.',
    orders: 'Orders a month', share: 'Parcels that come back', each: 'Lost on each one',
    month: 'lost every month', third: 'Stop one in three, and {price} a year stays with you.',
  },
  money: {
    title: 'Your money stays yours',
    rows: [
      ['Your sales', 'The courier pays you directly. We take nothing from an order.'],
      ['Your ads', 'You pay Facebook yourself. We show which post to boost and how much to spend first.'],
      ['Your WhatsApp', 'Meta bills you for messages. You see the price before you turn one on.'],
      ['Our fee', 'One price a month, the same however much you sell.'],
    ],
  },
  prices: {
    title: 'Prices',
    text: 'Every new shop starts with {days} free days on Starter. After that, choose a plan. No fee per order on any of them.',
    month: 'a month',
    year: 'or {price} a year, 2 months free',
    all: 'Compare all plans',
    compare: 'What each plan includes',
    feature: 'Included',
    noLimit: 'No limit',
    yes: 'Yes',
    no: 'No',
    all_: 'All',
    rows: {
      credits: 'AI credits a month', products: 'Products in each shop', orders: 'Orders a month', shops: 'Shops', staff: 'Staff members', couriers: 'Couriers', sms: 'SMS codes a month',
      facebook: 'Publish to your Facebook Page', whatsapp: 'WhatsApp', checks: 'Phone codes and order history from other shops', domain: 'Your own domain', marketing: 'Content calendar, automatic replies, campaigns and reports',
    },
    whatsapp: { off: 'Button on your shop', notifications: 'Order messages', inbox: 'Order messages and inbox', campaigns: 'Messages, inbox and campaigns' },
    creditTitle: 'What AI credits buy',
    creditText: 'You see the price before each job. A job that fails costs nothing.',
    jobs: { page: 'A whole page', section: 'One part of a page, written again', posts: 'A set of posts for one product', calendar: 'Each post on the content calendar', rewrite: 'A shorter, longer or translated text', cutout: 'A photo with its background removed', scene: 'A photo with a new background' },
    faq: [
      ['How do I pay?', 'With bKash, Nagad, Rocket or a card, through SSLCommerz. You pay by the month or the year.'],
      ['Does it renew by itself?', 'No. We send an SMS before your plan ends, and you decide.'],
      ['What if I pay late?', 'Everything works for 7 more days. After that your shop is paused: buyers see it closed, and you can still read everything. Nothing is deleted, and it opens again as soon as you pay.'],
      ['Can I change plans?', 'Move up at any time and pay the difference. A smaller plan starts when the current period ends.'],
    ],
  },
  faqTitle: 'Questions sellers ask',
  faq: [
    ['I already sell on Facebook. Do I have to start again?', 'No. Copy your product list from Excel, or choose a CSV file, and connect the Page you already have. Orders that come by phone or Messenger can be typed in, so everything is in one place.'],
    ['Do I need to know design or English?', 'No. Send a photo and a few lines in Bangla or English. Change any text on the page yourself.'],
    ['Does the AI make things up?', 'It is told to use only what you write and what the photo shows. Read each page and post before it goes out: nothing is published until you say so.'],
    ['Can I use my own web address?', 'Every shop gets a free address like rupkotha.sellora.ai. On Growth and Pro you can use your own domain.'],
    ['Can I leave?', 'Yes. Download your products, orders and customers as files whenever you want, and close your shop from its settings.'],
  ],
  last: { title: 'Have a product photo on your phone?', text: 'That is all you need to begin.' },
  help: { title: 'Help', text: 'Short answers for the things sellers do every day.', more: 'Other answers', back: 'All answers', contact: 'Did not find it?', write: 'Write to us:', call: 'Call us:' },
  legal: { terms: 'Terms', privacy: 'Privacy', updated: 'Last changed' },
  footer: 'Made in Bangladesh for people who sell online.',
};
export type Copy = typeof en;

const bn: Copy = {
  title: 'Sellora AI: একটি ছবি থেকে অর্ডার নেওয়ার দোকান',
  description: 'বাংলাদেশের অনলাইন বিক্রেতাদের জন্য। পণ্যের একটি ছবি থেকে দোকানের পেজ, ফেসবুক পোস্ট আর অর্ডার ফর্ম। কুরিয়ার বুকিংও একই জায়গায়।',
  nav: { pricing: 'দাম', help: 'সাহায্য', signIn: 'সাইন ইন', start: 'ফ্রি শুরু করুন', menu: 'প্রধান মেনু' },
  other: 'English',
  hero: {
    title: 'একটি ছবি।\nদোকান খোলা।',
    text: 'পণ্যের একটি ছবি থেকে দোকানের পেজ, ফেসবুক পোস্ট আর অর্ডার ফর্ম তৈরি করে Sellora AI। এরপর অর্ডার যাচাই আর কুরিয়ার বুকিংয়েও সাহায্য করে।',
    start: '{days} দিন ফ্রি ব্যবহার করুন',
    prices: 'দাম দেখুন',
    note: 'কার্ড লাগবে না। সাথে {credits}টি এআই ক্রেডিট।',
    phone: 'ফোনে একটি শাড়ির নমুনা দোকানের পেজ',
    order: 'খুলনা থেকে নতুন অর্ডার',
    cash: 'হাতে পেয়ে দেবেন {price}',
    pause: 'ভিডিও থামান',
    play: 'ভিডিও চালান',
  },
  photo: {
    title: 'তোলা বিছানায়। দেখাবে স্টুডিওর মতো।',
    text: 'ছবির ওপর টেনে দেখুন। ফোনে তোলা ছবি থেকে পণ্যটি আলাদা করে পরিষ্কার আলোয় বসিয়ে দেয় এআই।',
    before: 'আপনার ছবি',
    after: 'দোকানের ছবি',
    slider: 'আপনার ছবি আর দোকানের ছবি মিলিয়ে দেখুন',
  },
  page: {
    title: 'লিখবেন দুই লাইন। পাবেন পুরো পেজ।',
    text: 'পণ্য সম্পর্কে যা জানেন লিখুন, বাংলায় বা ইংরেজিতে। শিরোনাম, বিবরণ, ডেলিভারি চার্জ আর অর্ডার ফর্ম তৈরি হয়ে যাবে। প্রতিটি কথা নিজে বদলাতে পারবেন।',
    sent: 'সবুজ কটন জামদানি, সোনালি পাড়। ব্লাউজ পিস আছে। দাম ২৪৫০ টাকা।',
    sentBy: 'বিক্রেতা যা লেখেন',
    seen: 'ক্রেতা যা দেখেন',
    look: 'ডিজাইন',
    hint: 'পেজটি আসল। স্ক্রল করে দেখুন, বা অন্য ডিজাইন বেছে নিন।',
  },
  looks: { simple: 'সিম্পল', launch: 'লঞ্চ', boutique: 'বুটিক', everyday: 'এভরিডে' },
  goods: { title: 'যা-ই বিক্রি করুন।', items: { jhumka: 'গয়না', honey: 'খাবার', bag: 'ব্যাগ', shoe: 'জুতা', cup: 'ঘর সাজানো' } },
  door: { title: 'ক্যাশ অন ডেলিভারি, তবে দুশ্চিন্তা কম।', text: 'এ দেশের বেশির ভাগ ক্রেতা টাকা দেন দরজায়। তাই লাভ-লোকসান ঠিক হয় অর্ডার আসা আর দরজায় পৌঁছানোর মাঝখানে।' },
  tiles: {
    check: {
      title: 'কোন অর্ডারে আগে কল করবেন, জানুন।',
      text: 'পার্সেল ফেরত, বারবার একই অর্ডার, খুব দ্রুত পূরণ করা ফর্ম। কারণটা আপনি দেখেন, সিদ্ধান্তও আপনার।',
      order: 'অর্ডার ১০৪২', level: 'ঝুঁকি বেশি', reasons: ['শেষ ৩টি পার্সেলের ২টি ফেরত দিয়েছেন', 'এক ঘণ্টায় তৃতীয় অর্ডার', 'ঠিকানায় বাসা বা রোড নেই'], call: 'কল করুন', advance: 'অগ্রিম চান',
    },
    confirm: { title: 'এক চাপেই নিশ্চিত।', text: 'WhatsApp-এ, অথবা এসএমএস কোডে।', name: 'নুসরাত', shop: 'রূপকথা', item: 'জামদানি শাড়ি' },
    courier: { title: 'কুরিয়ার এক বাটন দূরে।', text: 'Pathao, Steadfast আর RedX। লেবেল প্রিন্ট করুন, পার্সেল কোথায় দেখুন, কুরিয়ারের কাছে কত টাকা পাবেন তাও জানুন।' },
    posts: { title: 'পোস্ট, আপনার দোকানের ভাষায়।', text: 'বাংলায়, ইংরেজিতে বা দুটোতেই। এখনই, কিংবা ক্রেতারা যে সময়ে সবচেয়ে বেশি অর্ডার করেন তখন।', caption: 'যেদিন শাড়ি পরতে ইচ্ছে করে, সেদিনের জন্য। সবুজ কটন জামদানি, সোনালি পাড়, সাথে ব্লাউজ পিস। ৳২,৪৫০, হাতে পেয়ে টাকা দিন।', shop: 'রূপকথা', when: 'আগামীকাল, রাত ৮:০০' },
    inbox: { title: '“দাম কত?” উত্তর যায় রাত ২টায়ও।', text: 'কমেন্ট আর মেসেঞ্জারে দাম, ডেলিভারি চার্জ আর লিংক সাথে সাথে পৌঁছায়। অভিযোগ থাকে আপনার জন্য।', ask: 'দাম কত? ব্লাউজ পিস আছে?', answer: 'জি, ব্লাউজ পিস সাথেই আছে। শাড়ির দাম ৳২,৪৫০, খুলনায় ডেলিভারি ৳১৩০। অর্ডার করুন এখানে: rupkotha.sellora.ai' },
    report: { title: 'কোন পোস্টে বিক্রি হলো, দেখুন।', text: 'প্রতিটি পোস্টের আলাদা লিংক থাকে। তাই পরের টাকাটা কোথায় দেবেন, বোঝা যায়।', bars: ['জামদানি, শুক্রবার সন্ধ্যা', 'ঈদ কালেকশন', 'নতুন রং'], orders: 'অর্ডার' },
    note: 'এসব ছবির নাম আর সংখ্যা নমুনা।',
  },
  loss: {
    title: 'ফেরত পার্সেলে মাসে কত যায়?',
    text: 'যাওয়ার খরচ, ফেরার খরচ আর প্যাকিং, সবই আপনার। নিজের মাসের হিসাব মিলিয়ে নিন।',
    orders: 'মাসে অর্ডার', share: 'যত পার্সেল ফেরত আসে', each: 'প্রতিটিতে ক্ষতি',
    month: 'ক্ষতি প্রতি মাসে', third: 'তিনটির একটি ঠেকাতে পারলে বছরে {price} আপনার কাছেই থাকে।',
  },
  money: {
    title: 'আপনার টাকা আপনারই থাকে',
    rows: [
      ['বিক্রির টাকা', 'কুরিয়ার সরাসরি আপনাকে দেয়। অর্ডার থেকে আমরা কিছু কাটি না।'],
      ['বিজ্ঞাপনের খরচ', 'ফেসবুককে আপনি নিজে দেন। কোন পোস্ট বুস্ট করবেন, শুরুতে কত খরচ করবেন, আমরা দেখিয়ে দিই।'],
      ['WhatsApp খরচ', 'মেসেজের বিল Meta আপনাকে করে। চালু করার আগেই দাম দেখতে পাবেন।'],
      ['আমাদের ফি', 'মাসে একটাই দাম, বিক্রি যতই হোক।'],
    ],
  },
  prices: {
    title: 'দাম',
    text: 'নতুন দোকান Starter প্ল্যানে {days} দিন ফ্রি চলে। এরপর একটি প্ল্যান বেছে নিন। কোনো প্ল্যানেই অর্ডারপ্রতি ফি নেই।',
    month: 'মাসে',
    year: 'অথবা বছরে {price}, ২ মাস ফ্রি',
    all: 'সব প্ল্যান তুলনা করুন',
    compare: 'কোন প্ল্যানে কী আছে',
    feature: 'সুবিধা',
    noLimit: 'সীমা নেই',
    yes: 'আছে',
    no: 'নেই',
    all_: 'সব',
    rows: {
      credits: 'মাসে এআই ক্রেডিট', products: 'প্রতি দোকানে পণ্য', orders: 'মাসে অর্ডার', shops: 'দোকান', staff: 'স্টাফ', couriers: 'কুরিয়ার', sms: 'মাসে এসএমএস কোড',
      facebook: 'নিজের ফেসবুক পেজে পোস্ট', whatsapp: 'WhatsApp', checks: 'ফোন কোড ও অন্য দোকানের অর্ডার ইতিহাস', domain: 'নিজের ডোমেইন', marketing: 'কনটেন্ট ক্যালেন্ডার, নিজে নিজে উত্তর, ক্যাম্পেইন ও রিপোর্ট',
    },
    whatsapp: { off: 'দোকানে বাটন', notifications: 'অর্ডারের মেসেজ', inbox: 'অর্ডারের মেসেজ ও ইনবক্স', campaigns: 'মেসেজ, ইনবক্স ও ক্যাম্পেইন' },
    creditTitle: 'এআই ক্রেডিটে কী হয়',
    creditText: 'প্রতিটি কাজের আগে কত ক্রেডিট লাগবে দেখা যায়। কাজ না হলে ক্রেডিট কাটে না।',
    jobs: { page: 'পুরো একটি পেজ', section: 'পেজের একটি অংশ আবার লেখা', posts: 'একটি পণ্যের কয়েকটি পোস্ট', calendar: 'কনটেন্ট ক্যালেন্ডারের প্রতিটি পোস্ট', rewrite: 'লেখা ছোট, বড় বা অনুবাদ করা', cutout: 'ছবির ব্যাকগ্রাউন্ড বাদ দেওয়া', scene: 'ছবিতে নতুন ব্যাকগ্রাউন্ড' },
    faq: [
      ['টাকা দেব কীভাবে?', 'SSLCommerz-এর মাধ্যমে বিকাশ, নগদ, রকেট বা কার্ডে। মাসে বা বছরে একবার।'],
      ['নিজে নিজে রিনিউ হয়?', 'না। প্ল্যান শেষ হওয়ার আগে আমরা এসএমএস পাঠাই, সিদ্ধান্ত আপনার।'],
      ['টাকা দিতে দেরি হলে?', 'আরও ৭ দিন সব চলে। এরপর দোকান থেমে যায়: ক্রেতা দোকান বন্ধ দেখেন, আপনি সব পড়তে পারেন। কিছুই মোছে না, টাকা দিলেই আবার খুলে যায়।'],
      ['প্ল্যান বদলানো যায়?', 'বাকি দাম দিয়ে যেকোনো সময় বড় প্ল্যানে যান। ছোট প্ল্যান চালু হয় চলতি মেয়াদ শেষে।'],
    ],
  },
  faqTitle: 'বিক্রেতারা যা জানতে চান',
  faq: [
    ['আমি আগে থেকেই ফেসবুকে বিক্রি করি। আবার শুরু করতে হবে?', 'না। Excel থেকে পণ্যের তালিকা কপি করুন বা CSV ফাইল দিন, নিজের পেজটি যুক্ত করুন। ফোন বা মেসেঞ্জারের অর্ডারও লিখে রাখা যায়, তাই সব এক জায়গায় থাকে।'],
    ['ডিজাইন বা ইংরেজি জানতে হবে?', 'না। একটি ছবি আর কয়েক লাইন লেখা দিন, বাংলায় বা ইংরেজিতে। পেজের যেকোনো লেখা নিজেই বদলাতে পারবেন।'],
    ['এআই কি বানিয়ে লেখে?', 'আপনি যা লিখেছেন আর ছবিতে যা আছে, শুধু তা ব্যবহার করতে বলা আছে। তবু প্রকাশের আগে পড়ে নিন: আপনি না বললে কিছুই প্রকাশ হয় না।'],
    ['নিজের ওয়েব ঠিকানা ব্যবহার করা যাবে?', 'সব দোকান rupkotha.sellora.ai-এর মতো একটি ফ্রি ঠিকানা পায়। Growth ও Pro প্ল্যানে নিজের ডোমেইন ব্যবহার করা যায়।'],
    ['চাইলে ছেড়ে যেতে পারব?', 'হ্যাঁ। পণ্য, অর্ডার আর ক্রেতার তালিকা যেকোনো সময় ফাইল হিসেবে নামান। দোকান বন্ধ করা যায় সেটিংস থেকেই।'],
  ],
  last: { title: 'ফোনে পণ্যের একটি ছবি আছে?', text: 'শুরু করতে এটুকুই লাগে।' },
  help: { title: 'সাহায্য', text: 'বিক্রেতাদের রোজকার কাজের ছোট ছোট উত্তর।', more: 'আরও উত্তর', back: 'সব উত্তর', contact: 'উত্তর পেলেন না?', write: 'আমাদের লিখুন:', call: 'কল করুন:' },
  legal: { terms: 'শর্তাবলি', privacy: 'গোপনীয়তা', updated: 'সর্বশেষ পরিবর্তন' },
  footer: 'যারা অনলাইনে বিক্রি করেন, তাদের জন্য বাংলাদেশে তৈরি।',
};

export const COPY: Record<Language, Copy> = { en, bn };
export const isLanguage = (v: string): v is Language => v === 'en' || v === 'bn';
/** /pricing in English, /bn/pricing in Bangla. */
export const sitePath = (lang: Language, path = '') => (lang === 'bn' ? `/bn${path}` : path || '/');
export const fill = (text: string, values: Record<string, string>) => text.replace(/\{(\w+)\}/g, (all, k: string) => values[k] ?? all);

const CONSOLE = process.env.NEXT_PUBLIC_CONSOLE_URL ?? 'http://localhost:3000';
export const signupUrl = (lang: Language) => `${CONSOLE}/signup?lang=${lang}`;
const ROOT = process.env.STOREFRONT_ROOT_DOMAIN ?? 'localhost:3001';
export const SITE_URL = `${ROOT.startsWith('localhost') ? 'http' : 'https'}://${ROOT}`;
export const SUPPORT = { email: process.env.NEXT_PUBLIC_SUPPORT_EMAIL ?? '', phone: process.env.NEXT_PUBLIC_SUPPORT_PHONE ?? '' };
