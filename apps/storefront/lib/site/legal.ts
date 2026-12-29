import type { Language } from '@sellora/shared';

/** Drafts. A Bangladeshi lawyer must read both languages before launch. */
export const LEGAL_DATE = '2026-12-24';
type Doc = { intro: string; parts: [string, string[]][] };

export const TERMS: Record<Language, Doc> = {
  en: {
    intro: 'These are the rules for using Sellora AI. "You" is the person or business that opens a shop.',
    parts: [
      ['What we do', ['We give you tools to build a shop page, write posts, take orders and book couriers. You are the seller. We are not a party to a sale between you and a buyer, and we do not hold the money from it.']],
      ['Your account', ['You must be at least 18 years old and give a mobile number that is yours. Keep login codes to yourself. You are responsible for what your staff do in your shop.']],
      ['What you may not sell or do', ['Nothing illegal in Bangladesh. No weapons, drugs, tobacco, adult products, stolen goods, fake brands or unproven medicine. Meta forbids most of these on Facebook too.', 'Do not mislead buyers, copy other people\'s photos, send messages to people who have not agreed, or try to get into other shops.']],
      ['Buyers', ['Describe products truthfully, deliver what was ordered, and follow the return rules you publish. Use buyers\' details only for their orders, and for marketing only when they agreed to it.']],
      ['AI', ['AI writes suggestions. It can be wrong. Read texts and look at pictures before you publish them, because you are responsible for what your shop says. You may use the results in your business.']],
      ['Plans and payment', ['You pay in advance by the month or the year. Nothing renews by itself. After the end date everything works for 7 more days, then the shop is paused. We tell you at least 30 days before a price goes up.', 'If you paid by mistake or the service did not work, write to us within 7 days and we will look at a refund. Used AI credits are not refunded.']],
      ['Other companies', ['Facebook, WhatsApp, couriers and payment companies have their own rules and prices, and you agree to those with them. We cannot promise that their services always work or stay the same.']],
      ['Closing a shop', ['You can close your shop at any time. We may close a shop that breaks these rules or harms buyers. Unless the law or safety stops us, we tell you why and you can download your data.']],
      ['Our responsibility', ['We work to keep the service running and your data safe, but we cannot promise that it never fails. As far as the law allows, what we owe you for a loss is at most what you paid us in the last 3 months.']],
      ['Changes and law', ['We tell you before an important change to these terms. The law of Bangladesh applies.']],
    ],
  },
  bn: {
    intro: 'Sellora AI ব্যবহারের নিয়ম এগুলো। "আপনি" মানে যে ব্যক্তি বা ব্যবসা দোকান খোলেন।',
    parts: [
      ['আমরা কী করি', ['দোকানের পেজ বানানো, পোস্ট লেখা, অর্ডার নেওয়া ও কুরিয়ার বুক করার টুল দিই। বিক্রেতা আপনি। আপনার ও ক্রেতার বেচাকেনায় আমরা পক্ষ নই, সেই টাকাও আমরা রাখি না।']],
      ['আপনার অ্যাকাউন্ট', ['বয়স অন্তত ১৮ হতে হবে, মোবাইল নম্বরটি নিজের হতে হবে। লগইন কোড কাউকে দেবেন না। আপনার স্টাফ দোকানে যা করেন, তার দায়িত্ব আপনার।']],
      ['যা বিক্রি বা করা যাবে না', ['বাংলাদেশে বেআইনি কিছু নয়। অস্ত্র, মাদক, তামাক, প্রাপ্তবয়স্কদের পণ্য, চুরির মাল, নকল ব্র্যান্ড বা অপ্রমাণিত ওষুধ নয়। এর বেশিরভাগ ফেসবুকেও নিষেধ।', 'ক্রেতাকে ভুল বোঝাবেন না, অন্যের ছবি নেবেন না, সম্মতি ছাড়া কাউকে মেসেজ পাঠাবেন না, অন্যের দোকানে ঢোকার চেষ্টা করবেন না।']],
      ['ক্রেতা', ['পণ্যের সঠিক বর্ণনা দিন, যা অর্ডার হয়েছে তা-ই পাঠান, নিজের লেখা ফেরতের নিয়ম মানুন। ক্রেতার তথ্য শুধু তার অর্ডারের কাজে লাগাবেন, মার্কেটিংয়ে লাগাবেন কেবল সম্মতি থাকলে।']],
      ['এআই', ['এআই যা লেখে তা প্রস্তাব, ভুল হতে পারে। প্রকাশের আগে লেখা পড়ুন, ছবি দেখুন, কারণ দোকানে যা লেখা থাকে তার দায়িত্ব আপনার। ফলাফল আপনি ব্যবসায় ব্যবহার করতে পারেন।']],
      ['প্ল্যান ও টাকা', ['মাস বা বছরের টাকা আগে দিতে হয়। কিছুই নিজে নিজে রিনিউ হয় না। মেয়াদ শেষে আরও ৭ দিন সব চলে, এরপর দোকান থেমে যায়। দাম বাড়ার অন্তত ৩০ দিন আগে জানাব।', 'ভুলে টাকা দিলে বা সেবা কাজ না করলে ৭ দিনের মধ্যে লিখুন, আমরা ফেরতের বিষয়টি দেখব। খরচ হওয়া এআই ক্রেডিটের টাকা ফেরত হয় না।']],
      ['অন্য কোম্পানি', ['ফেসবুক, WhatsApp, কুরিয়ার ও পেমেন্ট কোম্পানির নিজস্ব নিয়ম ও দাম আছে, সেগুলো আপনি তাদের সাথে মেনে নেন। তাদের সেবা সব সময় চলবে বা একই থাকবে, এ কথা আমরা দিতে পারি না।']],
      ['দোকান বন্ধ করা', ['যেকোনো সময় দোকান বন্ধ করতে পারেন। নিয়ম ভাঙলে বা ক্রেতার ক্ষতি করলে আমরাও দোকান বন্ধ করতে পারি। আইন বা নিরাপত্তার বাধা না থাকলে কারণ জানাব, আপনি তথ্য নামাতে পারবেন।']],
      ['আমাদের দায়', ['সেবা চালু ও তথ্য নিরাপদ রাখতে আমরা কাজ করি, তবে কখনো সমস্যা হবে না, এমন কথা দিতে পারি না। আইন যতটা অনুমতি দেয়, কোনো ক্ষতির জন্য আমাদের দায় সর্বোচ্চ আপনার গত ৩ মাসে দেওয়া টাকার সমান।']],
      ['পরিবর্তন ও আইন', ['শর্তে বড় পরিবর্তনের আগে জানাব। বাংলাদেশের আইন প্রযোজ্য।']],
    ],
  },
};

