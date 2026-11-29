"use client";

import { useLinkStatus } from "next/link";
import Spinner from "@/components/Spinner";

/** Place inside a <Link>: shows a spinner while that link's page is loading. */
export default function LinkPending() {
  const { pending } = useLinkStatus();
  return pending ? <Spinner /> : null;
}
