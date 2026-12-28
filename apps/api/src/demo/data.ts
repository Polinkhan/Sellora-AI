/** The made-up shop that `pnpm demo` builds. Names, phone numbers and reviews belong to nobody. */

export const SHOP = {
  name: 'Kolmi',
  subdomain: 'kolmi',
  about: 'Kolmi works with weavers and embroiderers in Tangail, Narayanganj and Jashore. We pay them directly, check every piece by hand and send it to your door.',
  address: 'House 14, Road 7, Dhanmondi, Dhaka',
  returnPolicy: 'Check the parcel in front of the rider. If anything is wrong, return it on the spot, or tell us within 3 days and we exchange it.',
  advanceText: 'Please send ৳200 by bKash to confirm. We take it off your bill.',
};

/** Numbers like these are never handed out, and `pnpm demo` only runs where nothing is really sent. */
export const OWNER = { phone: '01700000001', name: 'Farhana Akter' };
export const STAFF = [
  { phone: '01700000002', name: 'Tanvir Hasan', role: 'manager' as const },
  { phone: '01700000003', name: 'Mim Rahman', role: 'order_handler' as const },
];
export const INVITED = '01700000004';

export const CATEGORIES = ['Sarees', 'Shawls & dupattas', 'Clothing', 'Jewellery', 'Bags', 'Shoes', 'Home'];

export type DemoProduct = {
  key: string;
  name: string;
  category: string;
  /** Taka. */
  price: number;
  compare?: number;
  stock?: number;
  options?: [name: string, stock: number][];
  photos: string[];
  text: string;
  /** How often it is bought, next to the others. 0 = never yet. */
  weight: number;
  /** What one costs the shop, in taka. */
  cost?: number;
  status?: 'draft' | 'archived';
};

