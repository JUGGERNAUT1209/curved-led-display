# What was checked, and what was not

All of this is calculation on the model. **No part of version 2 has been printed yet.**

| Question | Check | Result |
|---|---|---|
| Does the clamp hold against gravity? | Bending model of the diffuser sitting on the base, no friction, no screws (`source/clamp_sim.py`) | Hooks sit 1.9 mm deep, top and bottom |
| With a 3 g knock? | Same model | Still 1.9 mm |
| When the plastic has relaxed to 40 % stiffness? | Same model | Still 1.9 mm |
| Pulling on the front? | Same model, PLA stiffness | Holds at 16 N (1.6 kg) per 200 mm panel, the most tried. The 12 screws come on top of that |
| Can anything rattle loose or fall off? | Every kind of part nudged up, down, left, right, forward and back in the assembled model | All are stopped by a neighbour or a screw. A strip can creep about 1.4 mm along its row |
| Do parts overlap? | Exact overlap check of the middle and the right end (the left end is the same part turned round) | Only the screws, where they cut into plastic |
| Can the joining plates be put in? | Plate moved step by step from the hollow back to its place (`source/check_insert.py`) | Yes, with 0.4 mm to spare |
| Will it print without supports? | Every STL sliced: closed, one piece, nothing starting in mid-air | Pass. Largest part 223 × 86 × 213 mm |
| Is there a better print position? | Six positions of every part compared (`source/compare_orientations.py`) | The supplied one needs the least support, or ties for it, on every part |
| Strong enough to hang? | Hand calculation, 1.4 kg if printed solid | 4 MPa in the hooks, 13 MPa in a 3 g knock. PLA and PETG fail at roughly 40 to 50 |
| Wall brackets | Overlap and nudge checks with the brackets and wall screws in place | No overlap. The display can only come off by lifting it 14 mm |
| LED strip fits? | Clip geometry, all sideways positions | Held from 9.0 to 10.3 mm wide |

## Not known yet

- The width of the LED strip was read from photos (about 9 to 9.5 mm), not measured. Print `strip_gauge` first.
- How far your printer's holes and gaps differ from the drawing. Parts have 0.1 to 0.2 mm of space at the fits.
- How even the light looks through the 0.8 mm printed diffuser.
- The wall brackets have no strength calculation of their own. Pull on them before you trust them.
- The pegboard slots (5 × 15 mm, 40 mm apart, 5 mm board) are assumed from listings.
