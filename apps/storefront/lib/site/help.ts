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
    en: { q: 'Open your shop', a: [['Enter your mobile number or email, then the 6-digit code we send there.', 'Give the shop a name and choose its address, such as rupkotha.sellora.ai.', 'Say whether you are new or already sell. This only changes what we suggest first.', 'Add a product with a photo and a price.'], 'Your shop is online at once. It shows only products that have the status Active, so you can prepare the rest in peace.'] },
    bn: { q: 'দোকান খোলা', a: [['মোবাইল নম্বর বা ইমেইল দিন, এরপর সেখানে আসা ৬ সংখ্যার কোড লিখুন।', 'দোকানের নাম দিন আর ঠিকানা বেছে নিন, যেমন rupkotha.sellora.ai।', 'আপনি নতুন, নাকি আগে থেকেই বিক্রি করেন, জানান। এতে শুধু আমাদের পরামর্শ বদলায়।', 'ছবি আর দামসহ একটি পণ্য যোগ করুন।'], 'দোকান সাথে সাথেই অনলাইনে চলে আসে। শুধু চালু করা পণ্য দেখা যায়, তাই বাকিগুলো সময় নিয়ে গুছিয়ে নিতে পারেন।'] },
  },
  {
    slug: 'import-products', group: 'start',
    en: { q: 'Bring products from Excel or Google Sheets', a: [['Open Products, then Import.', 'Copy the cells from your sheet, with the headings, and paste them. A CSV file works too.', 'Fix the rows we mark, then add the products.'], 'Only Name and Price are needed. For sizes or colours, repeat the name on a new row with another option. Add photos afterwards on each product.'] },
    bn: { q: 'Excel বা Google Sheets থেকে পণ্য আনা', a: [['পণ্য খুলে তালিকা আনুন চাপুন।', 'শিরোনামসহ ঘরগুলো কপি করে পেস্ট করুন। CSV ফাইলও চলবে।', 'চিহ্নিত সারিগুলো ঠিক করে পণ্য যোগ করুন।'], 'শুধু নাম আর দাম লাগবে। সাইজ বা রঙের জন্য একই নাম নতুন সারিতে লিখে আলাদা অপশন দিন। ছবি পরে প্রতিটি পণ্যে যোগ করবেন।'] },
  },
  {
    slug: 'ai-page', group: 'shop',
    en: { q: 'Let AI make a page', a: [['Open Design and choose the home page or a product.', 'Choose Make with AI. Write what buyers should know: fabric, size, what is in the box, how returns work.', 'Read the draft. Change any text, move parts up or down, or ask for one part again.', 'Publish when it looks right.'], 'The AI uses your words and your photos. It is told not to invent facts, reviews or discounts, but you are the one who knows the product, so read it before you publish.', 'The credits are shown before each job. If a job fails, you get them back.'] },
    bn: { q: 'এআই দিয়ে পেজ বানানো', a: [['ডিজাইন খুলে হোম পেজ বা একটি পণ্য বেছে নিন।', 'এআই দিয়ে বানান চাপুন। ক্রেতার যা জানা দরকার লিখুন: কাপড়, মাপ, সাথে কী আছে, ফেরতের নিয়ম।', 'খসড়া পড়ুন। লেখা বদলান, অংশ ওপরে-নিচে সরান, বা একটি অংশ আবার লিখতে বলুন।', 'ঠিক মনে হলে প্রকাশ করুন।'], 'এআই আপনার লেখা আর ছবি থেকে কাজ করে। তথ্য, রিভিউ বা ছাড় বানিয়ে লিখতে মানা আছে, তবু পণ্যটা আপনিই চেনেন, তাই প্রকাশের আগে পড়ে নিন।', 'প্রতিটি কাজের আগে কত ক্রেডিট লাগবে দেখা যায়। কাজ না হলে ক্রেডিট ফেরত আসে।'] },
  },
  {
    slug: 'good-photos', group: 'shop',
    en: { q: 'Take a photo that sells', a: [['Stand near a window in daytime. Turn off the flash and the room light.', 'Put the product on a plain cloth or a clean table.', 'Fill most of the picture with the product, and keep the phone straight.', 'Take one of the whole product, one close to the material, and one that shows its size.'], 'With AI you can remove the background or put in a new one. The product itself is not changed.'] },
    bn: { q: 'ভালো ছবি তোলা', a: [['দিনের আলোয় জানালার পাশে দাঁড়ান। ফ্ল্যাশ আর ঘরের বাতি বন্ধ রাখুন।', 'একরঙা কাপড় বা পরিষ্কার টেবিলে পণ্য রাখুন।', 'ছবির বেশিরভাগ জুড়ে পণ্য রাখুন, ফোন সোজা ধরুন।', 'একটি পুরো পণ্যের, একটি কাছ থেকে, আর একটি মাপ বোঝা যায় এমন ছবি তুলুন।'], 'এআই দিয়ে ব্যাকগ্রাউন্ড বাদ দেওয়া বা নতুন ব্যাকগ্রাউন্ড দেওয়া যায়। পণ্যটি বদলায় না।'] },
  },
  {
    slug: 'own-domain', group: 'shop',
    en: { q: 'Use your own web address', a: ['You need the Growth or Pro plan, and a domain you have bought from a domain company.', ['Open Settings, then Your own domain, and type the address.', 'We show one record. Add it on the website where you bought the domain.', 'Wait. It often works within an hour, and can take a day.'], 'We keep checking and open the address when the record is there. Your free address goes on working, so old links are safe.'] },
    bn: { q: 'নিজের ওয়েব ঠিকানা ব্যবহার', a: ['এর জন্য Growth বা Pro প্ল্যান আর কেনা একটি ডোমেইন লাগবে।', ['সেটিংস থেকে নিজের ডোমেইন খুলে ঠিকানা লিখুন।', 'একটি রেকর্ড দেখানো হবে। যেখান থেকে ডোমেইন কিনেছেন, সেখানে রেকর্ডটি যোগ করুন।', 'অপেক্ষা করুন। সাধারণত এক ঘণ্টায় হয়, কখনো এক দিন লাগে।'], 'আমরা দেখতে থাকি, রেকর্ড পেলেই ঠিকানা খুলে দিই। ফ্রি ঠিকানাও চলতে থাকে, তাই পুরোনো লিংক নষ্ট হয় না।'] },
  },
  {
    slug: 'fake-orders', group: 'orders',
    en: { q: 'Fewer fake and refused orders', a: ['Each order gets a risk level, and you see why. We look at repeated orders, forms filled in too fast, and how often this phone number has refused parcels.', ['Open Settings, then Order checks.', 'Ask for a code by SMS on all orders or only on risky ones.', 'Ask for part of the money in advance for risky orders, if you want.', 'Block a phone number or an area that keeps causing trouble.'], 'A high risk is a reason to call, not proof. Many honest buyers order twice by mistake.'] },
    bn: { q: 'ভুয়া ও ফেরত অর্ডার কমানো', a: ['প্রতিটি অর্ডারে ঝুঁকির মাত্রা থাকে, কারণসহ। একই অর্ডার বারবার, খুব দ্রুত পূরণ করা ফর্ম, আর নম্বরটি কতবার পার্সেল ফেরত দিয়েছে, এসব দেখা হয়।', ['সেটিংস থেকে অর্ডার যাচাই খুলুন।', 'সব অর্ডারে বা শুধু ঝুঁকির অর্ডারে এসএমএস কোড চান।', 'চাইলে ঝুঁকির অর্ডারে কিছু টাকা অগ্রিম চান।', 'যে নম্বর বা এলাকা বারবার সমস্যা করে, সেটি ব্লক করুন।'], 'ঝুঁকি বেশি মানে কল করে দেখা দরকার, প্রমাণ নয়। অনেক ভালো ক্রেতাও ভুলে দুবার অর্ডার করেন।'] },
  },
  {
    slug: 'connect-courier', group: 'orders',
    en: { q: 'Connect a courier', a: ['You need your own merchant account with Pathao, Steadfast or RedX. The courier pays you directly.', ['Open Settings, then Couriers, and choose yours.', 'Copy the details it asks for from the courier\'s own merchant panel. The page says where to find them.', 'Open a confirmed order and book the parcel. You can also choose several orders and book them together.', 'Print the labels.'], 'The status changes by itself after that. If you use another courier, choose to enter the tracking number by hand.'] },
    bn: { q: 'কুরিয়ার যুক্ত করা', a: ['Pathao, Steadfast বা RedX-এ আপনার নিজের মার্চেন্ট অ্যাকাউন্ট লাগবে। কুরিয়ার টাকা সরাসরি আপনাকে দেয়।', ['সেটিংস থেকে কুরিয়ার খুলে আপনারটি বেছে নিন।', 'যা চাওয়া হয়, কুরিয়ারের মার্চেন্ট প্যানেল থেকে কপি করুন। কোথায় পাবেন, পেজেই লেখা আছে।', 'নিশ্চিত হওয়া অর্ডার খুলে পার্সেল বুক করুন। কয়েকটি অর্ডার একসাথেও বুক করা যায়।', 'লেবেল প্রিন্ট করুন।'], 'এরপর অবস্থা নিজে নিজে বদলায়। অন্য কুরিয়ার ব্যবহার করলে ট্র্যাকিং নম্বর হাতে লিখে রাখুন।'] },
  },
  {
    slug: 'phone-orders', group: 'orders',
    en: { q: 'Add an order from the phone or Messenger', a: [['Open Orders, then Add order.', 'Choose the products and type the buyer\'s name, number and address.', 'Say where the order came from.'], 'It gets the same checks, labels and courier booking as any other order, and the stock goes down too.'] },
    bn: { q: 'ফোন বা মেসেঞ্জারের অর্ডার যোগ করা', a: [['অর্ডার খুলে অর্ডার যোগ করুন চাপুন।', 'পণ্য বেছে নিন, ক্রেতার নাম, নম্বর ও ঠিকানা লিখুন।', 'অর্ডারটি কোথা থেকে এল জানান।'], 'অন্য অর্ডারের মতোই যাচাই, লেবেল আর কুরিয়ার বুকিং হয়, স্টকও কমে।'] },
  },
  {
    slug: 'follow-order', group: 'orders',
    en: { q: 'Let buyers follow their order', a: ['Every shop has a Track your order page. The link is at the bottom of the shop and on the thank-you page.', ['The buyer types the mobile number they ordered with and the order number.', 'They see each step, from confirmed to delivered, and what they will pay.'], 'You do nothing for this. The steps change when you confirm an order, pack it, or when the courier moves the parcel.'] },
    bn: { q: 'ক্রেতা নিজেই অর্ডার দেখবেন', a: ['প্রতিটি দোকানে অর্ডার দেখার একটি পেজ আছে। লিংক থাকে দোকানের নিচে আর অর্ডারের পর ধন্যবাদ পেজে।', ['ক্রেতা যে মোবাইল নম্বরে অর্ডার করেছেন সেটি আর অর্ডার নম্বর লেখেন।', 'নিশ্চিত হওয়া থেকে পৌঁছানো পর্যন্ত প্রতিটি ধাপ আর কত টাকা দিতে হবে, দেখতে পান।'], 'এর জন্য আপনাকে কিছু করতে হবে না। আপনি অর্ডার নিশ্চিত বা প্যাক করলে, কিংবা কুরিয়ার পার্সেল এগিয়ে নিলে ধাপ বদলায়।'] },
  },
  {
    slug: 'profit', group: 'orders',
    en: { q: 'See your real profit', a: [['Open a product and fill in Your cost: what one piece costs you to buy or make. Buyers never see it.', 'With many products, use the Cost column when you import from a sheet.', 'Open Reports and look at What you keep. Reports are part of the Pro plan.'], 'It counts delivered orders only, and takes off the goods, the courier, discounts and returned parcels. Ads, packing and pay are not in it. A new cost counts for new orders, so old months stay as they were.'] },
    bn: { q: 'আসল লাভ দেখা', a: [['পণ্য খুলে আপনার খরচ লিখুন: একটি কিনতে বা বানাতে যা লাগে। ক্রেতারা এটা দেখেন না।', 'পণ্য অনেক হলে শিট থেকে আনার সময় Cost কলামে লিখুন।', 'রিপোর্ট খুলে আপনার লাভ দেখুন। রিপোর্ট Pro প্ল্যানে আছে।'], 'শুধু পৌঁছে যাওয়া অর্ডার ধরা হয়। পণ্যের খরচ, কুরিয়ার, ছাড় আর ফেরত পার্সেল বাদ যায়। বিজ্ঞাপন, প্যাকিং আর বেতন এতে নেই। খরচ বদলালে নতুন অর্ডারে ধরা হবে, আগের মাসের হিসাব একই থাকবে।'] },
  },
  {
    slug: 'promo-codes', group: 'marketing',
    en: { q: 'Give a discount with a promo code', a: [['Open Promo codes, then New code.', 'Type a short code such as EID10, and choose percent off, taka off or free delivery.', 'Set limits if you like: a smallest order, a last day, a number of orders, or once per buyer.', 'Put the code in your post or message.'], 'Buyers type it in the order form and see the new total at once. The Promo codes page shows how many orders each code brought, and you can switch a code off at any time.'] },
    bn: { q: 'প্রোমো কোডে ছাড় দেওয়া', a: [['প্রোমো কোড খুলে নতুন কোড চাপুন।', 'EID10-এর মতো ছোট একটি কোড লিখুন। শতাংশ ছাড়, টাকা ছাড় বা ফ্রি ডেলিভারি বেছে নিন।', 'চাইলে সীমা দিন: সবচেয়ে ছোট অর্ডার, শেষ দিন, কতটি অর্ডার, বা প্রতি ক্রেতা একবার।', 'কোডটি পোস্ট বা মেসেজে দিন।'], 'ক্রেতা অর্ডার ফর্মে কোড লিখলে সাথে সাথে নতুন মোট দেখেন। কোন কোডে কত অর্ডার এল, প্রোমো কোড পেজে দেখা যায়। যেকোনো সময় কোড বন্ধ করতে পারবেন।'] },
  },
  {
    slug: 'reviews', group: 'shop',
    en: { q: 'Collect reviews from buyers', a: ['Only someone whose parcel was delivered can write one, so every review comes from a real order.', ['The buyer opens Track your order after the parcel arrives, gives stars and writes a few words.', 'Open Reviews to read it, and choose Show in shop or Hide.', 'Add an answer if you want. Buyers see it under the review.'], 'Nothing appears in your shop until you have read it. You can\'t change a buyer\'s words.'] },
    bn: { q: 'ক্রেতার রিভিউ নেওয়া', a: ['যার পার্সেল পৌঁছেছে শুধু তিনিই লিখতে পারেন, তাই প্রতিটি রিভিউ আসল অর্ডার থেকে আসে।', ['পার্সেল হাতে পেয়ে ক্রেতা অর্ডার দেখার পেজ খুলে স্টার দেন আর কয়েক কথা লেখেন।', 'রিভিউ খুলে পড়ুন, তারপর দোকানে দেখান বা লুকান।', 'চাইলে উত্তর দিন। রিভিউয়ের নিচে ক্রেতারা সেটা দেখেন।'], 'আপনি না পড়া পর্যন্ত দোকানে কিছু দেখা যায় না। ক্রেতার লেখা বদলানো যায় না।'] },
  },
  {
    slug: 'facebook-page', group: 'marketing',
    en: { q: 'Publish to your Facebook Page', a: [['Open Settings, then Facebook and WhatsApp, and connect your Page.', 'Open Posts, choose New post and a product.', 'Pick a caption and pictures. Change what you like.', 'Publish now, or choose a day and time.'], 'Facebook lets apps publish to Pages, not to personal profiles. For a profile, copy the text and pictures from the post and share them yourself.'] },
    bn: { q: 'ফেসবুক পেজে পোস্ট করা', a: [['সেটিংস থেকে ফেসবুক ও WhatsApp খুলে পেজ যুক্ত করুন।', 'পোস্ট খুলে নতুন পোস্ট চাপুন, পণ্য বেছে নিন।', 'ক্যাপশন ও ছবি বেছে নিন, পছন্দমতো বদলান।', 'এখনই প্রকাশ করুন, বা দিন ও সময় ঠিক করুন।'], 'ফেসবুক অ্যাপকে পেজে পোস্ট করতে দেয়, ব্যক্তিগত প্রোফাইলে নয়। প্রোফাইলের জন্য লেখা ও ছবি কপি করে নিজে শেয়ার করুন।'] },
  },
  {
    slug: 'boost', group: 'marketing',
    en: { q: 'Boost a post without wasting money', a: ['You run and pay for the ad on Facebook. We never handle that money.', ['Publish two or three posts for one product and wait a day.', 'Boost the one that people comment on and order from. Orders are counted on each post.', 'Start small, for example ৳300 a day for 3 days.', 'Divide what you spent by the orders you got. If that is more than you earn on one product, stop and try another post.'], 'Open Posts, then How to boost, for a calculator that does this for you.'] },
    bn: { q: 'টাকা নষ্ট না করে বুস্ট করা', a: ['বিজ্ঞাপন আপনি ফেসবুকে চালান, টাকাও ফেসবুককে দেন। সেই টাকা আমাদের হাতে আসে না।', ['একটি পণ্যের দুই-তিনটি পোস্ট প্রকাশ করে এক দিন দেখুন।', 'যেটিতে কমেন্ট ও অর্ডার আসে, সেটি বুস্ট করুন। প্রতিটি পোস্টের অর্ডার গোনা থাকে।', 'অল্প দিয়ে শুরু করুন, যেমন ৩ দিন, দিনে ৳৩০০।', 'মোট খরচকে অর্ডার দিয়ে ভাগ করুন। একটি পণ্যে যা লাভ, তার চেয়ে বেশি হলে থামুন, অন্য পোস্ট চেষ্টা করুন।'], 'পোস্টের কীভাবে বুস্ট করবেন পেজে হিসাব করার ক্যালকুলেটর আছে।'] },
  },
  {
    slug: 'whatsapp', group: 'marketing',
    en: { q: 'Send order news on WhatsApp', a: ['You need the Starter plan or higher, and a phone number for WhatsApp Business.', ['Open Settings, then Facebook and WhatsApp, and connect the number. Meta\'s own window opens.', 'Add a payment card in your Meta account. Meta bills you, not us.', 'Choose which messages buyers get. The page shows what each one costs.'], 'Without this, every shop can still show a WhatsApp button that opens a chat with you. It is free.'] },
    bn: { q: 'WhatsApp-এ অর্ডারের খবর পাঠানো', a: ['Starter বা তার বড় প্ল্যান আর WhatsApp Business-এর জন্য একটি নম্বর লাগবে।', ['সেটিংস থেকে ফেসবুক ও WhatsApp খুলে নম্বর যুক্ত করুন। Meta-র নিজের জানালা খুলবে।', 'Meta অ্যাকাউন্টে কার্ড যোগ করুন। বিল Meta করে, আমরা নই।', 'ক্রেতা কোন মেসেজ পাবেন, বেছে নিন। কোনটির কত খরচ, পেজেই দেখা যায়।'], 'এটি ছাড়াও সব দোকানে একটি WhatsApp বাটন রাখা যায়, যা চাপলে আপনার সাথে চ্যাট খোলে। এতে খরচ নেই।'] },
  },
  {
    slug: 'automatic-replies', group: 'marketing',
    en: { q: 'Let comments and Messenger be answered', a: ['This is part of the Pro plan.', ['Open Settings, then Facebook and WhatsApp, and go to Automatic replies.', 'Choose where questions under your posts are answered: under the comment, in Messenger, or both.', 'Switch on Messenger answers if the AI may answer there.', 'Turn off Facebook\'s own instant replies for the Page, or buyers get two answers.'], 'Answers under posts are free, and only for posts you published from here. A Messenger answer costs one credit. The AI knows your products, prices and shop details, not your orders.', 'Complaints and anything the AI isn\'t sure about wait for you in the Inbox. Write there yourself, and the AI stays quiet in that conversation for 12 hours.'] },
    bn: { q: 'কমেন্ট ও Messenger-এর উত্তর নিজে নিজে দেওয়া', a: ['এটি Pro প্ল্যানে আছে।', ['সেটিংস থেকে ফেসবুক ও WhatsApp খুলে নিজে নিজে উত্তর অংশে যান।', 'পোস্টের নিচের প্রশ্নের উত্তর কোথায় যাবে বেছে নিন: কমেন্টের নিচে, Messenger-এ, বা দুই জায়গায়।', 'এআই Messenger-এ উত্তর দেবে কি না বেছে নিন।', 'পেজে ফেসবুকের নিজের স্বয়ংক্রিয় উত্তর বন্ধ রাখুন, নইলে ক্রেতা দুটি উত্তর পাবেন।'], 'পোস্টের নিচের উত্তরে খরচ নেই, তবে শুধু এখান থেকে প্রকাশ করা পোস্টে কাজ করে। Messenger-এ প্রতিটি উত্তরে একটি ক্রেডিট লাগে। এআই আপনার পণ্য, দাম আর দোকানের তথ্য জানে, অর্ডার নয়।', 'অভিযোগ, আর এআই যেটিতে নিশ্চিত নয়, তা ইনবক্সে আপনার জন্য থাকে। সেখানে নিজে লিখলে ওই আলাপে এআই ১২ ঘণ্টা চুপ থাকে।'] },
  },
  {
    slug: 'content-calendar', group: 'marketing',
    en: { q: 'Plan a month of posts', a: ['This is part of the Pro plan. Each planned post costs 5 credits.', ['Open Posts, then Calendar.', 'Choose how many weeks, and how many posts a week.', 'Read each draft and change what you like.', 'Schedule them one by one, or all together on a Page.'], 'Nobody sees a draft until you schedule it. Posts go out at the hour your buyers order most.'] },
    bn: { q: 'এক মাসের পোস্ট সাজানো', a: ['এটি Pro প্ল্যানে আছে। প্রতিটি পোস্টে ৫ ক্রেডিট লাগে।', ['পোস্ট খুলে ক্যালেন্ডারে যান।', 'কত সপ্তাহ, আর সপ্তাহে কয়টি পোস্ট, বেছে নিন।', 'প্রতিটি খসড়া পড়ে পছন্দমতো বদলান।', 'একটি একটি করে, বা সব একসাথে পেজে সময় ঠিক করে দিন।'], 'সময় ঠিক করার আগে খসড়া কেউ দেখে না। আপনার ক্রেতারা যে সময়ে বেশি অর্ডার করেন, পোস্ট সেই সময়ে যায়।'] },
  },
  {
    slug: 'campaigns', group: 'marketing',
    en: { q: 'Bring buyers back with a WhatsApp offer', a: ['You need the Pro plan and your WhatsApp number connected.', ['Open Campaigns, then New campaign.', 'Choose the message and who gets it.', 'Look at the message, the number of buyers and what Meta will charge you.', 'Send it now, or choose a day.'], 'Only buyers who ticked the box for offers on your order form get it, at most once in 7 days. Every message says how to stop.', 'Afterwards you see how many arrived, were read, and led to an order.'] },
    bn: { q: 'WhatsApp অফারে পুরোনো ক্রেতা ফেরানো', a: ['Pro প্ল্যান লাগবে, আর WhatsApp নম্বর যুক্ত থাকতে হবে।', ['ক্যাম্পেইন খুলে নতুন ক্যাম্পেইন চাপুন।', 'মেসেজ আর কারা পাবেন বেছে নিন।', 'মেসেজটি, ক্রেতার সংখ্যা আর Meta কত টাকা নেবে দেখে নিন।', 'এখনই পাঠান, বা দিন ঠিক করুন।'], 'অর্ডার ফর্মে অফারের ঘরে যারা টিক দিয়েছেন, শুধু তারাই পান, ৭ দিনে সর্বোচ্চ একবার। কীভাবে বন্ধ করবেন, প্রতিটি মেসেজে লেখা থাকে।', 'পরে দেখা যায় কতটি পৌঁছেছে, কতজন পড়েছেন, আর কত অর্ডার এসেছে।'] },
  },
  {
    slug: 'pay', group: 'account',
    en: { q: 'Pay for your plan', a: [['Open Settings, then Plan and payments.', 'Choose a plan, by the month or the year.', 'Pay with bKash, Nagad, Rocket or a card on the page that opens.'], 'Nothing renews by itself. We send an SMS before the plan ends. If you pay late, all works for 7 more days, then the shop is paused until you pay. Nothing is deleted.', 'If money left your account but the plan did not start, wait 15 minutes. We ask the payment company again by ourselves. After that, write to us with the receipt number.'] },
    bn: { q: 'প্ল্যানের টাকা দেওয়া', a: [['সেটিংস থেকে প্ল্যান ও পেমেন্ট খুলুন।', 'মাস বা বছরের জন্য প্ল্যান বেছে নিন।', 'যে পেজ খুলবে, সেখানে বিকাশ, নগদ, রকেট বা কার্ডে টাকা দিন।'], 'কিছুই নিজে নিজে রিনিউ হয় না। প্ল্যান শেষ হওয়ার আগে এসএমএস পাবেন। দেরি হলে আরও ৭ দিন সব চলে, এরপর টাকা না দেওয়া পর্যন্ত দোকান থেমে থাকে। কিছুই মোছে না।', 'টাকা কেটেছে কিন্তু প্ল্যান চালু হয়নি? ১৫ মিনিট অপেক্ষা করুন, আমরা নিজেরাই পেমেন্ট কোম্পানিকে আবার জিজ্ঞেস করি। এরপরও না হলে রসিদ নম্বরসহ আমাদের জানান।'] },
  },
  {
    slug: 'staff', group: 'account',
    en: { q: 'Let someone help you', a: [['Open Settings, then Staff.', 'Type their mobile number and choose what they may do.', 'They sign in with their own number and code.'], 'Order staff see orders and customers. Managers can also change products, pages and posts. Only you, the owner, can pay, add staff or close the shop. Remove someone at any time and they lose access at once.'] },
    bn: { q: 'সাহায্যের জন্য কাউকে যোগ করা', a: [['সেটিংস থেকে স্টাফ খুলুন।', 'তার মোবাইল নম্বর লিখে কী কী করতে পারবেন বেছে নিন।', 'তিনি নিজের নম্বর ও কোড দিয়ে সাইন ইন করবেন।'], 'অর্ডার স্টাফ অর্ডার ও ক্রেতা দেখেন। ম্যানেজার পণ্য, পেজ আর পোস্টও বদলাতে পারেন। টাকা দেওয়া, স্টাফ যোগ করা আর দোকান বন্ধ করা শুধু মালিকের কাজ। কাউকে বাদ দিলে সাথে সাথে তার প্রবেশ বন্ধ হয়।'] },
  },
  {
    slug: 'your-data', group: 'account',
    en: { q: 'Download your data or close the shop', a: [['Open Settings and go to Download your data. You get products, orders and customers as files that open in Excel.', 'To close the shop, choose Close this shop at the bottom of Settings.'], 'A closed shop is deleted for good after 30 days, with its orders, customers and photos. Until then you can open it again from the same place. Posts already on Facebook stay on your Page.'] },
    bn: { q: 'তথ্য নামানো বা দোকান বন্ধ করা', a: [['সেটিংসে আপনার তথ্য নামিয়ে নিন অংশে যান। পণ্য, অর্ডার আর ক্রেতার তালিকা Excel-এ খোলে এমন ফাইলে পাবেন।', 'দোকান বন্ধ করতে সেটিংসের নিচে দোকান বন্ধ করুন চাপুন।'], 'বন্ধ করা দোকান ৩০ দিন পর অর্ডার, ক্রেতা ও ছবিসহ স্থায়ীভাবে মুছে যায়। তার আগে একই জায়গা থেকে আবার খোলা যায়। ফেসবুকে দেওয়া পোস্ট আপনার পেজে থেকে যায়।'] },
  },
];
