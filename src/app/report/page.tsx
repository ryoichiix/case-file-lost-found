import type { Metadata } from "next";
import { ReportForm } from "@/components/report/ReportForm";

export const metadata: Metadata = { title: "File a report — Case File" };

export default async function ReportPage(props: { searchParams: Promise<{ kind?: string }> }) {
  const kind = (await props.searchParams).kind === "found" ? "found" : "lost";
  return (
    <div className="space-y-6">
      <div>
        <p className="font-type text-amber">New case</p>
        <h1 className="text-3xl font-bold text-paper">
          {kind === "lost" ? "Report a lost item" : "Report a found item"}
        </h1>
        <p className="mt-2 max-w-2xl text-muted">
          {kind === "lost"
            ? "Describe what you lost. The agents will search found reports immediately and keep the case open until a match turns up."
            : "Thank you for handing it in. Record one private detail only the owner would know; the agents use it to verify ownership before anyone sees your contact."}
        </p>
      </div>
      <ReportForm key={kind} kind={kind} />
    </div>
  );
}
