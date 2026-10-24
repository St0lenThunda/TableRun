# Onn Google TV Hardware Setup & Display Kiosk Guide

**Target Hardware**: Walmart onn. Full HD Streaming Device (Google TV / Android TV 11/12)  
**MSRP**: ~$15–$19.88  
**Purpose**: Turnkey overhead TV tournament scoreboard kiosk for bars, pool halls, and billiard clubs.

---

## 1. Hardware Specifications & Suitability

The **onn. Full HD Streaming Device** is an ultra-low-cost, high-performance streaming stick that connects to any HDMI television or projector.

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

## 2. Unboxing & Physical Venue Connection

1. **HDMI Port Selection**:
   * Insert the onn. streaming stick directly into an open HDMI port on the venue television (e.g., `HDMI 1` or `HDMI 2`).
   * If the TV is wall-mounted with tight clearances, use a flexible 90-degree HDMI extender adapter.
2. **Power Delivery (Critical Bar Tip)**:
   * **Recommended**: Plug the included Micro-USB cable into the included **5V/1A AC wall adapter** and connect to a 120V wall receptacle or power strip.
   * *Avoid*: Powering the stick from the TV's onboard USB port. Many commercial bar TVs cap USB output at 500mA (0.5A), which causes brownout reboots during heavy Wi-Fi transmission or video decoding.
3. **Batteries & Remote**:
   * Insert the two included AAA batteries into the voice remote.
4. **Input Source**:
   * Switch the TV's input source to the appropriate HDMI port.

---

## 3. Initial Google TV Operating System Setup

1. **Bluetooth Remote Pairing**:
   * Hold the **Back ( $\leftarrow$ )** and **Home ( $\triangle$ )** buttons simultaneously for 3 seconds until the remote LED pulses to pair over Bluetooth.
2. **Network Onboarding**:
   * Select **Set up on TV instead** using the remote D-pad.
   * Select the venue Wi-Fi network and enter the password (or connect to your phone's Wi-Fi hotspot).
3. **Account Sign-In**:
   * Sign in with a Google account to unlock Google Play Store access.
   * *Venue Recommendation*: For sticks remaining permanently at the venue, create a dedicated venue account (e.g., `venue.pooltournaments@gmail.com`) rather than using a personal account.
4. **TV Volume & Power Control (HDMI-CEC)**:
   * Follow the on-screen prompts to pair the onn. remote with the TV brand (Samsung, LG, Vizio, etc.). This allows venue staff to power the TV on/off and adjust volume using only the onn. remote.

---

## 4. Browser Installation: TV Bro (Recommended)

Google TV does not ship with Google Chrome by default, but the Google Play Store includes **TV Bro**, an open-source, ad-free browser designed specifically for big screens and D-pad remotes.

1. Press and hold the **Google Assistant (Microphone)** button on the remote and say:
   > *"Search for TV Bro"*
   *(Alternatively, navigate to the top **Search** tab on the home screen and type "TV Bro").*
2. Select **TV Bro** from the results and click **Install**.
3. Open **TV Bro**.

---

## 5. Pairing with TableRun: Two Fast Methods

Launch TV Bro and enter your TableRun deployment URL with the `#display` route:
```text
https://<your-app>.netlify.app/#display
```

### Method A: The 6-Digit Screen Rendezvous (Fastest & Zero URL Typing on Phone)

1. The TV automatically displays the cyan **Pair This Screen** interface with a large 6-digit code (e.g. `779 - 227`) and a camera QR code.
2. On your Director smartphone, open TableRun.
3. Tap the **🎱 8-Ball Menu** (or the **⋮** menu on the bracket toolbar) $\rightarrow$ select **Pair Bar TV**.
4. Enter the 6-digit code shown on the TV and tap **Pair TV Screen**.
5. Within 3 seconds, the sync relay binds the code to your tournament channel, and the TV instantly launches into the live 4K TableRun scoreboard!

### Method B: Manual Cue-Sports Passphrase Slug

If entering the channel directly on the TV browser address bar:
* The Director's broadcasting channel uses a memorable, 100% lowercase cue-sports slug (e.g. `gold-vector-snap-51` or `chalk-break-run-42`).
* Enter `https://<your-app>.netlify.app/?channel=gold-vector-snap-51#display` into the TV Bro address bar.
* Because the slug contains only lowercase letters, hyphens, and numbers, it can be typed on the TV remote without switching keyboard layers.

---

## 6. Commercial Venue Kiosk Optimization

To ensure seamless, hands-off operation during match nights:

1. **Activate Fullscreen Kiosk Mode**:
   * In TV Bro, press the **Back** or **Menu** button to display the top overlay.
   * Click the **Fullscreen** (diagonal expansion arrows) icon.
   * All browser toolbars, tabs, and URL bars are hidden, delivering a borderless broadcast scoreboard.
2. **Bookmark the Display Route**:
   * Click the **Star (Bookmark)** icon in TV Bro.
   * On future tournament nights, turning on the TV and opening TV Bro lets you launch the display with a single click.
3. **Disable Screen Timeout & Ambient Screensavers**:
   * On Google TV: Go to **Settings (Gear)** $\rightarrow$ **System** $\rightarrow$ **Power & Energy**:
     * Set **Turn off display** to **Never** (or 4 hours).
   * Go to **Settings** $\rightarrow$ **System** $\rightarrow$ **Ambient Mode**:
     * Set ambient activation to maximum delay so screensaver slides do not interrupt tournament play.
4. **Auto-Launch on Boot (Optional)**:
   * Install the free utility **"Launch on Boot"** from the Google Play Store on the device.
   * Configure it to launch **TV Bro** automatically upon power-up.
   * Whenever bar staff power on the TV circuit, TableRun launches automatically with zero staff intervention.
