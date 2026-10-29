# Onn Google TV Hardware Setup & Display Kiosk Guide

**Target Hardware**: Walmart onn. Full HD Streaming Device (Google TV / Android TV 11/12)  
**MSRP**: ~$15–$19.88  
**Purpose**: Turnkey overhead TV tournament scoreboard kiosk for bars, pool halls, and billiard clubs.  
**Operational Target**: **Zero-Config Plug-and-Play** — plug in HDMI + power, and within 45 seconds the live 4K TableRun scoreboard appears with zero remote control interaction.

---

## 1. Hardware Specifications & Suitability

The **onn. Full HD Streaming Device** is an ultra-low-cost, high-performance streaming stick that connects to any HDMI television or commercial projector.

| Hardware Feature | Specification | Impact on TableRun Kiosk Operations |
| :--- | :--- | :--- |
| **Video Resolution** | 1080p Full HD @ 60 Hz | Crisp, 60fps rendering of active table scorecards and on-deck queues |
| **Operating System** | Google TV (Android TV 11/12) | Access to Google Play Store with TV-optimized D-pad web browsers |
| **Processor** | Quad-core Amlogic S805X2 | Fast DOM updates and hardware-accelerated SVG bracket animations |
| **RAM** | 1.5 GB | Sufficient memory headroom for single-tab long-running signage |
| **Storage** | 8 GB eMMC | Ample space for browser cache, PWA service workers, and local assets |
| **Wi-Fi** | Dual-band 2.4 GHz / 5.0 GHz (802.11ac) | Stable connectivity to bar guest networks or phone hotspots |
| **Remote Control** | Bluetooth Voice Remote | Includes Google Assistant microphone for voice search without typing |
| **Casting Protocol** | Google Cast (Chromecast built-in) | Instant zero-install screen mirroring from Director laptop or phone |

---

## 2. The Director's Field Kit Checklist

Before heading to a venue, ensure your travel kit contains:

- [ ] **onn. Full HD Streaming Device** (pre-provisioned via the 5-Minute Bench Build below).
- [ ] **5V/1A AC Wall Adapter** (included with device — **mandatory**; do not rely on TV USB ports).
- [ ] **6ft Micro-USB Power Cable** (gives reach to wall outlets behind commercial bar mounts).
- [ ] **90-Degree Swivel HDMI Extender Adapter** (critical for flush-mount TVs where space behind the bezel is tight).
- [ ] **Bluetooth Voice Remote** (with 2 fresh AAA batteries).
- [ ] **Pre-Printed QR Placards** (4"x6" acrylic table tents generated via `public/templates/printable-table-tents.html`).

---

## 3. The 5-Minute "Bench Build" (Pre-Provisioning SOP)

Perform this one-time provisioning procedure at home or at the office before deploying to a venue. Once complete, the stick never needs to be reconfigured.

```mermaid
flowchart TD
    subgraph BenchBuild ["5-Minute Bench Build (Home Prep)"]
        A["1. Unbox & Connect to Home TV"] --> B["2. Complete Initial Google Setup"]
        B --> C["3. Network Immunity: Connect to Phone Hotspot"]
        C --> D["4. Install 'Launch on Boot' from Play Store"]
        D --> E["5. Install & Configure 'TV Bro' Browser"]
        E --> F["6. Kill OS Sleep Timers & Screensavers"]
    end

    subgraph VenueDeploy ["Match Night Deployment (At Venue)"]
        F --> G["1. Plug Stick into HDMI & AC Wall Power"]
        G --> H["2. Turn on Phone Hotspot"]
        H --> I["3. Auto-Boot directly into Live Scoreboard (45s)"]
    end

    BenchBuild --> VenueDeploy
```

### Step 1: Initial System Setup
1. Plug the stick into your home TV and connect power.
2. Pair the remote by holding **Back ( $\leftarrow$ )** and **Home ( $\triangle$ )** for 3 seconds.
3. Select **Set up on TV instead** using the remote D-pad.
4. Sign in with a Google account to enable Google Play Store access.
   * *Tip*: For sticks permanently installed at a venue, create a generic account (e.g. `venue.pooltournaments@gmail.com`).