export const PRIVACY: Record<Language, Doc> = {
  en: {
    intro: 'What we keep about sellers and buyers, why, and how to have it deleted.',
    parts: [
      ['Sellers', ['Your mobile number or email, name, shop details, products, photos, orders and payments to us. We use them to run your shop, bill you and help you. Card and mobile banking details go to SSLCommerz. We never see them.']],
      ['Buyers', ['Name, mobile number, address and what was ordered. This belongs to the shop you ordered from, and we keep it for that shop. Ask the shop first to see, correct or delete it. If they do not answer, write to us.', 'Some shops save a phone number while the form is being filled in, so they can call if the order was not finished. The form says so when it does. These numbers are deleted after 30 days.', 'You get offers on WhatsApp only if you ticked the box for them on the order form. Every offer says how to stop, and stopping works at once.']],
      ['Comments and messages', ['Some shops let us answer comments under their posts and messages to their Facebook Page. We then keep your name on Facebook and what you wrote, so the shop can read and answer it. Comments are deleted after 90 days, or as soon as you delete them on Facebook.', 'Some of these shops let a program answer in Messenger, and its first answer says so. To write an answer, Anthropic\'s AI gets the last messages of that conversation, without your name. Please don\'t send card numbers or passwords there.']],
      ['Counting visits', ['We count how often a shop and its products are opened and which site or post visitors came from. We store numbers per day, not who the visitor was.']],
      ['Checking for fake orders', ['We count how many parcels a phone number has accepted and refused across all shops. The number is stored in a scrambled form, without a name, address or product. Shops see only a risk level and a reason, never another shop\'s orders.', 'When you order or sign in, Cloudflare may check that a person fills in the form and not a program. It sees your internet address and technical details of your browser, not what you type.']],
      ['Who else gets data', ['Only what each one needs: the courier gets the delivery address, the SMS company the phone number and the code, Zoho the email address and the code when you sign in by email, WhatsApp and Facebook what you send through them, and Anthropic and our photo service the product details and photos you use with AI. We do not send buyers\' names, numbers or addresses from orders to any AI.', 'We do not sell data.']],
      ['Facebook and WhatsApp', ['When you connect a Page or number, we store the access Meta gives us in encrypted form and use it only for what you ask. Disconnect it in Settings, or remove Sellora AI in your Facebook settings, and we delete it.', 'If a shop uses the Facebook Pixel, Facebook learns about visits and orders in that shop.']],
      ['Cookies', ['One cookie keeps sellers signed in. A shop remembers the cart and which post brought you, on your own device. This website has no advertising cookies.']],
      ['How long', ['As long as the shop exists. A closed shop is deleted after 30 days. We keep payment records for as long as tax law asks. Copies made for safety are gone within another 30 days.']],
      ['Your choices', ['You can see and correct your details in Settings, download your shop\'s data, or close the shop. For anything else, write to us and we answer within 7 days.']],
    ],
  },
  bn: {
    intro: 'বিক্রেতা ও ক্রেতার কী তথ্য রাখি, কেন রাখি, আর কীভাবে মুছে ফেলা যায়।',
    parts: [
      ['বিক্রেতা', ['আপনার মোবাইল নম্বর বা ইমেইল, নাম, দোকানের তথ্য, পণ্য, ছবি, অর্ডার আর আমাদের দেওয়া টাকার হিসাব। দোকান চালানো, বিল আর সাহায্যের জন্য এগুলো লাগে। কার্ড ও মোবাইল ব্যাংকিংয়ের তথ্য SSLCommerz-এর কাছে যায়, আমরা দেখি না।']],
      ['ক্রেতা', ['নাম, মোবাইল নম্বর, ঠিকানা আর কী অর্ডার হয়েছে। এই তথ্য যে দোকানে অর্ডার করেছেন তার, আমরা তাদের হয়ে রাখি। দেখতে, ঠিক করতে বা মুছতে আগে দোকানকে বলুন। উত্তর না পেলে আমাদের লিখুন।', 'কিছু দোকান ফর্ম পূরণের সময়ই ফোন নম্বর রাখে, যাতে অর্ডার শেষ না হলে কল করতে পারে। তেমন হলে ফর্মেই লেখা থাকে। এই নম্বর ৩০ দিন পর মুছে যায়।', 'অর্ডার ফর্মে অফারের ঘরে টিক দিলে তবেই WhatsApp-এ অফার পাবেন। কীভাবে বন্ধ করবেন তা প্রতিটি অফারে লেখা থাকে, আর বন্ধ করলে সাথে সাথেই বন্ধ হয়।']],
      ['কমেন্ট ও মেসেজ', ['কিছু দোকানের হয়ে আমরা তাদের পোস্টের কমেন্ট ও ফেসবুক পেজের মেসেজের উত্তর দিই। তখন ফেসবুকে আপনার নাম আর আপনি যা লিখেছেন তা রাখি, যাতে দোকান পড়তে ও উত্তর দিতে পারে। কমেন্ট ৯০ দিন পর মুছে যায়, আর আপনি ফেসবুকে মুছে দিলে তখনই মুছে যায়।', 'কিছু দোকানে Messenger-এ একটি প্রোগ্রাম উত্তর দেয়, প্রথম উত্তরেই তা লেখা থাকে। উত্তর লেখার জন্য Anthropic-এর এআই সেই আলাপের শেষ কয়েকটি মেসেজ পায়, আপনার নাম ছাড়া। সেখানে কার্ড নম্বর বা পাসওয়ার্ড লিখবেন না।']],
      ['কতবার দেখা হলো', ['একটি দোকান ও তার পণ্য কতবার খোলা হয়েছে, আর কোন সাইট বা পোস্ট থেকে, আমরা তা গুনি। দিনের হিসাবে শুধু সংখ্যা রাখি, কে দেখেছেন তা নয়।']],
      ['ভুয়া অর্ডার যাচাই', ['একটি নম্বর সব দোকান মিলিয়ে কতটি পার্সেল নিয়েছে আর ফেরত দিয়েছে, আমরা গুনি। নম্বরটি সাংকেতিক আকারে থাকে, সাথে নাম, ঠিকানা বা পণ্য থাকে না। দোকান শুধু ঝুঁকির মাত্রা ও কারণ দেখে, অন্য দোকানের অর্ডার নয়।', 'অর্ডার বা সাইন ইন করার সময় ফর্মটি মানুষ পূরণ করছে, নাকি কোনো প্রোগ্রাম, Cloudflare তা যাচাই করতে পারে। তারা আপনার ইন্টারনেট ঠিকানা আর ব্রাউজারের কারিগরি তথ্য দেখে, আপনি কী লিখছেন তা নয়।']],
      ['আর কে তথ্য পায়', ['যার যতটুকু দরকার, ততটুকুই: কুরিয়ার পায় ঠিকানা, এসএমএস কোম্পানি পায় নম্বর ও কোড, ইমেইলে সাইন ইন করলে Zoho পায় ইমেইল ঠিকানা ও কোড, WhatsApp ও ফেসবুক পায় তাদের মাধ্যমে যা পাঠান, আর Anthropic ও আমাদের ছবির সেবা পায় এআই-তে ব্যবহার করা পণ্যের তথ্য ও ছবি। অর্ডারে দেওয়া ক্রেতার নাম, নম্বর বা ঠিকানা কোনো এআই-কে দিই না।', 'আমরা তথ্য বিক্রি করি না।']],
      ['ফেসবুক ও WhatsApp', ['পেজ বা নম্বর যুক্ত করলে Meta-র দেওয়া অনুমতি সাংকেতিক আকারে রাখি, শুধু আপনার বলা কাজে লাগাই। সেটিংস থেকে বিচ্ছিন্ন করলে, বা ফেসবুক সেটিংসে Sellora AI সরিয়ে দিলে তা মুছে ফেলি।', 'কোনো দোকান Facebook Pixel ব্যবহার করলে ফেসবুক সেই দোকানে আসা ও অর্ডারের কথা জানতে পারে।']],
      ['কুকি', ['একটি কুকি বিক্রেতাকে সাইন ইন রাখে। দোকান আপনার কার্ট আর কোন পোস্ট থেকে এসেছেন তা আপনার নিজের ফোনেই মনে রাখে। এই ওয়েবসাইটে বিজ্ঞাপনের কুকি নেই।']],
      ['কত দিন রাখি', ['দোকান যত দিন থাকে। বন্ধ দোকান ৩০ দিন পর মুছে যায়। টাকার হিসাব রাখি কর আইনে যত দিন লাগে। নিরাপত্তার জন্য রাখা কপি আরও ৩০ দিনের মধ্যে মুছে যায়।']],
      ['আপনার অধিকার', ['সেটিংস থেকে নিজের তথ্য দেখা ও ঠিক করা, দোকানের তথ্য নামানো বা দোকান বন্ধ করা যায়। অন্য কিছুর জন্য আমাদের লিখুন, ৭ দিনের মধ্যে উত্তর দেব।']],
    ],
  },
};
