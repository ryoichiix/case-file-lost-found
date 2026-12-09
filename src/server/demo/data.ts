import type { CaseStatus, ItemCategory, MatchStatus, ReportKind } from "@/lib/types";

/** One fictional demo report. Contacts are labelled "(demo)" and reach nobody. */
export interface SeedItem {
  id: string;
  kind: ReportKind;
  title: string;
  description: string;
  placeId: string;
  hoursAgo: number;
  image: string;
  category: ItemCategory;
  colours: string[];
  brand: string | null;
  marks: string[];
  hidden: string;
  contact: string;
  status: CaseStatus;
}

export const SEED_REPORTS: readonly SeedItem[] = [
  {
    id: "case-l-wallet",
    kind: "lost",
    title: "Black leather wallet",
    description:
      "Lost my black leather bifold wallet on the evening metro, probably near the platform benches.",
    placeId: "hitec-metro",
    hoursAgo: 30,
    image: "wallet",
    category: "wallet",
    colours: ["black"],
    brand: null,
    marks: ["stitched edges"],
    hidden: "",
    contact: "aarav (demo) · +91 90000 00001",
    status: "verifying",
  },
  {
    id: "case-f-wallet",
    kind: "found",
    title: "Wallet left on metro bench",
    description: "Found a black bifold wallet on a bench at the HITEC City metro platform.",
    placeId: "hitec-metro",
    hoursAgo: 26,
    image: "wallet",
    category: "wallet",
    colours: ["black"],
    brand: null,
    marks: ["stitched edges", "worn corners"],
    hidden: "Holds a Hyderabad Metro smart card and a folded photo of a golden retriever.",
    contact: "Station volunteer desk (demo)",
    status: "verifying",
  },
  {
    id: "case-l-backpack",
    kind: "lost",
    title: "Navy blue backpack",
    description: "Navy backpack with a laptop sleeve, left at the Inorbit food court on Saturday.",
    placeId: "inorbit-mall",
    hoursAgo: 70,
    image: "backpack",
    category: "bag",
    colours: ["navy", "blue"],
    brand: "Wildcraft",
    marks: ["reflective strip"],
    hidden: "",
    contact: "meera (demo) · meera@example.com",
    status: "handover-arranged",
  },
  {
    id: "case-f-backpack",
    kind: "found",
    title: "Blue backpack at food court",
    description: "A navy blue Wildcraft backpack was left under a table in the food court.",
    placeId: "inorbit-mall",
    hoursAgo: 66,
    image: "backpack",
    category: "bag",
    colours: ["blue", "navy"],
    brand: "Wildcraft",
    marks: ["reflective strip"],
    hidden: "Name tag reading Meera inside the front pocket and a broken left zip puller.",
    contact: "Inorbit security (demo)",
    status: "handover-arranged",
  },
  {
    id: "case-l-earbuds",
    kind: "lost",
    title: "White earbuds case",
    description: "Dropped my white wireless earbuds case while jogging around Durgam Cheruvu.",
    placeId: "durgam-lake",
    hoursAgo: 120,
    image: "earbuds",
    category: "headphones",
    colours: ["white"],
    brand: "Apple",
    marks: ["scratch on lid"],
    hidden: "",
    contact: "kabir (demo) · kabir@example.com",
    status: "returned",
  },
  {
    id: "case-f-earbuds",
    kind: "found",
    title: "Earbuds case near jogging track",
    description: "White Apple earbuds case found on the jogging track by the lake.",
    placeId: "durgam-lake",
    hoursAgo: 116,
    image: "earbuds",
    category: "headphones",
    colours: ["white"],
    brand: "Apple",
    marks: ["scratch on lid"],
    hidden: "A small blue star sticker on the underside of the case.",
    contact: "Park staff (demo)",
    status: "returned",
  },
  {
    id: "case-l-phone",
    kind: "lost",
    title: "Samsung phone, green cover",
    description:
      "Samsung Galaxy phone in a green silicone cover, lost in the stands during an evening match.",
    placeId: "gachibowli-stadium",
    hoursAgo: 20,
    image: "phone",
    category: "phone",
    colours: ["green", "black"],
    brand: "Samsung",
    marks: ["cracked corner"],
    hidden: "",
    contact: "riya (demo) · +91 90000 00004",
    status: "reported",
  },
  {
    id: "case-f-umbrella",
    kind: "found",
    title: "Red umbrella",
    description: "Red folding umbrella left at the library entrance stand.",
    placeId: "kondapur-library",
    hoursAgo: 40,
    image: "umbrella",
    category: "umbrella",
    colours: ["red"],
    brand: null,
    marks: ["wooden handle"],
    hidden: "Initials R.K. carved into the wooden handle.",
    contact: "Library front desk (demo)",
    status: "reported",
  },
  {
    id: "case-f-watch",
    kind: "found",
    title: "Silver wristwatch",
    description:
      "Silver analogue wristwatch with a metal strap, found near the platform 1 waiting area.",
    placeId: "secunderabad-station",
    hoursAgo: 10,
    image: "watch",
    category: "watch",
    colours: ["silver"],
    brand: "Titan",
    marks: ["metal strap"],
    hidden: "Engraving on the back reads To S 2019.",
    contact: "RPF help desk (demo)",
    status: "reported",
  },
  {
    id: "case-f-keys",
    kind: "found",
    title: "Keys with brass keychain",
    description: "Bunch of three keys on a brass keychain, found by the monument steps.",
    placeId: "charminar",
    hoursAgo: 8,
    image: "keys",
    category: "keys",
    colours: ["brass", "silver"],
    brand: null,
    marks: ["brass keychain"],
    hidden: "One key is a Godrej key with a blue rubber cap.",
    contact: "Tourist police booth (demo)",
    status: "reported",
  },
];

/** A seeded match between two demo reports, at a given stage of the recovery workflow. */
export interface SeedPair {
  matchId: string;
  lostId: string;
  foundId: string;
  status: MatchStatus;
  questions: string[];
}

export const SEED_PAIRS: readonly SeedPair[] = [
  {
    matchId: "match-wallet",
    lostId: "case-l-wallet",
    foundId: "case-f-wallet",
    status: "verifying",
    questions: [
      "What cards or documents were inside the wallet?",
      "Was there anything personal tucked inside, such as a photo or note?",
    ],
  },
  {
    matchId: "match-backpack",
    lostId: "case-l-backpack",
    foundId: "case-f-backpack",
    status: "handover-arranged",
    questions: [
      "Is there any name or label inside the bag? Where?",
      "Is anything on the bag broken or repaired?",
    ],
  },
  {
    matchId: "match-earbuds",
    lostId: "case-l-earbuds",
    foundId: "case-f-earbuds",
    status: "returned",
    questions: ["Is there any sticker or mark on the case? Describe it."],
  },
];

/** Demo-only hints shown on seeded cases so a visitor can complete verification. */
export const DEMO_HINTS: Readonly<Record<string, string>> = {
  "match-wallet":
    "Demo hint: the owner would say it held a metro smart card and a photo of a golden retriever.",
};
