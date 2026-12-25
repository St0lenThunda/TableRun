# Autonomous Zero-Cell Travel Router Specification (`TableRun-Local`)

**Date**: 2026-12-24  
**Status**: Approved Hardware Add-On Spec (`PINNED.md` `[P0]`)  
**Companion Guide**: [Network Prerequisites & Poolside Connection Guide](../../10%20-%20Operations%20%26%20Stewardship/Network%20Prerequisites%20%26%20Poolside%20Connection%20Guide.md)  

---

## 1. Purpose & Problem Solved

Many pool halls and dive bars sit in concrete basements or brick buildings with **zero cellular reception** and **AP-isolated guest Wi-Fi** (guest devices cannot talk to each other, and captive portals kick off Android TV sticks).  
Adding a **~$25 pocket travel router** to the `$385` Turnkey Venue Kit creates a self-contained wireless LAN (`TableRun-Local`) that works anywhere with zero internet dependency.

---

## 2. Recommended Hardware Spec

| Component | Target Specification | Estimated Cost |
| :--- | :--- | :--- |
| **Pocket Travel Router** | GL.iNet GL-MT300N-V2 (Mango) or TP-Link TL-WR902AC (AP / Router mode, 2.4 GHz + USB-powered) | ~$22–$28 |
| **Power Supply** | Standard 5V/1A USB wall brick or TV USB service port | Included |
| **Ethernet Patch Cable** *(optional)* | 3 ft Cat5e/Cat6 if bridging into venue router WAN | ~$3 |

---

## 3. Standard `TableRun-Local` Configuration

1. **SSID**: `TableRun-Local` (2.4 GHz, WPA2-PSK).
2. **Client Isolation**: **OFF** (all connected devices can reach each other on the local subnet).
3. **DHCP Pool**: `192.168.8.100` – `192.168.8.200` (Gateway `192.168.8.1`).
4. **Power-On Boot**: Plug router into USB power behind the bar or tournament desk; boots in ~25 seconds.

---

## 4. Field Setup & Pairing Flow

1. **Pre-Cache**: Load `https://tablerun.netlify.app` on the TD tablet/laptop before entering the venue so the PWA is cached offline.
2. **Connect Devices**:
   - Connect the **Onn Google TV Stick** to `TableRun-Local` (pre-configured at staging before shipping the `$385` kit).
   - Connect the **TD Tablet / Laptop** to `TableRun-Local`.
3. **Fallback Mode**: If the venue *also* has internet via Ethernet, plug the venue Ethernet cable into the router's `WAN` port so `TableRun-Local` bridges cloud Netlify Blobs sync seamlessly while keeping your TV stick on a stable, non-captive SSID.

---

## 5. Troubleshooting

| Symptom | Cause | Fix |
| :--- | :--- | :--- |
| Onn TV stick says *"Connected, No Internet"* and pauses | Android TV captive-portal check when WAN has no uplink | Connect TD laptop directly via HDMI for zero-Wi-Fi fallback, or plug venue Ethernet into router `WAN` port. |
| Devices cannot see each other on bar Wi-Fi | Venue guest Wi-Fi enables AP/client isolation | Switch both TD tablet and TV stick to `TableRun-Local`. |
