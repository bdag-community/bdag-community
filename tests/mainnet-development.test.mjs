import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import {
  COMMUNITY_GUIDE_COPY,
  DEVELOPMENT_LINKS,
  DEVELOPMENT_SECTION,
  FAQ_PAGE,
  FAMILY_SITES,
} from "../src/lib/content/site.ts";

const read = (file) => readFileSync(new URL("../src/" + file, import.meta.url), "utf8");

test("DAO actions use the live Mainnet platform and keep Phase 1 distinct from funding", () => {
  const origin = "https://development.bdag.community";
  assert.equal(FAMILY_SITES.dev.url, origin);
  assert.deepEqual(
    Object.fromEntries(Object.entries(DEVELOPMENT_LINKS).map(([key, link]) => [key, link.href])),
    {
      home: origin,
      proposals: origin + "/proposals",
      create: origin + "/proposals?create=1#proposal-form",
      voting: origin + "/voting-power",
      developers: origin + "/developers",
    },
  );
  assert.match(DEVELOPMENT_SECTION.body, /live on BlockDAG Mainnet/);
  assert.match(DEVELOPMENT_SECTION.scope, /funding remains closed/i);
  assert.match(COMMUNITY_GUIDE_COPY.notice, /October 2026/);
  assert.doesNotMatch(read("lib/content/site.ts"), /\bbdag\.dev\b/);
});

test("external DAO answers open a separate tab while community guides stay internal", () => {
  for (const [id, action] of Object.entries({
    "roadmap-to-dao": "proposals",
    "submit-dao-proposal": "create",
    "earn-voting-power": "voting",
  })) {
    const { more } = FAQ_PAGE.items.find((entry) => entry.id === id);
    assert.equal(more.external, true);
    assert.equal(more.href, DEVELOPMENT_LINKS[action].href);
  }
  const upgrade = FAQ_PAGE.items.find((entry) => entry.id === "how-upgrades-decided");
  assert.equal(upgrade.more.href, "/guides/dao-and-development");
  assert.equal(upgrade.more.external, undefined);
  const controls = read("components/site/DevelopmentLink.tsx");
  assert.match(controls, /target: "_blank", rel: "noopener noreferrer"/);
  assert.equal(controls.match(/\{\.\.\.newTab\}/g)?.length, 2);
  assert.match(read("components/home/Participate.tsx"), /<DevelopmentButton destination="home"/);
  assert.match(read("components/site/Footer.tsx"), /DEVELOPMENT_LINKS\.home\.href/);
  assert.match(read("app/(public)/staking/page.tsx"), /DEVELOPMENT_LINKS\.voting/);
  for (const page of ["guides", "guides/[slug]"]) {
    assert.match(read("app/(public)/" + page + "/page.tsx"), /DEVELOPMENT_LINKS\.home/);
  }
});
