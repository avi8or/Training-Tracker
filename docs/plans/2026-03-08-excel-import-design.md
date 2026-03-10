# Excel Schedule Import — Design

> Approved during brainstorming session 2026-03-08

## Goal
One-off script to parse `docs/Draft Spring Training Schedule 2026.xlsx` and generate JSON importable via the Data page, creating BlockTemplates, Curriculums, Pilots, and a Tracker.

## Flight-Related Events (include)
- FLT 1-6, 135 Initial, 135 REC/Rec, 135 training, Rec 1-3, PC12 IP, K100 IP → **Flight Training**
- Check Rides, Checkride → **Checkride**
- Time Build → **FLT+ (extra flights)**
- Fire 1-3, Fire FLT → **Fire Training**
- CKA, K-100 CKA, Card *, Carding * → **Agency Checkride**

## Excluded Events
T, Ground, Fire Ground, IP Ground, CRM, Indoc, Sim, WX/MX, ALL HANDS, BH Diff, Mentor, FLT Testing, MOD, Unavailable, X, etc.

## Block Templates
- Flight Training (I-#/R-#): solid border — numbered per curriculum type (Initial/Transition → I-, Recurrent → R-)
- Checkride (CK): bold border
- FLT+ (FLT+): dashed border
- Fire Training (FIRE-#): solid border — numbered
- Agency Checkride (CKA): double border

## Curriculum Sections (left to right per row)
1. Flight Training → I-# or R-# blocks
2. Checkride → CK blocks
3. FLT+ → FLT+ blocks
4. Fire Training → FIRE-# blocks
5. Agency Checkride → CKA blocks

## Curriculum Groups (by type + airframe)
Pilots sharing the same curriculum type and airframe get identical block sequences. Representative pilot determines the canonical sequence.

## Instructor Field
Left blank on all blocks — to be handwritten.
