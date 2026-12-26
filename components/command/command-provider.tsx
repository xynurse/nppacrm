"use client";

import type { Route } from "next";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ShortcutsCheatSheet } from "./shortcuts-cheat-sheet";

const CommandPalette = dynamic(
  () => import("./command-palette").then((m) => m.CommandPalette),
  { ssr: false },
);
const NlUpdateDialog = dynamic(
  () =>
    import("@/components/ai/nl-update-dialog").then((m) => m.NlUpdateDialog),
  { ssr: false },
);

type Props = {
  eventId: string | null;
  isAdmin: boolean;
};

const NAV_CHORD: Record<string, Route> = {
  d: "/",
  c: "/companies",
  p: "/pipeline",
  t: "/tasks",
  r: "/reports",
};

export function CommandProvider({ eventId, isAdmin }: Props) {
  const router = useRouter();
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [cheatOpen, setCheatOpen] = useState(false);
  const [nlOpen, setNlOpen] = useState(false);
  const chordRef = useRef<{ key: string; at: number } | null>(null);

  useEffect(() => {
    const isEditable = (el: EventTarget | null): boolean => {
      if (!(el instanceof HTMLElement)) return false;
      if (el.isContentEditable) return true;
      const tag = el.tagName;
      return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
    };

    const onKey = (e: KeyboardEvent) => {
      const cmd = e.metaKey || e.ctrlKey;

      if (cmd && (e.key === "k" || e.key === "K")) {
        e.preventDefault();
        setPaletteOpen((v) => !v);
        return;
      }

      if (e.key === "Escape") {
        if (paletteOpen) setPaletteOpen(false);
        if (cheatOpen) setCheatOpen(false);
        return;
      }

      if (isEditable(e.target)) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.key === "?") {
        e.preventDefault();
        setCheatOpen((v) => !v);
        return;
      }

      if (e.key === "/") {
        e.preventDefault();
        setPaletteOpen(true);
        return;
      }

      const now = Date.now();
      const prev = chordRef.current;
      if (prev && prev.key === "g" && now - prev.at < 1500) {
        chordRef.current = null;
        const target = NAV_CHORD[e.key.toLowerCase()];
        if (target) {
          e.preventDefault();
          router.push(target);
        }
        return;
      }

      if (e.key === "g") {
        chordRef.current = { key: "g", at: now };
      } else {
        chordRef.current = null;
      }
    };

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router, paletteOpen, cheatOpen]);

  return (
    <>
      {paletteOpen ? (
        <CommandPalette
          open={paletteOpen}
          onOpenChange={setPaletteOpen}
          eventId={eventId}
          isAdmin={isAdmin}
          onAiQuickUpdate={() => {
            setPaletteOpen(false);
            setNlOpen(true);
          }}
        />
      ) : null}
      <ShortcutsCheatSheet open={cheatOpen} onClose={() => setCheatOpen(false)} />
      {nlOpen ? (
        <NlUpdateDialog open={nlOpen} onOpenChange={setNlOpen} />
      ) : null}
    </>
  );
}
