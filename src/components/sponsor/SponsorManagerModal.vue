<script setup lang="ts">
/**
 * @file SponsorManagerModal.vue
 * @description Input interface and asset manager for venue sponsors and demo advertising features.
 * Allows directors and venue operators to upload logo assets, set promo codes,
 * assign display zones, and toggle master Demo Mode.
 */

import { ref } from 'vue';
import { useSponsorStore } from '../../stores/sponsorStore';
import { useDisplayStore } from '../../stores/displayStore';
import type { VenueSponsor, SponsorZone, SponsorCategory } from '../../types/sponsor';
import {
  X,
  Plus,
  Trash2,
  Tv,
  Smartphone,
  Sparkles,
  Upload,
  Layers,
  Wrench,
  Pizza,
  Trophy,
  Beer,
  Car,
  DollarSign,
  Tag,
  Phone,
} from 'lucide-vue-next';

const sponsorStore = useSponsorStore();
const displayStore = useDisplayStore();

// Form State
const businessName = ref('');
const tagline = ref('');
const category = ref<SponsorCategory>('CUE_REPAIR');
const zone = ref<SponsorZone>('ALL');
const contactInfo = ref('');
const promoCode = ref('');
const targetUrl = ref('');
const addedMoney = ref<number>(0);
const durationSeconds = ref<number>(12);
const presetIcon = ref('Sparkles');
const logoDataUrl = ref<string>('');
const isEditing = ref(false);
const editingId = ref<string | null>(null);

function resetForm() {
  businessName.value = '';
  tagline.value = '';
  category.value = 'CUE_REPAIR';
  zone.value = 'ALL';
  contactInfo.value = '';
  promoCode.value = '';
  targetUrl.value = '';
  addedMoney.value = 0;
  durationSeconds.value = 12;
  presetIcon.value = 'Sparkles';
  logoDataUrl.value = '';
  isEditing.value = false;
  editingId.value = null;
}

