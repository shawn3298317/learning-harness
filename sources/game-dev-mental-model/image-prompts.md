# Prompts for the three figures to regenerate

Attach `artifacts/game-dev-mental-model/img/ch2-1-sculpt.jpg` as the character reference each time, so all six steps show the same warrior. Labels and pointers are added in HTML, so the images must contain no text.

Save each result in `source-images/`, then change that figure's entry in `crop_figures.py` to the new file. Its box is `(0, 0, 2000, H)`, where `H` is 2000 times the image height divided by its width, and its erase list is `[]`. Run `uv run --with pillow python crop_figures.py`, and update that step's `w`, `h`, `look`, `warn` and `mark` in `artifacts/game-dev-mental-model/index.html`.

## Shared ending for every prompt

> Same warrior as the reference image: same face, beard, plumed helmet, dragon shoulder guards, scale-mail skirt and spear. Plain dark navy background (#0b1120), square 1:1 image, full figure centered with margin on every side. Clean technical illustration. No text, letters, numbers, labels, pointer lines, arrows, borders or panels.

## Step 4, rigging

> The warrior stands in a relaxed A-pose, arms angled about 45 degrees down from the shoulders. The armor and body are see-through grey glass. Inside is a game animation skeleton made of simple elongated octahedral bones joined at small spheres, not an anatomical human skeleton. One bone chain runs from the pelvis up the spine to the head, and chains branch to each arm and leg. The pelvis joint is a larger glowing amber sphere. Thin red, green and blue rotation rings surround the shoulders, elbows, hips and knees.

Check that there is exactly one amber joint and that it is at the pelvis.

## Step 5, skinning

> The warrior in the same A-pose, shown as a smooth 3D surface with a fine wireframe over it. The surface is colored as a weight heatmap for one bone only, the upper arm on the right side of the image. The middle of that upper arm is solid red. The color fades through orange, yellow and green toward the shoulder and the elbow. Everything else, including the other arm, chest, forearm, legs and head, is solid dark blue. The upper-arm bone is faintly visible inside the arm.

Check that there is only one red area.

## Step 6, animation and physics

> The warrior lunges forward in a spear thrust, in full grey armor. Two faint see-through copies behind him show earlier moments of the same thrust. A cape and a waist sash stream backward. Along the cape and the sash run chains of small glowing green spheres joined by thin green lines, starting where the cloth is attached. No green appears anywhere else on the body or the spear.

Check that the chains follow the cloth and that the armor has none.
