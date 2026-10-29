# Billiards & Pool League Operations

## 1. Table Allocation Logic
- Table states: `AVAILABLE`, `IN_MATCH`, `WARMUP`, `RESERVED`, `MAINTENANCE`.
- As matches conclude, the table scheduler pops the highest-priority waiting match and notifies the room.

## 2. Handicap Conversions
- Support for FargoRate difference-to-race matrices (e.g., Fargo 550 vs 475 = Race to 6 vs 4).
- Support for APA skill level match charts (SL 2 to 7).
- Support for Straight Pool / 8-Ball / 9-Ball / 10-Ball race customizations.
