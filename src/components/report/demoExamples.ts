import type { ReportKind } from "@/lib/types";

/** Demo examples that match a seeded open case, so a visitor sees a live match. */
const EXAMPLES: Record<
  ReportKind,
  { title: string; description: string; placeId: string; hidden: string }
> = {
  lost: {
    title: "Silver Titan wristwatch",
    description:
      "Silver analogue Titan watch with a metal strap, lost near platform 1 while waiting for a train.",
    placeId: "secunderabad-station",
    hidden: "",
  },
  found: {
    title: "Samsung phone in green cover",
    description:
      "Black Samsung Galaxy phone in a green silicone cover, found under a seat in the stands.",
    placeId: "gachibowli-stadium",
    hidden: "Lock screen shows a photo of a beach at sunset and the cover has a cracked corner.",
  },
};

/** Prefill the form with the demo example for this kind of report. */
export function fillExample(form: HTMLFormElement, kind: ReportKind): void {
  const example = EXAMPLES[kind];
  const set = (name: string, value: string) => {
    const field = form.elements.namedItem(name);
    if (
      field instanceof HTMLInputElement ||
      field instanceof HTMLTextAreaElement ||
      field instanceof HTMLSelectElement
    ) {
      field.value = value;
    }
  };
  set("title", example.title);
  set("description", example.description);
  set("placeId", example.placeId);
  set("contact", "demo visitor · demo@example.com");
  set("hiddenDetails", example.hidden);
}
