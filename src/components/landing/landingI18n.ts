/**
 * @file landingI18n.ts
 * @description Maps static `src/data/landingFeatures.ts` and `src/engine/playground/landingPlayground.ts`
 * item IDs to localized strings via `StrictTranslate` (`t('landing....')`) without mutating static
 * data exports so `landingProgressiveDisclosure.test.ts` remains invariant.
 */

import type { StrictTranslate } from '../../i18n';
import type {
  LandingCategoryTab,
  LandingFeatureItem,
  LandingSpecModule,
  LandingComparisonRow,
  LandingPricingPledge,
  LandingPricingTier,
  LandingFaqItem,
} from '../../data/landingFeatures';
import type {
  PlaygroundModeTab,
  PlaygroundMatchup,
} from '../../engine/playground/landingPlayground';

/**
 * Returns localized label, shortLabel, and description for a landing category tab.
 */
export function localizeCategoryTab(
  tab: LandingCategoryTab,
  t: StrictTranslate,
): LandingCategoryTab {
  const calcutta = t('glossary.calcutta');
  switch (tab.id) {
    case 'tournaments':
      return {
        ...tab,
        label: t('landing.features.tabs.tournamentsLabel'),
        shortLabel: t('landing.features.tabs.tournamentsShort'),
        description: t('landing.features.tabs.tournamentsDesc'),
      };
    case 'league':
      return {
        ...tab,
        label: t('landing.features.tabs.leagueLabel'),
        shortLabel: t('landing.features.tabs.leagueShort'),
        description: t('landing.features.tabs.leagueDesc'),
      };
    case 'financials':
      return {
        ...tab,
        label: t('landing.features.tabs.financialsLabel', { calcutta }),
        shortLabel: t('landing.features.tabs.financialsShort'),
        description: t('landing.features.tabs.financialsDesc', { calcutta }),
      };
    case 'ecosystem':
      return {
        ...tab,
        label: t('landing.features.tabs.ecosystemLabel'),
        shortLabel: t('landing.features.tabs.ecosystemShort'),
        description: t('landing.features.tabs.ecosystemDesc'),
      };
    case 'all':
    default:
      return {
        ...tab,
        label: t('landing.features.tabs.allLabel'),
        shortLabel: t('landing.features.tabs.allShort'),
        description: t('landing.features.tabs.allDesc'),
      };
  }
}

/**
 * Returns a localized copy of a progressive-disclosure `LandingFeatureItem`.
 */
