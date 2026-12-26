<script setup lang="ts">
/**
 * @file OwnerSalesKitTab.vue
 * @description Commercial Sales Kit & Printable Field Collateral launcher inside Owner Admin (#owner).
 * Links directly to print-ready HTML/PDF one-pagers, QR table tents, and cold walk-in scripts served from /sales/.
 */

import { computed } from 'vue';
import { useAppI18n } from '../../i18n';
import { Briefcase, ExternalLink, FileText, Printer } from 'lucide-vue-next';

interface SalesAsset {
  title: string;
  description: string;
  href: string;
  badge: string;
  kind: 'print' | 'guide';
}

const { t } = useAppI18n();

const salesAssets = computed<SalesAsset[]>(() => [
  {
    title: t('owner.salesKit.assets.packetTitle'),
    description: t('owner.salesKit.assets.packetDesc'),
    href: '/sales/TableRun_Sales_Packet.html',
    badge: t('owner.salesKit.assets.packetBadge'),
    kind: 'print',
  },
  {
    title: t('owner.salesKit.assets.roiTitle'),
    description: t('owner.salesKit.assets.roiDesc'),
    href: '/sales/Bar_Owner_ROI_One_Pager.html',
    badge: t('owner.salesKit.assets.roiBadge'),
    kind: 'print',
  },
  {
    title: t('owner.salesKit.assets.agreementTitle'),
    description: t('owner.salesKit.assets.agreementDesc'),
    href: '/sales/Turnkey_TD_Agreement_One_Pager.html',
    badge: t('owner.salesKit.assets.agreementBadge'),
    kind: 'print',
  },
  {
    title: t('owner.salesKit.assets.mediaKitTitle'),
    description: t('owner.salesKit.assets.mediaKitDesc'),
    href: '/sales/Sponsor_Media_Kit_One_Pager.html',
    badge: t('owner.salesKit.assets.mediaKitBadge'),
    kind: 'print',
  },
  {
    title: t('owner.salesKit.assets.battleCardTitle'),
    description: t('owner.salesKit.assets.battleCardDesc'),
    href: '/sales/Competitor_Battle_Card.html',
    badge: t('owner.salesKit.assets.battleCardBadge'),
    kind: 'print',
  },
  {
    title: t('owner.salesKit.assets.tableTentTitle'),
    description: t('owner.salesKit.assets.tableTentDesc'),
    href: '/sales/Printable_Table_Tent_and_Coasters.html',
    badge: t('owner.salesKit.assets.tableTentBadge'),
    kind: 'print',
  },
  {
    title: t('owner.salesKit.assets.walkInTitle'),
    description: t('owner.salesKit.assets.walkInDesc'),
    href: '/sales/Cold_Walk_In_Kit_and_Script.md',
    badge: t('owner.salesKit.assets.walkInBadge'),
    kind: 'guide',
  },
  {
    title: t('owner.salesKit.assets.pitchTitle'),
    description: t('owner.salesKit.assets.pitchDesc'),
    href: '/sales/Audience_Pitch_Scripts.md',
    badge: t('owner.salesKit.assets.pitchBadge'),
    kind: 'guide',
  },
]);
</script>

<template>
  <div>
    <div style="margin-bottom: 20px;">
      <h2 style="font-size: 20px; font-weight: 800; margin: 0; display: flex; align-items: center; gap: 8px;">
        <Briefcase :size="20" class="text-emerald-400" /> {{ t('owner.salesKit.title') }}
      </h2>
      <p style="font-size: 13px; color: #94a3b8; margin: 4px 0 0 0;">
        {{ t('owner.salesKit.subtitle') }}
      </p>
    </div>

    <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 14px;">
      <div v-for="item in salesAssets" :key="item.href" class="owner-card" style="display: flex; flex-direction: column; justify-content: space-between; gap: 12px;">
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
          <span>{{ item.kind === 'print' ? t('owner.salesKit.openPrintable') : t('owner.salesKit.openScript') }}</span>
          <ExternalLink :size="14" />
        </a>
      </div>
    </div>
  </div>
</template>
