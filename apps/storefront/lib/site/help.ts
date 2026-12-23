import type { Language } from '@sellora/shared';

/** A string is a paragraph. A list is steps, in order. */
type Block = string | string[];
type Words = { q: string; a: Block[] };
export type Article = { slug: string; group: Group } & Record<Language, Words>;

export const GROUPS = {
  start: { en: 'Getting started', bn: 'শুরু করা' },
  shop: { en: 'Products and pages', bn: 'পণ্য ও পেজ' },
  orders: { en: 'Orders and couriers', bn: 'অর্ডার ও কুরিয়ার' },
  marketing: { en: 'Facebook and WhatsApp', bn: 'ফেসবুক ও WhatsApp' },
  account: { en: 'Plan, staff and account', bn: 'প্ল্যান, স্টাফ ও অ্যাকাউন্ট' },
} as const;
type Group = keyof typeof GROUPS;

/** Menu names match the console. Change both together. */
export const ARTICLES: Article[] = [
  {
    slug: 'open-a-shop', group: 'start',
    en: { q: 'Open your shop', a: [['Enter your mobile number and the 6-digit code we send by SMS.', 'Give the shop a name and choose its address, such as rupkotha.sellora.ai.', 'Say whether you are new or already sell. This only changes what we suggest first.', 'Add a product with a photo and a price.'], 'Your shop is online at once. It shows only products that have the status Active, so you can prepare the rest in peace.'] },
    bn: { q: 'দোকান খোলা', a: [['মোবাইল নম্বর দিন, এরপর এসএমএসে আসা ৬ সংখ্যার কোড লিখুন।', 'দোকানের নাম দিন আর ঠিকানা বেছে নিন, যেমন rupkotha.sellora.ai।', 'আপনি নতুন, নাকি আগে থেকেই বিক্রি করেন, জানান। এতে শুধু আমাদের পরামর্শ বদলায়।', 'ছবি আর দামসহ একটি পণ্য যোগ করুন।'], 'দোকান সাথে সাথেই অনলাইনে চলে আসে। শুধু চালু করা পণ্য দেখা যায়, তাই বাকিগুলো সময় নিয়ে গুছিয়ে নিতে পারেন।'] },
  },
  {
    slug: 'import-products', group: 'start',
    en: { q: 'Bring products from Excel or Google Sheets', a: [['Open Products, then Import.', 'Copy the cells from your sheet, with the headings, and paste them. A CSV file works too.', 'Fix the rows we mark, then add the products.'], 'Only Name and Price are needed. For sizes or colours, repeat the name on a new row with another option. Add photos afterwards on each product.'] },
    bn: { q: 'Excel বা Google Sheets থেকে পণ্য আনা', a: [['Products খুলে Import-এ যান।', 'শিরোনামসহ ঘরগুলো কপি করে পেস্ট করুন। CSV ফাইলও চলবে।', 'চিহ্নিত সারিগুলো ঠিক করে পণ্য যোগ করুন।'], 'শুধু নাম আর দাম লাগবে। সাইজ বা রঙের জন্য একই নাম নতুন সারিতে লিখে আলাদা অপশন দিন। ছবি পরে প্রতিটি পণ্যে যোগ করবেন।'] },
  },
  {
    slug: 'ai-page', group: 'shop',
    en: { q: 'Let AI make a page', a: [['Open Design and choose the home page or a product.', 'Choose Make with AI. Write what buyers should know: fabric, size, what is in the box, how returns work.', 'Read the draft. Change any text, move parts up or down, or ask for one part again.', 'Publish when it looks right.'], 'The AI uses your words and your photos. It is told not to invent facts, reviews or discounts, but you are the one who knows the product, so read it before you publish.', 'The credits are shown before each job. If a job fails, you get them back.'] },
    bn: { q: 'এআই দিয়ে পেজ বানানো', a: [['Design খুলে হোম পেজ বা একটি পণ্য বেছে নিন।', 'এআই দিয়ে বানান চাপুন। ক্রেতার যা জানা দরকার লিখুন: কাপড়, মাপ, সাথে কী আছে, ফেরতের নিয়ম।', 'খসড়া পড়ুন। লেখা বদলান, অংশ ওপরে-নিচে সরান, বা একটি অংশ আবার লিখতে বলুন।', 'ঠিক মনে হলে প্রকাশ করুন।'], 'এআই আপনার লেখা আর ছবি থেকে কাজ করে। তথ্য, রিভিউ বা ছাড় বানিয়ে লিখতে মানা আছে, তবু পণ্যটা আপনিই চেনেন, তাই প্রকাশের আগে পড়ে নিন।', 'প্রতিটি কাজের আগে কত ক্রেডিট লাগবে দেখা যায়। কাজ না হলে ক্রেডিট ফেরত আসে।'] },
  },
  {
    slug: 'good-photos', group: 'shop',
    en: { q: 'Take a photo that sells', a: [['Stand near a window in daytime. Turn off the flash and the room light.', 'Put the product on a plain cloth or a clean table.', 'Fill most of the picture with the product, and keep the phone straight.', 'Take one of the whole product, one close to the material, and one that shows its size.'], 'With AI you can remove the background or put in a new one. The product itself is not changed.'] },
    bn: { q: 'ভালো ছবি তোলা', a: [['দিনের আলোয় জানালার পাশে দাঁড়ান। ফ্ল্যাশ আর ঘরের বাতি বন্ধ রাখুন।', 'একরঙা কাপড় বা পরিষ্কার টেবিলে পণ্য রাখুন।', 'ছবির বেশিরভাগ জুড়ে পণ্য রাখুন, ফোন সোজা ধরুন।', 'একটি পুরো পণ্যের, একটি কাছ থেকে, আর একটি মাপ বোঝা যায় এমন ছবি তুলুন।'], 'এআই দিয়ে ব্যাকগ্রাউন্ড বাদ দেওয়া বা নতুন ব্যাকগ্রাউন্ড দেওয়া যায়। পণ্যটি বদলায় না।'] },
  },
  {
    slug: 'own-domain', group: 'shop',
    en: { q: 'Use your own web address', a: ['You need the Growth or Pro plan, and a domain you have bought from a domain company.', ['Open Settings, then Your own domain, and type the address.', 'We show one record. Add it on the website where you bought the domain.', 'Wait. It often works within an hour, and can take a day.'], 'We keep checking and open the address when the record is there. Your free address goes on working, so old links are safe.'] },
    bn: { q: 'নিজের ওয়েব ঠিকানা ব্যবহার', a: ['এর জন্য Growth বা Pro প্ল্যান আর কেনা একটি ডোমেইন লাগবে।', ['Settings থেকে Your own domain খুলে ঠিকানা লিখুন।', 'একটি রেকর্ড দেখানো হবে। যেখান থেকে ডোমেইন কিনেছেন, সেখানে রেকর্ডটি যোগ করুন।', 'অপেক্ষা করুন। সাধারণত এক ঘণ্টায় হয়, কখনো এক দিন লাগে।'], 'আমরা দেখতে থাকি, রেকর্ড পেলেই ঠিকানা খুলে দিই। ফ্রি ঠিকানাও চলতে থাকে, তাই পুরোনো লিংক নষ্ট হয় না।'] },
  },
  {
    slug: 'fake-orders', group: 'orders',
    en: { q: 'Fewer fake and refused orders', a: ['Each order gets a risk level, and you see why. We look at repeated orders, forms filled in too fast, and how often this phone number has refused parcels.', ['Open Settings, then Order checks.', 'Ask for a code by SMS on all orders or only on risky ones.', 'Ask for part of the money in advance for risky orders, if you want.', 'Block a phone number or an area that keeps causing trouble.'], 'A high risk is a reason to call, not proof. Many honest buyers order twice by mistake.'] },
    bn: { q: 'ভুয়া ও ফেরত অর্ডার কমানো', a: ['প্রতিটি অর্ডারে ঝুঁকির মাত্রা থাকে, কারণসহ। একই অর্ডার বারবার, খুব দ্রুত পূরণ করা ফর্ম, আর নম্বরটি কতবার পার্সেল ফেরত দিয়েছে, এসব দেখা হয়।', ['Settings থেকে Order checks খুলুন।', 'সব অর্ডারে বা শুধু ঝুঁকির অর্ডারে এসএমএস কোড চান।', 'চাইলে ঝুঁকির অর্ডারে কিছু টাকা অগ্রিম চান।', 'যে নম্বর বা এলাকা বারবার সমস্যা করে, সেটি ব্লক করুন।'], 'ঝুঁকি বেশি মানে কল করে দেখা দরকার, প্রমাণ নয়। অনেক ভালো ক্রেতাও ভুলে দুবার অর্ডার করেন।'] },
  },
  {
    slug: 'connect-courier', group: 'orders',
    en: { q: 'Connect a courier', a: ['You need your own merchant account with Pathao, Steadfast or RedX. The courier pays you directly.', ['Open Settings, then Couriers, and choose yours.', 'Copy the details it asks for from the courier\'s own merchant panel. The page says where to find them.', 'Open a confirmed order and book the parcel. You can also choose several orders and book them together.', 'Print the labels.'], 'The status changes by itself after that. If you use another courier, choose to enter the tracking number by hand.'] },
    bn: { q: 'কুরিয়ার যুক্ত করা', a: ['Pathao, Steadfast বা RedX-এ আপনার নিজের মার্চেন্ট অ্যাকাউন্ট লাগবে। কুরিয়ার টাকা সরাসরি আপনাকে দেয়।', ['Settings থেকে Couriers খুলে আপনারটি বেছে নিন।', 'যা চাওয়া হয়, কুরিয়ারের মার্চেন্ট প্যানেল থেকে কপি করুন। কোথায় পাবেন, পেজেই লেখা আছে।', 'নিশ্চিত হওয়া অর্ডার খুলে পার্সেল বুক করুন। কয়েকটি অর্ডার একসাথেও বুক করা যায়।', 'লেবেল প্রিন্ট করুন।'], 'এরপর অবস্থা নিজে নিজে বদলায়। অন্য কুরিয়ার ব্যবহার করলে ট্র্যাকিং নম্বর হাতে লিখে রাখুন।'] },
  },
  {
    slug: 'phone-orders', group: 'orders',
    en: { q: 'Add an order from the phone or Messenger', a: [['Open Orders, then New order.', 'Choose the products and type the buyer\'s name, number and address.', 'Say where the order came from.'], 'It gets the same checks, labels and courier booking as any other order, and the stock goes down too.'] },
    bn: { q: 'ফোন বা মেসেঞ্জারের অর্ডার যোগ করা', a: [['Orders খুলে New order চাপুন।', 'পণ্য বেছে নিন, ক্রেতার নাম, নম্বর ও ঠিকানা লিখুন।', 'অর্ডারটি কোথা থেকে এল জানান।'], 'অন্য অর্ডারের মতোই যাচাই, লেবেল আর কুরিয়ার বুকিং হয়, স্টকও কমে।'] },
  },
  {
    slug: 'facebook-page', group: 'marketing',
    en: { q: 'Publish to your Facebook Page', a: [['Open Settings, then Facebook and WhatsApp, and connect your Page.', 'Open Posts, choose New post and a product.', 'Pick a caption and pictures. Change what you like.', 'Publish now, or choose a day and time.'], 'Facebook lets apps publish to Pages, not to personal profiles. For a profile, copy the text and pictures from the post and share them yourself.'] },
    bn: { q: 'ফেসবুক পেজে পোস্ট করা', a: [['Settings থেকে Facebook and WhatsApp খুলে পেজ যুক্ত করুন।', 'Posts খুলে New post চাপুন, পণ্য বেছে নিন।', 'ক্যাপশন ও ছবি বেছে নিন, পছন্দমতো বদলান।', 'এখনই প্রকাশ করুন, বা দিন ও সময় ঠিক করুন।'], 'ফেসবুক অ্যাপকে পেজে পোস্ট করতে দেয়, ব্যক্তিগত প্রোফাইলে নয়। প্রোফাইলের জন্য লেখা ও ছবি কপি করে নিজে শেয়ার করুন।'] },
  },
  {
    slug: 'boost', group: 'marketing',
    en: { q: 'Boost a post without wasting money', a: ['You run and pay for the ad on Facebook. We never handle that money.', ['Publish two or three posts for one product and wait a day.', 'Boost the one that people comment on and order from. Orders are counted on each post.', 'Start small, for example ৳300 a day for 3 days.', 'Divide what you spent by the orders you got. If that is more than you earn on one product, stop and try another post.'], 'Open Posts, then How to boost, for a calculator that does this for you.'] },
    bn: { q: 'টাকা নষ্ট না করে বুস্ট করা', a: ['বিজ্ঞাপন আপনি ফেসবুকে চালান, টাকাও ফেসবুককে দেন। সেই টাকা আমাদের হাতে আসে না।', ['একটি পণ্যের দুই-তিনটি পোস্ট প্রকাশ করে এক দিন দেখুন।', 'যেটিতে কমেন্ট ও অর্ডার আসে, সেটি বুস্ট করুন। প্রতিটি পোস্টের অর্ডার গোনা থাকে।', 'অল্প দিয়ে শুরু করুন, যেমন ৩ দিন, দিনে ৳৩০০।', 'মোট খরচকে অর্ডার দিয়ে ভাগ করুন। একটি পণ্যে যা লাভ, তার চেয়ে বেশি হলে থামুন, অন্য পোস্ট চেষ্টা করুন।'], 'Posts-এর How to boost পেজে হিসাব করার ক্যালকুলেটর আছে।'] },
  },
  {
    slug: 'whatsapp', group: 'marketing',
    en: { q: 'Send order news on WhatsApp', a: ['You need the Starter plan or higher, and a phone number for WhatsApp Business.', ['Open Settings, then Facebook and WhatsApp, and connect the number. Meta\'s own window opens.', 'Add a payment card in your Meta account. Meta bills you, not us.', 'Choose which messages buyers get. The page shows what each one costs.'], 'Without this, every shop can still show a WhatsApp button that opens a chat with you. It is free.'] },
    bn: { q: 'WhatsApp-এ অর্ডারের খবর পাঠানো', a: ['Starter বা তার বড় প্ল্যান আর WhatsApp Business-এর জন্য একটি নম্বর লাগবে।', ['Settings থেকে Facebook and WhatsApp খুলে নম্বর যুক্ত করুন। Meta-র নিজের জানালা খুলবে।', 'Meta অ্যাকাউন্টে কার্ড যোগ করুন। বিল Meta করে, আমরা নই।', 'ক্রেতা কোন মেসেজ পাবেন, বেছে নিন। কোনটির কত খরচ, পেজেই দেখা যায়।'], 'এটি ছাড়াও সব দোকানে একটি WhatsApp বাটন রাখা যায়, যা চাপলে আপনার সাথে চ্যাট খোলে। এতে খরচ নেই।'] },
  },
  {
    slug: 'pay', group: 'account',
    en: { q: 'Pay for your plan', a: [['Open Settings, then Plan and payments.', 'Choose a plan, by the month or the year.', 'Pay with bKash, Nagad, Rocket or a card on the page that opens.'], 'Nothing renews by itself. We send an SMS before the plan ends. If you pay late, all works for 7 more days, then the shop is paused until you pay. Nothing is deleted.', 'If money left your account but the plan did not start, wait 15 minutes. We ask the payment company again by ourselves. After that, write to us with the receipt number.'] },
    bn: { q: 'প্ল্যানের টাকা দেওয়া', a: [['Settings থেকে Plan and payments খুলুন।', 'মাস বা বছরের জন্য প্ল্যান বেছে নিন।', 'যে পেজ খুলবে, সেখানে বিকাশ, নগদ, রকেট বা কার্ডে টাকা দিন।'], 'কিছুই নিজে নিজে রিনিউ হয় না। প্ল্যান শেষ হওয়ার আগে এসএমএস পাবেন। দেরি হলে আরও ৭ দিন সব চলে, এরপর টাকা না দেওয়া পর্যন্ত দোকান থেমে থাকে। কিছুই মোছে না।', 'টাকা কেটেছে কিন্তু প্ল্যান চালু হয়নি? ১৫ মিনিট অপেক্ষা করুন, আমরা নিজেরাই পেমেন্ট কোম্পানিকে আবার জিজ্ঞেস করি। এরপরও না হলে রসিদ নম্বরসহ আমাদের জানান।'] },
  },
  {
    slug: 'staff', group: 'account',
    en: { q: 'Let someone help you', a: [['Open Settings, then Staff.', 'Type their mobile number and choose what they may do.', 'They sign in with their own number and code.'], 'Order staff see orders and customers. Managers can also change products, pages and posts. Only you, the owner, can pay, add staff or close the shop. Remove someone at any time and they lose access at once.'] },
    bn: { q: 'সাহায্যের জন্য কাউকে যোগ করা', a: [['Settings থেকে Staff খুলুন।', 'তার মোবাইল নম্বর লিখে কী কী করতে পারবেন বেছে নিন।', 'তিনি নিজের নম্বর ও কোড দিয়ে সাইন ইন করবেন।'], 'অর্ডার স্টাফ অর্ডার ও ক্রেতা দেখেন। ম্যানেজার পণ্য, পেজ আর পোস্টও বদলাতে পারেন। টাকা দেওয়া, স্টাফ যোগ করা আর দোকান বন্ধ করা শুধু মালিকের কাজ। কাউকে বাদ দিলে সাথে সাথে তার প্রবেশ বন্ধ হয়।'] },
  },
  {
    slug: 'your-data', group: 'account',
    en: { q: 'Download your data or close the shop', a: [['Open Settings and go to Download your data. You get products, orders and customers as files that open in Excel.', 'To close the shop, choose Close this shop at the bottom of Settings.'], 'A closed shop is deleted for good after 30 days, with its orders, customers and photos. Until then you can open it again from the same place. Posts already on Facebook stay on your Page.'] },
    bn: { q: 'তথ্য নামানো বা দোকান বন্ধ করা', a: [['Settings-এ Download your data অংশে যান। পণ্য, অর্ডার আর ক্রেতার তালিকা Excel-এ খোলে এমন ফাইলে পাবেন।', 'দোকান বন্ধ করতে Settings-এর নিচে Close this shop চাপুন।'], 'বন্ধ করা দোকান ৩০ দিন পর অর্ডার, ক্রেতা ও ছবিসহ স্থায়ীভাবে মুছে যায়। তার আগে একই জায়গা থেকে আবার খোলা যায়। ফেসবুকে দেওয়া পোস্ট আপনার পেজে থেকে যায়।'] },
  },
];
