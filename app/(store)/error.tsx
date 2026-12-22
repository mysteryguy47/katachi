"use client";

import { ErrorStage } from "@/components/error-stage";

export default function StoreError(props: { error: Error & { digest?: string }; retry: () => void }) {
  return <ErrorStage {...props} />;
}
