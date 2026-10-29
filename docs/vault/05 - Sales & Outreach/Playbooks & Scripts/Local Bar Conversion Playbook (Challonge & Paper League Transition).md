# Local Bar Conversion Playbook: Challonge & Paper League Transition 🎱

> **Step-by-Step Field Strategy for Converting a Local Bar Running Tournaments on Challonge and League Nights on Paper.**  
> *The Husband-and-Wife Dream Team Strategy: How a newcomer can modernize a 3-night-a-week pool room by partnering with the existing directors.*

---

## 1. Scenario Overview

This playbook is tailored for a common and highly lucrative real-world venue profile:
- **Sunday**: Weekly Tournament run by the local Tournament Director (TD) using **`www.challonge.com`**.
- **Monday**: Second Weekly Tournament run by the same TD on Challonge.
- **Thursday**: Weekly Pool League run **on paper** by the TD's wife.
- **The Opportunity**: 3 nights a week of dedicated cue-sports traffic, but operating with disjointed, high-friction tools.

```
CURRENT DISJOINTED SETUP:
[ Sun / Mon Tournaments ] ──▶ Husband (TD) ──▶ www.challonge.com (No table allocation, no TV kiosk)
[ Thursday League Night  ] ──▶ Wife (Sec.)  ──▶ Paper Scorecards & Folders (Midnight math, manual stats)
                                     │
                                     ▼
THE TABLERUN UNIFIED SETUP:
[ 4K Overhead Bar TV (#display) ] ───┬─── [ Mobile Player Portals (#player) ]
                                     │
                        [ Unified TableRun Suite ]
                         ├── Tournaments: Auto-Assign, Payouts, Calcutta, Shot Clock
                         └── League: Digital Scorecards, MVP/Shooter Stats, Team Standings
```

---

## 2. Competitive Teardown: Why Challonge Fails in a Pool Hall

When speaking with the husband/TD, you must understand the deep technical reasons why Challonge causes him headaches, even if he doesn't realize it yet:

| Challonge Limitation | TableRun Specialized Billiards Advantage |
| :--- | :--- |
| **No Physical Table Manager**<br>Challonge was built for video game esports on PCs. It knows *who* plays *who*, but has no concept of Table 1, Table 2, 7ft bar boxes, or 9ft regulation tables. | **Dynamic Table Allocation Dock**<br>Tracks physical venue tables, active game timers, and continuously auto-assigns ready matches to open tables the instant a previous rack finishes. |
| **Unusable on Overhead Bar TVs**<br>Displaying Challonge on a TV requires zooming in on a desktop web browser. It is illegible from across the bar, showing microscopic text and unclickable brackets. | **Broadcast-Grade 4K Bar TV Kiosk (`#display`)**<br>Engineered for 30-foot viewing in dim bar lighting with glowing match cards, live rack scores, and upcoming on-deck queues. |
| **No Cash Bill Rounding or Payouts**<br>Challonge has no built-in financial ledger. TDs must calculate net pots, green fees, and small-bill change on napkins. | **Tournament Payout Ledger**<br>Automated distribution curves, green fee deductions, bill rounding ($1, $5, $10), and 1-click late-night chop splits. |
| **Zero Calcutta Auction Support**<br>No live auction block, bid tracking, or 50% player buy-back equity calculations. | **Interactive Calcutta Block (`#calcutta`)**<br>Full live room auctioneer tool with FargoRate/seed displays, rapid bid steppers, and automatic payout splits. |
| **Cloud DRM & Web Ads**<br>Requires persistent Wi-Fi and plasters third-party banner ads unless you pay a monthly SaaS subscription. | **100% Offline-First (No Ads)**<br>Runs completely offline in IndexedDB (`Dexie.js`) with zero external tracking scripts or web ads. |

---

## 3. The Secret Weapon: Relieving the Wife's Thursday Paper League