export function localizeFeatureItem(
  item: LandingFeatureItem,
  t: StrictTranslate,
): LandingFeatureItem {
  const params = {
    eightBall: t('glossary.eightBall'),
    nineBall: t('glossary.nineBall'),
    tenBall: t('glossary.tenBall'),
    calcutta: t('glossary.calcutta'),
    rack: t('glossary.rack'),
    racks: t('glossary.racks'),
    breakAndRun: t('glossary.breakAndRun'),
  };
  switch (item.id) {
    case 'brackets':
      return {
        ...item,
        title: t('landing.features.items.brackets.title'),
        tagline: t('landing.features.items.brackets.tagline'),
        summary: t('landing.features.items.brackets.summary'),
        bulletPoints: [
          t('landing.features.items.brackets.b1'),
          t('landing.features.items.brackets.b2'),
          t('landing.features.items.brackets.b3'),
          t('landing.features.items.brackets.b4'),
        ],
        rulebookNote: t('landing.features.items.brackets.note'),
        badgeText: t('landing.features.items.brackets.badge'),
        cta: item.cta ? { ...item.cta, label: t('landing.features.items.brackets.cta') } : undefined,
      };
    case 'table-dock':
      return {
        ...item,
        title: t('landing.features.items.table-dock.title'),
        tagline: t('landing.features.items.table-dock.tagline'),
        summary: t('landing.features.items.table-dock.summary'),
        bulletPoints: [
          t('landing.features.items.table-dock.b1'),
          t('landing.features.items.table-dock.b2'),
          t('landing.features.items.table-dock.b3'),
          t('landing.features.items.table-dock.b4', params),
        ],
        rulebookNote: t('landing.features.items.table-dock.note'),
        badgeText: t('landing.features.items.table-dock.badge'),
        cta: item.cta ? { ...item.cta, label: t('landing.features.items.table-dock.cta') } : undefined,
      };
    case 'shot-clock':
      return {
        ...item,
        title: t('landing.features.items.shot-clock.title'),
        tagline: t('landing.features.items.shot-clock.tagline'),
        summary: t('landing.features.items.shot-clock.summary'),
        bulletPoints: [
          t('landing.features.items.shot-clock.b1'),
          t('landing.features.items.shot-clock.b2'),
          t('landing.features.items.shot-clock.b3'),
          t('landing.features.items.shot-clock.b4'),
        ],
        rulebookNote: t('landing.features.items.shot-clock.note'),
        badgeText: t('landing.features.items.shot-clock.badge'),
      };
    case 'league-kits':
      return {
        ...item,
        title: t('landing.features.items.league-kits.title'),
        tagline: t('landing.features.items.league-kits.tagline'),
        summary: t('landing.features.items.league-kits.summary'),
        bulletPoints: [
          t('landing.features.items.league-kits.b1'),
          t('landing.features.items.league-kits.b2', params),
          t('landing.features.items.league-kits.b3'),
          t('landing.features.items.league-kits.b4', params),
        ],
        rulebookNote: t('landing.features.items.league-kits.note', params),
        badgeText: t('landing.features.items.league-kits.badge'),
        cta: item.cta ? { ...item.cta, label: t('landing.features.items.league-kits.cta') } : undefined,
      };
    case 'dual-captain':
      return {
        ...item,
        title: t('landing.features.items.dual-captain.title'),
        tagline: t('landing.features.items.dual-captain.tagline'),
        summary: t('landing.features.items.dual-captain.summary', params),
        bulletPoints: [
          t('landing.features.items.dual-captain.b1'),
          t('landing.features.items.dual-captain.b2', params),
          t('landing.features.items.dual-captain.b3', params),
          t('landing.features.items.dual-captain.b4'),
        ],
        rulebookNote: t('landing.features.items.dual-captain.note'),
        badgeText: t('landing.features.items.dual-captain.badge'),
        cta: item.cta ? { ...item.cta, label: t('landing.features.items.dual-captain.cta') } : undefined,
      };
    case 'league-dues':
      return {
        ...item,
        title: t('landing.features.items.league-dues.title'),
        tagline: t('landing.features.items.league-dues.tagline'),
        summary: t('landing.features.items.league-dues.summary'),
        bulletPoints: [
          t('landing.features.items.league-dues.b1'),
          t('landing.features.items.league-dues.b2'),
          t('landing.features.items.league-dues.b3'),
          t('landing.features.items.league-dues.b4'),
        ],
        rulebookNote: t('landing.features.items.league-dues.note'),
        badgeText: t('landing.features.items.league-dues.badge'),
      };
    case 'purse-ledger':
      return {
        ...item,
        title: t('landing.features.items.purse-ledger.title'),
        tagline: t('landing.features.items.purse-ledger.tagline'),
        summary: t('landing.features.items.purse-ledger.summary'),
        bulletPoints: [
          t('landing.features.items.purse-ledger.b1'),
          t('landing.features.items.purse-ledger.b2'),
          t('landing.features.items.purse-ledger.b3'),
          t('landing.features.items.purse-ledger.b4'),
        ],
        rulebookNote: t('landing.features.items.purse-ledger.note'),
        badgeText: t('landing.features.items.purse-ledger.badge'),
        cta: item.cta ? { ...item.cta, label: t('landing.features.items.purse-ledger.cta') } : undefined,
      };
    case 'chop-calculator':
      return {
        ...item,
        title: t('landing.features.items.chop-calculator.title'),
        tagline: t('landing.features.items.chop-calculator.tagline'),
        summary: t('landing.features.items.chop-calculator.summary'),
        bulletPoints: [
          t('landing.features.items.chop-calculator.b1'),
          t('landing.features.items.chop-calculator.b2'),
          t('landing.features.items.chop-calculator.b3'),
          t('landing.features.items.chop-calculator.b4'),
        ],
        rulebookNote: t('landing.features.items.chop-calculator.note'),
        badgeText: t('landing.features.items.chop-calculator.badge'),
      };
    case 'calcutta-auction':
      return {
        ...item,
        title: t('landing.features.items.calcutta-auction.title', params),
        tagline: t('landing.features.items.calcutta-auction.tagline'),
        summary: t('landing.features.items.calcutta-auction.summary'),
        bulletPoints: [
          t('landing.features.items.calcutta-auction.b1'),
          t('landing.features.items.calcutta-auction.b2'),
          t('landing.features.items.calcutta-auction.b3'),
          t('landing.features.items.calcutta-auction.b4', params),
        ],
        rulebookNote: t('landing.features.items.calcutta-auction.note'),
        badgeText: t('landing.features.items.calcutta-auction.badge'),
      };
    case 'bar-tv-kiosk':
      return {
        ...item,
        title: t('landing.features.items.bar-tv-kiosk.title'),
        tagline: t('landing.features.items.bar-tv-kiosk.tagline'),
        summary: t('landing.features.items.bar-tv-kiosk.summary'),
        bulletPoints: [
          t('landing.features.items.bar-tv-kiosk.b1'),
          t('landing.features.items.bar-tv-kiosk.b2'),
          t('landing.features.items.bar-tv-kiosk.b3'),
          t('landing.features.items.bar-tv-kiosk.b4'),
        ],
        rulebookNote: t('landing.features.items.bar-tv-kiosk.note'),
        badgeText: t('landing.features.items.bar-tv-kiosk.badge'),
      };
    case 'haptic-pager':
      return {
        ...item,
        title: t('landing.features.items.haptic-pager.title'),
        tagline: t('landing.features.items.haptic-pager.tagline'),
        summary: t('landing.features.items.haptic-pager.summary'),
        bulletPoints: [
          t('landing.features.items.haptic-pager.b1'),
          t('landing.features.items.haptic-pager.b2'),
          t('landing.features.items.haptic-pager.b3'),
          t('landing.features.items.haptic-pager.b4'),
        ],
        rulebookNote: t('landing.features.items.haptic-pager.note'),
        badgeText: t('landing.features.items.haptic-pager.badge'),
      };
    case 'sponsor-print':
    default:
      return {
        ...item,
        title: t('landing.features.items.sponsor-print.title'),
        tagline: t('landing.features.items.sponsor-print.tagline'),
        summary: t('landing.features.items.sponsor-print.summary'),
        bulletPoints: [
          t('landing.features.items.sponsor-print.b1'),
          t('landing.features.items.sponsor-print.b2'),
          t('landing.features.items.sponsor-print.b3'),
          t('landing.features.items.sponsor-print.b4'),
        ],
        rulebookNote: t('landing.features.items.sponsor-print.note'),
        badgeText: t('landing.features.items.sponsor-print.badge'),
      };
  }
}