export const PRODUCTS: DemoProduct[] = [
  { key: 'shawl-red', name: 'Hand Embroidered Wool Shawl, Red Garden', category: 'Shawls & dupattas', price: 3450, cost: 2050, compare: 4200, stock: 14, weight: 17, photos: ['shawl-red-1', 'shawl-red-2', 'shawl-red-3'], text: 'Every flower is stitched by hand on soft black wool. Warm enough for a Dhaka winter night. 80 by 200 cm, with a finished border on both ends. Dry clean only.' },
  { key: 'jamdani', name: 'Dhakai Jamdani Saree', category: 'Sarees', price: 5850, cost: 3900, compare: 6500, options: [['Rose and ivory', 6], ['Olive', 4], ['Plum', 0]], weight: 11, photos: ['jamdani-1', 'jamdani-2'], text: 'Woven on a handloom in Narayanganj, where one saree takes about two weeks. Light cotton that falls softly. 12 hands long, with a blouse piece. Wash by hand in cold water.' },
  { key: 'tangail', name: 'Tangail Handloom Cotton Saree', category: 'Sarees', price: 1650, cost: 980, options: [['Red border', 18], ['Sky blue', 9], ['Orange', 3]], weight: 16, photos: ['tangail-1', 'tangail-2'], text: 'An everyday saree that stays cool all day. Pure cotton from Tangail with a woven flower border. 12 hands long, with a blouse piece. The colour does not run.' },
  { key: 'jhumka-pearl', name: 'Karanphul Jhumka with Pearls', category: 'Jewellery', price: 1280, cost: 610, stock: 22, weight: 13, photos: ['jhumka-pearl-1'], text: 'Blue enamel bells with rows of small pearls. Gold plated brass, light on the ear. 6 cm long. Comes in a gift box.' },
  { key: 'dupatta', name: 'Bandhani Cotton Dupatta', category: 'Shawls & dupattas', price: 790, cost: 420, options: [['Pink', 21], ['Blue', 16]], weight: 13, photos: ['dupatta-1', 'dupatta-2'], text: 'Tied and dyed by hand, so no two are the same. Soft cotton, 2.5 metres long. Wash separately the first time.' },
  { key: 'tote', name: 'Jute Tote Bag', category: 'Bags', price: 650, cost: 330, stock: 48, weight: 12, photos: ['tote-1'], text: 'Strong Bangladeshi jute with long handles. Carries a laptop, books or the shopping. 38 by 35 cm, with a cotton lining.' },
  { key: 'kantha', name: 'Nakshi Kantha Bedspread', category: 'Home', price: 4900, cost: 3200, compare: 5600, options: [['Festival', 3], ['Sun and fish', 2], ['Flower garden', 5]], weight: 5, photos: ['kantha-1', 'kantha-2', 'kantha-3'], text: 'Stitched by a group of women in Jashore over about six weeks. Soft old-style layers of cotton. Fits a double bed, 230 by 250 cm.' },
  { key: 'nagra', name: 'Embroidered Nagra Sandals', category: 'Shoes', price: 1450, cost: 820, options: [['37', 5], ['38', 8], ['39', 6], ['40', 2]], weight: 8, photos: ['nagra-1'], text: 'Hand embroidered band on a soft padded sole. Goes with a saree or a kurti. Take your usual size.' },
  { key: 'shawl-teal', name: 'Kashmiri Stitch Shawl, Teal', category: 'Shawls & dupattas', price: 3950, cost: 2380, stock: 4, weight: 7, photos: ['shawl-teal-1', 'shawl-teal-2'], text: 'Big bright flowers in thick wool thread on teal. Warm, soft and made to be noticed. 80 by 200 cm. Dry clean only.' },
  { key: 'jhumka-ruby', name: 'Ruby Drop Jhumka', category: 'Jewellery', price: 950, cost: 430, stock: 31, weight: 9, photos: ['jhumka-ruby-1', 'jhumka-ruby-2'], text: 'Gold plated bells with red glass drops and a flower on top. Light enough for a whole wedding day. 5 cm long.' },
  { key: 'kurti', name: 'Bandhani Print Kurti, Pink', category: 'Clothing', price: 1150, cost: 640, options: [['S', 7], ['M', 12], ['L', 9], ['XL', 3]], weight: 11, photos: ['kurti-1'], text: 'Bright pink cotton with a white tie-dye print. Straight cut, knee length. Machine wash cold.' },
  { key: 'panjabi', name: 'Embroidered Cotton Panjabi, Ivory', category: 'Clothing', price: 2150, cost: 1240, options: [['M', 6], ['L', 10], ['XL', 7], ['XXL', 0]], weight: 8, photos: ['panjabi-1'], text: 'Fine ivory cotton with hand embroidery on the chest. For Eid, weddings and Fridays. Regular fit.' },
  { key: 'silk', name: 'Katan Silk Saree, Olive Gold', category: 'Sarees', price: 8900, cost: 6100, compare: 9800, stock: 3, weight: 3, photos: ['silk-1'], text: 'Heavy katan silk with gold thread from end to end. For weddings and the days you will remember. 12 hands long, with a blouse piece. Dry clean only.' },
  { key: 'bangles', name: 'Glitter Bangles, Set of 24', category: 'Jewellery', price: 420, cost: 190, stock: 0, weight: 7, photos: ['bangles-1'], text: 'A full arm of sparkle for weddings and Boishakh. 24 bangles in one colour. Sizes 2.4 and 2.6.' },
  { key: 'sandal', name: 'Leather Kolhapuri Sandals', category: 'Shoes', price: 1850, cost: 1100, options: [['40', 6], ['41', 7], ['42', 9], ['43', 4]], weight: 6, photos: ['sandal-1', 'sandal-2'], text: 'Real leather, stitched by hand. Gets softer with every wear. For men and women.' },
  { key: 'pouch', name: 'Jute Travel Pouch', category: 'Bags', price: 380, stock: 60, weight: 0, status: 'draft', photos: ['pouch-1'], text: 'A small jute pouch with a zip, for chargers, make-up or travel papers. 24 by 16 cm.' },
];

/** District, how many of the buyers live there, and areas in it. */
export const PLACES: [string, number, string[]][] = [
  ['dhaka-city', 44, ['Dhanmondi', 'Mirpur 10', 'Uttara Sector 7', 'Mohammadpur', 'Banani', 'Bashundhara R/A', 'Khilgaon', 'Badda']],
  ['chattogram', 13, ['Agrabad', 'Nasirabad', 'Halishahar', 'GEC Circle']],
  ['gazipur', 7, ['Tongi', 'Joydebpur', 'Board Bazar']],
  ['narayanganj', 6, ['Chashara', 'Fatullah']],
  ['sylhet', 7, ['Zindabazar', 'Amberkhana', 'Uposhohor']],
  ['cumilla', 5, ['Kandirpar', 'Tomsom Bridge']],
  ['rajshahi', 5, ['Shaheb Bazar', 'Uposhohor']],
  ['khulna', 4, ['Sonadanga', 'Khalishpur']],
  ['bogura', 3, ['Satmatha', 'Jaleshwaritola']],
  ['mymensingh', 3, ['Ganginar Par', 'Charpara']],
  ['barishal', 2, ['Sadar Road', 'Notullabad']],
  ['rangpur', 2, ['Jahaj Company More', 'Dhap']],
  ['jashore', 2, ['Doratana', 'Newmarket']],
  ['coxs-bazar', 2, ['Kolatoli', 'Laldighir Par']],
];

