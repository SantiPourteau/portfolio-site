## The problem

Restyle a webcam feed inside the visitor's browser, with a network small enough to download and run there. Large image models can redraw a photo in a style, but they are far too heavy for a web page. So the approach is distillation: a large model works offline as a teacher, and a small student network learns to copy its drawings.

I find the current model weak. This page is as much about why as about the demo.

## Privacy

The model runs entirely in the browser and the image never leaves the device. The page's content policy blocks ordinary network requests to other origins (fetch, WebSocket, images), but not WebRTC, new windows or navigation.

## Data

Only synthetic people: 3,054 generated portraits for training, 92 for validation and 192 held out for evaluation. No photos of real people were used. For each of the six styles the teacher was given all 3,338 portraits; a few were left without a drawing in blueprint and pop art (see “Known failures”).

## Teacher and student

- **The teacher.** For neon, marble, pop art and blueprint it is a diffusion model run offline. For charcoal and cartoon it is a fixed image-processing rule.
- **The student.** One network draws all six styles: 1,941,683 parameters, a 7.8 MB file, a 256 by 256 pixel input. It was trained from random initialisation for 150,000 steps of batch 16, which took 2 h 56 min on one RTX 4070.
- There is no discriminator. A texture term is used for charcoal and marble only.

A smaller student from an earlier stage, with four styles and a 0.6 MB file, is also in the page.

## Student against teacher

The comparison point is the teacher: how close the student gets to the drawing it was asked to copy, on the 92 validation portraits. L1 is the mean pixel error (lower is closer). Sharpness is relative to the teacher (1 is the teacher's).

| Style | L1 | Sharpness |
| --- | --- | --- |
| Neon | 0.0625 | 0.69 |
| Marble | 0.0830 | 0.87 |
| Charcoal | 0.0455 | 0.74 |
| Cartoon | 0.0304 | 1.02 |
| Pop art | 0.0452 | 0.85 |
| Blueprint | 0.0397 | 0.86 |

A low error does not mean the style looks good. Cartoon has the lowest error and is the weakest to the eye: the student copies its teacher well, and the teacher is poor.

## What limits it

There are two different ceilings, and each style hits one or both.

- **The student falls short of the teacher.** Neon changes the photo the most, but its lines are duller and blurrier than the teacher's. Blueprint has softer lines too, and reads as neon in another colour. Marble comes out as white stone with relief but reads as plaster, and the eyes and glasses stay those of the photo.
- **The teacher itself is the limit.** Charcoal is almost equal to its teacher, and under the hatching it is still a black and white photo. Cartoon is a smoothed photo with a dark outline. The marble teacher is uneven: it sometimes changes the face.
- **Pop art**, to the eye, is close to its teacher and the second most accomplished.

The style-by-style reading above is the judgement of the AI session that trained the model, not a measurement.

Known failures:

- The diffusion model's content filter returns black images by mistake. In the final data it left 13 people without a blueprint drawing and 4 without a pop art one.
- Charcoal (0.0261) and marble (0.0142) have a frame-to-frame error under motion higher than the photo's own (0.0122). The grain of charcoal, which is the furthest off, may flicker; this was not checked on video.
- On darker skin, charcoal loads the face with black, as its teacher does. This was seen in the previous model.

## What was not measured

- Nothing with a real camera or real photos. Validation is 92 synthetic people, and it is the split used to choose the model, so it favours what was chosen. The evaluation split was not used with this model.
- Speed in a browser. Outside the browser, on the CPU of the training machine, the median is 43.5 ms per frame with one thread and 23.3 ms with all of them. That is not browser latency, and nothing here is claimed about phones. The page shows the frame rate it measures on the visitor's device.
- Differences across skin tones for this model.
- One training seed.

## Who wrote what

All the code was written by AI coding agents and I have not reviewed it. I set the goal and the constraints, judged the results by looking at them, and decided what to keep. Improving the model is future work.