/**
 * Returns a localized copy of a technical specification module in `LandingSpecsAccordion.vue`.
 */
export function localizeSpecModule(
  mod: LandingSpecModule,
  t: StrictTranslate,
): LandingSpecModule {
  const params = {
    eightBall: t('glossary.eightBall'),
    nineBall: t('glossary.nineBall'),
    tenBall: t('glossary.tenBall'),
    calcutta: t('glossary.calcutta'),
    rack: t('glossary.rack'),
  };
  switch (mod.id) {
    case 'spec-elimination':
      return {
        ...mod,
        title: t('landing.specs.modules.spec-elimination.title'),
        subtitle: t('landing.specs.modules.spec-elimination.subtitle'),
        badge: t('landing.specs.modules.spec-elimination.badge'),
        specs: [
          { label: t('landing.specs.modules.spec-elimination.s1Label'), detail: t('landing.specs.modules.spec-elimination.s1Detail') },
          { label: t('landing.specs.modules.spec-elimination.s2Label'), detail: t('landing.specs.modules.spec-elimination.s2Detail') },
          { label: t('landing.specs.modules.spec-elimination.s3Label'), detail: t('landing.specs.modules.spec-elimination.s3Detail') },
          { label: t('landing.specs.modules.spec-elimination.s4Label'), detail: t('landing.specs.modules.spec-elimination.s4Detail', params) },
        ],
      };
    case 'spec-tables':
      return {
        ...mod,
        title: t('landing.specs.modules.spec-tables.title'),
        subtitle: t('landing.specs.modules.spec-tables.subtitle'),
        badge: t('landing.specs.modules.spec-tables.badge'),
        specs: [
          { label: t('landing.specs.modules.spec-tables.s1Label'), detail: t('landing.specs.modules.spec-tables.s1Detail') },
          { label: t('landing.specs.modules.spec-tables.s2Label'), detail: t('landing.specs.modules.spec-tables.s2Detail') },
          { label: t('landing.specs.modules.spec-tables.s3Label'), detail: t('landing.specs.modules.spec-tables.s3Detail') },
          { label: t('landing.specs.modules.spec-tables.s4Label'), detail: t('landing.specs.modules.spec-tables.s4Detail', params) },
        ],
      };
    case 'spec-display':
      return {
        ...mod,
        title: t('landing.specs.modules.spec-display.title'),
        subtitle: t('landing.specs.modules.spec-display.subtitle'),
        badge: t('landing.specs.modules.spec-display.badge'),
        specs: [
          { label: t('landing.specs.modules.spec-display.s1Label'), detail: t('landing.specs.modules.spec-display.s1Detail') },
          { label: t('landing.specs.modules.spec-display.s2Label'), detail: t('landing.specs.modules.spec-display.s2Detail') },
          { label: t('landing.specs.modules.spec-display.s3Label'), detail: t('landing.specs.modules.spec-display.s3Detail') },
          { label: t('landing.specs.modules.spec-display.s4Label'), detail: t('landing.specs.modules.spec-display.s4Detail') },
        ],
      };
    case 'spec-player':
      return {
        ...mod,
        title: t('landing.specs.modules.spec-player.title'),
        subtitle: t('landing.specs.modules.spec-player.subtitle'),
        badge: t('landing.specs.modules.spec-player.badge'),
        specs: [
          { label: t('landing.specs.modules.spec-player.s1Label'), detail: t('landing.specs.modules.spec-player.s1Detail') },
          { label: t('landing.specs.modules.spec-player.s2Label'), detail: t('landing.specs.modules.spec-player.s2Detail') },
          { label: t('landing.specs.modules.spec-player.s3Label'), detail: t('landing.specs.modules.spec-player.s3Detail', params) },
          { label: t('landing.specs.modules.spec-player.s4Label'), detail: t('landing.specs.modules.spec-player.s4Detail') },
        ],
      };
    case 'spec-clock':
      return {
        ...mod,
        title: t('landing.specs.modules.spec-clock.title'),
        subtitle: t('landing.specs.modules.spec-clock.subtitle'),
        badge: t('landing.specs.modules.spec-clock.badge'),
        specs: [
          { label: t('landing.specs.modules.spec-clock.s1Label'), detail: t('landing.specs.modules.spec-clock.s1Detail') },
          { label: t('landing.specs.modules.spec-clock.s2Label'), detail: t('landing.specs.modules.spec-clock.s2Detail') },
          { label: t('landing.specs.modules.spec-clock.s3Label'), detail: t('landing.specs.modules.spec-clock.s3Detail') },
        ],
      };
    case 'spec-financials':
      return {
        ...mod,
        title: t('landing.specs.modules.spec-financials.title'),
        subtitle: t('landing.specs.modules.spec-financials.subtitle'),
        badge: t('landing.specs.modules.spec-financials.badge'),
        specs: [
          { label: t('landing.specs.modules.spec-financials.s1Label'), detail: t('landing.specs.modules.spec-financials.s1Detail') },
          { label: t('landing.specs.modules.spec-financials.s2Label'), detail: t('landing.specs.modules.spec-financials.s2Detail') },
          { label: t('landing.specs.modules.spec-financials.s3Label'), detail: t('landing.specs.modules.spec-financials.s3Detail') },
          { label: t('landing.specs.modules.spec-financials.s4Label', params), detail: t('landing.specs.modules.spec-financials.s4Detail') },
        ],
      };
    case 'spec-league':
    default:
      return {
        ...mod,
        title: t('landing.specs.modules.spec-league.title', params),
        subtitle: t('landing.specs.modules.spec-league.subtitle'),
        badge: t('landing.specs.modules.spec-league.badge'),
        specs: [
          { label: t('landing.specs.modules.spec-league.s1Label'), detail: t('landing.specs.modules.spec-league.s1Detail') },
          { label: t('landing.specs.modules.spec-league.s2Label'), detail: t('landing.specs.modules.spec-league.s2Detail', params) },
          { label: t('landing.specs.modules.spec-league.s3Label'), detail: t('landing.specs.modules.spec-league.s3Detail') },
          { label: t('landing.specs.modules.spec-league.s4Label'), detail: t('landing.specs.modules.spec-league.s4Detail') },
        ],
      };
  }
}