export const FIRST = 'Nusrat Sadia Farzana Tasnim Mehjabin Rumana Sharmin Ishrat Afsana Jannatul Sumaiya Maliha Lamia Nabila Tania Shaila Raisa Anika Fahmida Sabrina Rakib Imran Sajid Arif Mahmud Nayeem Fahim Rashed Shakil Zahid Priya Moumita Dipa Sushmita Ayesha Samia Humaira Oishi Tahmina Nadia'.split(' ');
export const LAST = 'Ahmed Rahman Islam Hossain Akter Chowdhury Khan Sultana Begum Karim Haque Sarker Das Roy Alam Uddin Jahan Mahmud Siddique Talukder'.split(' ');

type DemoPost = { product: string; daysAgo: number; hour: number; design: 'photo' | 'offer' | 'points'; headline: string; points?: string[]; language: 'en' | 'bn'; text: string; idea?: string };

/** `{price}` and `{link}` are filled in. A negative daysAgo is in the future. */
export const PUBLISHED: DemoPost[] = [
  { product: 'shawl-red', daysAgo: 2, hour: 20, design: 'offer', headline: 'Red Garden wool shawl', language: 'en', text: 'The nights are getting cold.\n\nOur Red Garden shawl is stitched by hand on soft black wool, flower by flower.\n\nPrice: {price}\nCash on delivery all over Bangladesh.\n\nOrder here: {link}' },
  { product: 'tangail', daysAgo: 5, hour: 21, design: 'photo', headline: 'তাঁতের শাড়ি, প্রতিদিনের আরাম', language: 'bn', text: 'সারাদিন পরে থাকার মতো হালকা টাঙ্গাইল তাঁতের শাড়ি।\n\nখাঁটি সুতি, রং ওঠে না, সাথে ব্লাউজ পিস।\nদাম {price}\n\nপণ্য হাতে পেয়ে টাকা দিন।\nঅর্ডার করুন: {link}' },
  { product: 'jhumka-pearl', daysAgo: 8, hour: 20, design: 'points', headline: 'Karanphul Jhumka', points: ['Blue enamel and small pearls', 'Light on the ear', 'Comes in a gift box'], language: 'en', text: 'Wedding season needs the right jhumka.\n\nBlue enamel bells, rows of small pearls, and a gift box to go with them.\n\nPrice: {price}\nOrder here: {link}' },
  { product: 'dupatta', daysAgo: 12, hour: 19, design: 'photo', headline: 'বাঁধনি ওড়না, হাতে রং করা', language: 'bn', text: 'হাতে বাঁধা, হাতে রং করা। তাই একটার সাথে আরেকটা কখনো মেলে না।\n\nগোলাপি আর নীল, দুই রঙে।\nদাম {price}\n\nঅর্ডার করুন: {link}' },
  { product: 'jamdani', daysAgo: 16, hour: 21, design: 'offer', headline: 'Dhakai Jamdani, two weeks on the loom', language: 'en', text: 'One saree, one weaver, about two weeks.\n\nThis is real Dhakai Jamdani from Narayanganj.\n\nPrice: {price}\nWith a blouse piece. Pay when it reaches you.\n\nOrder here: {link}' },
  { product: 'panjabi', daysAgo: 21, hour: 20, design: 'photo', headline: 'Ivory panjabi for the wedding season', language: 'en', text: 'For the groom’s brother, the best friend and every Friday after.\n\nFine ivory cotton, embroidered by hand.\nPrice: {price}\n\nOrder here: {link}' },
  { product: 'kurti', daysAgo: 26, hour: 20, design: 'offer', headline: 'গোলাপি বাঁধনি কুর্তি', language: 'bn', text: 'ক্লাস, অফিস বা আড্ডা, এক কুর্তিতেই সব।\n\nদাম {price}\nসাইজ S থেকে XL\n\nঅর্ডার করুন: {link}' },
];
export const SCHEDULED: DemoPost[] = [
  { product: 'shawl-teal', daysAgo: -1, hour: 20, design: 'photo', headline: 'Teal, warm and hard to miss', language: 'en', idea: 'Cold week ahead: show the warmest piece', text: 'Big flowers in thick wool thread, on the deepest teal we have.\n\nPrice: {price}\nOnly a few left.\n\nOrder here: {link}' },
  { product: 'kantha', daysAgo: -3, hour: 21, design: 'points', headline: 'Six weeks of stitching', points: ['Made by women in Jashore', 'Soft layers of cotton', 'Fits a double bed'], language: 'en', idea: 'Story post: who makes our kantha', text: 'Six weeks. Four women. One kantha.\n\nOur bedspreads come from a small group in Jashore who learned the stitch from their mothers.\n\nPrice: {price}\nOrder here: {link}' },
  { product: 'silk', daysAgo: -5, hour: 20, design: 'offer', headline: 'নতুন বছর, নতুন কাতান', language: 'bn', idea: 'New Year: the piece for a special evening', text: 'নতুন বছরের প্রথম দাওয়াতে কী পরবেন?\n\nসোনালি সুতার কাতান সিল্ক শাড়ি, সাথে ব্লাউজ পিস।\nদাম {price}\n\nঅর্ডার করুন: {link}' },
];
/** On the calendar, not scheduled yet. */
export const PLANNED: DemoPost[] = [
  { product: 'jhumka-ruby', daysAgo: -7, hour: 20, design: 'photo', headline: 'Red drops for a wedding day', language: 'en', idea: 'Wedding season: small gift under ৳1,000', text: 'Light enough to wear from the morning ceremony to the last photo.\n\nPrice: {price}\nOrder here: {link}' },
  { product: 'nagra', daysAgo: -9, hour: 20, design: 'photo', headline: 'শাড়ির সাথে নাগরা', language: 'bn', idea: 'What to wear with our sarees', text: 'শাড়ি ঠিক, এবার জুতা?\n\nহাতে এমব্রয়ডারি করা নরম নাগরা, ৩৭ থেকে ৪০ সাইজ।\nদাম {price}\n\nঅর্ডার করুন: {link}' },
  { product: 'tote', daysAgo: -11, hour: 19, design: 'points', headline: 'One bag for everything', points: ['Strong Bangladeshi jute', 'Fits a laptop', 'Long handles'], language: 'en', idea: 'Back to university after the holidays', text: 'New semester, no plastic.\n\nA jute tote that carries the laptop, the books and lunch.\n\nPrice: {price}\nOrder here: {link}' },
];

