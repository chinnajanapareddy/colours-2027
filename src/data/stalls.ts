export interface Dish {
  name: string;
  price: number;
  veg: boolean;
  note?: string;
}

export interface Stall {
  id: string;
  number: number;
  name: string;
  line: string;
  hours: string;
  /** Pexels photo id. */
  photo: number;
  alt: string;
  tags: string[];
  menu: Dish[];
  /** A placement the fest team has sold. */
  promo?: { offer: string; until: string };
}

/** Sample line-up. Swap in confirmed vendors, menus and prices before launch. */
export const STALLS: Stall[] = [
  {
    id: "bajji",
    number: 1,
    name: "Bajji Bandi",
    line: "Everything that comes out of a deep kadai.",
    hours: "11 am to 10 pm",
    photo: 30570738,
    alt: "Trays piled with bajji and pakora at a street stall",
    tags: ["bajji", "fried", "snack", "spicy", "pakora", "punugulu", "bonda", "vada"],
    promo: { offer: "Two punugulu free with any chai, all three days", until: "Until 9 pm on Saturday" },
    menu: [
      { name: "Punugulu", price: 40, veg: true, note: "With allam chutney" },
      { name: "Cut mirchi bajji", price: 50, veg: true, note: "Split, stuffed with onion and lime" },
      { name: "Aratikaya bajji", price: 40, veg: true, note: "Raw banana" },
      { name: "Masala vada", price: 35, veg: true },
      { name: "Egg bonda", price: 45, veg: false },
    ],
  },
  {
    id: "pesarattu",
    number: 2,
    name: "Pesarattu Point",
    line: "Green-gram dosas off a hot stone.",
    hours: "8 am to 9 pm",
    photo: 12392915,
    alt: "Crisp dosa filled with potato masala, served with chutneys",
    tags: ["dosa", "breakfast", "tiffin", "idli", "pesarattu"],
    menu: [
      { name: "Pesarattu", price: 60, veg: true, note: "Ginger, green chilli, cumin" },
      { name: "MLA pesarattu", price: 80, veg: true, note: "Folded over hot upma" },
      { name: "Ghee karam dosa", price: 75, veg: true },
      { name: "Masala dosa", price: 70, veg: true },
      { name: "Idli with karam podi", price: 45, veg: true, note: "Plate of four" },
    ],
  },
  {
    id: "biryani",
    number: 3,
    name: "Dum & Handi",
    line: "Biryani, sealed and slow.",
    hours: "12 pm to 10 pm",
    photo: 4439740,
    alt: "Chicken biryani in a copper handi with a bowl of gravy",
    tags: ["biryani", "rice", "meal", "lunch", "dinner", "chicken", "spicy"],
    promo: { offer: "Lunch thali at ₹99 before 2 pm", until: "Thursday and Friday" },
    menu: [
      { name: "Chicken dum biryani", price: 150, veg: false },
      { name: "Gongura chicken biryani", price: 170, veg: false, note: "Sour, hot, very Andhra" },
      { name: "Mutton biryani", price: 230, veg: false },
      { name: "Egg biryani", price: 110, veg: false },
      { name: "Ulavacharu veg biryani", price: 130, veg: true, note: "Horse-gram gravy, cream on top" },
    ],
  },
  {
    id: "seafood",
    number: 4,
    name: "Kakinada Catch",
    line: "The port is 35 km away. This is closer.",
    hours: "12 pm to 9 pm",
    photo: 10810652,
    alt: "Seafood meal on a banana leaf with prawns, rice and curry",
    tags: ["fish", "prawn", "seafood", "meal", "lunch", "rice", "spicy"],
    menu: [
      { name: "Royyala vepudu", price: 160, veg: false, note: "Prawns, curry leaf, black pepper" },
      { name: "Chepala pulusu with rice", price: 150, veg: false, note: "Tamarind fish curry" },
      { name: "Nethallu fry", price: 110, veg: false, note: "Anchovies, eaten whole" },
      { name: "Banana-leaf seafood meal", price: 220, veg: false },
      { name: "Tomato pappu and rice", price: 80, veg: true, note: "For the friend who asked" },
    ],
  },
  {
    id: "chaat",
    number: 5,
    name: "Puri Puri",
    line: "Pani puri, refilled until you raise a hand.",
    hours: "11 am to 10 pm",
    photo: 11574756,
    alt: "Bowl of crisp pani puri seen from above, colour powder scattered around it",
    tags: ["chaat", "pani puri", "snack", "bhel", "spicy"],
    menu: [
      { name: "Pani puri", price: 30, veg: true, note: "Six pieces" },
      { name: "Dahi puri", price: 50, veg: true },
      { name: "Bhel puri", price: 40, veg: true },
      { name: "Papdi chaat", price: 50, veg: true },
      { name: "Cut-mirchi chaat", price: 55, veg: true },
    ],
  },
  {
    id: "momo",
    number: 6,
    name: "Steam Room",
    line: "Momos, with a red chutney that has a reputation.",
    hours: "12 pm to 10 pm",
    photo: 41076505,
    alt: "Steamed momos in a woven basket around a bowl of red chutney",
    tags: ["momo", "dumpling", "snack", "chicken", "paneer", "spicy"],
    menu: [
      { name: "Veg momos", price: 60, veg: true, note: "Eight pieces" },
      { name: "Paneer momos", price: 75, veg: true },
      { name: "Chicken momos", price: 80, veg: false },
      { name: "Kurkure momos", price: 90, veg: true, note: "Crumbed and fried" },
      { name: "Jhol momos", price: 100, veg: false, note: "In hot sesame broth" },
    ],
  },
  {
    id: "rolls",
    number: 7,
    name: "Roll Call",
    line: "Hot rolls for people who are running late.",
    hours: "11 am to 10 pm",
    photo: 29173104,
    alt: "Sliced kathi rolls with mint chutney and rings of onion",
    tags: ["roll", "wrap", "shawarma", "egg", "chicken", "paneer", "quick"],
    menu: [
      { name: "Egg roll", price: 60, veg: false },
      { name: "Paneer tikka roll", price: 90, veg: true },
      { name: "Aloo chatpata roll", price: 55, veg: true },
      { name: "Chicken kathi roll", price: 100, veg: false },
      { name: "Double chicken roll", price: 140, veg: false },
    ],
  },
  {
    id: "sweets",
    number: 8,
    name: "Kaja & Co.",
    line: "Kaja from Kakinada, pootharekulu from Atreyapuram.",
    hours: "10 am to 10 pm",
    photo: 39852579,
    alt: "Stack of syrupy jalebi topped with pistachio",
    tags: ["sweet", "dessert", "kaja", "jalebi", "mithai"],
    menu: [
      { name: "Kakinada kaja", price: 40, veg: true, note: "Four, still warm" },
      { name: "Pootharekulu", price: 60, veg: true, note: "Paper-thin rice sweets, two" },
      { name: "Ariselu", price: 30, veg: true, note: "Jaggery and sesame, made for Sankranti" },
      { name: "Bobbatlu with ghee", price: 40, veg: true },
      { name: "Hot jalebi", price: 50, veg: true },
    ],
  },
  {
    id: "kulfi",
    number: 9,
    name: "Matka Kulfi",
    line: "Cold clay pots and wooden spoons.",
    hours: "12 pm to 10 pm",
    photo: 12295184,
    alt: "Friends holding clay pots of saffron kulfi together",
    tags: ["kulfi", "ice cream", "dessert", "sweet", "cold"],
    promo: { offer: "Buy three matka kulfi, the fourth is ours", until: "Until the last show" },
    menu: [
      { name: "Malai kulfi", price: 40, veg: true },
      { name: "Mango kulfi", price: 50, veg: true },
      { name: "Pista kulfi", price: 50, veg: true },
      { name: "Paan kulfi", price: 55, veg: true, note: "Tastes like the end of a wedding" },
    ],
  },
  {
    id: "coffee",
    number: 10,
    name: "Brass Cup",
    line: "Filter coffee and chai, first whistle to last song.",
    hours: "7:30 am to 10 pm",
    photo: 16128085,
    alt: "Frothy filter coffee in brass tumblers",
    tags: ["coffee", "chai", "tea", "drink", "hot"],
    menu: [
      { name: "Filter coffee", price: 25, veg: true },
      { name: "Allam chai", price: 20, veg: true, note: "Ginger tea" },
      { name: "Cold coffee", price: 50, veg: true },
      { name: "Badam milk", price: 40, veg: true },
      { name: "Osmania biscuits", price: 20, veg: true, note: "Four, for dipping" },
    ],
  },
  {
    id: "juice",
    number: 11,
    name: "Cane & Lime",
    line: "Sugarcane, pressed while you watch.",
    hours: "10 am to 9 pm",
    photo: 28371340,
    alt: "Vendor feeding sugarcane through a hand-turned press",
    tags: ["juice", "drink", "cold", "sugarcane", "soda", "coconut"],
    menu: [
      { name: "Sugarcane juice", price: 30, veg: true },
      { name: "Sugarcane, ginger and lime", price: 35, veg: true },
      { name: "Nannari sherbet", price: 30, veg: true },
      { name: "Goli soda", price: 20, veg: true, note: "Pop the marble yourself" },
      { name: "Tender coconut", price: 50, veg: true },
    ],
  },
];

export const STALL = Object.fromEntries(STALLS.map((s) => [s.id, s])) as Record<string, Stall>;
export const DISH_COUNT = STALLS.reduce((n, s) => n + s.menu.length, 0);
