import Link from "next/link";
import { CaseBoard } from "@/components/board/CaseBoard";
import { getRepository } from "@/server/repo";
import { getBoardView } from "@/server/services/cases";

const AGENTS = [
  {
    name: "Intake Agent",
    body: "Gemini vision reads the photo and description into structured attributes and writes alt text. Private details stay sealed.",
  },
  {
    name: "Detective Agent",
    body: "Autonomously identifies potential matches with Gemini function calling, scoring images, descriptions, timestamps and locations.",
  },
  {
    name: "Interrogator Agent",
    body: "Verifies ownership through relevant questions built from details only the true owner knows, then grades the answers.",
  },
  {
    name: "Recovery",
    body: "Notifies both sides, reveals contacts only after verification and suggests a safe, staffed public handover point.",
  },
];

export default async function HomePage() {
  const board = await getBoardView(await getRepository());
  return (
    <div className="space-y-14">
      <section aria-labelledby="hero-heading" className="max-w-3xl space-y-5">
        <p className="font-type text-amber">The Lost &amp; Found Detective</p>
        <h1 id="hero-heading" className="text-4xl font-bold leading-tight text-paper sm:text-5xl">
          Every lost item is a case. Our AI agents work it until it is returned.
        </h1>
        <p className="text-lg text-muted">
          Case File is an AI-powered Lost &amp; Found platform. It intelligently matches lost and
          found items using images, descriptions, timestamps and locations, verifies ownership
          through relevant questions, notifies users and facilitates item recovery through an
          agentic workflow.
        </p>
        <div className="flex flex-wrap gap-3">
          <Link
            href="/report?kind=lost"
            className="rounded-md bg-evidence px-5 py-3 font-semibold text-ink hover:bg-paper"
          >
            Report a lost item
          </Link>
          <Link
            href="/report?kind=found"
            className="rounded-md border border-line px-5 py-3 font-semibold hover:border-amber"
          >
            Report a found item
          </Link>
        </div>
      </section>

      <section aria-labelledby="agents-heading">
        <h2 id="agents-heading" className="mb-4 font-type text-2xl text-paper">
          How the detective works
        </h2>
        <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {AGENTS.map((a, i) => (
            <li key={a.name} className="rounded-lg border border-line bg-panel/80 p-4">
              <p className="text-sm text-amber">Step {i + 1}</p>
              <h3 className="font-semibold">{a.name}</h3>
              <p className="mt-1 text-sm text-muted">{a.body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section id="board" aria-labelledby="board-heading" className="scroll-mt-6">
        <h2 id="board-heading" className="mb-2 font-type text-2xl text-paper">
          Case board
        </h2>
        <p className="mb-6 text-muted">
          Try it: report a <strong>found</strong> Samsung phone at Gachibowli Stadium, or a{" "}
          <strong>lost</strong> silver watch at Secunderabad Railway Station, and watch the agent
          link the cases live.
        </p>
        <CaseBoard board={board} />
      </section>
    </div>
  );
}