export const COMMENTS: { name: string; text: string; status: 'answered' | 'waiting' | 'seen'; hoursAgo: number; post: number }[] = [
  { name: 'Sharmin Jahan', text: 'Price koto?', status: 'answered', hoursAgo: 1.5, post: 0 },
  { name: 'Raisa Karim', text: 'Is this available in blue? My sister wants the same one', status: 'waiting', hoursAgo: 2.4, post: 0 },
  { name: 'Maliha Chowdhury', text: 'ডেলিভারি চার্জ কত?', status: 'answered', hoursAgo: 9, post: 0 },
  { name: 'Tania Haque', text: 'So beautiful 😍', status: 'seen', hoursAgo: 20, post: 0 },
  { name: 'Nabila Islam', text: 'I ordered last week and got the wrong border. Can I exchange it?', status: 'waiting', hoursAgo: 5, post: 1 },
  { name: 'Sumaiya Akter', text: 'এটা কি স্টকে আছে?', status: 'answered', hoursAgo: 40, post: 1 },
  { name: 'Oishi Das', text: 'kivabe order korbo', status: 'answered', hoursAgo: 80, post: 2 },
];

/** [who wrote, text, minutes before the last message]. `bot` is an automatic answer. */
export type Line = ['buyer' | 'shop' | 'bot', string, number];
export const CHATS: { kind: 'whatsapp' | 'messenger'; name: string; hoursAgo: number; unread: number; needsPerson?: boolean; lines: Line[] }[] = [
  { kind: 'messenger', name: 'Ishrat Talukder', hoursAgo: 0.2, unread: 1, needsPerson: true, lines: [
    ['buyer', 'Hi, do you have the Red Garden shawl?', 9],
    ['bot', 'Yes, it is in stock. The Hand Embroidered Wool Shawl, Red Garden is ৳3,450, down from ৳4,200. Delivery is ৳70 in Dhaka city and you pay when it arrives.\n\nThis is an automatic answer. Write "person" to talk to someone.', 8],
    ['buyer', 'I need 12 of them for a wedding. Can you give a better price?', 1],
    ['bot', 'Someone from the shop will answer you here. Please wait a little.', 0],
  ] },
  { kind: 'whatsapp', name: 'Anika Siddique', hoursAgo: 0.6, unread: 2, lines: [
    ['buyer', 'আপু, জামদানিটা কি শুক্রবারের আগে পাব?', 3],
    ['buyer', 'আমি উত্তরায় থাকি', 0],
  ] },
  { kind: 'messenger', name: 'Fahim Mahmud', hoursAgo: 3, unread: 0, lines: [
    ['buyer', 'panjabi XL ache?', 4],
    ['bot', 'Yes, the Embroidered Cotton Panjabi, Ivory is in stock in XL. It is ৳2,150 and you pay when it arrives.\n\nThis is an automatic answer. Write "person" to talk to someone.', 3],
    ['buyer', 'ok I will order from the link, thanks', 0],
  ] },
  { kind: 'whatsapp', name: 'Rumana Begum', hoursAgo: 6, unread: 0, lines: [
    ['buyer', 'The kantha came today. It is even nicer than the photo ❤️', 12],
    ['shop', 'Thank you so much! The ladies in Jashore will be happy to hear it.', 4],
    ['buyer', 'I will order one more for my mother', 0],
  ] },
  { kind: 'whatsapp', name: 'Zahid Alam', hoursAgo: 21, unread: 0, lines: [
    ['buyer', 'Can I change the size from L to XL?', 25],
    ['shop', 'Of course, we have not packed it yet. I changed it to XL.', 6],
    ['buyer', 'Great, thanks', 0],
  ] },
];

