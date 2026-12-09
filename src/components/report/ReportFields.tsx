"use client";

import type { ReactNode } from "react";
import { LIMITS } from "@/lib/limits";
import { PLACES } from "@/lib/places";
import type { ReportKind } from "@/lib/types";

const inputClass =
  "mt-1 w-full rounded-md border border-line bg-ink px-3 py-2 text-text placeholder:text-muted/70";

/** A labelled form control with an optional hint linked by id. */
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

/** Default date-time value: one hour ago, in the visitor's local time. */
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

/** What the item is, where and when. */
export function ItemFields({ kind }: { kind: ReportKind }) {
  return (
    <>
      <Field id="title" label="What is the item?">
        <input
          id="title"
          name="title"
          required
          minLength={LIMITS.title.min}
          maxLength={LIMITS.title.max}
          className={inputClass}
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
          minLength={LIMITS.description.min}
          maxLength={LIMITS.description.max}
          rows={4}
          className={inputClass}
          aria-describedby="description-hint"
        />
      </Field>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field
          id="placeId"
          label={kind === "lost" ? "Where did you lose it?" : "Where did you find it?"}
        >
          <select id="placeId" name="placeId" required className={inputClass}>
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
            className={inputClass}
          />
        </Field>
      </div>
    </>
  );
}

/** Optional photo with a local preview; the preview shows a scan line during intake. */
function PhotoField(props: {
  scanning: boolean;
  preview: string | null;
  onPhoto: (url: string | null) => void;
}) {
  return (
    <Field
      id="photo"
      label="Photo (optional)"
      hint={`JPEG, PNG or WebP, up to ${LIMITS.uploadMegabytes} MB.`}
    >
      <input
        id="photo"
        name="photo"
        type="file"
        accept="image/jpeg,image/png,image/webp"
        aria-describedby="photo-hint"
        className={`${inputClass} file:mr-3 file:rounded file:border-0 file:bg-panel-2 file:px-3 file:py-1 file:text-text`}
        onChange={(e) => {
          const file = e.target.files?.item(0);
          props.onPhoto(file ? URL.createObjectURL(file) : null);
        }}
      />
      <PhotoPreview url={props.preview} scanning={props.scanning} />
    </Field>
  );
}

/** Photo, the finder's private detail and the reporter's contact. */
export function PrivateFields(props: {
  kind: ReportKind;
  scanning: boolean;
  preview: string | null;
  onPhoto: (url: string | null) => void;
}) {
  const { kind } = props;
  return (
    <>
      <PhotoField scanning={props.scanning} preview={props.preview} onPhoto={props.onPhoto} />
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
            minLength={LIMITS.hiddenDetails.min}
            maxLength={LIMITS.hiddenDetails.max}
            rows={2}
            className={inputClass}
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
          minLength={LIMITS.contact.min}
          maxLength={LIMITS.contact.max}
          className={inputClass}
          aria-describedby="contact-hint"
        />
      </Field>
    </>
  );
}
