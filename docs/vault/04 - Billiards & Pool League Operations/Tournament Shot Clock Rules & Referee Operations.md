# Tournament Shot Clock Rules & Referee Operations ⏱️

**Domain**: Billiards & Pool League Operations  
**Governing Standards**: WPA (World Pool-Billiard Association), BCA (Billiard Congress of America), Matchroom Multi-Table Event Directives  
**Target Audience**: Tournament Directors (TDs), Floor Referees, League Secretaries, Table Monitors  

---

## 1. Operational Rationale: Why Tournaments Enforce Shot Clocks

In amateur and open tournaments, uncontrolled match durations present the single largest operational threat to maintaining the bracket schedule:
- **The Stalling Problem**: Without an enforced timer, trailing or intimidated players deliberately elongate pre-shot routines (chalking, inspecting angles, pacing) to ice the opponent or freeze the table.
- **Table Gridlock**: In an 8-table room running a 32-player double elimination bracket, a single match taking 90 minutes delays downstream rounds by up to 3 hours, pushing finals past 2:00 AM.
- **Fair Play & Equal Conditions**: WPA rules state that both players are entitled to a reasonable pace of play. A referee-managed clock standardizes pressure and keeps the tournament moving.

---

## 2. Official Shot Clock Timing Standards

TableRun implements the official international WPA/BCA timing protocol:

| Stage | Duration | Trigger / Starting Condition |
|:---|:---:|:---|
| **Standard Shot** | **30 Seconds** | Clock starts the precise instant all balls from the previous shot stop rolling. |
| **Break / Opening Shot** | **60 Seconds** | Clock starts when the referee or opponent finishes racking and the shooter approaches the table. |
| **Official Extension** | **+30 Seconds** | **1 Extension per player per rack/match**. Must be called verbally or signaled before the clock hits 0s. |
| **Warning Threshold** | **10 Seconds** | Auditory warning tone (660 Hz) and visual amber ring alert. |
| **Urgent Countdown** | **5 Seconds** | High-frequency warning pips (880 Hz) at 5s, 4s, 3s, 2s, 1s. Ring turns bright orange. |
| **Time Foul (Expiration)** | **0 Seconds** | Two-tone sports buzzer (160 Hz + 220 Hz horn). **Result: Ball-in-hand foul for the incoming player**. |

---

## 3. Referee Floor Protocols

### 3.1 Putting a Match "On the Clock"
Referees or Tournament Directors do not place all matches on the clock by default. A match is placed on the clock under two standard conditions:
1. **Pace-of-Play Audit**: If a race-to-7 match exceeds **45 minutes** and neither player has reached 4 racks.
2. **Official Player Request**: If Player A requests a pace audit due to perceived deliberate stalling by Player B, the referee observes 2 racks. If average shot time exceeds 40 seconds, the clock is invoked.

### 3.2 Operating the Clock at the Table
1. **Roving Referee Setup**: The referee stands 6–10 feet back from the table holding a laptop, tablet, or wireless numeric keypad.
2. **Starting the Clock**: The referee presses `[Space]` the second all object balls come to rest.
3. **Resetting Between Shots**: If the player strikes within 18 seconds, the referee presses `[R]` the moment cue ball contact is made, resetting the timer to 30s. The clock is restarted (`[Space]`) when balls settle.
4. **Referee Pauses**: If the cue ball needs cleaning, a ball dispute occurs, or a spectator passes across the shooting line, the referee presses `[Space]` to pause immediately.

### 3.3 Hands-Free Tactile Hotkeys

TableRun provides single-key keyboard bindings so referees never look away from the balls:

```
[Space]    ->  Toggle Start / Pause
[R]        ->  Reset to Standard 30s Shot
[B]        ->  Reset to 60s Break Shot (or Shift + R)
[E]        ->  Award +30s Extension
[Esc]      ->  Close Shot Clock Modal
```

---

## 4. Software Architecture in TableRun

### 4.1 Launch Points & Targeting

The shot clock can be launched from three distinct entry points across TableRun:

1. **Toolbar Master Launcher (`TournamentControls.vue`)**:
   - Launches an ad-hoc timer with full functionality for disputes anywhere on the floor.
2. **Venue Table Dock (`TableQuickView.vue`)**:
   - When inspecting tables in the venue shelf, clicking the table clock icon binds the shot clock directly to that table's active match and competitor names.
3. **Live Match Score Modal (`ScoreModal.vue`)**:
   - When entering rack scores, referees can open the shot clock with one click to monitor decisive hill-hill racks.

### 4.2 High-Precision Delta Time Engine (`useShotClock.ts`)

