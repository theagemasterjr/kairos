"use client";
import AppShell from "@/components/shell/AppShell";

export default function ParentLayout({ children }: { children: React.ReactNode }) {
  return <AppShell role="parent">{children}</AppShell>;
}
