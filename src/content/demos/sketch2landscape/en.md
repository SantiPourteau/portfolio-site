## What the goal was

The idea is to draw a landscape without knowing how to draw. You paint a rough map with seven brushes (sky, mountain, water, trees, grass, snow, and sand or dirt), and a small model invents an image that tries to follow it.

A map like that says very little: where the water goes, but not whether there are waves or what the light is like that day. Many different photos fit it, and the model has to choose one. Everything also had to run in the visitor's browser, with no server doing the heavy work.

## The central idea

The model uses **flow matching**, a current technique for generating images, related to diffusion. It starts from noise, like the static on a television with no signal. During training, the network sees mixtures of noise and photo in different proportions and learns which way to move each pixel to get closer to the photo. To generate, it starts from pure noise and follows those directions in a few steps. Different noise gives a different landscape for the same map.

Each step means querying the network, and that is what keeps the visitor waiting. To take fewer steps, the project used **distillation**: an already trained model, the teacher, generates thousands of images, and another, the student, learns to reach those results in fewer steps. The student queries the network 4 times per image; the teacher, as it used to run on this page, 16.

## How it was done

First, a network was trained on landscape photos, each paired with a map that says what is in each area. Three out of four maps were distorted on purpose, so that they looked more like a sketch. Where the photos and maps come from, with their licenses, is in [the theory](/en/demos/sketch2landscape/theory/#data-and-labels).

Then the network was given a color hint: besides knowing that an area is water, it receives a color for it. When generating, each brush has its own fixed color. That way the color of each area is no longer left to chance, although the measured similarity to real photos got worse. That model was the teacher, and the published one was distilled from it.

## What works and what does not

With maps taken from photos, the landscape usually follows the request: another network, which reads the generated image, agrees with the map on almost nine out of ten pixels. With rough sketches, however, the student follows the map somewhat less closely than its teacher.

It is not photorealistic. Waterfalls come out as light blue bands, rivers as ribbons, small objects look pasted on, some trunks are deformed and part of the snow looks like sand. A map that is not a landscape gives a collage.

A much simpler method, the nearest neighbor, finds the training photo whose map best matches the painted one and returns it. It wins on realism, because it returns real photos, but it does not compose what was painted. It was measured against a model from the first round, not against the published one.

There is no evaluation with maps drawn by people: the test sketches are synthetic. And a check looked for signs that the model copies training photos; it passed, but that does not prove that it does not memorize, and an open question remains on maps with snow. The figures are in [the results in the theory](/en/demos/sketch2landscape/theory/#results-of-the-demo).

## The limits of the environment

The browser shapes almost everything. The model is downloaded, so it has to be light: it weighs 11.8 MB. The visitor's processor runs it, on a single thread, so every query to the network counts. Emulating a phone on a PC, it took less than a second per image; this is not a benchmark or a real-phone test.

The image is generated at 128 × 128 pixels. The page doubles its size and sharpens it, which emphasizes edges but adds no detail. The published model and its teacher were trained on a single 12 GB graphics card, shared with other jobs.

## What could be achieved in another environment

Almost everything that limits this demo comes from having to be downloaded and run in a browser. Without that restriction there are three known ways to a better result.

**A larger model.** A network with more parameters can represent more detail and a wider variety of scenes. The generative models that give photorealistic images have hundreds of millions or billions of parameters; this one has 5.79 million. They also tend to generate in a compressed version of the image rather than pixel by pixel: the network takes care of the composition and another model rebuilds the fine texture. That calls for a server with a GPU, and for the map to leave the device.

**More training.** These models keep improving over a long training time, and the higher the resolution, the more they need. On a shared card, every trial competes for the same hours. With more compute one can train longer and at a higher resolution without cutting steps or photos.

**Better data.** The model only learns what is in its photos and its maps. Part of the maps were made by another network, with its errors, and none was drawn by a person. More landscape photos, reviewed maps and sketches made by people would bring training closer to what the visitor really paints.

Within this environment, small trials were made in those three directions: a network with four times the parameters, a pilot at 256 pixels and more photos. None was enough to show a clear improvement. They are much smaller jumps than the distance between this model and a large one.
