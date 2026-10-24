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

<style scoped>
.modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.75);
  backdrop-filter: blur(8px);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
  padding: 16px;
}

.modal-card {
  width: 100%;
  max-width: 780px;
  max-height: 90vh;
  background: #0b101d;
  border: 1px solid rgba(56, 189, 248, 0.25);
  border-radius: 14px;
  display: flex;
  flex-direction: column;
  box-shadow: 0 20px 50px rgba(0, 0, 0, 0.7);
  overflow: hidden;
}

.modal-header {
  padding: 16px 20px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
}

.header-left {
  display: flex;
  align-items: center;
  gap: 12px;
}

.icon-circle {
  width: 36px;
  height: 36px;
  border-radius: 10px;
  background: rgba(56, 189, 248, 0.12);
  display: flex;
  align-items: center;
  justify-content: center;
}

.modal-title {
  margin: 0;
  font-size: 16px;
  font-weight: 800;
  color: #f1f5f9;
}

.modal-subtitle {
  margin: 2px 0 0 0;
  font-size: 11px;
  color: #94a3b8;
}

.header-right {
  display: flex;
  align-items: center;
  gap: 10px;
}

.demo-mode-toggle {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  border-radius: 8px;
  font-size: 11px;
  font-weight: 800;
  cursor: pointer;
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(255, 255, 255, 0.12);
  color: #94a3b8;
  transition: all 0.2s ease;
}

.demo-mode-toggle.active {
  background: rgba(56, 189, 248, 0.18);
  border-color: rgba(56, 189, 248, 0.4);
  color: #38bdf8;
  box-shadow: 0 0 12px rgba(56, 189, 248, 0.25);
}

.btn-close {
  background: transparent;
  border: none;
  color: #94a3b8;
  cursor: pointer;
  padding: 6px;
}

.btn-close:hover {
  color: #fff;
}

.modal-toolbar {
  padding: 10px 20px;
  background: rgba(2, 6, 23, 0.6);
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-bottom: 1px solid rgba(255, 255, 255, 0.06);
  flex-wrap: wrap;
  gap: 10px;
}

.tab-strip {
  display: flex;
  gap: 6px;
}

.tab-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 12px;
  border-radius: 6px;
  background: transparent;
  border: 1px solid transparent;
  color: #94a3b8;
  font-size: 11px;
  font-weight: 700;
  cursor: pointer;
}

.tab-btn.active {
  background: rgba(56, 189, 248, 0.14);
  border-color: rgba(56, 189, 248, 0.25);
  color: #38bdf8;
}

.quick-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.btn-action {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 5px 10px;
  border-radius: 6px;
  font-size: 11px;
  font-weight: 700;
  cursor: pointer;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.1);
  color: #cbd5e1;
}

.btn-action:hover {
  background: rgba(255, 255, 255, 0.1);
}

.btn-load-demo {
  background: rgba(245, 158, 11, 0.12);
  border-color: rgba(245, 158, 11, 0.3);
  color: #fbbf24;
}

.modal-body {
  flex: 1;
  overflow-y: auto;
  padding: 20px;
}

.sponsors-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
  gap: 14px;
}

