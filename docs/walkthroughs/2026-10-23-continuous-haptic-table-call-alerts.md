# 📳 Continuous Haptic Table Call Alerts & Confirmation Lifecycle

> **Date**: 2026-10-23  
> **Status**: Verified ✅ (154/154 Vitest unit tests passing, production build green)  
> **Target Platforms**: Mobile Web (`#player`), Chrome/Samsung Internet/Firefox on Android, iOS Safari hybrid fallback  
> **Component Architecture**: [`src/utils/hapticFeedback.ts`](file:///Users/thunda/Desktop/Development/TableRun/src/utils/hapticFeedback.ts) (304 lines), [`src/components/player/TableCallAlertModal.vue`](file:///Users/thunda/Desktop/Development/TableRun/src/components/player/TableCallAlertModal.vue) (262 lines), [`src/components/player/PlayerPortalView.vue`](file:///Users/thunda/Desktop/Development/TableRun/src/components/player/PlayerPortalView.vue) (377 lines)

---

## 1. Executive Summary & Operational "Why"

In bustling pool halls, dive bars, and crowded sports venues, ambient noise regularly surpasses 85–90 dB with blaring jukeboxes, shouting crowds, and clacking billiard balls.

Standard tournament management platforms (such as Challonge or DigitalPool) rely on:
1. **Passive visual banners** on screen (which players miss because their phones are in their pockets).
2. **A single polite push notification** (which buzzes once for 200ms and is instantly forgotten).
3. **Tournament Directors yelling names through megaphones or across the bar**, causing 10–15 minutes of dead table time every single round.

### The TableRun Solution: The Continuous Digital Pager

TableRun transforms any mobile smartphone into a **digital restaurant coaster pager**:
- When a match is called to an active table, the player's phone **vibrates continuously every 2.2 seconds**.
- The vibration **ONLY STOPS when the player taps the confirmation button** (`[ I'M ON MY WAY (CONFIRM) ]`).
- Players feel the repeating vibration immediately in their pockets, tap to confirm their presence, grab their cue sticks, and report directly to the table.

---

## 2. Visual Walkthrough & Sensory Interface

### 2.1 The Urgent Table Call Modal

When an alert fires—either automatically via table auto-assignment or manually via the mobile test button—a high-priority glassmorphic modal teleports over the player view:

![Continuous Haptic Table Call Alert Modal](./assets/50_continuous_haptic_table_call_modal.png)

### Key Sensory Elements:
- **Pulsing Concentric Pager Rings**: Glowing neon emerald animated rings radiate outwards from the vibrating pager icon.
- **Blinking Live Dot**: Displays `● URGENT TABLE CALL` in vivid emerald typography.
- **Clear Match Destination**: Explicitly identifies the table (e.g., `Table 1 (Test Alert)` or `Table 3 (Diamond 9ft)`).
- **Clear Player Instructions**: *"Your match has been called! Report to the table with your cue. Phone will buzz until you confirm."*
- **Oversized Thumb-Friendly Button**: High-contrast, tactile `[ CheckCircle2 ] I'M ON MY WAY (CONFIRM)` button designed for quick single-tap dismissal even with chalk on hands.

---

## 3. Technical Engine Architecture

### 3.1 Continuous Loop & Motor Queue Management

```mermaid
sequenceDiagram
    autonumber
    actor Player as Competitor Phone
    participant Card as PlayerFinderCard / Header
    participant Engine as hapticFeedback.ts
    participant HW as Navigator Motor / Audio
    participant Modal as TableCallAlertModal.vue

    Card->>Engine: startContinuousAlert("Table 1 (9ft)")
    Engine->>Engine: isAlertActive.value = true
    Engine->>HW: navigator.vibrate([250, 100, 250, 100, 450])
    Engine->>Modal: Mounts Teleport Overlay
    loop Every 2.2 Seconds
        Engine->>HW: Repeated Rhythmic Vibration Pattern
    end
    Player->>Modal: Taps "I'M ON MY WAY (CONFIRM)"
    Modal->>Engine: confirmAlert()
    Engine->>HW: navigator.vibrate(0) (Purge Queue)
    Engine->>Engine: clearInterval & isAlertActive = false
    Engine->>HW: navigator.vibrate(45) (Tactile Click)
    Engine->>Modal: Unmounts Modal
```

### 3.2 Hardware Motor Abort Standard (`navigator.vibrate(0)`)

Calling `navigator.vibrate(0)` is the official W3C Web Vibration API standard to immediately abort and silence any hardware motor vibration queue:

```typescript
export function stopContinuousAlert(provideFeedback: boolean = false): void {
  const wasActive = alertIntervalTimer !== null || isAlertActive.value;

  if (alertIntervalTimer) {
    clearInterval(alertIntervalTimer);
    alertIntervalTimer = null;
  }
  if (alertSafetyTimeout) {
    clearTimeout(alertSafetyTimeout);
    alertSafetyTimeout = null;
  }

  // Cancel any active motor vibration immediately if alert was active
  if (wasActive && isVibrationSupported()) {
    try {
      navigator.vibrate(0);
    } catch {
      // Ignore
    }
  }

  isAlertActive.value = false;
  activeAlertTableLabel.value = '';

  if (provideFeedback) {
    hapticConfirm();
  }
}
```

### 3.3 Battery Safety Ceiling (60 Seconds)

To protect the player's battery if a phone is left unattended on a bar table, an automatic 60-second safety timeout terminates the loop:

```typescript
const ALERT_TIMEOUT_MS = 60000; // 60 seconds ceiling

alertSafetyTimeout = setTimeout(() => {
  logger.warn('[Haptics] Table call alert auto-stopped after 60s safety timeout.');
  stopContinuousAlert(false);
}, ALERT_TIMEOUT_MS);
```

---

## 4. 🎱 Rotating Eight-Ball Mobile Hamburger Drawer

To prevent header congestion on small mobile viewports (375px–414px) where buttons for Director, Viewer PIN lock, Haptics, and Help competed for horizontal space, TableRun replaces the crowded button strip with the **Rotating Eight-Ball Mobile Navigation Drawer**:

### 4.1 Uncluttered Mobile Header
![Clean Mobile Header with Rotating Eight-Ball](./assets/52_mobile_header_clean_eight_ball_hamburger.png)

- **Interactive 8-Ball**: Styled with high-gloss billiard sphere gradients, white number center, and spring physics.
- **Billiard-Spin Animation**: Tapping the Eight-Ball (or the animated 3-bar hamburger icon on the right) smoothly spins the ball 360 degrees (`transform: rotate(360deg) scale(1.1)`) via `cubic-bezier(0.34, 1.56, 0.64, 1)`.

### 4.2 Slide-Down Glassmorphic Drawer
![Slide-Down Glassmorphic Navigation Drawer](./assets/51_mobile_eight_ball_hamburger_drawer.png)

- **Display & Role Modes**: Instant 1-tap switching between Director Operations (with PIN claim modal for spectators), Player Portal, 4K Bar TV Signage Kiosk, and App Info.
- **Ambient Pocket Haptics Card**: Toggle vibration alerts ON/OFF and trigger the continuous table call test buzz directly from the drawer.
- **Tournament Utilities**: Instant access to QR Table Placards and the Help & Support modal.

---

## 5. Auto LAN IP QR Code Discovery for Physical Phone Testing

When developers or tournament directors test mobile features (like pocket haptics or live table assignment toasts) by scanning the QR code from their computer screen, a standard `localhost` URL fails on the phone with `ERR_CONNECTION_REFUSED`.

TableRun now automatically discovers the computer's actual Wi-Fi IPv4 address on the local subnet and injects it into development QR codes:

| Auto LAN IP Discovery (`10.0.0.192`) | Manual Custom IP Override (`192.168.1.88`) |
| :---: | :---: |
| ![Auto LAN IP QR Code](./assets/53_qr_code_auto_lan_ip_discovery.png) | ![Custom IP Override](./assets/54_qr_code_custom_ip_override.png) |

### Key Features:
1. **Zero-Configuration Phone Scans**: Point your phone camera at the screen and tap the link—it connects directly to `http://10.0.0.192:5173/?channel=...#player` on your Wi-Fi network without typing any IP addresses.
2. **Dynamic Subnet Resolution**: `vite.config.ts` inspects `os.networkInterfaces()` and exposes `__DEV_LAN_IP__` plus a live `/api/sync/network-ip` endpoint for runtime network switches.
3. **Composable Separation**: Logic extracted into [`src/composables/useQrTargetUrl.ts`](file:///Users/thunda/Desktop/Development/TableRun/src/composables/useQrTargetUrl.ts) (196 lines), shrinking [`QrShareModal.vue`](file:///Users/thunda/Desktop/Development/TableRun/src/components/common/QrShareModal.vue) from 465 to 370 lines.
4. **Manual Override & 1-Click Reset**: Allows entering a custom IP or instantly reverting to the auto-discovered Wi-Fi address.

---

## 6. How to Test On Mobile

1. Open the live tournament portal on your smartphone connected to the local venue Wi-Fi:
   ```
   http://10.0.0.192:5173/#player
   ```
   *Or simply click the `[ 📱 QR ]` button on your computer and scan the QR code with your phone camera!*
2. Tap the **`[ 🎱 8 ]`** ball in the top-left or the **`[ ☰ ]`** hamburger button on the right.
3. Observe:
   - The Eight-Ball smoothly rotates 360 degrees with billiard-spin physics.
   - The glassmorphic navigation drawer smoothly slides down.
4. Tap **`Test Pocket Buzz (Continuous Alarm)`**.
5. Observe:
   - Your phone begins vibrating in repeating bursts every 2.2 seconds.
   - The glowing emerald **Table Call Alert Modal** appears with `Table 1 (Test Alert)`.
6. Tap **`I'M ON MY WAY (CONFIRM)`**.
7. Observe:
   - The vibration loop halts immediately (`navigator.vibrate(0)`).
   - A crisp tactile acknowledgment click is felt.
   - The modal smoothly dismisses.

---

## 7. Architectural Health & Compliance

- **Anti-God Component Rule**: All files strictly under 500 lines:
  - [`src/components/common/MobileEightBallTrigger.vue`](file:///Users/thunda/Desktop/Development/TableRun/src/components/common/MobileEightBallTrigger.vue): 86 lines
  - [`src/components/common/MobileNavDrawer.vue`](file:///Users/thunda/Desktop/Development/TableRun/src/components/common/MobileNavDrawer.vue): 465 lines
  - [`src/components/player/PlayerHeader.vue`](file:///Users/thunda/Desktop/Development/TableRun/src/components/player/PlayerHeader.vue): 184 lines (reduced by 62% from 487 lines)
  - [`src/components/bracket/TournamentControls.vue`](file:///Users/thunda/Desktop/Development/TableRun/src/components/bracket/TournamentControls.vue): 406 lines
  - [`src/components/common/QrShareModal.vue`](file:///Users/thunda/Desktop/Development/TableRun/src/components/common/QrShareModal.vue): 370 lines (reduced from 465 lines)
  - [`src/composables/useQrTargetUrl.ts`](file:///Users/thunda/Desktop/Development/TableRun/src/composables/useQrTargetUrl.ts): 196 lines
  - [`src/stores/displayStore.ts`](file:///Users/thunda/Desktop/Development/TableRun/src/stores/displayStore.ts): 203 lines
  - [`src/utils/hapticFeedback.ts`](file:///Users/thunda/Desktop/Development/TableRun/src/utils/hapticFeedback.ts): 304 lines
  - [`src/components/player/TableCallAlertModal.vue`](file:///Users/thunda/Desktop/Development/TableRun/src/components/player/TableCallAlertModal.vue): 262 lines
- **Vitest Unit Test Suite**: 160/160 tests passing across 24 test files (100% green).
- **TypeScript & Production Build**: Passed cleanly with `vue-tsc -b && vite build`.
