import type { NodeDef } from "@/lib/content/site";

export function publicRpcDefinitions(definitions: readonly NodeDef[]): NodeDef[] {
  // Hide the engineering endpoint temporarily while retaining its server-side probes.
  return definitions.filter(({ host }) => host !== "rpc.blockdag.engineering");
}
