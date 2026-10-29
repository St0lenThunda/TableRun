# Printable Table-Tent & Beer Coaster Production Assets 🎱

> **Production Specifications, Print Layouts, and QR Media Engineering for Physical Venue Marketing.**  
> *Transform pool tables and bar tops into digital player portals: 4"x6" acrylic table-tents, 4"x4" coasters, and local sponsor ad placements.*

---

## 1. Overview & Physical Media Strategy

In pool halls and sports bars, players spend 70% of their evening sitting rail-side or standing at cocktail tables between matches. Placing physical QR placards on table rails and bar tops accomplishes three vital operational goals:
1. **Zero Crowding at the Director Desk**: Players check table assignments, rack scores, and on-deck queues directly from their seats without shouting across the room.
2. **Local Sponsor Ad Monetization**: Every table tent and coaster features a dedicated 1.25" promotional slot for local cue repair shops, late-night pizza delivery, or venue drink specials ($150–$400/mo ad revenue).
3. **App-Free Onboarding**: With a native camera scan, players are in TableRun's read-only [`#player`](file:///Users/thunda/Desktop/Development/TableRun/src/components/player/PlayerPortalView.vue) view in under 800 milliseconds.

---

## 2. Media Formats & Physical Dimensions

```
+---------------------------------------------------------------------------------------------------------+
|                                    PHYSICAL MEDIA SPECIFICATION MATRIX                                  |
+--------------------------+-----------------------+---------------------+--------------------------------+
| Format                   | Finished Trim Size    | Material / Stock    | Recommended Placement          |
+--------------------------+-----------------------+---------------------+--------------------------------+
| 1. Vertical Table Tent   | 4.00" x 6.00"         | 100lb Cover Gloss or| Clear T-shape acrylic stands   |
|    (Dual-Sided)          | (101.6mm x 152.4mm)   | Laminated 10pt Card | placed on table rails & booths |
+--------------------------+-----------------------+---------------------+--------------------------------+
| 2. Square Beer Coaster   | 4.00" x 4.00"         | 60pt Coaster Board  | Distributed across the main    |
|    (Single or Dual Sided)| (101.6mm x 101.6mm)   | (Heavy Pulpboard)   | bar top and cocktail high-tops |
+--------------------------+-----------------------+---------------------+--------------------------------+
| 3. Round Beer Coaster    | 4.00" Diameter        | 60pt Pulpboard      | High-tops, spectator rails,    |
|                          | (101.6mm round)       | (Water-absorbent)   | and patio seating areas        |
+--------------------------+-----------------------+---------------------+--------------------------------+
| 4. Director Desk Placard | 8.50" x 11.00"        | 80lb Gloss Cover /  | Tournament registration desk,  |
|    (Letter Sheet)        | (215.9mm x 279.4mm)   | Wall Poster Mount   | cue rack area, venue entry door|
+--------------------------+-----------------------+---------------------+--------------------------------+
```

---

## 3. Optical QR Engineering for Pool Halls

Billiard lounges are challenging optical environments: low ceiling lighting, neon beer sign reflections, cigarette haze, and spilled beverages. To ensure 100% scan reliability:

### Optical Design Rules
- **Error Correction Level**: Standardized at **Level M (15% redundancy)** or **Level Q (25% redundancy)**. Scanners can read the matrix even if beer condensation or finger grease covers up to a quarter of the barcode.
- **Contrast Ratio**: Pure pitch black matrix (`#0a0e17` or `#000000`) on stark white background (`#ffffff`). Never invert (white-on-dark QR codes fail on older Android cameras).
- **Quiet Margin**: Minimum `2 modules` (0.25 inches) of clear white space surrounding the entire matrix perimeter.
- **Minimum Physical QR Size**: At least **1.75" x 1.75"** (45mm x 45mm) on table tents and **1.50" x 1.50"** (38mm x 38mm) on coasters to allow instant camera autofocus from a 12-inch sitting distance.

---

## 4. Visual Layout Architecture

### 4.1. The 4"x6" Table-Tent Anatomy
```
+------------------------------------------------------+
|                     TABLERUN                         |  <- 0.50" Header Banner (Venue Name / Logo)
|          LIVE TOURNAMENT BRACKET & MATCH CALLS       |
+------------------------------------------------------+
|                                                      |
|                   [ QR CODE MATRIX ]                 |  <- 2.25" x 2.25" High-Contrast QR Frame
|                     (15% Error-M)                    |     Points to: https://venue.lan/?channel=...#player
|                                                      |
|           "Scan with Camera to Find Your Match"      |
+------------------------------------------------------+
|             HOW IT WORKS (3 SIMPLE STEPS)            |  <- 1.25" Frictionless Instructions
|  1. Point smartphone camera at QR code               |
|  2. Tap banner to open live player portal            |
|  3. Search your name for active table & queue call   |
+------------------------------------------------------+
|             TONIGHT'S VENUE DRINK SPECIAL            |  <- 1.00" Monetized Sponsor / Promo Slot
|     $4 Domestic Pints • $12 Pitchers • Late Pizza    |     ($150–$400/mo ad revenue)
+------------------------------------------------------+
```

### 4.2. The 4"x4" Coaster Anatomy
- **Top Arc**: Curved text: *"TABLERUN • LIVE MATCH TRACKER"*
- **Center**: 1.65" High-Contrast QR Code on white octagonal or circular plate.
- **Bottom Callout**: *"NO APPS • NO LOGINS • TAP TO VIEW"*
- **Border**: Outer accent ring with venue name or sponsor tagline.

---

## 5. Print Production & Fulfillment Guide

### 5.1. DIY Low-Cost Printing (For Instant Launch)
1. Open the companion printable template in your browser:  
   👉 [`public/templates/printable-table-tents.html`](file:///Users/thunda/Desktop/Development/TableRun/public/templates/printable-table-tents.html)
2. In TableRun, click **[ QR ]** in the top bracket bar, click **Download PNG**, and drop your venue's live QR image into the template folder.
3. Open print dialogue (`Cmd+P` on Mac / `Ctrl+P` on Windows):
   - **Destination**: Color Laser Printer.
   - **Layout**: Portrait, 100% scale (Do not fit to printable area).
   - **Paper**: 8.5" x 11" 65lb or 80lb white cardstock.
4. Cut along designated crop marks using a paper trimmer.
5. Insert into standard 4"x6" clear acrylic vertical sign holders (available on Amazon in 12-packs for ~$18).

### 5.2. Professional Commercial Run (For Turnkey Venue Kits)
For operators packaging physical hardware kits ($499 retail):
- **Vendor**: UPrinting, GotPrint, or PrintPlace.
- **Specs**: 4"x6" Table Tents (Double-sided full color on 14pt Gloss Coated Cardstock with UV lamination for water/alcohol resistance).
- **Pulpboard Coasters**: 4" Square or Round 60pt Coaster Board (500 units ~$95, unit cost ~$0.19).
- **Markup**: Bundle 10 laminated acrylic stands + 100 pulpboard coasters in the Turnkey Kit for $499 upfront.