.sponsor-item-card {
  background: rgba(15, 23, 42, 0.7);
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 10px;
  padding: 12px 14px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.sponsor-item-card.inactive {
  opacity: 0.5;
}

.item-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.item-brand {
  display: flex;
  align-items: center;
  gap: 10px;
}

.item-thumb {
  width: 32px;
  height: 32px;
  object-fit: contain;
  border-radius: 6px;
  background: #fff;
}

.item-icon-box {
  width: 32px;
  height: 32px;
  border-radius: 6px;
  background: rgba(56, 189, 248, 0.12);
  display: flex;
  align-items: center;
  justify-content: center;
}

.item-title {
  margin: 0;
  font-size: 13px;
  font-weight: 800;
  color: #f1f5f9;
}

.zone-badge {
  font-size: 9px;
  font-weight: 800;
  color: #38bdf8;
  background: rgba(56, 189, 248, 0.12);
  padding: 1px 5px;
  border-radius: 3px;
}

.item-actions {
  display: flex;
  align-items: center;
  gap: 6px;
}

.btn-icon {
  background: transparent;
  border: none;
  cursor: pointer;
  color: #94a3b8;
  padding: 4px;
}

.btn-icon:hover {
  color: #fff;
}

.text-red:hover {
  color: #f87171;
}

.item-tagline {
  margin: 0;
  font-size: 11px;
  color: #94a3b8;
  line-height: 1.35;
}

.item-footer {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.meta-pill {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 10px;
  font-weight: 700;
  padding: 2px 6px;
  border-radius: 4px;
  background: rgba(255, 255, 255, 0.06);
  color: #cbd5e1;
}

.meta-pill.promo {
  color: #fbbf24;
  background: rgba(245, 158, 11, 0.12);
}

.meta-pill.money {
  color: #34d399;
  background: rgba(16, 185, 129, 0.12);
}

/* Switch */
.toggle-switch {
  position: relative;
  display: inline-block;
  width: 32px;
  height: 18px;
}

.toggle-switch input {
  opacity: 0;
  width: 0;
  height: 0;
}

.slider {
  position: absolute;
  cursor: pointer;
  inset: 0;
  background: #334155;
  transition: 0.2s;
  border-radius: 18px;
}

.slider:before {
  position: absolute;
  content: '';
  height: 14px;
  width: 14px;
  left: 2px;
  bottom: 2px;
  background: white;
  transition: 0.2s;
  border-radius: 50%;
}

input:checked + .slider {
  background: #10b981;
}

input:checked + .slider:before {
  transform: translateX(14px);
}

/* Form Styles */
.sponsor-form {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.form-row {
  display: flex;
  gap: 12px;
}

.flex-1 { flex: 1; }
.flex-2 { flex: 2; }

.form-group {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.form-group label {
  font-size: 11px;
  font-weight: 700;
  color: #cbd5e1;
}

.form-group input,
.form-group select {
  background: rgba(15, 23, 42, 0.8);
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 8px;
  padding: 8px 12px;
  color: #f1f5f9;
  font-size: 12px;
}

.form-group input:focus,
.form-group select:focus {
  outline: none;
  border-color: #38bdf8;
}

.asset-selector {
  display: flex;
  align-items: center;
  gap: 16px;
  flex-wrap: wrap;
}

.btn-upload {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: rgba(56, 189, 248, 0.12);
  border: 1px solid rgba(56, 189, 248, 0.3);
  color: #38bdf8;
  padding: 6px 12px;
  border-radius: 7px;
  font-size: 11px;
  font-weight: 700;
  cursor: pointer;
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  border: 0;
}

.logo-preview-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: rgba(255, 255, 255, 0.08);
  padding: 3px 8px;
  border-radius: 6px;
}

.preview-thumb {
  width: 24px;
  height: 24px;
  object-fit: contain;
  border-radius: 4px;
}

.btn-clear-logo {
  background: transparent;
  border: none;
  color: #f87171;
  cursor: pointer;
  font-size: 11px;
}

.preset-icons-row {
  display: flex;
  align-items: center;
  gap: 6px;
}

.icon-label {
  font-size: 11px;
  color: #94a3b8;
}

.btn-preset-icon {
  width: 28px;
  height: 28px;
  border-radius: 6px;
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(255, 255, 255, 0.1);
  color: #94a3b8;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}

.btn-preset-icon.selected {
  background: rgba(56, 189, 248, 0.2);
  border-color: #38bdf8;
  color: #38bdf8;
}

.form-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
  margin-top: 10px;
}

.btn-secondary {
  background: transparent;
  border: 1px solid rgba(255, 255, 255, 0.15);
  color: #cbd5e1;
  padding: 8px 16px;
  border-radius: 8px;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
}

.btn-primary {
  background: #0284c7;
  border: none;
  color: #fff;
  padding: 8px 18px;
  border-radius: 8px;
  font-size: 12px;
  font-weight: 800;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.btn-primary:hover {
  background: #0369a1;
}

.empty-state {
  text-align: center;
  padding: 40px 20px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
}

.empty-state h3 {
  margin: 0;
  color: #f1f5f9;
}

.empty-state p {
  margin: 0;
  font-size: 12px;
  color: #94a3b8;
  max-width: 380px;
}

.text-cyan { color: #38bdf8; }
.text-muted { color: #64748b; }
</style>