5. Pair the remote with the TV brand for volume and power control.

### Step 2: Network Immunity (The Phone Hotspot Association)
Bars often have unstable Wi-Fi, splash-screen captive portals, or change passwords frequently. We eliminate this failure point entirely:
1. Turn on your smartphone's **Personal Hotspot**.
   * Set a standard SSID (e.g., `TableRun-Network`) and WPA2 password.
2. On the onn. stick, go to **Settings (Gear)** $\rightarrow$ **Network & Internet** $\rightarrow$ connect to `TableRun-Network`.
3. Ensure the connection is saved and set to auto-connect.
   > **Result**: At any bar, simply toggling your phone hotspot on allows the stick to connect in 2 seconds with zero captive portal friction.

### Step 3: Install "Launch on Boot"
Google TV normally forces you onto its commercial home screen. We bypass this with an automated OS broadcast listener:
1. Hold the **Google Assistant (Microphone)** button on the remote and say:  
   👉 *"Search for Launch on Boot"*
2. Install the free **"Launch on Boot"** app from the Google Play Store.
3. Open the app:
   * Toggle **Enabled** to `ON`.
   * Check **Launch when device boots**.
   * Check **Launch when device wakes up**.
   * Under **Select App**, choose **TV Bro**.

### Step 4: Install & Configure TV Bro for Borderless Kiosk
1. Hold the **Google Assistant (Microphone)** button on the remote and say:  
   👉 *"Search for TV Bro"*
2. Install **TV Bro** from the Google Play Store.
3. Open **TV Bro**, press the **Menu** or **Back** button to show top controls, and open **Settings (Gear)**:
   * **Start in Fullscreen**: Set to `Enabled`. *(Hides address bar, tabs, and status bars)*.
   * **Keep Screen On**: Set to `Enabled`.
   * **Startup Page**: Set to `Specific URL`:
     ```text
     https://<your-app>.netlify.app/?channel=<your-slug>#display
     ```
     *(Example: `https://tablerun.netlify.app/?channel=gold-vector-snap-51#display`)*
4. Press the **Fullscreen** (diagonal expansion arrows) icon on the top toolbar.

### Step 5: Disable OS Sleep Timers & Screensavers
1. On Google TV: Go to **Settings** $\rightarrow$ **System** $\rightarrow$ **Power & Energy**:
   * Set **Turn off display** to **Never** (or 4 hours).
2. Go to **Settings** $\rightarrow$ **System** $\rightarrow$ **Ambient Mode**:
   * Set to **Turn off** or set ambient activation to maximum delay so screensavers do not interrupt match play.

---

## 4. Match Night Deployment Flow (45-Second Arrival)

When you walk into the venue on tournament night:

1. **Plug In**:
   * Insert the stick into TV HDMI (use the 90-degree adapter if wall-mounted).
   * Plug the Micro-USB cord into the **5V/1A AC wall adapter** and plug into the nearest 120V outlet.
2. **Turn on Phone Hotspot**:
   * Flip on your phone's personal hotspot (`TableRun-Network`).
3. **Walk Away**:
   * The TV powers up, Android boots, "Launch on Boot" triggers, TV Bro opens in borderless fullscreen, and TableRun renders the live 4K scoreboard.
   * Total elapsed time: **~40–45 seconds**. Zero clicks on the TV remote.

---

## 5. Pairing Topologies: When to Use Which Method

