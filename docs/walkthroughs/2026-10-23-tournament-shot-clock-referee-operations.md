# Tournament Shot Clock & Referee Operations Walkthrough ⏱️

**Date**: 2026-10-23  
**Status**: Completed ✅  
**Test Suite**: 143/143 Tests Passing (22 Test Files) · 0 TypeScript Errors  
**Architectural Compliance**: 100% Anti-God Component (< 400 lines threshold across composable and widget)

---

## 1. Executive Summary

In tournament cue-sports (8-Ball, 9-Ball, 10-Ball, One Pocket), slow play is the primary cause of delayed brackets and exhausted competitors. Under official **WPA (World Pool-Billiard Association)** and **BCA (Billiard Congress of America)** tournament guidelines, roving referees place lagging matches on a shot clock.

TableRun features an integrated, broadcast-quality **Tournament Shot Clock Suite** ([`useShotClock.ts`](file:///Users/thunda/Desktop/Development/TableRun/src/composables/useShotClock.ts), [`shotClockStore.ts`](file:///Users/thunda/Desktop/Development/TableRun/src/stores/shotClockStore.ts), [`ShotClockWidget.vue`](file:///Users/thunda/Desktop/Development/TableRun/src/components/bracket/ShotClockWidget.vue), and [`ShotClockModal.vue`](file:///Users/thunda/Desktop/Development/TableRun/src/components/bracket/ShotClockModal.vue)):

1. **Official Time Standards**:
   - **30-Second Standard Shot**: Counted down from the moment all previous balls come to rest.
   - **60-Second Break Shot**: Allocated for opening rack inspection and break cue preparation.
   - **+30s Extension Bank**: 1 extension per player per rack/match with real-time dot indicators.
2. **Procedural Web Audio Synthesis**:
   - Zero MP3 or WAV dependencies. All acoustic warnings and sports foul horns are synthesized directly in code via the browser's native **Web Audio API** (sine and dual-wave oscillators).
   - 660 Hz audio warning tone at 10 seconds.
   - 880 Hz urgent countdown pips at 5s, 4s, 3s, 2s, and 1s.
   - Authoritative 160 Hz + 220 Hz sports horn on expiration (ball-in-hand time foul).
3. **Three Floor Launch Points**:
   - **Global Standalone Clock**: From the master top toolbar (`[ ⏱️ Clock ]`).
   - **Table Dock Quick-Launch**: Directly from [`TableQuickView.vue`](file:///Users/thunda/Desktop/Development/TableRun/src/components/bracket/TableQuickView.vue#L77-L79), automatically binding table name and active match.
   - **Score Entry Modal**: Directly from [`ScoreModal.vue`](file:///Users/thunda/Desktop/Development/TableRun/src/components/bracket/ScoreModal.vue#L30-L32) during decisive hill-hill games.
4. **Hands-Free Tactile Hotkeys**:
   - `[Space]`: Start / Pause
   - `[R]`: Reset 30s Shot
   - `[B]` or `[Shift + R]`: Reset 60s Break
   - `[E]`: Award +30s Extension
   - `[Esc]`: Dismiss Clock

---

## 2. Visual Walkthrough & Interface Tour

The shot clock displays a high-contrast circular SVG gauge with dynamic color states (Cyan $\to$ Amber $\to$ Orange $\to$ Red Flash), match stopwatch, and tactile control buttons:

![Tournament Shot Clock Modal](./assets/39_tournament_shot_clock_referee_modal.png)

---

## 3. Sequence & Data Flow

```mermaid
sequenceDiagram
    autonumber
    actor Referee as Floor Referee
    participant UI as ShotClockWidget.vue
    participant Engine as useShotClock.ts
    participant Audio as audioSynthesizer.ts

    Referee->>UI: Press [Space] or tap Start
    UI->>Engine: start()
    loop High-Frequency 50ms Tick Loop
        Engine->>Engine: delta = (performance.now() - lastTimestamp) / 1000
        Engine->>Engine: timeRemaining -= delta
        Engine->>UI: Reactive update (progressPercent, formattedCountdown)
        alt 10s Remaining
            Engine->>Audio: playShotClockWarning(660) (Medium Pitch)
        else <= 5s Remaining
            Engine->>Audio: playShotClockWarning(880) (Urgent Pitch)
        else 0s Expiration
            Engine->>Audio: playShotClockBuzzer() (160Hz + 220Hz Foul Horn)
            Engine->>UI: isExpired = true ("TIME FOUL")
        end
    end
    opt Extension Called
        Referee->>UI: Press [E] or tap "+30s Ext"
        UI->>Engine: callExtension()
        Engine->>Engine: timeRemaining += 30, decrement player bank
        Engine->>Audio: playExtensionDing() (Two-tone Arpeggio)
    end
```

---

---

## 4. Unrefereed Tournament Operations & Self-Officiating

In amateur pool, **95%+ of tournaments have no assigned floor referee**. A solo Tournament Director (TD) runs the computer desk, handles payouts, and often shoots in the tournament.

TableRun addresses the unique dynamics of unrefereed play:

### 4.1 On-Demand Anti-Stalling Intervention
- Matches are self-officiated and unclocked by default.
- If a match crosses 45 minutes or an opponent complains about deliberate slow play, the solo TD opens TableRun, clicks the lagging table in [`TableQuickView.vue`](file:///Users/thunda/Desktop/Development/TableRun/src/components/bracket/TableQuickView.vue#L78), and activates the shot clock on that single table.

### 4.2 The "Neutral Villain" Concept (De-escalating Bar Arguments)
- In a tavern environment, Player A telling Player B *"You're taking too long"* sparks arguments and sharking claims.
- With TableRun's procedural audio alarms, **the software is the neutral enforcer**. The 10s alert pip, 5s rapid countdown, and 0s foul buzzer are heard clearly across the rail, making time fouls objective, indisputable, and non-personal.

### 4.3 Rail-Side Peer Operation
- A spare smartphone or tablet rests on the spectator rail or high-top stool.
- The non-shooting player (or an agreed teammate/spectator) taps `[Space]` when object balls settle and `[R]` when the cue ball is struck.
- High-contrast visual ring states (Cyan $\to$ Amber $\to$ Orange $\to$ Red) and audible Web Audio frequencies ensure neither player needs to stand over the device.

---

## 5. Architecture & Code Structure

| Component | File Path | Lines | Responsibilities |
|:---|:---|:---:|:---|
| **Composables Engine** | [`src/composables/useShotClock.ts`](file:///Users/thunda/Desktop/Development/TableRun/src/composables/useShotClock.ts) | 377 | 50ms high-frequency delta countdown loop, extension banks, match elapsed stopwatch, and keyboard hotkeys. |
| **Pinia Global Store** | [`src/stores/shotClockStore.ts`](file:///Users/thunda/Desktop/Development/TableRun/src/stores/shotClockStore.ts) | 52 | Manages global clock modal visibility, active match targeting, and table binding. |
| **Shot Clock Widget** | [`src/components/bracket/ShotClockWidget.vue`](file:///Users/thunda/Desktop/Development/TableRun/src/components/bracket/ShotClockWidget.vue) | 394 | Broadcast-quality circular SVG progress ring, dynamic urgency styling, competitor cards, and action grid. |
| **Modal Host** | [`src/components/bracket/ShotClockModal.vue`](file:///Users/thunda/Desktop/Development/TableRun/src/components/bracket/ShotClockModal.vue) | 81 | Teleported glassmorphic backdrop with `Esc` key dismissal. |
| **Web Audio Synthesizer** | [`src/utils/audioSynthesizer.ts`](file:///Users/thunda/Desktop/Development/TableRun/src/utils/audioSynthesizer.ts) | 183 | Native procedural oscillator graphs for warning tones, foul buzzers, and extension chimes. |

All files strictly comply with TableRun's **Anti-God Component Rule (< 500 lines)**.

---

## 6. Verification & Testing

1. **Unit Test Suite**:
   - [`src/composables/__tests__/useShotClock.test.ts`](file:///Users/thunda/Desktop/Development/TableRun/src/composables/__tests__/useShotClock.test.ts) (7/7 tests passing).
   - Validates 30s countdown, 60s break resets, extension banking limits, and elapsed stopwatch progression.
2. **TypeScript Integrity**: `npx tsc --noEmit` passed with 0 errors.
3. **Audio Autoplay Resilience**: `AudioContext` gracefully resumes on the director's first user interaction.
4. **Browser E2E Automation**: Tested live on `http://localhost:5173/#bracket` with verified keyboard shortcut triggers.
