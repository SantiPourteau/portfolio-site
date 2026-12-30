## The problem

The visitor paints a rough map with seven brushes, and a small model generates, in their browser, a landscape that tries to follow it.

## The data

The published model derives from one trained on 42,991 photos: 37,746 from Open Images (CC BY 2.0) and 5,245 from COCO 2017 (3,487 CC BY 2.0, 1,700 CC BY-SA 2.0 and 58 with no known copyright restrictions). The datasets declare this; each photo's license was not verified on Flickr. In the base COCO set, about two thirds of the photos have at least one person, small; in the rest this was not measured. They fall into an “other” class, which has no brush.

The COCO maps come from its annotations; the Open Images maps were made offline by a third-party model, DETR (`facebook/detr-resnet-50-panoptic`, Apache-2.0). The annotations of both datasets are CC BY 4.0 (COCO Consortium and Google). The [COCO](/demos/sketch2landscape/credits/coco_landscape_manifest_land60.csv) and [Open Images](/demos/sketch2landscape/credits/openimages_pc_manifest.csv) manifests list the origin and license of the training and test photos (`split` column); the COCO one also includes 191 excluded photos, with that column empty.

## The model

It is a U-Net with 5.79 million parameters that carries noise to an image through flow matching. It receives the map and one fixed color per brush. It is a distilled student: it starts from an earlier model's weights and was tuned on 40,000 images which that model generated from the maps of those same photos and, in 45.4% of cases, also from their mean colors. It uses 4 network evaluations per image; the earlier one, 16.

It runs on ONNX Runtime Web and weighs 11.8 MB. It generates 128 × 128 pixels, which the page doubles in size and sharpens. Emulating a phone on a PC, with one thread, it took 0.69 to 0.95 s per image; this is not a benchmark or a real-phone test. The weights are published under CC BY-SA 4.0.

## The baseline

The nearest neighbor returns the training photo whose map best matches the requested one. **It wins on realism.** In the first round, over 500 maps, its KID ×1000 (distance to real photos; lower is better) was 16.6 ± 1.7, against 99.9 ± 3.9 for the model of that time, at 64 pixels, and 175.2 ± 3.1 for a one-step regression. Between real photos it is −0.07 ± 0.18. It wins by construction, but does not compose what is painted. This comparison was not repeated with the published model.

## What was tried and did not work

- A network with four times the parameters: without the color hint, two AI judges saw it as slightly better, but a visitor would notice barely or not at all.
- Going from 5,245 to 25,142 photos with the network of that time: KID improved and map adherence got worse. I preferred that model, but it was not published. The current one comes from another network, the one trained on 42,991.
- Generating directly at 256 pixels: finer texture and less coherent scenes. It was an uneven pilot (4 times fewer steps, 8 times fewer photos), read by eye by an agent, with no verifier.
- A second network to enlarge the image, rougher training maps or stronger guidance: nothing justified the change.
- Another student, with variable guidance: four AI judges saw it as equal to the published one.

What changed the image most, according to AI judges, was giving the network the color of each region. Against real photos it measured worse than the model then on the page: KID ×1000 83.6 ± 3.6 against 73.6 ± 3.3.

## Evaluation

Map adherence is measured by the project's own segmenter. Its reference ceiling, 0.799, is its accuracy on real photos with their clean maps; a generated image can exceed it because it is easier to read.

- On 500 COCO test maps, degraded and with a single seed: accuracy 0.899 (ceiling 0.799; real photos, against those maps, give 0.697) and KID ×1000 78.5 ± 3.3.
- On 24 sketches written by an agent: 0.729 and 0.768 with two noise seeds. There is no measured ceiling for sketches: no photos correspond to them. The previous model gave 0.768 and 0.772: the published one follows those maps less closely.
- Two AI judges, in a blind comparison and with an earlier palette, saw it as sharper and clearly better than the previous model.

The memorization check met the conditions set in advance, but it does not prove that the model does not memorize: the test against the previous model had about half the sensitivity of earlier checks, and an open question remains on maps with snow.

## Known limits

According to AI judges, waterfalls come out as light blue bands, rivers as ribbons, small objects look pasted on, some trunks are deformed and part of the snow turns into sand; maps that are not landscapes give collages. It is not photorealistic. There is no recorded evaluation with maps drawn by people.

## Who made it

All the code was written by AI coding agents autonomously, with the goal and the limits I set. I did not audit the code or the results: the numbers were measured by agents and no person reproduced them. I chose between early versions; the published model was chosen by an agent without my seeing it [VERIFICAR: update after Santiago's hands-on test]. Nothing pretrained by third parties is part of what is published; such models were used offline: DETR to label and as a second judge in some measurements, and the Inception network from the `pytorch-fid` package (Apache-2.0) to compute KID.