const review = (name: string, text: string) => ({ name, text });
/** Said by buyers who received the piece. Stars, words, and sometimes the shop's answer. */
export const PRODUCT_REVIEWS: Record<string, [stars: number, text: string, reply?: string][]> = {
  'shawl-red': [[5, 'Even prettier than the photos. The black wool is thick and the flowers feel raised when you touch them.'], [5, 'Wore it to a wedding in Sylhet and three people asked where I got it.'], [4, 'Lovely work. A little longer than I expected, so check the size first.', 'Thank you! It is 200 cm long, so you can fold it once for shorter wear.'], [5, 'My mother has not taken it off since it came.']],
  jamdani: [[5, 'The motifs are even on both sides. You can tell it is a real handloom.'], [5, 'Very light. I wore it the whole day in the heat.'], [4, 'The colour is a bit softer than on my phone, but I like it more this way.']],
  tangail: [[5, 'My everyday saree now. Washed it twice and the red did not run.'], [4, 'Good cotton for the price.'], [5, 'Ordered one, then came back for the sky blue.']],
  'jhumka-pearl': [[5, 'So light that I forgot I had them on.'], [5, 'The gift box made it easy, I sent it straight to my sister.'], [3, 'Pretty, but one pearl came loose after a week.', 'We are sorry. We have sent you a new pair, please keep both.']],
  dupatta: [[5, 'The pink is really bright. Goes with all my white kurtis.'], [4, 'Colour ran a little in the first wash, like the note said.']],
  tote: [[5, 'Carries my laptop and lunch, and the handles still look new.'], [5, 'Bought four for the office.']],
  kantha: [[5, 'Six weeks of someone\'s work and you can see it. It is the first thing guests notice.']],
  nagra: [[4, 'Comfortable from the first day. Took my usual 38.'], [5, 'Much softer inside than they look.']],
  'jhumka-ruby': [[5, 'Danced in them all night, no pain.'], [4, 'The red is darker in real life. Still beautiful.']],
  kurti: [[5, 'Fits well and stays cool.'], [4, 'M was right for me. Nice stitching.']],
  panjabi: [[5, 'Bought it for my father for Friday prayers. He wants another.']],
};

export const REVIEWS = [
  review('Sadia R., Uttara', 'The embroidery is so fine that my aunt asked if it was antique. Came in two days.'),
  review('Mehjabin K., Chattogram', 'I opened the parcel, checked everything and then paid. No stress at all.'),
  review('Arif H., Sylhet', 'Bought it for my wife’s birthday. They even added a small card.'),
];
