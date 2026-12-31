# Figures

## Choose

| The learner needs to | Use | Game dev example |
|---|---|---|
| Recognize a look or texture | Image | Dense sculpt against clean retopology |
| Compare two looks of one thing | Image pair, labels in HTML | Exact simulation against its cheap stand-in |
| Follow a path or open a part | Code | Pipeline map |
| See a limit move | Code with a control | CPU and GPU frame budget |
| Follow order and timing | Code as a stepper | Lag compensation |

Drawing recognition figures as inline SVG was the seed's weakest point: the silhouettes did not show the detail that was the lesson.

## Generate

- Make one standalone image per concept. Multi-panel infographics had to be cropped and repaired.
- Allow no text, numbers, arrows, borders or panels in the image. Add labels and markers in HTML, where they can be corrected and scaled.
- Attach the same reference image to every prompt in a sequence, so one subject passes through all the steps. State the background color and framing in a shared ending.
- After each prompt, write the one thing to check in the result, such as "exactly one amber joint, at the pelvis".

In this repository, `sources/game-dev-mental-model/image-prompts.md` is a worked example. Its prompts have not been run yet.

## Check

Inspect each image at full size for these faults, all of which occurred:

- a pointer that lands on the wrong part
- a reversed inequality, a wrong axis label or numbers that disagree
- arrows that contradict the described flow
- a color map that shows something the concept does not mean
- a subject that changes between steps

If a flawed image has to stay for now, put a visible warning beside it that says what is wrong.

## Place

- Start from the largest original. Look for one before cropping a chat preview.
- Crop with a script, so a replaced image needs a changed entry and a rerun. `sources/game-dev-mental-model/crop_figures.py` also paints out baked-in arrows.
- View the crop at its real display size before you commit to the layout.
- Preload the images in a stepper.
- Keep originals, prompts and scripts in `sources/`, and only finished images in `artifacts/`.
