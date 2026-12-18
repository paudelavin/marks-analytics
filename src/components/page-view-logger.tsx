"use client";

import { Suspense, useEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { recordView } from "@/lib/activity-actions";

function Logger() {
  const path = usePathname();
  const search = useSearchParams().toString();
  useEffect(() => {
    void recordView(search ? `${path}?${search}` : path).catch(() => {});
  }, [path, search]);
  return null;
}

/** Sends each page visit to the activity log. Renders nothing. */
export function PageViewLogger() {
  return <Suspense fallback={null}><Logger /></Suspense>;
}
