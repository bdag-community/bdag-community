import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";

test("the public nodes API omits the temporarily hidden RPC and its status", async (t) => {
  const canonical = { id: "canonical-rpc", host: "rpc.blockdag.engineering" };
  const community = { id: "east", host: "rpc.east.bdag-us.org" };
  const flagged = { id: "fork", host: "rpc.bdagscan.com" };
  const snapshot = {
    definitions: [canonical, community, flagged],
    nodes: [
      { id: canonical.id, verdict: "offline" },
      { id: community.id, verdict: "canonical" },
      { id: flagged.id, verdict: "fork" },
    ],
    referenceHeight: 32_000_000,
    walletRpcUrls: ["https://rpc.east.bdag-us.org/"],
    checkedAt: "2026-12-11T14:00:00.000Z",
  };

  const mockNodes = "data:text/javascript," + encodeURIComponent(
    `export const getNodesStatus = () => (${JSON.stringify(snapshot)});`,
  );
  const hooks = registerHooks({
    resolve(specifier, context, nextResolve) {
      if (specifier === "@/lib/chain/nodes") {
        return { url: mockNodes, shortCircuit: true };
      }
      const resolved = specifier.startsWith("@/")
        ? new URL(`../src/${specifier.slice(2)}.ts`, import.meta.url).href
        : specifier;
      return nextResolve(resolved, context);
    },
  });
  t.after(() => hooks.deregister());

  const { GET } = await import("../src/app/api/nodes/route.ts");
  const response = await GET();
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    ...snapshot,
    definitions: [community, flagged],
    nodes: snapshot.nodes.slice(1),
  });
});