/**
 * Returns a localized row for `LandingComparisonMatrix.vue`.
 */
export function localizeComparisonRow(
  row: LandingComparisonRow,
  t: StrictTranslate,
): LandingComparisonRow {
  const calcutta = t('glossary.calcutta');
  const mapRow = (
    key: 'cmp-offline' | 'cmp-tables' | 'cmp-tv' | 'cmp-pager' | 'cmp-payouts' | 'cmp-clock' | 'cmp-ads',
  ): LandingComparisonRow => ({
    ...row,
    feature: t(`landing.compare.rows.${key}.feature`, { calcutta }),
    categoryTag: t(`landing.compare.rows.${key}.tag`),
    tableRun: { ...row.tableRun, headline: t(`landing.compare.rows.${key}.trHead`, { calcutta }), detail: t(`landing.compare.rows.${key}.trDetail`, { calcutta }) },
    challonge: { ...row.challonge, headline: t(`landing.compare.rows.${key}.chHead`, { calcutta }), detail: t(`landing.compare.rows.${key}.chDetail`) },
    digitalPool: { ...row.digitalPool, headline: t(`landing.compare.rows.${key}.dpHead`), detail: t(`landing.compare.rows.${key}.dpDetail`, { calcutta }) },
    paperCharts: { ...row.paperCharts, headline: t(`landing.compare.rows.${key}.ppHead`), detail: t(`landing.compare.rows.${key}.ppDetail`) },
  });

  switch (row.id) {
    case 'cmp-offline': return mapRow('cmp-offline');
    case 'cmp-tables': return mapRow('cmp-tables');
    case 'cmp-tv': return mapRow('cmp-tv');
    case 'cmp-pager': return mapRow('cmp-pager');
    case 'cmp-payouts': return mapRow('cmp-payouts');
    case 'cmp-clock': return mapRow('cmp-clock');
    case 'cmp-ads':
    default:
      return mapRow('cmp-ads');
  }
}

