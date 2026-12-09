import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CaseFile } from "@/components/case/CaseFile";
import { idSchema } from "@/lib/validation";
import { getRepository } from "@/server/repo";
import { getCaseView } from "@/server/services/cases";

export const metadata: Metadata = { title: "Case file | The Lost & Found Detective" };

/** One case file. Unknown or malformed ids render the 404 page. */
export default async function CasePage(props: { params: Promise<{ id: string }> }) {
  const id = idSchema.safeParse((await props.params).id);
  if (!id.success) notFound();
  const view = await getCaseView(await getRepository(), id.data);
  if (!view) notFound();
  return <CaseFile view={view} />;
}
