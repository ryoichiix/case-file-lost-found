"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { PLACES } from "@/lib/places";
import type { ReportKind } from "@/lib/types";
import { AgentTrace } from "./AgentTrace";
import { useFileReport } from "./useFileReport";

const input =
  "mt-1 w-full rounded-md border border-line bg-ink px-3 py-2 text-text placeholder:text-muted/70";

function Field(props: { id: string; label: string; hint?: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={props.id} className="block font-medium">
        {props.label}
      </label>
      {props.hint ? (
        <p id={`${props.id}-hint`} className="text-sm text-muted">
          {props.hint}
        </p>
      ) : null}
      {props.children}
    </div>
  );
}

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

function localNow(): string {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset() - 60);
  return d.toISOString().slice(0, 16);
}

function PhotoPreview({ url, scanning }: { url: string | null; scanning: boolean }) {
  if (!url) return null;
  return (
    <div className={`mt-2 w-40 rounded-md ${scanning ? "scan" : ""}`}>
      {/* A local blob preview of the user's own photo; next/image cannot optimise blob URLs. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={url} alt="Preview of the photo you selected" className="rounded-md" />
    </div>
  );
}

function ItemFields({ kind }: { kind: ReportKind }) {
  return (
    <>
      <Field id="title" label="What is the item?">
        <input
          id="title"
          name="title"
          required
          minLength={3}
          maxLength={80}
          className={input}
          placeholder="e.g. Black leather wallet"
        />
      </Field>
      <Field
        id="description"
        label="Description"
        hint="Colour, brand, condition and anything visible."
      >
        <textarea
          id="description"
          name="description"
          required
          minLength={10}
          maxLength={600}
          rows={4}
          className={input}
          aria-describedby="description-hint"
        />
      </Field>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field
          id="placeId"
          label={kind === "lost" ? "Where did you lose it?" : "Where did you find it?"}
        >
          <select id="placeId" name="placeId" required className={input}>
            {PLACES.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </Field>
        <Field
          id="occurredLocal"
          label={kind === "lost" ? "When did you lose it?" : "When did you find it?"}
        >
          <input
            id="occurredLocal"
            name="occurredLocal"
            type="datetime-local"
            required
            defaultValue={localNow()}
            className={input}
          />
        </Field>
      </div>
    </>
  );
}

function PrivateFields(props: {
  kind: ReportKind;
  scanning: boolean;
  preview: string | null;
  onPhoto: (url: string | null) => void;
}) {
  const { kind } = props;
  return (
    <>
      <Field id="photo" label="Photo (optional)" hint="JPEG, PNG or WebP, up to 4 MB.">
        <input
          id="photo"
          name="photo"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          aria-describedby="photo-hint"
          className={`${input} file:mr-3 file:rounded file:border-0 file:bg-panel-2 file:px-3 file:py-1 file:text-text`}
          onChange={(e) => {
            const f = e.target.files?.[0];
            props.onPhoto(f ? URL.createObjectURL(f) : null);
          }}
        />
        <PhotoPreview url={props.preview} scanning={props.scanning} />
      </Field>
      {kind === "found" ? (
        <Field
          id="hiddenDetails"
          label="Private detail only the owner would know"
          hint="Never shown publicly. Used to generate ownership questions, e.g. an engraving or what is inside."
        >
          <textarea
            id="hiddenDetails"
            name="hiddenDetails"
            required
            minLength={5}
            maxLength={300}
            rows={2}
            className={input}
            aria-describedby="hiddenDetails-hint"
          />
        </Field>
      ) : null}
      <Field
        id="contact"
        label="Your contact"
        hint="Shared with the other party only after ownership is verified."
      >
        <input
          id="contact"
          name="contact"
          required
          minLength={3}
          maxLength={120}
          className={input}
          aria-describedby="contact-hint"
        />
      </Field>
    </>
  );
}

/** Prefill the form with the demo example that matches a seeded open case. */
function fillExample(f: HTMLFormElement, kind: ReportKind) {
  const ex = EXAMPLES[kind];
  const set = (name: string, value: string) => {
    const el = f.elements.namedItem(name) as HTMLInputElement | null;
    if (el) el.value = value;
  };
  set("title", ex.title);
  set("description", ex.description);
  set("placeId", ex.placeId);
  set("contact", "demo visitor · demo@example.com");
  set("hiddenDetails", ex.hidden);
}

/** Convert the local date-time input to an ISO timestamp with the visitor's offset. */
function toSubmission(form: HTMLFormElement): FormData {
  const data = new FormData(form);
  const local = String(data.get("occurredLocal") ?? "");
  data.delete("occurredLocal");
  data.set("occurredAt", new Date(local).toISOString());
  return data;
}

export function ReportForm({ kind }: { kind: ReportKind }) {
  const { phase, status, steps, caseId, submit } = useFileReport();
  const [preview, setPreview] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const busy = phase === "intake" || phase === "investigate";

  useEffect(() => () => void (preview && URL.revokeObjectURL(preview)), [preview]);

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    void submit(toSubmission(e.currentTarget));
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_24rem]">
      <form ref={formRef} onSubmit={onSubmit} className="space-y-5" aria-describedby="form-note">
        <p id="form-note" className="text-sm text-muted">
          All fields are required unless marked optional. Photos are resized and stripped of
          location metadata before storage.
        </p>
        <input type="hidden" name="kind" value={kind} />
        <button
          type="button"
          onClick={() => formRef.current && fillExample(formRef.current, kind)}
          className="rounded-md border border-line px-3 py-2 text-sm hover:border-amber"
        >
          Fill with a demo example
        </button>
        <ItemFields kind={kind} />
        <PrivateFields
          kind={kind}
          scanning={phase === "intake"}
          preview={preview}
          onPhoto={setPreview}
        />
        <button
          type="submit"
          disabled={busy}
          className="rounded-md bg-amber px-5 py-3 font-semibold text-ink hover:bg-paper disabled:opacity-60"
        >
          {busy ? "Agents at work…" : "File the case"}
        </button>
      </form>
      <ProgressPanel status={status} steps={steps} caseId={caseId} />
    </div>
  );
}

function ProgressPanel(props: {
  status: string;
  steps: Parameters<typeof AgentTrace>[0]["steps"];
  caseId: string | null;
}) {
  return (
    <section
      aria-labelledby="live-heading"
      className="rounded-lg border border-line bg-panel/80 p-4"
    >
      <h2 id="live-heading" className="font-type text-lg text-paper">
        Live agent trace
      </h2>
      <p role="status" aria-live="polite" className="my-3 text-sm">
        {props.status || "The trace appears here as soon as you file the case."}
      </p>
      <AgentTrace steps={props.steps} />
      {props.caseId ? (
        <Link
          href={`/cases/${props.caseId}`}
          className="mt-4 inline-block rounded-md bg-evidence px-4 py-2 font-semibold text-ink"
        >
          Open the case file
        </Link>
      ) : null}
    </section>
  );
}
