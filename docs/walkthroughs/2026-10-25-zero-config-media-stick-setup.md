# Walkthrough: Zero-Config Plug-and-Play Streaming Stick Setup

**Date**: October 25, 2026  
**Objective**: Operational standard operating procedure (SOP) for transforming a budget Walmart onn. Full HD Streaming Device (~$19) into a zero-configuration, self-booting 4K Bar TV tournament scoreboard.

---

## 1. Executive Summary

In commercial pool halls and sports bars, Tournament Directors have limited time before matches start and cannot troubleshoot Wi-Fi networks or navigate on-screen TV menus with remotes.

This SOP provides a **5-Minute Bench Build** that permanently provisions an onn. Google TV stick so that on tournament nights:
1. **Plug In**: Connect stick to HDMI and AC wall power.
2. **Hotspot**: Flip on phone personal hotspot.
3. **Walk Away**: In **45 seconds**, the TV automatically cold-boots, bypasses Google TV's home screen, launches **TV Bro** in borderless fullscreen, and renders the live TableRun scoreboard.

---

## 2. Hardware Architecture & Pre-Provisioning Flow

```mermaid
flowchart TD
    subgraph HomeBench ["Home Bench Build (One-Time 5 Min)"]
        A["1. Unbox onn. Stick & Connect to TV"] --> B["2. Associate with Phone Hotspot (SSID: TableRun-Net)"]
        B --> C["3. Install 'Launch on Boot' from Google Play"]
        C --> D["4. Install 'TV Bro' Browser & Set Startup URL to ?channel=slug#display"]
        D --> E["5. Set Fullscreen & Disable Android Sleep/Screensaver"]
    end

    subgraph MatchNight ["Match Night Deployment (45 Seconds)"]
        E --> F["Plug Stick into Bar TV HDMI & AC Wall Adapter"]
        F --> G["Toggle Phone Hotspot ON"]
        G --> H["Stick Auto-boots directly to Live 4K Scoreboard"]
    end

    HomeBench --> MatchNight
```

---

## 3. Key Operational Invariants

1. **Network Immunity**: By pre-associating the stick to your smartphone's personal hotspot (`TableRun-Net`), the device bypasses venue guest Wi-Fi passwords, captive portal splash screens, and hotel firewalls entirely.
2. **`BOOT_COMPLETED` Intent Trigger**: The Android utility **"Launch on Boot"** intercepts the operating system's boot sequence and immediately launches `org.tvbro` before the user ever sees Google TV's commercial home screen.
3. **PWA Local Precache**: TableRun's Service Worker and IndexedDB schema cache all critical UI bundles locally. The scoreboard shell loads in under 100ms from local storage while the Wi-Fi connection completes in the background.
4. **Persistent Channel Binding**: The TV Bro startup URL encodes the Director's persistent cue-sports slug:
   ```text
   https://tablerun.netlify.app/?channel=gold-vector-snap-51#display
   ```
   Every tournament run by the Director automatically syncs to this TV with zero re-pairing.

---

## 4. Troubleshooting & Field Recovery

| Issue | Cause | Solution |
| :--- | :--- | :--- |
| **Stick loops or reboots** | Under-powered USB port on TV (500mA limit). | Always use the included **5V/1A AC wall adapter**. |
| **TV shows home screen** | "Launch on Boot" app was killed or disabled. | Open TV Bro from the apps row; re-verify "Launch on Boot" permissions. |
| **Address bar visible** | Fullscreen mode exited. | Press **Menu** on remote $\rightarrow$ click the **Fullscreen** (diagonal arrows) icon. |
| **Screensaver interrupts** | Android ambient mode timeout. | Go to **Settings** $\rightarrow$ **System** $\rightarrow$ **Ambient Mode** $\rightarrow$ set to **Turn off**. |

---

## 5. Related Documentation
- [[Onn Google TV Hardware Setup & Display Kiosk Guide]]
- [[Venue Hardware & Software Setup]]
- [[ADR-006 Random Cue-Sports Channel Slugs & 6-Digit TV Pairing]]