/**
 * Returns a localized Anti-Subscription pledge for `LandingPricingSection.vue`.
 */
export function localizePricingPledge(
  pledge: LandingPricingPledge,
  t: StrictTranslate,
): LandingPricingPledge {
  switch (pledge.id) {
    case 'pledge-no-hostage':
      return { ...pledge, title: t('landing.pricing.pledges.pledge-no-hostage.title'), detail: t('landing.pricing.pledges.pledge-no-hostage.detail') };
    case 'pledge-no-ads':
      return { ...pledge, title: t('landing.pricing.pledges.pledge-no-ads.title'), detail: t('landing.pricing.pledges.pledge-no-ads.detail') };
    case 'pledge-precision':
    default:
      return { ...pledge, title: t('landing.pricing.pledges.pledge-precision.title'), detail: t('landing.pricing.pledges.pledge-precision.detail') };
  }
}

/**
 * Returns a localized pricing tier card for `LandingPricingSection.vue`.
 */
export function localizePricingTier(
  tier: LandingPricingTier,
  t: StrictTranslate,
): LandingPricingTier {
  const calcutta = t('glossary.calcutta');
  const mapTier = (
    key: 'tier-community' | 'tier-director' | 'tier-commercial' | 'tier-turnkey-kit',
  ): LandingPricingTier => ({
    ...tier,
    name: t(`landing.pricing.tiers.${key}.name`),
    badge: t(`landing.pricing.tiers.${key}.badge`),
    priceLabel: t(`landing.pricing.tiers.${key}.price`),
    cadenceLabel: t(`landing.pricing.tiers.${key}.cadence`),
    subPriceNote: t(`landing.pricing.tiers.${key}.sub`),
    audience: t(`landing.pricing.tiers.${key}.audience`),
    highlights: [
      t(`landing.pricing.tiers.${key}.h1`),
      t(`landing.pricing.tiers.${key}.h2`),
      t(`landing.pricing.tiers.${key}.h3`, { calcutta }),
      t(`landing.pricing.tiers.${key}.h4`, { calcutta }),
    ],
    ctaLabel: t(`landing.pricing.tiers.${key}.cta`),
  });

  switch (tier.id) {
    case 'tier-community': return mapTier('tier-community');
    case 'tier-director': return mapTier('tier-director');
    case 'tier-commercial': return mapTier('tier-commercial');
    case 'tier-turnkey-kit':
    default:
      return mapTier('tier-turnkey-kit');
  }
}

