// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CaseBoard } from "@/components/board/CaseBoard";
import { NotificationList, SignalBars, StatusTimeline } from "@/components/case/CaseParts";
import { ReportForm } from "@/components/report/ReportForm";
import { VerifyForm } from "@/components/case/VerifyForm";
import { MemoryRepository } from "@/server/repo/memory";
import { seedRepository } from "@/server/demo/seed";
import { getBoardView } from "@/server/services/cases";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: () => {} }) }));

afterEach(cleanup);

async function violations(container: HTMLElement): Promise<string[]> {
  const result = await axe.run(container, {
    // Colour contrast needs real layout and CSS, which jsdom does not provide.
    rules: { "color-contrast": { enabled: false } },
  });
  return result.violations.map((v) => `${v.id}: ${v.help}`);
}

describe("accessibility (axe-core)", () => {
  it("case board has no violations", async () => {
    const repo = new MemoryRepository();
    await seedRepository(repo);
    const { container } = render(<CaseBoard board={await getBoardView(repo)} />);
    expect(await violations(container)).toEqual([]);
    for (const img of container.querySelectorAll("img")) {
      expect(img.getAttribute("alt")?.length).toBeGreaterThan(0);
    }
  });

  it("report form fields are all labelled", async () => {
    const { container } = render(<ReportForm kind="found" />);
    expect(await violations(container)).toEqual([]);
  });

  it("verification form and case parts have no violations", async () => {
    const { container } = render(
      <main>
        <VerifyForm matchId="m1" questions={["What is engraved on it?"]} attemptsLeft={3} />
        <SignalBars signals={{ semantic: 0.9, attributes: 0.8, time: 0.7, location: 1 }} />
        <StatusTimeline status="verifying" events={[]} />
        <NotificationList items={[]} />
      </main>,
    );
    expect(await violations(container)).toEqual([]);
  });
});
