<script setup lang="ts">
/**
 * @file OwnerVenueOverviewPanel.vue
 * @description Structured 2-card Overview layout for an active venue profile:
 * 1) Facility & Contact Intel
 * 2) Network, Broadcast Slug & League Kit
 */

import type { VenueProfile } from '../../types/owner';
import { getLeagueKit } from '../../leagues';
import { getLocalizedLeagueKit } from '../../leagues/kits/builtInKits';
import { useAppI18n } from '../../i18n';
import { Building2, Wifi, Copy, Phone, Mail, MapPin, Trophy, Globe } from 'lucide-vue-next';

const { t } = useAppI18n();

defineProps<{
  venue: VenueProfile;
  copiedWifi: boolean;
}>();

const emit = defineEmits<{
  (e: 'copy-wifi'): void;
}>();
</script>

<template>
  <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 16px;">
    <!-- Card 1: Facility & Contact -->
    <div class="owner-card" style="margin-bottom: 0;">
      <div class="owner-card-header">
        <h3 class="owner-card-title"><Building2 :size="18" /> {{ t('owner.overview.facilityTitle') }}</h3>
      </div>

      <div style="display: flex; flex-direction: column; gap: 14px;">
        <div style="display: flex; align-items: flex-start; gap: 10px;">
          <MapPin :size="16" color="#94a3b8" style="margin-top: 2px; flex-shrink: 0;" />
          <div>
            <div style="font-size: 11px; text-transform: uppercase; color: #94a3b8; font-weight: 700;">{{ t('owner.overview.address') }}</div>
            <div style="font-size: 14px; font-weight: 600; color: #f8fafc; margin-top: 2px;">
              {{ venue.address || t('owner.overview.notSpecified') }}
            </div>
          </div>
        </div>

        <div style="display: flex; align-items: flex-start; gap: 10px;">
          <Phone :size="16" color="#94a3b8" style="margin-top: 2px; flex-shrink: 0;" />
          <div>
            <div style="font-size: 11px; text-transform: uppercase; color: #94a3b8; font-weight: 700;">{{ t('owner.overview.primaryContact') }}</div>
            <div style="font-size: 14px; font-weight: 600; color: #f8fafc; margin-top: 2px;">
              {{ venue.contactName || t('owner.common.none') }}
              <span v-if="venue.contactPhone" style="color: #cbd5e1; font-size: 13px;"> · {{ venue.contactPhone }}</span>
            </div>
          </div>
        </div>

        <div v-if="venue.contactEmail" style="display: flex; align-items: flex-start; gap: 10px;">
          <Mail :size="16" color="#94a3b8" style="margin-top: 2px; flex-shrink: 0;" />
          <div>
            <div style="font-size: 11px; text-transform: uppercase; color: #94a3b8; font-weight: 700;">{{ t('owner.overview.email') }}</div>
            <div style="font-size: 14px; font-weight: 600; color: #f8fafc; margin-top: 2px;">
              {{ venue.contactEmail }}
            </div>
          </div>
        </div>

        <div
          v-if="venue.notes"
          style="padding-top: 12px; border-top: 1px solid rgba(148, 163, 184, 0.16); font-size: 13px; color: #cbd5e1;"
        >
          <strong style="color: #94a3b8;">{{ t('owner.overview.notesLabel') }}</strong> {{ venue.notes }}
        </div>
      </div>
    </div>

    <!-- Card 2: Network & League Defaults -->
    <div class="owner-card" style="margin-bottom: 0;">
      <div class="owner-card-header">
        <h3 class="owner-card-title"><Wifi :size="18" color="#38bdf8" /> {{ t('owner.overview.networkTitle') }}</h3>
      </div>

      <div style="display: flex; flex-direction: column; gap: 14px;">
        <div>
          <div style="font-size: 11px; text-transform: uppercase; color: #94a3b8; font-weight: 700;">{{ t('owner.overview.broadcastSlug') }}</div>
          <div style="font-size: 14px; font-weight: 700; color: #7dd3fc; margin-top: 2px;">
            #{{ venue.slug }}
          </div>
        </div>

        <div>
          <div style="font-size: 11px; text-transform: uppercase; color: #94a3b8; font-weight: 700;">{{ t('owner.overview.wifiNetwork') }}</div>
          <div style="display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-top: 4px; flex-wrap: wrap;">
            <span style="font-size: 14px; font-weight: 600; color: #f8fafc;">
              {{ venue.wifiSsid || t('owner.overview.noneConfigured') }}
            </span>
            <button
              v-if="venue.wifiSsid"
              type="button"
              class="owner-btn owner-btn-secondary"
              style="min-height: 44px; padding: 0 14px; font-size: 12px;"
              @click="emit('copy-wifi')"
            >
              <Copy :size="14" /> {{ copiedWifi ? t('owner.common.copied') : t('owner.overview.copyWifi') }}
            </button>
          </div>
        </div>

        <div style="display: flex; align-items: flex-start; gap: 10px;">
          <Trophy :size="16" color="#fbbf24" style="margin-top: 2px; flex-shrink: 0;" />
          <div>
            <div style="font-size: 11px; text-transform: uppercase; color: #94a3b8; font-weight: 700;">{{ t('owner.overview.leagueKit') }}</div>
            <div style="font-size: 14px; font-weight: 600; color: #f8fafc; margin-top: 2px;">
              {{ getLocalizedLeagueKit(getLeagueKit(venue.leagueKitId || 'champs-8ball-10pt'), t).name }}
            </div>
          </div>
        </div>

        <div style="display: flex; align-items: flex-start; gap: 10px;">
          <Globe :size="16" color="#38bdf8" style="margin-top: 2px; flex-shrink: 0;" />
          <div>
            <div style="font-size: 11px; text-transform: uppercase; color: #94a3b8; font-weight: 700;">{{ t('owner.overview.tvLanguage') }}</div>
            <div style="font-size: 14px; font-weight: 600; color: #f8fafc; margin-top: 2px;">
              {{ venue.defaultDisplayLocale === 'es' ? t('owner.venues.localeSpanish') : t('owner.venues.localeEnglish') }}
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
