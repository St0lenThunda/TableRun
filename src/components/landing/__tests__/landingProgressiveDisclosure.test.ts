import { describe, it, expect } from 'vitest'
import {
  LANDING_CATEGORY_TABS,
  LANDING_FEATURES,
  LANDING_SPEC_MODULES,
  LANDING_COMPARISON_ROWS,
  LANDING_PRICING_PLEDGES,
  LANDING_PRICING_TIERS,
  LANDING_FAQ_ITEMS,
} from '../../../data/landingFeatures'

describe('Landing Page Progressive Disclosure Registry', () => {
  it('defines all 5 category tabs (4 focused domains + all)', () => {
    const ids = LANDING_CATEGORY_TABS.map((t) => t.id)
    expect(ids).toEqual(['tournaments', 'league', 'financials', 'ecosystem', 'all'])
  })

  it('allocates exactly 3 compact feature cards per domain (12 total)', () => {
    expect(LANDING_FEATURES).toHaveLength(12)
    expect(LANDING_FEATURES.filter((f) => f.category === 'tournaments')).toHaveLength(3)
    expect(LANDING_FEATURES.filter((f) => f.category === 'league')).toHaveLength(3)
    expect(LANDING_FEATURES.filter((f) => f.category === 'financials')).toHaveLength(3)
    expect(LANDING_FEATURES.filter((f) => f.category === 'ecosystem')).toHaveLength(3)
  })

  it('keeps surface summaries concise while storing 4 revealable technical bullets per card', () => {
    for (const feature of LANDING_FEATURES) {
      // Surface summary should be a single concise sentence (< 160 chars) to prevent overload
      expect(feature.summary.length).toBeLessThan(160)
      // Revealable disclosure body provides 4 technical bullets + a rulebook callout
      expect(feature.bulletPoints).toHaveLength(4)
      expect(feature.rulebookNote.length).toBeGreaterThan(20)
    }
  })

  it('provides 7 comprehensive specification modules for the Under-the-Hood drawer', () => {
    expect(LANDING_SPEC_MODULES).toHaveLength(7)
    for (const mod of LANDING_SPEC_MODULES) {
      expect(mod.code).toMatch(/^MOD-0[1-7]$/)
      expect(mod.specs.length).toBeGreaterThanOrEqual(3)
    }
  })

  it('provides 7 head-to-head competitive comparison rows across TableRun, Challonge, DigitalPool, and Paper Charts', () => {
    expect(LANDING_COMPARISON_ROWS).toHaveLength(7)
    for (const row of LANDING_COMPARISON_ROWS) {
      expect(row.tableRun.status).toBe('win')
      expect(row.challonge.headline.length).toBeGreaterThan(3)
      expect(row.digitalPool.headline.length).toBeGreaterThan(3)
      expect(row.paperCharts.headline.length).toBeGreaterThan(3)
    }
  })

  it('provides cost-anchored Anti-Subscription pricing tiers and 5 objection-killing FAQ items', () => {
    expect(LANDING_PRICING_PLEDGES).toHaveLength(3)
    expect(LANDING_PRICING_TIERS).toHaveLength(4)
    for (const tier of LANDING_PRICING_TIERS) {
      // Never use .99 or 9-ending retail charm pricing
      expect(tier.priceLabel).not.toMatch(/9$|\.99/)
      expect(tier.highlights).toHaveLength(4)
    }

    expect(LANDING_FAQ_ITEMS).toHaveLength(5)
    for (const faq of LANDING_FAQ_ITEMS) {
      expect(faq.question.endsWith('?')).toBe(true)
      expect(faq.answer.length).toBeGreaterThan(40)
    }
  })

  it('never leaks internal #owner / #admin capabilities into customer-facing landing copy', () => {
    const serialized = JSON.stringify({
      tabs: LANDING_CATEGORY_TABS,
      features: LANDING_FEATURES,
      specs: LANDING_SPEC_MODULES,
      comparison: LANDING_COMPARISON_ROWS,
      pledges: LANDING_PRICING_PLEDGES,
      pricing: LANDING_PRICING_TIERS,
      faq: LANDING_FAQ_ITEMS,
    }).toLowerCase()

    expect(serialized).not.toContain('#owner')
    expect(serialized).not.toContain('#admin')
    expect(serialized).not.toContain('kill code')
    expect(serialized).not.toContain('dead-man')
    expect(serialized).not.toContain('warehouse stock')
    expect(serialized).not.toContain('batch mint')
  })
})

