"use client";
import { useEffect } from "react";
import { useKairos } from "@/lib/store";
import { isDemo, startDemo } from "@/lib/demo";

/** /demo — start (or restart) the recording mode and land on the home page. */
export default function DemoEntry() {
  useEffect(() => { startDemo(isDemo() ? (st) => useKairos.setState(st) : undefined); }, []);
  return null;
}
