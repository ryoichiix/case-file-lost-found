// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, renderHook, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MatchPanel } from "@/components/case/MatchPanel";
import { rememberContacts } from "@/components/case/PrivateContacts";
import { VerifyForm } from "@/components/case/VerifyForm";
import { fillExample } from "@/components/report/demoExamples";
import { useFileReport } from "@/components/report/useFileReport";
import { AgentTrace } from "@/components/shared/AgentTrace";
import { participantKeys, rememberCaseKey } from "@/components/shared/participantKeys";
import type { PublicMatch, PublicReport } from "@/lib/types";
import type { CaseMatchView } from "@/server/services/cases";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));

const report: PublicReport = {
  id: "case-f-1",
  kind: "found",
  title: "Silver wristwatch",
  description: "Silver watch",
  placeId: "charminar",
  occurredAt: "2026-12-09T05:00:00.000Z",
  createdAt: "2026-12-09T05:00:00.000Z",
  imageUrl: null,
  attributes: {
    category: "watch",
    colours: ["silver"],
    brand: null,
    distinguishingMarks: [],
    condition: "good",
    summary: "Silver watch",
    altText: "A watch",
  },
  status: "verifying",
  timeline: [],
};

function view(over: Partial<PublicMatch> = {}): CaseMatchView {
  const match: PublicMatch = {
    id: "match-1",
    lostId: "case-l-1",
    foundId: "case-f-1",
    score: {
      total: 0.9,
      signals: { semantic: 1, attributes: 1, time: 1, location: 1 },
      reasons: [],
    },
    status: "verifying",
    questions: ["What is engraved on the back?"],
    attemptsUsed: 1,
    maxAttempts: 3,
    lastFeedback: null,
    handover: null,
    createdAt: "2026-12-09T05:00:00.000Z",
    ...over,
  };
  return { match, counterpart: report, demoHint: null };
}

const handover = {
  placeId: "charminar",
  placeName: "Charminar",
  spot: "Tourist police booth",
  window: "Thu 10:00 – 18:00 IST",
};

function respond(body: unknown, status = 200) {
  return vi.fn(() => Promise.resolve(new Response(JSON.stringify(body), { status })));
}

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  refresh.mockReset();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("MatchPanel states", () => {
  it("shows the questions and remaining attempts while verifying", () => {
    render(<MatchPanel view={view()} subjectKind="lost" />);
    expect(screen.getByLabelText("What is engraved on the back?")).toBeTruthy();
    expect(screen.getByText("2 attempts left.")).toBeTruthy();
  });

  it("hides contacts and the close button from visitors who are not participants", () => {
    render(
      <MatchPanel view={view({ status: "handover-arranged", handover })} subjectKind="lost" />,
    );
    expect(screen.getByText(/shared privately with the verified owner/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: /returned/ })).toBeNull();
  });

  it("shows contacts and the close button to the verified claimant in this browser", () => {
    rememberContacts("match-1", { owner: "Owner A", finder: "Desk B" });
    rememberCaseKey("case-f-1", "k".repeat(32));
    render(
      <MatchPanel view={view({ status: "handover-arranged", handover })} subjectKind="lost" />,
    );
    expect(screen.getByText("Desk B")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Confirm the item was returned" })).toBeTruthy();
  });

  it("explains a rejected claim", () => {
    const rejected = view({ status: "rejected", lastFeedback: "Verification failed." });
    render(<MatchPanel view={rejected} subjectKind="lost" />);
    expect(screen.getByText("Verification failed.")).toBeTruthy();
  });
});

describe("VerifyForm", () => {
  it("posts the answers, keeps the claim key and announces the result", async () => {
    const fetchMock = respond({
      match: { lastFeedback: "Ownership verified." },
      contacts: { owner: "Owner A", finder: "Desk B" },
      claimKey: "c".repeat(32),
    });
    vi.stubGlobal("fetch", fetchMock);
    render(<VerifyForm matchId="match-1" questions={["What is engraved?"]} attemptsLeft={3} />);
    fireEvent.change(screen.getByLabelText("What is engraved?"), {
      target: { value: "To S 2019" },
    });
    await act(async () => {
      fireEvent.submit(screen.getByRole("button", { name: "Submit answers" }));
      await Promise.resolve();
    });
    expect(await screen.findByText("Ownership verified.")).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledWith("/api/matches/match-1/answers", expect.anything());
    expect(participantKeys("match-1", "x", "y")).toBe("c".repeat(32));
    expect(refresh).toHaveBeenCalled();
  });
});

describe("AgentTrace", () => {
  it("renders candidate scores as percentages and labels each tool", () => {
    const output = JSON.stringify([{ candidateId: "case-f-1", total: 0.95 }]);
    render(
      <AgentTrace steps={[{ step: 1, tool: "search_candidates", input: "{}", output, at: "t" }]} />,
    );
    expect(screen.getByText("Step 1 · Searched candidates")).toBeTruthy();
    expect(screen.getByText("case-f-1: 95%")).toBeTruthy();
  });

  it("says so when the agent has not run yet", () => {
    render(<AgentTrace steps={[]} />);
    expect(screen.getByText("No agent steps yet.")).toBeTruthy();
  });
});

describe("demo example", () => {
  it("prefills the report form with the matching seeded case", () => {
    const form = document.createElement("form");
    form.innerHTML = '<input name="title"><textarea name="description"></textarea>';
    fillExample(form, "lost");
    expect((form.elements.namedItem("title") as HTMLInputElement).value).toContain("Titan");
  });
});

function ndjson(lines: unknown[]): Response {
  const text = lines.map((l) => JSON.stringify(l)).join("\n");
  return new Response(text);
}

describe("useFileReport", () => {
  it("follows the stream, stores the case key and finishes", async () => {
    const step = { step: 1, tool: "finish", input: "{}", output: "done", at: "t" };
    vi.stubGlobal(
      "fetch",
      vi.fn(() =>
        Promise.resolve(
          ndjson([
            { type: "saved", reportId: "case-l-9", intake: "gemini", accessKey: "a".repeat(32) },
            { type: "step", step },
            { type: "done", reportId: "case-l-9", summary: "Done.", planner: "gemini" },
          ]),
        ),
      ),
    );
    const { result } = renderHook(() => useFileReport());
    await act(() => result.current.submit(new FormData()));
    expect(result.current).toMatchObject({ phase: "done", caseId: "case-l-9" });
    expect(participantKeys("m", "case-l-9", "x")).toBe("a".repeat(32));
  });

  it("reports an early disconnect and server errors", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.resolve(ndjson([]))),
    );
    const { result } = renderHook(() => useFileReport());
    await act(() => result.current.submit(new FormData()));
    expect(result.current.status).toMatch(/ended early/);
    vi.stubGlobal("fetch", respond({ error: "title: Too small" }, 400));
    await act(() => result.current.submit(new FormData()));
    expect(result.current).toMatchObject({ phase: "error", status: "title: Too small" });
  });
});
