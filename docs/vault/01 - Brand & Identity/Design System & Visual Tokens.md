# Design System & Visual Tokens

## Core Aesthetic: High-Contrast Stadium & Poolside Dark Mode
TableRun is engineered for harsh, dim bar lighting with blinding table-lamp glare. Interfaces must prioritize tactile legibility, crisp contrast, and rich feedback.

### 1. Color Palette Tokens
- **Background Root**: `radial-gradient(circle at top center, #0f172a 0%, #060913 100%)`
- **Surface Elevation**: Glassmorphic panels with `backdrop-filter: blur(12px)` and subtle borders (`rgba(255, 255, 255, 0.08)` to `0.15`).
- **Primary Vivid Accent**: Cyan / Sky Blue (`#06b6d4`, `#38bdf8`) for active selection, live match flows, and interactive highlights.
- **Winner / Progress Accent**: Gold / Amber (`#fbbf24`, `#f59e0b`) for champions, first-place prize pools, and caution thresholds.
- **Success Accent**: Emerald (`#10b981`, `#34d399`) for table calls, connected captains, and confirmed rack sync.
- **Danger Accent**: Ruby / Coral (`#ef4444`, `#f87171`) for shot clock expiration and forfeits.

### 2. Touch Ergonomics Invariant
- **Minimum Tap Target**: $\ge 44 \times 44\text{px}$ across all buttons, rack counters, and modal dismiss triggers.
- **Poolside One-Handed Reach**: Critical scorekeeping and clock pause actions remain operable with one thumb while holding a cue stick.

### 3. Typography
- **Headings & Badges**: Clean sans-serif with high letter-spacing and tight vertical alignment.
- **Numerical Clocks & Racks**: Monospaced tabular numerals (`var(--mono)`) to eliminate layout jitter during timer countdowns.

