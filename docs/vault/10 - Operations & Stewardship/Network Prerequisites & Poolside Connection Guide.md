# Network Prerequisites & Poolside Connection Guide

**Date**: 2026-12-24  
**Status**: Active Field Standard (`PINNED.md` `[P0]`)  
**Audience**: Tournament Directors, League Secretaries, Venue Owners, Field Reps  

---

## 1. The 3 Poolside Connection Topologies

Choose the connection mode that matches the venue's signal environment before players arrive:

| Topology | How It Works | Internet Needed? | Best For |
| :--- | :--- | :--- | :--- |
| **1. Venue Wi-Fi + Cloud Relay** | TD tablet, co-captains, and Onn TV stick join the bar's Wi-Fi and sync via `tablerun.netlify.app` (`/api/sync`). | Yes | Modern sports bars with reliable guest/staff Wi-Fi. |
| **2. Direct Laptop HDMI** | TD laptop runs `#bracket` or `#league` locally and drives the overhead TV directly over an HDMI cable (mirror or extended `#display` window). | **No** (100% offline) | Zero-signal basements, outdoor tents, or dead Wi-Fi nights. |
| **3. Autonomous Travel Router LAN** | TD tablet and Onn TV stick join a pocket router's private `TableRun-Local` Wi-Fi (`~$25` GL.iNet / TP-Link Nano). | **No** (local LAN) | Basement rooms where HDMI cabling to the TV is not practical. |

---

## 2. Why Mobile Hotspots Fail in Dead-Cell Basements

Do **not** rely on a phone mobile hotspot to pair an untethered Android TV stick in a basement or brick bar:

1. **Android TV Captive-Portal Probing**: When an Android / Onn TV stick connects to a phone hotspot that has `0` bars of cell service, Android TV probes `connectivitycheck.gstatic.com`, fails, marks the network **"Connected, No Internet"**, and drops active WebSocket / SSE sockets.
2. **Cellular Carrier AP Isolation**: Many mobile carriers enable client-to-client isolation on hotspot tethering, blocking local subnet traffic between your phone and the TV stick.
3. **Rule of Thumb**: If your phone shows `0`–`1` bars of LTE/5G, switch immediately to **Direct Laptop HDMI** or the **Autonomous Travel Router (`TableRun-Local`)**.

---

## 3. Pre-Tournament 30-Second Connectivity Checklist

1. **Cache the PWA Before Entering**: Open `https://tablerun.netlify.app` while on good Wi-Fi or cell service so the Service Worker caches all app bundles and Dexie IndexedDB schemas.
2. **Verify Venue Wi-Fi Isolation**: Connect both your phone and the TV stick to the same bar Wi-Fi. If the TV stick fails to receive updates, guest Wi-Fi client isolation is enabled — ask the manager for staff Wi-Fi or switch to HDMI / `TableRun-Local`.
3. **Confirm Room Channel**:
   - For **Tournaments (`#bracket`)**: Pair `#display` via the 6-digit PIN or QR code.
   - For **League Night (`#league`)**: Confirm all co-captain phones and `#display` are on the same **Room** channel (`champs-billiards-8ball` or custom `?channel=<slug>#league`).
4. **Keep Local SSOT Safe**: Never clear browser site data mid-tournament; all scores remain safely persisted in local IndexedDB even if Wi-Fi drops for hours.
