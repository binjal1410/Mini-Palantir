import "server-only";
import { neonWorkspaceCommand } from "./neon";
import type { WorkspaceRecord } from "./workspace";

export async function workspaceCommand(input: { action: "read" | "upsert" | "delete"; kind?: WorkspaceRecord["kind"]; id?: string; data?: Record<string, unknown>; learnMerchant?: string }) {
  return neonWorkspaceCommand(input);
}