function handleImageUpload(e: Event) {
  const target = e.target as HTMLInputElement;
  const file = target.files?.[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = (event) => {
    logoDataUrl.value = (event.target?.result as string) || '';
  };
  reader.readAsDataURL(file);
}

function removeLogo() {
  logoDataUrl.value = '';
}

function editSponsor(item: VenueSponsor) {
  isEditing.value = true;
  editingId.value = item.id;
  businessName.value = item.businessName;
  tagline.value = item.tagline;
  category.value = item.category;
  zone.value = item.zone;
  contactInfo.value = item.contactInfo || '';
  promoCode.value = item.promoCode || '';
  targetUrl.value = item.targetUrl || '';
  addedMoney.value = item.addedMoneyContribution || 0;
  durationSeconds.value = item.durationSeconds || 12;
  presetIcon.value = item.presetIcon || 'Sparkles';
  logoDataUrl.value = item.logoDataUrl || '';
  sponsorStore.activeManagerTab = 'create';
}

function handleSave() {
  if (!businessName.value.trim() || !tagline.value.trim()) return;

  const payload = {
    businessName: businessName.value.trim(),
    tagline: tagline.value.trim(),
    category: category.value,
    zone: zone.value,
    contactInfo: contactInfo.value.trim() || undefined,
    promoCode: promoCode.value.trim() || undefined,
    targetUrl: targetUrl.value.trim() || undefined,
    addedMoneyContribution: Number(addedMoney.value) || 0,
    durationSeconds: Number(durationSeconds.value) || 12,
    presetIcon: presetIcon.value,
    logoDataUrl: logoDataUrl.value || undefined,
    isActive: true,
  };

  if (isEditing.value && editingId.value) {
    sponsorStore.updateSponsor(editingId.value, payload);
  } else {
    sponsorStore.addSponsor(payload);
  }

  resetForm();
  sponsorStore.activeManagerTab = 'inventory';
}

function previewBarTv() {
  sponsorStore.closeManager();
  displayStore.toggleTvMode(true);
}

function previewPlayerPortal() {
  sponsorStore.closeManager();
  displayStore.togglePlayerMode(true);
}
</script>

<template>
  <div v-if="sponsorStore.isManagerOpen" class="modal-backdrop" @click.self="sponsorStore.closeManager">
    <div class="modal-card">
      <!-- Modal Header -->
      <div class="modal-header">
        <div class="header-left">
          <div class="icon-circle">
            <Sparkles :size="18" class="text-cyan" />
          </div>
          <div>
            <h2 class="modal-title">Sponsor & Ad Asset Manager</h2>
            <p class="modal-subtitle">Configure overhead Bar TV and Mobile Player Portal advertising</p>
          </div>
        </div>

        <div class="header-right">
          <!-- Master Demo Mode Switch -->
          <button
            type="button"
            class="demo-mode-toggle"
            :class="{ active: sponsorStore.isDemoMode }"
            :title="sponsorStore.isDemoMode ? 'Click to turn Demo Mode OFF' : 'Click to turn Demo Mode ON'"
            @click="sponsorStore.toggleDemoMode()"
          >
            <Sparkles :size="13" />
            <span>Demo Mode: {{ sponsorStore.isDemoMode ? 'ON' : 'OFF' }}</span>
          </button>

          <button type="button" class="btn-close" aria-label="Close" @click="sponsorStore.closeManager">
            <X :size="18" />
          </button>
        </div>
      </div>

      <!-- Segmented Navigation Tabs & Fast Actions -->
      <div class="modal-toolbar">
        <div class="tab-strip">
          <button
            type="button"
            class="tab-btn"
            :class="{ active: sponsorStore.activeManagerTab === 'inventory' }"
            @click="sponsorStore.activeManagerTab = 'inventory'"
          >
            <Layers :size="13" />
            <span>Sponsors ({{ sponsorStore.sponsors.length }})</span>
          </button>
          <button
            type="button"
            class="tab-btn"
            :class="{ active: sponsorStore.activeManagerTab === 'create' }"
            @click="() => { resetForm(); sponsorStore.activeManagerTab = 'create'; }"
          >
            <Plus :size="13" />
            <span>{{ isEditing ? 'Edit Sponsor' : '+ Add Sponsor' }}</span>
          </button>
        </div>

        <div class="quick-actions">
          <button
            type="button"
            class="btn-action btn-load-demo"
            title="Load 5 realistic cue-sports sponsors"
            @click="sponsorStore.loadDemoSponsors"
          >
            <Sparkles :size="12" />
            <span>Load Demo Presets</span>
          </button>

          <button
            type="button"
            class="btn-action"
            title="Preview on Overhead Bar TV (#display)"
            @click="previewBarTv"
          >
            <Tv :size="12" />
            <span>Preview TV</span>
          </button>

          <button
            type="button"
            class="btn-action"
            title="Preview on Mobile Player Portal (#player)"
            @click="previewPlayerPortal"
          >
            <Smartphone :size="12" />
            <span>Preview Portal</span>
          </button>
        </div>
      </div>

      <!-- Modal Body -->
      <div class="modal-body">
        <!-- TAB 1: INVENTORY LIST -->
        <div v-if="sponsorStore.activeManagerTab === 'inventory'" class="inventory-view">
          <div v-if="sponsorStore.sponsors.length === 0" class="empty-state">
            <Sparkles :size="36" class="text-muted" />
            <h3>No Sponsors Added Yet</h3>
            <p>Add custom local sponsors or click below to load ready-to-demo presets.</p>
            <button type="button" class="btn-primary" @click="sponsorStore.loadDemoSponsors">
              <Sparkles :size="14" />
              <span>Load Demo Sponsors</span>
            </button>
          </div>

          <div v-else class="sponsors-grid">
            <div
              v-for="item in sponsorStore.sponsors"
              :key="item.id"
              class="sponsor-item-card"
              :class="{ inactive: !item.isActive }"
            >
              <div class="item-header">
                <div class="item-brand">
                  <img v-if="item.logoDataUrl" :src="item.logoDataUrl" alt="logo" class="item-thumb" />
                  <div v-else class="item-icon-box">
                    <component
                      :is="item.presetIcon === 'Wrench' ? Wrench : item.presetIcon === 'Pizza' ? Pizza : item.presetIcon === 'Trophy' ? Trophy : item.presetIcon === 'Beer' ? Beer : item.presetIcon === 'Car' ? Car : Sparkles"
                      :size="16"
                      class="text-cyan"
                    />
                  </div>
                  <div>
                    <h4 class="item-title">{{ item.businessName }}</h4>
                    <span class="zone-badge">{{ item.zone }}</span>
                  </div>
                </div>

                <div class="item-actions">
                  <label class="toggle-switch" title="Toggle active status">
                    <input
                      type="checkbox"
                      :checked="item.isActive"
                      @change="sponsorStore.toggleSponsorActive(item.id)"
                    />
                    <span class="slider"></span>
                  </label>
                  <button type="button" class="btn-icon" title="Edit Sponsor" @click="editSponsor(item)">
                    ✏️
                  </button>
                  <button
                    type="button"
                    class="btn-icon text-red"
                    title="Delete Sponsor"
                    @click="sponsorStore.deleteSponsor(item.id)"
                  >
                    <Trash2 :size="13" />
                  </button>
                </div>
              </div>

              <p class="item-tagline">{{ item.tagline }}</p>

              <div class="item-footer">
                <span v-if="item.contactInfo" class="meta-pill"><Phone :size="10" /> {{ item.contactInfo }}</span>
                <span v-if="item.promoCode" class="meta-pill promo"><Tag :size="10" /> {{ item.promoCode }}</span>
                <span v-if="item.addedMoneyContribution" class="meta-pill money"><DollarSign :size="10" /> ${{ item.addedMoneyContribution }} Added</span>
              </div>
            </div>
          </div>
        </div>

        <!-- TAB 2: CREATE / EDIT SPONSOR -->
        <div v-else class="create-view">
          <form class="sponsor-form" @submit.prevent="handleSave">
            <div class="form-row">
              <div class="form-group flex-2">
                <label>Business Name *</label>
                <input
                  v-model="businessName"
                  type="text"
                  placeholder="e.g. Fast Freddy's Cue Repair"
                  required
                />
              </div>

              <div class="form-group flex-1">
                <label>Category</label>
                <select v-model="category">
                  <option value="CUE_REPAIR">Cue Repair & Service</option>
                  <option value="CUSTOM_CUES">Custom Cues & Gear</option>
                  <option value="FOOD_DRINK">Food & Dining</option>
                  <option value="VENUE_SPECIALS">House / Bar Specials</option>
                  <option value="TRADES_AUTO">Local Trades & Auto</option>
                  <option value="COMMUNITY">Community Partner</option>
                </select>
              </div>
            </div>

            <div class="form-group">
              <label>Tagline / Promo Offer *</label>
              <input
                v-model="tagline"
                type="text"
                placeholder="e.g. Tip retipping & shaft cleaning on-site tonight!"
                required
              />
            </div>

            <div class="form-row">
              <div class="form-group flex-1">
                <label>Display Zone</label>
                <select v-model="zone">
                  <option value="ALL">All Surfaces (TV + Mobile)</option>
                  <option value="TV_HEADER">Bar TV Title Header</option>
                  <option value="TV_GRID_CARD">Bar TV Table Grid Card</option>
                  <option value="TV_TICKER">Bar TV Bottom Ticker</option>
                  <option value="PLAYER_PORTAL">Mobile Player Portal Only</option>
                </select>
              </div>

              <div class="form-group flex-1">
                <label>Contact Phone / Text</label>
                <input v-model="contactInfo" type="text" placeholder="e.g. (555) 234-5678" />
              </div>

              <div class="form-group flex-1">
                <label>Promo Code</label>
                <input v-model="promoCode" type="text" placeholder="e.g. RUN15" />
              </div>
            </div>

            <div class="form-row">
              <div class="form-group flex-2">
                <label>Website URL (optional)</label>
                <input v-model="targetUrl" type="url" placeholder="https://example.com" />
              </div>

              <div class="form-group flex-1">
                <label>Added Money Contribution ($)</label>
                <input v-model.number="addedMoney" type="number" min="0" placeholder="0" />
              </div>
            </div>

            <!-- Asset Logo / Icon Selection -->
            <div class="form-group">
              <label>Logo Asset (Offline Base64) or Preset Icon</label>
              <div class="asset-selector">
                <div class="upload-zone">
                  <label class="btn-upload">
                    <Upload :size="13" />
                    <span>Upload Image (PNG/SVG)</span>
                    <input type="file" accept="image/*" class="sr-only" @change="handleImageUpload" />
                  </label>
                  <span v-if="logoDataUrl" class="logo-preview-badge">
                    <img :src="logoDataUrl" alt="logo preview" class="preview-thumb" />
                    <button type="button" class="btn-clear-logo" @click="removeLogo">✕</button>
                  </span>
                </div>

                <div class="preset-icons-row">
                  <span class="icon-label">Or Preset:</span>
                  <button
                    v-for="iconName in ['Wrench', 'Pizza', 'Trophy', 'Beer', 'Car', 'Sparkles']"
                    :key="iconName"
                    type="button"
                    class="btn-preset-icon"
                    :class="{ selected: presetIcon === iconName && !logoDataUrl }"
                    @click="presetIcon = iconName"
                  >
                    <component
                      :is="iconName === 'Wrench' ? Wrench : iconName === 'Pizza' ? Pizza : iconName === 'Trophy' ? Trophy : iconName === 'Beer' ? Beer : iconName === 'Car' ? Car : Sparkles"
                      :size="14"
                    />
                  </button>
                </div>
              </div>
            </div>

            <div class="form-actions">
              <button type="button" class="btn-secondary" @click="sponsorStore.activeManagerTab = 'inventory'">
                Cancel
              </button>
              <button type="submit" class="btn-primary">
                {{ isEditing ? 'Update Sponsor' : 'Save Sponsor Asset' }}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped src="./sponsorManagerModal.css"></style>