```
+----------------------------------------------------------------------------------------------------+
|                                    TV PAIRING TOPOLOGY MATRIX                                      |
+--------------------------+-----------------------+---------------------+---------------------------+
| Scenario                 | Recommended Method    | Setup Time          | Remote Interaction Req.   |
+--------------------------+-----------------------+---------------------+---------------------------+
| 1. Director's Personal   | Pre-Configured URL    | 0 Seconds           | NONE                      |
|    Traveling Stick       | (?channel=slug#display)| (Auto-Boots)       | Completely hands-off      |
+--------------------------+-----------------------+---------------------+---------------------------+
| 2. Permanent Bar TV      | Pre-Configured URL    | 0 Seconds           | NONE                      |
|    Stick (Stays at Bar)  | (Bookmarked / Autostart)| (Auto-Boots)     | Turn on TV power switch   |
+--------------------------+-----------------------+---------------------+---------------------------+
| 3. Impromptu / Guest TV  | 6-Digit Screen Code   | 10 Seconds          | NONE                      |
|    (New TV in venue)     | (779 - 227)           | Director phone entry| Type 6 digits on phone    |
+--------------------------+-----------------------+---------------------+---------------------------+
| 4. TV Remote Manual      | Cue-Sports Slug       | 30 Seconds          | Minimal                   |
|    Entry (Fallback)      | (gold-vector-snap-51) | Typed via TV D-pad  | Lowercase letters only    |
+--------------------------+-----------------------+---------------------+---------------------------+
```

### Method 1: The Zero-Config Pre-Configured Channel (Recommended)
Because your channel slug (e.g. `gold-vector-snap-51`) is permanently saved in the TV browser's `localStorage` and startup URL, every tournament you run from your phone or laptop will automatically project to this TV forever without re-pairing.

### Method 2: The 6-Digit Screen Rendezvous (Guest TVs)
If deploying to a TV that hasn't been pre-configured:
1. Open TV Bro to `https://<your-app>.netlify.app/#display`.
2. The screen shows the glowing **Pair This Screen** card with a 6-digit code (e.g. `779 - 227`).
3. On your phone, tap **🎱 8-Ball Menu** $\rightarrow$ **Pair Bar TV** $\rightarrow$ enter `779227`.
4. Within 3 seconds, the TV binds to your tournament and launches the scoreboard.

---

## 6. Permanent Venue Installations vs Traveling Kits

### Option A: The Traveling Director Kit (TD Carry-In)
- **Ownership**: Owned by the Tournament Director.
- **Portability**: Kept in your cue bag. Connects to your phone hotspot.
- **Advantages**: Works at any bar, dive tavern, or basement pool room regardless of whether the venue has Wi-Fi or technical staff.

### Option B: The Permanent Venue Installation (House Display)
- **Ownership**: Owned by the bar or league operator ($19 one-time venue investment).
- **Power**: Connected to the bar's master lighting or TV power circuit.
- **Network**: Connected to the venue's private internal Wi-Fi.
- **Operation**: Bartender flips on the TV circuit at 4:00 PM $\rightarrow$ TableRun auto-launches displaying venue sponsor ads, venue title, and live clock $\rightarrow$ 7:30 PM Director arrives, launches bracket, and live matches populate automatically.

---

## 7. Troubleshooting & Field Recovery Cheat Sheet

| Symptom | Root Cause | Immediate Field Fix |
| :--- | :--- | :--- |
| **Device loops or reboots during video/Wi-Fi use** | Under-voltage: TV USB port outputting only 500mA. | **Switch to AC wall adapter**. Plug into a standard 120V outlet with the included 5V/1A adapter. |
| **TV displays Google TV home screen instead of scoreboard** | "Launch on Boot" app was killed or disabled. | Open TV Bro from the apps row. In TV Bro settings, verify **Startup Page** is set to `#display`. Check that "Launch on Boot" has autostart permissions enabled in Android Settings. |
| **TV shows browser address bar and tabs** | Fullscreen mode was exited. | Press **Back** or **Menu** on the onn. remote $\rightarrow$ click the **Fullscreen** (diagonal arrows) button. |
| **TV shows old tournament from last week** | TV hasn't synced with new tournament yet. | On the Director phone, click **New Tournament** or **Shuffle Draw**. TableRun broadcasts a `RESET_TOURNAMENT` message that immediately wipes the old state on the TV. |
| **Wi-Fi connection fails at bar** | Venue changed guest Wi-Fi password or has a splash login page. | **Turn on Phone Hotspot**. The pre-provisioned stick connects to your hotspot automatically. |
| **TV turns off mid-match** | TV or stick sleep timer active. | Go to Google TV **Settings** $\rightarrow$ **System** $\rightarrow$ **Power & Energy** $\rightarrow$ set **Turn off display** to **Never**. Use TV's native remote to disable the TV's eco/auto-off timer. |
