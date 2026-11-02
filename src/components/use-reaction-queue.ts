"use client";
import { useEffect, useRef, useState } from "react";
import type { CharacterReaction } from "@/lib/reaction-engine";

export function useReactionQueue() {
  const [event, setEvent] = useState<{ id: string; reaction: CharacterReaction } | null>(null);
  const queue = useRef<CharacterReaction[]>([]);
  const timeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sequence = useRef(0);
  useEffect(() => () => { if (timeout.current) clearTimeout(timeout.current); }, []);
  function show(reactions: CharacterReaction[]) {
    if (timeout.current) clearTimeout(timeout.current);
    queue.current = [...reactions];
    function advance() {
      const reaction = queue.current.shift();
      setEvent(reaction ? { id: `event-${++sequence.current}`, reaction } : null);
      timeout.current = reaction ? setTimeout(advance, 4000) : null;
    }
    advance();
  }
  return { event, show };
}