/**
 * Returns a localized FAQ item for `LandingFaqAccordion.vue`.
 */
export function localizeFaqItem(
  item: LandingFaqItem,
  t: StrictTranslate,
): LandingFaqItem {
  const rack = t('glossary.rack');
  const mapFaq = (
    key: 'faq-wifi' | 'faq-players' | 'faq-tv-hardware' | 'faq-league-rules' | 'faq-ads',
  ): LandingFaqItem => ({
    ...item,
    categoryTag: t(`landing.faq.items.${key}.tag`),
    question: t(`landing.faq.items.${key}.question`),
    answer: t(`landing.faq.items.${key}.answer`, { rack }),
    highlightNote: t(`landing.faq.items.${key}.highlight`),
  });

  switch (item.id) {
    case 'faq-wifi': return mapFaq('faq-wifi');
    case 'faq-players': return mapFaq('faq-players');
    case 'faq-tv-hardware': return mapFaq('faq-tv-hardware');
    case 'faq-league-rules': return mapFaq('faq-league-rules');
    case 'faq-ads':
    default:
      return mapFaq('faq-ads');
  }
}

/**
 * Returns localized labels for a hero playground mode pill.
 */
export function localizePlaygroundMode(
  mode: PlaygroundModeTab,
  t: StrictTranslate,
): PlaygroundModeTab {
  switch (mode.id) {
    case 'bracket':
      return { ...mode, label: t('landing.playground.modes.bracketLabel'), shortLabel: t('landing.playground.modes.bracketShort') };
    case 'payouts':
      return { ...mode, label: t('landing.playground.modes.payoutsLabel'), shortLabel: t('landing.playground.modes.payoutsShort') };
    case 'pager':
      return { ...mode, label: t('landing.playground.modes.pagerLabel'), shortLabel: t('landing.playground.modes.pagerShort') };
    case 'league':
      return { ...mode, label: t('landing.playground.modes.leagueLabel'), shortLabel: t('landing.playground.modes.leagueShort') };
    case 'roi':
    default:
      return { ...mode, label: t('landing.playground.modes.roiLabel'), shortLabel: t('landing.playground.modes.roiShort') };
  }
}

/**
 * Returns localized stage, table, and subtitle labels for a hero playground matchup.
 */
export function localizePlaygroundMatchup(
  match: PlaygroundMatchup,
  t: StrictTranslate,
): PlaygroundMatchup {
  const nineBall = t('glossary.nineBall');
  switch (match.id) {
    case 'm-1':
      return {
        ...match,
        stageLabel: t('landing.playground.queue.m1Stage', { nineBall }),
        tableLabel: t('landing.playground.queue.m1Table'),
        p1Sub: t('landing.playground.queue.m1P1Sub'),
        p2Sub: t('landing.playground.queue.m1P2Sub'),
      };
    case 'm-2':
      return {
        ...match,
        stageLabel: t('landing.playground.queue.m2Stage', { nineBall }),
        tableLabel: t('landing.playground.queue.m2Table'),
        p1Sub: t('landing.playground.queue.m2P1Sub'),
        p2Sub: t('landing.playground.queue.m2P2Sub'),
      };
    case 'm-3':
    default:
      return {
        ...match,
        stageLabel: t('landing.playground.queue.m3Stage', { nineBall }),
        tableLabel: t('landing.playground.queue.m3Table'),
        p1Sub: t('landing.playground.queue.m3P1Sub'),
        p2Sub: t('landing.playground.queue.m3P2Sub'),
      };
  }
}
