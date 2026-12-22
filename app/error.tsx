"use client";

import { ErrorStage } from "@/components/error-stage";

export default function RootError(props: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <main className="flex-1 pt-18">
      <ErrorStage {...props} />
    </main>
  );
}
