import { DevelopmentLink } from "@/components/site/DevelopmentLink";
import type { Metadata } from "next";
import type { CSSProperties } from "react";
import { ArrowDown, ArrowUpRight, ChevronDown, Coins } from "lucide-react";
import { PageHero } from "@/components/site/PageHero";
import { StakingArt } from "@/components/site/PageHeroArt";
import { StakingButton } from "@/components/site/StakingButton";
import { TestnetLink } from "@/components/testnet/TestnetLink";
import { Section } from "@/components/ui/Section";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { CopyRef } from "@/components/ui/CopyRef";
import { Reveal, RevealGroup, RevealItem } from "@/components/ui/Reveal";
import { Disclaimer } from "@/components/site/Disclaimer";
import { MAINNET_EXPLORER_URL } from "@/lib/chain/mainnet-endpoints";
import {
  CHAIN,
  META_DESCRIPTIONS,
  DEVELOPMENT_LINKS,
  STAKING_PAGE as copy,
  STATS_SECTION,
} from "@/lib/content/site";

export const metadata: Metadata = {
  title: copy.title,
  description: META_DESCRIPTIONS.staking,
};

export default function StakingPage() {
  return (
    <>
      <Section as="section" aria-labelledby="staking-title" className="lg:max-xl:[&_.hero-word]:text-[9vw]">
        <PageHero
          titleId="staking-title"
          title={copy.title}
          subtitle={copy.subtitle}
          intro={copy.intro}
          art={<StakingArt />}
          label="staking"
        >
          <div className="mt-6 flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:flex-wrap">
            <StakingButton destination="home" size="lg" />
            <StakingButton destination="portfolio" size="lg" variant="ghost" />
          </div>
          <a
            href="#legacy"
            className="focus-ring mt-2 inline-flex min-h-11 items-center gap-2 self-center rounded text-sm font-medium text-accent-soft underline-offset-4 hover:underline sm:self-start"
          >
            {copy.legacyLink}
            <ArrowDown className="size-4" aria-hidden />
          </a>
        </PageHero>
      </Section>

      <Section
        as="section"
        aria-labelledby="how-heading"
        className="grid items-start gap-10 lg:grid-cols-[1fr_1.45fr] lg:gap-16"
      >
        <Reveal>
          <h2 id="how-heading" className="h2">{copy.how.title}</h2>
          <p className="body mt-4 max-w-[48ch]">{copy.how.intro}</p>
          <StakingButton destination="pools" className="mt-6" />
        </Reveal>

        {/* Keep the static rail visible when motion is disabled. Only the inner
            span animates, so the numbered steps retain their stagger order. */}
        <RevealGroup className="relative flex flex-col gap-9" stagger={0.09}>
          <div
            aria-hidden
            className="absolute bottom-8 left-4 top-4 w-px bg-gradient-to-b from-accent/60 via-border to-border/30"
          >
            <span
              data-edge
              data-axis="y"
              style={{ "--edge-len": "100%" } as CSSProperties}
            />
          </div>
          {copy.how.items.map((step, i) => (
            <RevealItem key={step.title} className="relative flex items-start gap-4 sm:gap-6">
              <span
                aria-hidden
                className="step-num flex size-8 shrink-0 items-center justify-center rounded-full border border-border-strong bg-elevated font-mono text-xs text-accent-soft"
              >
                {`0${i + 1}`}
              </span>
              <div className="flex flex-col gap-2 pt-1">
                <h3 className="h3">
                  <span className="sr-only">{`Step ${i + 1}: `}</span>
                  {step.title}
                </h3>
                <p className="body">{step.body}</p>
              </div>
            </RevealItem>
          ))}
        </RevealGroup>
      </Section>

      <section id="withdrawals" aria-labelledby="timing-heading" className="full-bleed section-surface scroll-mt-24">
        <Section className="grid items-start gap-10 py-14 sm:py-20 lg:grid-cols-[1fr_1.45fr] lg:gap-16">
          <Reveal>
            <h2 id="timing-heading" className="h2">{copy.timing.title}</h2>
            <p className="body mt-4 max-w-[48ch]">{copy.timing.intro}</p>
          </Reveal>
          <Reveal className="flex flex-col gap-6">
            {[copy.timing.first, copy.timing.exit].map((period) => (
              <div className="border-l-2 border-accent/60 pl-5" key={period.title}>
                <h3 className="h4">{period.title}</h3>
                <p className="body mt-2">{period.body}</p>
              </div>
            ))}
            <p className="body border-t border-border pt-6 text-on-surface">{copy.timing.example}</p>
            <p className="body-sm">{copy.timing.caution}</p>
          </Reveal>
        </Section>
      </section>

      <Section className="grid items-start gap-10 lg:grid-cols-[1fr_1.45fr] lg:gap-16">
        <Reveal className="min-w-0">
          <Card className="flex min-w-0 flex-col gap-4 p-6 sm:p-8">
            <h2 className="h3">{copy.facts.title}</h2>
            <p className="body-sm">{copy.facts.body}</p>
            <div className="flex min-w-0 flex-col gap-2">
              <p className="label-caps">{copy.facts.v2ContractLabel}</p>
              <CopyRef value={CHAIN.stakingV2Contract} label={copy.facts.v2ContractLabel} />
            </div>
            <Button
              href={MAINNET_EXPLORER_URL}
              target="_blank"
              rel="noopener noreferrer"
              variant="ghost"
              className="self-start"
              trailingIcon={<ArrowUpRight className="size-4" aria-hidden />}
            >
              {STATS_SECTION.viewAll.label}
            </Button>
          </Card>
        </Reveal>
        <Reveal>
          <h2 className="h2">{copy.questions.title}</h2>
          <div className="mt-4 divide-y divide-border/60">
            {copy.questions.items.map((item) => (
              <details key={item.q} className="group">
                <summary className="focus-ring flex cursor-pointer list-none items-center justify-between gap-4 py-5 [&::-webkit-details-marker]:hidden">
                  <span className="h4">{item.q}</span>
                  <ChevronDown className="size-5 shrink-0 text-accent-soft group-open:rotate-180" aria-hidden />
                </summary>
                <p className="body pb-5">
                  {item.a}
                  {"voting" in item && (
                    <DevelopmentLink
                      link={DEVELOPMENT_LINKS.voting}
                      className="focus-ring mt-3 block w-fit rounded text-accent-soft underline underline-offset-4"
                    />
                  )}
                </p>
              </details>
            ))}
          </div>
        </Reveal>
      </Section>

      <Section as="section" id="legacy" aria-labelledby="legacy-heading" className="scroll-mt-28">
        <Reveal className="rounded-2xl border border-border bg-container/60 p-6 sm:p-8">
          <h2 id="legacy-heading" className="h3 flex items-start gap-3">
            <Coins className="mt-1 size-5 shrink-0 text-accent-soft" strokeWidth={1.75} aria-hidden />
            {copy.legacy.title}
          </h2>
          <p className="body mt-4 max-w-none">{copy.legacy.body}</p>
          <p className="body-sm mt-3 max-w-none">{copy.legacy.restake}</p>
          <StakingButton destination="legacy" variant="ghost" className="mt-5" />
          <div className="mt-6 grid gap-4 border-t border-border pt-5 lg:grid-cols-2">
            <div className="flex min-w-0 flex-col gap-2">
              <p className="label-caps">{copy.legacy.contractLabel}</p>
              <CopyRef value={CHAIN.legacyStakingContract} label={copy.legacy.contractLabel} />
            </div>
            <details className="group min-w-0">
              <summary className="focus-ring inline-flex min-h-11 cursor-pointer list-none items-center gap-2 text-sm font-medium text-accent-soft [&::-webkit-details-marker]:hidden">
                {copy.legacy.poolsLabel}
                <ChevronDown className="size-4 shrink-0 group-open:rotate-180" aria-hidden />
              </summary>
              <ul className="divide-y divide-border/60">
                {CHAIN.legacyStakingPools.map((pool, i) => (
                  <li key={pool} className="flex items-center gap-3 py-3">
                    <span aria-hidden className="font-mono text-xs text-outline">{`0${i + 1}`}</span>
                    <CopyRef value={pool} label={`${copy.legacy.poolLabel} ${i + 1}`} />
                  </li>
                ))}
              </ul>
            </details>
          </div>
        </Reveal>
      </Section>

      <Section><TestnetLink headingLevel={2} /></Section>
      <Section as="section" aria-label="Legal">
        <Disclaimer variant="banner" />
      </Section>
    </>
  );
}
