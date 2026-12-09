// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, renderHook, screen } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CaseFile } from "@/components/case/CaseFile";
import { ConfirmReturn } from "@/components/case/ConfirmReturn";
import { MatchPanel } from "@/components/case/MatchPanel";
import { VerifyForm } from "@/components/case/VerifyForm";
import { fillExample } from "@/components/report/demoExamples";
import { useFileReport } from "@/components/report/useFileReport";
import { AgentTrace } from "@/components/shared/AgentTrace";
import {
  participantKeys,
  rememberCaseKey,
  rememberContacts,
} from "@/components/shared/participantKeys";
import type { CaseMatchView, PublicMatch } from "@/lib/types";
import { makeMatch, makePublicReport } from "../support/factories";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));

const report = makePublicReport({ id: "case-f-1", kind: "found", status: "verifying" });

function view(over: Partial<PublicMatch> = {}): CaseMatchView {
  return { match: makeMatch(over), counterpart: report, demoHint: null };
}

const handover = {
  placeId: "charminar",
  placeName: "Charminar",
  spot: "Tourist police booth",
  window: "Thu 10:00 – 18:00 IST",
};

function respond(body: unknown, status = 200) {
  return vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(() =>
    Promise.resolve(new Response(JSON.stringify(body), { status })),
  );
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
    // The browser generated and stored its own claim key before sending it.
    const stored = participantKeys("match-1", "x", "y");
    expect(stored).toMatch(/^[A-Za-z0-9_-]{32}$/);
    const init = fetchMock.mock.calls[0]?.[1];
    const sent: unknown = JSON.parse(typeof init?.body === "string" ? init.body : "{}");
    expect(sent).toMatchObject({ claimKey: stored });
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

  it("shows any other output verbatim, including malformed candidate lists", () => {
    const steps = [
      {
        step: 1,
        tool: "finish",
        input: '{"summary":"x"}',
        output: "Investigation closed.",
        at: "t",
      },
      { step: 2, tool: "search_candidates", input: "{}", output: '[{"candidateId":1}]', at: "t" },
    ];
    render(<AgentTrace steps={steps} />);
    expect(screen.getByText("Investigation closed.")).toBeTruthy();
    expect(screen.getByText('[{"candidateId":1}]')).toBeTruthy();
    expect(screen.getByText('Input: {"summary":"x"}')).toBeTruthy();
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

describe("CaseFile", () => {
  const caseView = {
    report: makePublicReport({ id: "case-l-1", status: "verifying" }),
    matches: [view()],
    runs: [
      {
        id: "run-1",
        reportId: "case-l-1",
        planner: "gemini" as const,
        steps: [{ step: 1, tool: "finish", input: "{}", output: "Investigation closed.", at: "t" }],
        summary: "Opened one verification.",
        createdAt: "2026-12-09T05:00:00.000Z",
      },
    ],
    notifications: [
      {
        id: "n1",
        reportId: "case-l-1",
        message: "Possible match found.",
        createdAt: "t",
        read: false,
      },
    ],
  };

  it("renders every section of a case and passes axe", async () => {
    const { container } = render(<CaseFile view={caseView} />);
    for (const name of [
      "Evidence: potential matches",
      "Agent trace",
      "Recovery timeline",
      "Notifications",
    ]) {
      expect(screen.getByRole("heading", { name })).toBeTruthy();
    }
    expect(screen.getByText(/Gemini function calling/)).toBeTruthy();
    const result = await axe.run(container, { rules: { "color-contrast": { enabled: false } } });
    expect(result.violations.map((v) => v.id)).toEqual([]);
  });

  it("explains an open case with no match yet", () => {
    render(<CaseFile view={{ ...caseView, matches: [], runs: [] }} />);
    expect(screen.getByText(/No confident match yet/)).toBeTruthy();
    expect(screen.getByText(/linked by another case/)).toBeTruthy();
  });
});

describe("ConfirmReturn", () => {
  function renderWithKey() {
    rememberCaseKey("case-f-1", "k".repeat(32));
    render(<ConfirmReturn matchId="match-1" lostId="case-l-1" foundId="case-f-1" />);
    return screen.getByRole("button", { name: "Confirm the item was returned" });
  }

  it("sends this browser's participant key and announces success", async () => {
    const fetchMock = respond({ status: "returned" });
    vi.stubGlobal("fetch", fetchMock);
    fireEvent.click(renderWithKey());
    expect(await screen.findByText(/Case closed/)).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/matches/match-1/return",
      expect.objectContaining({ body: JSON.stringify({ keys: ["k".repeat(32)] }) }),
    );
  });

  it("shows the server's refusal", async () => {
    vi.stubGlobal("fetch", respond({ error: "Only participants can confirm." }, 403));
    fireEvent.click(renderWithKey());
    expect(await screen.findByText("Only participants can confirm.")).toBeTruthy();
  });
});