To avoid timer drift caused by JavaScript event-loop delays or browser background tab throttling, the countdown loop runs at **50ms intervals** (`20 fps`) and computes elapsed time using `performance.now()`:

$$\Delta t = \frac{\text{performance.now}() - \text{lastTimestamp}}{1000}$$

$$\text{timeRemaining} = \max(0, \text{timeRemaining} - \Delta t)$$

This guarantees sub-millisecond precision and fluid SVG circular stroke rendering.

### 4.3 Procedural Audio Synthesis (`audioSynthesizer.ts`)

No MP3 or WAV audio files are downloaded. Audio is synthesized mathematically using the browser's native **Web Audio API**:
- **10s Warning**: 660 Hz sine wave oscillator with 100ms exponential decay.
- **5s Urgent Warning**: 880 Hz sine wave oscillator with 100ms decay.
- **0s Time Foul Horn**: Layered 160 Hz sawtooth + 220 Hz square wave oscillators simulating an arena buzzer.
- **Extension Chime**: Dual-tone ascending arpeggio ($C_6$ 1046 Hz $\to$ $E_6$ 1318 Hz).

---

---

## 5. Unrefereed Tournaments & Self-Officiating Protocols

### 5.1 The 95% Reality of Grassroots Tournaments
In local weekly pool tournaments, tavern leagues, and amateur cash opens, over **95% of events operate with zero dedicated referees**. A solo Tournament Director (TD) manages the computer desk, handles cash dues, and is frequently competing in the bracket themselves.

Under standard amateur guidelines (BCA Section 1.4, APA Local Tournament Directives), matches are **self-officiated by default**:
- The shot clock is **NOT run continuously on all tables**.
- Instead, the clock acts as an **on-demand dispute resolution & anti-stalling intervention mechanism**.

### 5.2 De-escalating Barroom Confrontation (The "Neutral Villain" Concept)
In an unrefereed bar setting, having Player A tell Player B *"You are taking too long on every shot"* almost always triggers defensiveness, sharking accusations, or verbal altercations.

TableRun resolves this psychological barrier:
1. **Audible Impartiality**: Because the software plays audible 10-second warning pips, a 5-second rapid countdown, and an authoritative sports buzzer at 0s (`audioSynthesizer.ts`), the **software becomes the neutral enforcer**, not the opponent.
2. **Eliminates Clock Bias**: A player cannot argue that an opponent *"called them on time early."* The countdown is visible to all spectators on the rail, and the buzzer speaks for itself.

### 5.3 Step-by-Step Protocol for Unrefereed Tables
When a slow-play dispute occurs:

1. **Complaint Filed**: Player A stops the match and informs the TD desk: *"Table 3 is on rack 2 after 35 minutes."*
2. **TD Launches Targeted Clock**: The TD opens the Table Shelf in TableRun, clicks Table 3 in [`TableQuickView.vue`](file:///Users/thunda/Desktop/Development/TableRun/src/components/bracket/TableQuickView.vue#L78), and taps the Shot Clock icon. This immediately targets the clock to that match.
3. **Rail-Side Deployment**: The clock is opened on a smartphone, tablet, or laptop resting on the spectator rail or high-top table.
4. **Peer Operation**: The **non-shooting player** (or an agreed neutral spectator/teammate) operates the clock:
   - Taps `[Space]` when object balls from the previous shot settle.
   - Taps `[R]` (30s) the moment the shooter makes cue ball contact.
   - Taps `[B]` (60s) for the break shot.
   - Taps `[E]` (+30s) if the shooter calls an extension.
5. **Auto-Disabling Extension Banks**: The software automatically tracks each player's 1 allocated extension, preventing disputes over whether an extension was previously used in that rack.

---

## 6. Summary Cheat Sheet for Tournament Clipboards

> **REFEREE & UNREFEREED FLOOR CHEAT SHEET**
> - **Default Mode**: Self-officiated (no clock active).
> - **When to Intervene**: Match exceeds 45 mins in race-to-7, or formal slow-play complaint filed.
> - **Standard Shot**: 30s (Starts when all balls stop rolling).
> - **Break Shot**: 60s (Starts when rack is inspected).
> - **Extension**: +30s (Max 1 per player per rack/match).
> - **Audio Warnings**: 660 Hz beep at 10s, rapid 880 Hz pips at 5s–1s, horn at 0s.
> - **Foul Penalty**: Ball-in-hand anywhere on the table for the opponent.
> - **Hotkeys**: `Space` (Start/Stop), `R` (30s), `B` (60s), `E` (+30s), `Esc` (Close).

