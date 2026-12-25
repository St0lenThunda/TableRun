<script setup lang="ts">
/**
 * @file OwnerSalesKitTab.vue
 * @description Commercial Sales Kit & Printable Field Collateral launcher inside Owner Admin (#owner).
 * Links directly to print-ready HTML/PDF one-pagers, QR table tents, and cold walk-in scripts served from /sales/.
 */

import { Briefcase, ExternalLink, FileText, Printer } from 'lucide-vue-next';

interface SalesAsset {
  title: string;
  description: string;
  href: string;
  badge: string;
  kind: 'print' | 'guide';
}

const SALES_ASSETS: SalesAsset[] = [
  {
    title: 'Full 6-Page Commercial Sales Packet',
    description: 'Complete overview with 2x product screenshots, pricing tiers, and Page 6 QR placard.',
    href: '/sales/TableRun_Sales_Packet.html',
    badge: '6-Page PDF',
    kind: 'print',
  },
  {
    title: 'Bar Owner 1-Page ROI Calculator',
    description: 'Interactive bar-tab, dwell-time, and sponsor revenue calculator with 1-page print mode.',
    href: '/sales/Bar_Owner_ROI_One_Pager.html',
    badge: 'Interactive PDF',
    kind: 'print',
  },
  {
    title: 'Turnkey TD-in-a-Box Agreement',
    description: 'Ready-to-sign 1-page venue pilot agreement, 100% bar-tab terms, and floor checklist.',
    href: '/sales/Turnkey_TD_Agreement_One_Pager.html',
    badge: '1-Page PDF',
    kind: 'print',
  },
  {
    title: 'Local Sponsor Media Kit & Rate Card',
    description: 'Bar TV and mobile banner ad rate card ($38–$220) with live screen previews.',
    href: '/sales/Sponsor_Media_Kit_One_Pager.html',
    badge: '1-Page PDF',
    kind: 'print',
  },
  {
    title: 'Competitor Battle Card',
    description: 'Side-by-side comparison of TableRun vs. Challonge vs. Paper/Whiteboard.',
    href: '/sales/Competitor_Battle_Card.html',
    badge: '1-Page PDF',
    kind: 'print',
  },
  {
    title: 'Printable Table Tent & Coasters',
    description: '4×6" acrylic tent insert and 3.3" beer coaster templates with scannable Player QR.',
    href: '/sales/Printable_Table_Tent_and_Coasters.html',
    badge: 'Print Cutout',
    kind: 'print',
  },
  {
    title: 'Cold Walk-In Field Kit & Script',
    description: 'What to pack, best walk-in hours, 30-second opener, 60-second tablet demo, and objections.',
    href: '/sales/Cold_Walk_In_Kit_and_Script.md',
    badge: 'Field Script',
    kind: 'guide',
  },
  {
    title: '4-Audience Portable Pitch Scripts',
    description: 'Quick-reference scripts for bar owners, pool hall managers, TDs, and local sponsors.',
    href: '/sales/Audience_Pitch_Scripts.md',
    badge: 'Scripts',
    kind: 'guide',
  },
];
</script>

<template>
  <div>
    <div style="margin-bottom: 20px;">
      <h2 style="font-size: 20px; font-weight: 800; margin: 0; display: flex; align-items: center; gap: 8px;">
        <Briefcase :size="20" class="text-emerald-400" /> Field Sales Kit &amp; Printable Collateral
      </h2>
      <p style="font-size: 13px; color: #94a3b8; margin: 4px 0 0 0;">
        Open any packet or one-pager in a new tab to print onsite or save as PDF.
      </p>
    </div>

    <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 14px;">
      <div v-for="item in SALES_ASSETS" :key="item.href" class="owner-card" style="display: flex; flex-direction: column; justify-content: space-between; gap: 12px;">
        <div>
          <div style="display: flex; justify-content: space-between; align-items: flex-start; gap: 8px; margin-bottom: 6px;">
            <h3 style="font-size: 15px; font-weight: 800; margin: 0; color: #f8fafc;">{{ item.title }}</h3>
            <span
              style="font-size: 10px; font-weight: 800; padding: 3px 8px; border-radius: 999px; white-space: nowrap;"
              :style="{
                background: item.kind === 'print' ? 'rgba(16, 185, 129, 0.16)' : 'rgba(56, 189, 248, 0.16)',
                color: item.kind === 'print' ? '#34d399' : '#38bdf8',
              }"
            >
              {{ item.badge }}
            </span>
          </div>
          <p style="font-size: 13px; color: #cbd5e1; margin: 0; line-height: 1.45;">
            {{ item.description }}
          </p>
        </div>

        <a
          :href="item.href"
          target="_blank"
          rel="noopener noreferrer"
          class="owner-btn owner-btn-primary"
          style="min-height: 44px; text-decoration: none; justify-content: center;"
        >
          <Printer v-if="item.kind === 'print'" :size="15" />
          <FileText v-else :size="15" />
          <span>{{ item.kind === 'print' ? 'Open Printable Sheet' : 'Open Field Script' }}</span>
          <ExternalLink :size="14" />
        </a>
      </div>
    </div>
  </div>
</template>
