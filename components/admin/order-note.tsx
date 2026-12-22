"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";
import { saveNote } from "@/lib/actions/orders";
import { useChange } from "./use-change";

export function OrderNote({ id, note }: { id: string; note: string }) {
  const { pending, problem, run } = useChange();
  const [text, setText] = useState(note);
  const changed = text.trim() !== note.trim();
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        run(() => saveNote(id, text));
      }}
    >
      <TextField
        label="Only you see this."
        rows={3}
        maxLength={2000}
        value={text}
        onChange={(event) => setText(event.target.value)}
        error={problem || undefined}
      />
      <Button type="submit" variant="outline" className="mt-3" disabled={pending || !changed}>
        {pending ? "Saving…" : changed || !text ? "Save" : "Saved"}
      </Button>
    </form>
  );
}
