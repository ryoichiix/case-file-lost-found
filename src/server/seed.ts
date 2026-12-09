import { STATUS_LABEL, suggestHandover } from "@/lib/recovery";
import { scoreMatch } from "@/lib/matching/score";
import type {
  AgentRun,
  CaseStatus,
  ItemCategory,
  Match,
  MatchStatus,
  Notification,
  Report,
} from "@/lib/types";
import type { Repository } from "./repo/types";

interface SeedItem {
  id: string;
  kind: "lost" | "found";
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

const SEED: readonly SeedItem[] = [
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

const hoursAgo = (now: number, h: number) => new Date(now - h * 3_600_000).toISOString();

function toReport(s: SeedItem, now: number): Report {
  const occurredAt = hoursAgo(now, s.hoursAgo);
  const createdAt = hoursAgo(now, s.hoursAgo - 1);
  return {
    id: s.id,
    kind: s.kind,
    title: s.title,
    description: s.description,
    placeId: s.placeId,
    occurredAt,
    createdAt,
    imageUrl: `/seed/${s.image}.svg`,
    attributes: {
      category: s.category,
      colours: s.colours,
      brand: s.brand,
      distinguishingMarks: s.marks,
      condition: "good",
      summary: s.description,
      altText: `Illustration: ${s.title.toLowerCase()} (${s.colours.join(" and ")})`,
    },
    hiddenDetails: s.hidden,
    contact: s.contact,
    status: s.status,
    timeline: buildTimeline(s.status, createdAt),
    embedding: null,
    accessKeyHash: null,
  };
}

function buildTimeline(status: CaseStatus, start: string) {
  const order: CaseStatus[] = [
    "reported",
    "candidate-found",
    "verifying",
    "verified",
    "handover-arranged",
    "returned",
  ];
  const t0 = Date.parse(start);
  return order.slice(0, order.indexOf(status) + 1).map((s, i) => ({
    at: new Date(t0 + i * 1_800_000).toISOString(),
    status: s,
    note: STATUS_LABEL[s],
  }));
}

const PAIRS: ReadonlyArray<[string, string, string, MatchStatus]> = [
  ["match-wallet", "case-l-wallet", "case-f-wallet", "verifying"],
  ["match-backpack", "case-l-backpack", "case-f-backpack", "handover-arranged"],
  ["match-earbuds", "case-l-earbuds", "case-f-earbuds", "returned"],
];

const SEED_QUESTIONS: Record<string, string[]> = {
  "match-wallet": [
    "What cards or documents were inside the wallet?",
    "Was there anything personal tucked inside, such as a photo or note?",
  ],
  "match-backpack": [
    "Is there any name or label inside the bag? Where?",
    "Is anything on the bag broken or repaired?",
  ],
  "match-earbuds": ["Is there any sticker or mark on the case? Describe it."],
};

function buildMatch(
  pair: (typeof PAIRS)[number],
  reports: Map<string, Report>,
  now: number,
): Match {
  const [id, lostId, foundId, status] = pair;
  const lost = reports.get(lostId) as Report;
  const found = reports.get(foundId) as Report;
  const verified = status !== "verifying";
  return {
    id,
    lostId,
    foundId,
    score: scoreMatch(lost, found),
    status,
    questions: SEED_QUESTIONS[id],
    attemptsUsed: verified ? 1 : 0,
    maxAttempts: 3,
    lastFeedback: verified ? "Ownership verified." : null,
    handover: verified ? suggestHandover(found, new Date(now)) : null,
    createdAt: found.createdAt,
    claimKeyHash: null,
  };
}

function buildRun(match: Match, now: number): AgentRun {
  const at = new Date(now).toISOString();
  return {
    id: `run-${match.id}`,
    reportId: match.foundId,
    planner: "demo",
    createdAt: at,
    summary: `Matched ${match.foundId} to ${match.lostId} at ${Math.round(match.score.total * 100)}% and opened ownership verification.`,
    steps: [
      {
        step: 1,
        tool: "search_candidates",
        input: "{}",
        output: `Top candidate ${match.lostId} scored ${match.score.total}.`,
        at,
      },
      {
        step: 2,
        tool: "open_verification",
        input: JSON.stringify({ candidateId: match.lostId }),
        output: `Opened ${match.id} with ${match.questions.length} questions; owner and finder notified.`,
        at,
      },
      {
        step: 3,
        tool: "finish",
        input: "{}",
        output: "Owner and finder notified; awaiting ownership answers.",
        at,
      },
    ],
  };
}

/** Load demo cases so a first-time visitor sees every stage of the recovery workflow. */
export async function seedRepository(repo: Repository, now: number = Date.now()): Promise<void> {
  const reports = new Map(SEED.map((s) => [s.id, toReport(s, now)]));
  for (const r of reports.values()) await repo.saveReport(r);
  for (const pair of PAIRS) {
    const match = buildMatch(pair, reports, now);
    await repo.saveMatch(match);
    await repo.saveRun(buildRun(match, now));
    const note: Notification = {
      id: `note-${match.id}`,
      reportId: match.lostId,
      message: `A found item matches your report (${Math.round(match.score.total * 100)}% confidence). Answer the ownership questions to unlock the handover.`,
      createdAt: new Date(now).toISOString(),
      read: false,
    };
    await repo.addNotification(note);
  }
}

/** Demo-only hints shown on seeded cases so a visitor can complete verification. */
export const DEMO_HINTS: Record<string, string> = {
  "match-wallet":
    "Demo hint: the owner would say it held a metro smart card and a photo of a golden retriever.",
};

const DEMO_MAX_AGE_MS = 2 * 86_400_000;
const SEED_IDS: ReadonlySet<string> = new Set(SEED.map((s) => s.id));
const SEED_MATCH_IDS: ReadonlySet<string> = new Set(PAIRS.map((p) => p[0]));

/** A visitor walking through a demo case is never interrupted: reset only after a quiet period. */
const DEMO_IDLE_MS = 30 * 60_000;

/** Seed cases a visitor can walk through, and the status each starts in. */
const DEMO_START: ReadonlyArray<[string, CaseStatus]> = [
  ["case-l-wallet", "verifying"],
  ["case-f-watch", "reported"],
  ["case-l-phone", "reported"],
];

function lastActivity(report: Report): number {
  const last = report.timeline.at(-1)?.at ?? report.createdAt;
  return Date.parse(last);
}

/**
 * Seeded demo cases must stay usable for every visitor. They need restoring when
 * missing, when a visitor finished walking through one and left it idle for 30 minutes,
 * or when the seed data is more than two days old and idle.
 */
export async function demoNeedsReset(repo: Repository, now: number = Date.now()): Promise<boolean> {
  const reports = await Promise.all(DEMO_START.map(([id]) => repo.getReport(id)));
  if (reports.some((r) => r === null)) return true;
  const demo = reports as Report[];
  const idle = demo.every((r) => now - lastActivity(r) > DEMO_IDLE_MS);
  if (!idle) return false;
  const used = demo.some((r, i) => r.status !== DEMO_START[i][1]);
  return used || now - Date.parse(demo[0].createdAt) > DEMO_MAX_AGE_MS;
}

/** Restore the demo: drop visitor links to seed cases, then write the seed data again. */
export async function restoreDemo(repo: Repository, now: number = Date.now()): Promise<void> {
  const matches = await repo.listMatches();
  const stale = matches.filter(
    (m) => !SEED_MATCH_IDS.has(m.id) && (SEED_IDS.has(m.lostId) || SEED_IDS.has(m.foundId)),
  );
  for (const m of stale) await repo.deleteMatch(m.id);
  for (const id of SEED_IDS) {
    for (const n of await repo.notificationsForReport(id)) {
      if (!n.id.startsWith("note-match-")) await repo.deleteNotification(n.id);
    }
  }
  await seedRepository(repo, now);
}
