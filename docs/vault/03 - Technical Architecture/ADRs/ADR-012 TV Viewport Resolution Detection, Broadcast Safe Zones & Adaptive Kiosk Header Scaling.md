# ADR-012: TV Viewport Resolution Detection, Broadcast Safe Zones & Adaptive Kiosk Header Scaling

**Status**: Accepted · **Date**: 2026-10-28

## Context

In commercial pool halls and sports bars, overhead signage kiosks running TableRun (`/#display`) operate across widely varying display hardware:
1. **Physical TV Resolution Diversity**:
   - Modern 4K stadium displays ($3840 \times 2160$).
   - Standard 1080p commercial signage panels ($1920 \times 1080$).
   - Budget 32"–43" 720p/1080p bar TVs ($1280 \times 720$ or $1366 \times 768$).
2. **TV Stick WebView Scaling & High DPR**:
   - Common venue streaming devices (Walmart onn. Google TV, Amazon Fire TV Sticks, Chromecast with Google TV) run Android WebViews configured with high Device Pixel Ratios ($\text{DPR} = 1.5\text{x}$ or $2.0\text{x}$).
   - This scales a physical 1080p or 720p panel down to a logical CSS viewport of $1280 \times 720$ or $960 \times 540$.
3. **Firmware HDMI Overscan (The Top-Banner Clipping Bug)**:
   - Consumer TVs in venues default to "16:9 Aspect" with active HDMI overscan enabled rather than "Just Scan" / "Fit to Screen" / "Dot by Dot".
   - This firmware-level zoom cuts off the outer **2.5% to 5.0%** ($\approx 20\text{px} - 40\text{px}$) of the screen perimeter.
   - Because the broadcast header (`.tv-header`) was positioned flush at `top: 0` with a fixed $64\text{px}$ height, overscan clipped the top half of the brand icon, tournament title, and live clock.
4. **Horizontal Flex Overflow**:
   - The broadcast header contained over $1,150\text{px}$ of unshrinkable flex items (brand logo, tournament title, three badge pills, live clock, and five control buttons).
   - On compact viewports ($\le 1280\text{px}$ width), these items collided, causing title truncation failure, button displacement, and layout clipping under `overflow: hidden`.

---

## Decision

We enacted the **Adaptive TV Viewport & Broadcast Safe-Zone Architecture**:

### 1. Viewport & Hardware Resolution Composable (`useTvViewport.ts`)
- Computes estimated physical display buffer:
  $$\text{Physical Width} = \text{round}(\text{screen.width} \times \text{dpr})$$
  $$\text{Physical Height} = \text{round}(\text{screen.height} \times \text{dpr})$$
- Categorizes displays into three standardized broadcast tiers:
  - `COMPACT_720P`: Logical CSS width $< 1200\text{px}$, CSS height $\le 720\text{px}$, or physical height $\le 768\text{px}$.
  - `STANDARD_1080P`: Standard 1080p full HD baseline.
  - `ULTRA_4K`: Logical CSS width $\ge 2560\text{px}$ or physical width $\ge 3840\text{px}$.
- Detects TV platforms from User-Agent (`TV Bro`, `GoogleTV`, `Android TV`, `AFT/FireTV`, `Tizen`, `WebOS`, `Roku`, `Chromecast`).
- Dynamically injects CSS custom properties into `:root`:
  - `--tv-safe-inset-top`, `--tv-safe-inset-bottom`, `--tv-safe-inset-x`
  - `--tv-header-height` ($52\text{px}$ on compact, $64\text{px}$ on 1080p, $76\text{px}$ on 4K)

### 2. Title-Safe Zone / Overscan Inset System (`displayStore.ts`, `barTvDisplay.css`)
- Implements broadcast industry standards (SMPTE RP 2046 Title Safe Area & EBU R95):
  - `'NONE'`: $0\%$ safe margin (ideal for computer monitors and 1:1 pixel-matched displays).
  - `'MINIMAL'`: $2.5\%$ safe margin ($\approx 18\text{px} - 27\text{px}$ inset; covers standard consumer TV overscan).
  - `'SAFE'`: $5.0\%$ safe margin ($\approx 36\text{px} - 54\text{px}$ inset; covers heavily cropped CRT or legacy bar TVs).
  - `'AUTO'`: Automatically enables $2.5\%$ minimal margin on TV platforms or compact viewports; $0\%$ on desktop monitors.
- Applied directly as padding to the root container (`.bar-tv-root`), ensuring zero element clipping by physical TV bezels.

### 3. Responsive Header Flex Collapsing (`barTvDisplay.css`, `BarTvDisplay.vue`)
- Truncates tournament titles smoothly via `white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: clamp(140px, 24vw, 260px)`.
- Collapses secondary text labels on control buttons (`.btn-text` hidden) on compact screens, transforming buttons into high-contrast $38 \times 38\text{px}$ tactile icon buttons.
- Hides secondary format badge pills on compact screens to give priority to the game discipline and Race-To counts.
- Preserves minimum $44 \times 44\text{px}$ touch targets for hybrid touchscreen displays.

### 4. Interactive Calibration via TV Diagnostics Modal (`TvDiagnosticModal.vue`, `tvDiagnostics.css`)
- Displays real-time hardware metrics: detected TV Tier, CSS Viewport, Hardware Render Buffer, DPR, and fullscreen status.
- Provides a 1-tap **Overscan Safe Inset Selector** (`Auto`, `0% Off`, `2.5%`, `5.0%`) so venue AV operators can press `D` on their TV remote or click the `Diag` button and immediately calibrate the picture with real-time visual feedback.

---

## Consequences

- **Zero Clipping on All Screen Sizes**: Both vertical overscan and horizontal flex overflow are eliminated across 720p, 1080p, and 4K screens.
- **TV Stick Compatibility**: Devices running onn. Google TV, Fire TV Sticks, and low-cost Android TV boxes render crisp, uncluttered scoreboards.
- **Deterministic Calibration**: Venues can permanently override overscan settings per TV via persisted `localStorage` (`tablerun_tv_overscan_mode`).

