# 5. Assemble and hang it

Open [`viewer/assembly.html`](../viewer/assembly.html) beside you. It opens with a double-click and works without internet. It shows every step in 3D: turn it, pull the parts apart, and choose **pegboard** or **wall**.

You need: the printed parts, the nine soldered rows, 28 M3 screws, a small driver and one cable tie.

Drive every screw slowly and **stop when it is snug**. The plastic is the nut. One turn too many strips it.

## Step 1. Join the base

![Step 1](images/step1_base.jpg)

*Seen from the back. The joining plates are blue here so you can find them.*

Lay the three base sections in a line: end, middle, end. The end sections have their open space at the outside. Work from the hollow back.

1. Using nuts? Press three into each joining plate **now**, on the side without pegs. You cannot reach them later.
2. The 4 joining plates go **inside**, between the edge and the curved shell, across the two joints: two at the top, two at the bottom. The pegs point back at you, into the holes in the edge. It is a close fit: hold the plate flat, slide it outwards until it stops, then pull it towards you until the pegs drop in.
3. Each plate has one end with an extra hole. That end points **outwards**, away from the middle section.
4. Two screws in each plate, on both sides of the joint (8).

**Check:** four holes are still empty, 280 mm apart. The brackets go there.

## Step 2. Press in the strips

![Step 2](images/step2_strips.jpg)

Start with row 1 at the top. The start of row 1 is at the **left**, seen from the front. Tuck one long edge of the strip under its clips, then press the other edge in, working along the row. Then row 2, and so on. The rows are already joined by wires, so have a second person hold the rest.

The first LED of each row sits 17 mm in from the end of its channel.

## Step 3. Tidy the wires

![Step 3](images/step3_wires.jpg)

Do not solder here, the plastic melts. Bend each loop flat into the open space at the ends. No wire may lie on top of a channel wall. Pass the supply cable through the nearest hole in the back of the **left** end. Put the cable tie through the two slots beside it, so a tug on the cable never reaches the solder.

**Now connect it and test the lights again** with `led_matrix_test`. It is easy to repair now and a nuisance later. Then switch off and take the wires off the supply and the ESP32.

## Step 4. Add the ribs

![Step 4](images/step4_ribs.jpg)

17 ribs, one between each two columns and one at each edge. Slots go down over the walls. Press until both ends click.

## Step 5. Clamp on the front

![Step 5](images/step5_diffuser.jpg)

The 200 mm panel goes in the middle, the two 172 mm panels beside it. If the screw holes of an end panel do not line up, turn it end for end. For each panel: hook the lower leg behind the bottom ledge, roll it over the front, press the top until it snaps. It stays there by itself while you drive 4 screws, two from above and two from below (12).

## Step 6. Close the ends

![Step 6](images/step6_covers.jpg)

Slide a cover on from each side. Two screws each, from behind (4).

## Step 7. Add the brackets

Two brackets of the same kind, two screws each (4). These are the screws that carry the weight, so use 10 or 12 mm.

| Pegboard | Wall |
|---|---|
| ![Pegboard brackets](images/step7_pegboard_brackets.jpg) | ![Wall brackets](images/step7_wall_brackets.jpg) |
| Hooks point down | Keyholes at the top |

## Step 8. Hang it

### On an IKEA SKÅDIS pegboard

![On a pegboard](images/step8_pegboard.jpg)

Push all hooks through the slots, then slide the display down until it sits. The brackets are 280 mm apart, 7 slot columns.

### On a wall

![On a wall](images/step8_wall.jpg)

1. Decide where the **middle** of the display goes. The two screws sit **62 mm above** that height and **280 mm apart**.
2. **Check the wall for cables and pipes** where you will drill.
3. Hold the printed drill guide on the wall with a spirit level on top. Mark through both holes.
4. Drill, push in the plugs, and drive the screws until the head is **5 mm** from the wall.
5. Put the big holes of the brackets over the screw heads and let the display slide down 14 mm. Tug gently at the bottom to check that both caught.

It weighs about 1.5 kg. For plasterboard use hollow-wall anchors, not normal plugs.

**Keep the power supply and the ESP32 off the display**, on a shelf or table below. Supplies come in many sizes, so there is no box for it here. Leave its air holes free. A metal supply with screw terminals must have its terminal cover closed, and stand where children, pets and falling metal parts cannot reach it.

Connect the three wires to the supply and the ESP32 again, exactly as in [step 2](2-set-up-the-esp32.md#d-wire-the-strip-for-a-test).

**Next: [6. Connect your PC](6-connect-your-pc.md)**
