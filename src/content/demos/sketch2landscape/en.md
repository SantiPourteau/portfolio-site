## What the goal was

The idea is to draw a landscape without knowing how to draw. You paint a rough map with seven brushes (sky, mountain, water, trees, grass, snow, and sand or dirt), and a small model invents an image that tries to follow it.

A map like that says very little: where the water goes, but not whether there are waves or what the light is like that day. Many different photos fit it, and the model has to choose one. Everything also had to run in the visitor's browser, with no server doing the heavy work.

## The central idea

The model uses **flow matching**, a current technique for generating images, related to diffusion. It starts from noise, like the static on a television with no signal. During training, the network sees mixtures of noise and photo in different proportions and learns which way to move each pixel to get closer to the photo. To generate, it starts from pure noise and follows those directions in a few steps. Different noise gives a different landscape for the same map.

Each step means querying the network, and that is what keeps the visitor waiting. To take fewer steps, the project used **distillation**: an already trained model, the teacher, generates thousands of images, and another, the student, learns to reach those results in fewer steps. The student queries the network 4 times per image; the teacher, as it used to run on this page, 16.

## How it was done

First, a network was trained on landscape photos, each paired with a map that says what is in each area. Three out of four maps were distorted on purpose, so that they looked more like a sketch. Where the photos and maps come from, with their licenses, is in [the theory](/en/demos/sketch2landscape/theory/#data-and-labels).

Then the network was given a color hint: besides knowing that an area is water, it receives a color for it. When generating, each brush has its own fixed color. To the AI judges that compared the images the change was plain to see, although the measured similarity to real photos got worse. That model was the teacher, and the published one was distilled from it.

## What works and what does not

With maps taken from photos, the landscape usually follows the request: another network, which reads the generated image, agrees with the map on almost nine out of ten pixels. Two AI judges, in a blind comparison and with an earlier color palette, saw the student as sharper and clearly better than the teacher as it ran on the page. With rough sketches, however, it follows the map somewhat less closely than the teacher.

It is not photorealistic. According to AI judges, waterfalls come out as light blue bands, rivers as ribbons, small objects look pasted on, some trunks are deformed and part of the snow looks like sand. A map that is not a landscape gives a collage.

A much simpler method, the nearest neighbor, finds the training photo whose map best matches the painted one and returns it. It wins on realism, because it returns real photos, but it does not compose what was painted. It was measured against a model from the first round, not against the published one.

There is no evaluation with maps drawn by people: the test sketches were written by an agent. And a check looked for signs that the model copies training photos; it passed, but that does not prove that it does not memorize, and an open question remains on maps with snow. The figures are in [the results in the theory](/en/demos/sketch2landscape/theory/#results-of-the-demo).

## The limits of the environment

The browser shapes almost everything. The model is downloaded, so it has to be light: it weighs 11.8 MB. The visitor's processor runs it, on a single thread, so every query to the network counts. Emulating a phone on a PC, it took less than a second per image; this is not a benchmark or a real-phone test.

The image is generated at 128 × 128 pixels. The page doubles its size and sharpens it, which emphasizes edges but adds no detail. The published model and its teacher were trained on a single 12 GB graphics card, shared with other jobs.

## What could be tried in another environment

A server with a GPU would allow a larger network, more queries per image and more resolution, in exchange for the map leaving the device. It is the first thing to try when looking for more detail, but the tests so far do not allow a promise that scaling up is enough:

- **A larger network.** With four times the parameters, and without the color hint, two AI judges saw a slight improvement that a visitor would notice barely or not at all.
- **More resolution.** A pilot at 256 pixels gave finer textures and less coherent scenes. It was an uneven comparison, with four times fewer training steps and eight times fewer photos, viewed by an agent. With more compute it would be worth repeating on equal terms.
- **More photos.** With the network of an earlier round, using almost five times as many improved the measured realism and worsened map adherence. I preferred that model, but it was not published: the current one comes from another network, trained on even more photos.

A second network to enlarge the image, rougher training maps and pushing harder on map adherence did not justify the change either. Generating in a compressed version of the image, as latent diffusion models do, instead of pixel by pixel, was left untried. It requires training another model to compress and decompress.