While the husband is used to running brackets, **the wife running Thursday league night on paper carries the heaviest administrative burden in the room**:
- Players spilling beer and chalk on paper scorecards.
- Spending 45 minutes at midnight deciphering messy handwriting and adding up individual rack points on a phone calculator.
- Manually compiling team division standings, player win percentages, and Top Gun / MVP shooter awards into an Excel sheet over the weekend.

**If you save the wife from paper scorecard hell, the husband and the bar owner will instantly welcome TableRun into the venue.**

---

## 4. The 3-Step Outreach Blueprint

### Step 1: The Sunday/Monday "Challonge Contrast" (Husband / TD)
*Approach the TD during an off-round on Sunday or Monday. Speak with genuine respect as an enthusiastic player:*

> *"Hey [TD Name], great tournament tonight. I've been playing here regularly and love the room you and your wife have built.  
> 
> I noticed you’re running the bracket on Challonge. Challonge is a good web tool, but it doesn't track your actual physical pool tables or tell guys who's on deck from their booths. You still have to shout over the jukebox every time Table 2 opens up.  
> 
> Look at this on my phone for 10 seconds *(show `#display` or `#player`)*:  
> TableRun was built specifically for pool rooms. It hooks right into that overhead TV, auto-assigns matches to Table 1, 2, and 3 the second they open up, and players scan a QR code on their tables so they don't crowd your desk.  
> 
> It's **100% free for our tournament size**. On Sunday, let me just mirror your Challonge bracket on that corner TV so the players can see their names like an ESPN broadcast. If it gets in your way, you never have to see it again. Fair enough?"*

---

### Step 2: The Thursday "Scorecard Relief" (Wife / League Secretary)
*Approach her at the end of Thursday league night while she is gathering paper sheets:*

> *"Hey [Wife's Name], you put in an incredible amount of work every Thursday adding up all these paper scorecards. Between spilled beers, messy handwriting, and manual math at midnight, it must be exhausting.  
> 
> In TableRun, team captains submit digital scorecards right from their phones, and it tallies total innings, wins, and defensive shots automatically. Even better, it calculates team standings and Best Shooter / MVP points on the fly so you don't have to spend your Friday morning typing numbers into an Excel sheet.  
> 
> I'd love to help take that paperwork off your hands so you can actually enjoy your Thursday nights and get home an hour earlier. Can I show you how the digital scorecard works?"*

---

### Step 3: The Bar Owner / General Manager Pitch
*Once the husband and wife are excited, bring the bar owner into the loop:*

> *"Hey [Owner Name], [TD Name] and his wife do an awesome job bringing in 30+ players every Sunday, Monday, and Thursday.  
> 
> We want to upgrade the room with TableRun. It hooks into your overhead TV so players can see the live scoreboard and on-deck queues from their seats instead of crowding the bar counter. Even better, it finishes tournaments 45 minutes earlier so your bartenders aren't stuck waiting on two players past closing time.  
> 
> It costs the bar zero dollars. We're going to do a test run during Sunday's tournament."*

---

## 5. Golden Rules for Newcomers to the Room

1. **Posture as an Enthusiastic Regular, Not a Software Vendor**:  
   Say: *"I love playing here and found this awesome tool that makes pool tournaments look like pro broadcasts."*
2. **Never Propose Replacing Them**:  
   Always say: *"You built this room's tournaments. I just want to be your tech assistant and make your job ten times easier."*
3. **Offer the Zero-Risk "Shadow Run"**:  
   Let the TD keep running Challonge on his laptop and let the wife keep her paper clipboard on night 1. You sit beside them and mirror the tournament on TableRun. Once the players see their names in 4K on the bar TV and start cheering, the room will never want to go back to Challonge.

---

## 6. Cross-References

- [[Incumbent Tournament Director Outreach & Partnership Playbook]] — The 6 persona scripts and objection handling matrix.
- [[Venue & Director Discovery Questionnaire]] — Pre-flight discovery questions for owners and directors.
- [[Sales Presentation & Feature Guide]] — Operational ROI, competitive comparison, and feature guide.
