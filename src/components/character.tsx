import catalog from "@/lib/character-catalog.json";
import type { CharacterReaction } from "@/lib/reaction-engine";
export type CharacterId = "doodle-wave" | "doodle-curly" | "doodle-active" | "doodle-glasses" | "doodle-calm" | "doodle-runner" | "doodle-creative" | "editorial-thoughtful" | "editorial-sunshine" | "editorial-bold";
export const characters = catalog as { id: CharacterId; name: string; collection: "doodle" | "editorial"; source: string; preview: string }[];
export function getAutomaticCharacter(reaction?: Pick<CharacterReaction, "mood" | "kind">): CharacterId {
  // Event-specific roles let all 10 characters take part without manual selection.
  switch (reaction?.kind) {
    case "income": return "editorial-sunshine";
    case "anomaly": return "editorial-thoughtful";
    case "weekly": return "editorial-bold";
    case "streak": return "doodle-curly";
    case "sync-complete": return "doodle-active";
    case "sync-start": return "doodle-runner";
    case "budget":
    case "large": return "doodle-glasses";
    case "new-merchant": return "doodle-creative";
    case "first-day":
    case "welcome": return "doodle-wave";
    case "late":
    case "zero-day": return "doodle-calm";
  }
  switch (reaction?.mood) {
    case "investigating": return "editorial-thoughtful";
    case "alert": return "doodle-glasses";
    case "attentive": return "doodle-calm";
    case "celebrating": return "doodle-active";
    case "sleepy": return "doodle-calm";
    case "curious": return "doodle-creative";
    case "calm": return "editorial-sunshine";
    case "syncing": return "doodle-runner";
    default: return "doodle-wave";
  }
}
