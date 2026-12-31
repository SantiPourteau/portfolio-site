---
title: "The theory behind the sketch to landscape demo"
description: "How a network learns to carry noise to a landscape that follows a painted map, why a few steps are enough after distilling it, and how what it generates is evaluated."
---

**What you will be able to explain after reading this.** Why generating an image is not predicting it. What a network learns with flow matching. Why fewer integration steps give more error, and what distillation does about it. What the guidance scale controls. And what KID and a segmenter measure. What the goal was, how it was done and within which limits is told in [the write-up](/en/demos/sketch2landscape/#account); the data and the evaluation figures are also here.

## Generating is not predicting

### The blurry average

A single map admits many photos: with a clear or an overcast sky, with waves or without them. A network that must give **one** answer, and pays the squared error, answers with the average of them all.

Example: for one sky pixel, half of the photos are worth 0.8 and the other half 0.2. Answering 0.5 costs $0.3^2 = 0.09$ on average. Answering 0.8 costs $(0 + 0.6^2)/2 = 0.18$. The better choice is 0.5, a gray that is in none of the photos.

In general, the minimum of the squared error is the **conditional mean** $\mathbb{E}[x \mid c]$, with $x$ the image and $c$ the map. This is how Isola et al. (2017) explain the blurriness of these regressions.

A **generative model** changes the question: instead of one answer, it learns to **sample** from $p(x \mid c)$. Each draw should look like a possible photo, and two draws can be different.

### The neighbor that always looks real

Another way out is to return the photo in the archive whose map is most similar. It is always a photo, so it wins on realism. But if the map asks for a lagoon on the left and the archive only has one on the right, it returns something else. It does not compose. The project used both ideas, the regression and the neighbor, as baselines.

## Flow matching

### A path between noise and data

Take a noise point and a data point, and join them with a straight line. Whoever travels it at an even pace always has the same velocity: arrival minus departure.

Example in two dimensions: the noise is $(-1, 2)$ and the data point, $(3, 0)$. The velocity is $(4, -2)$. At $t = 0.25$ the position is $(0,\ 1.5)$ and at $t = 0.5$, $(1, 1)$.

With $t = 0$ at the noise $x_0$ and $t = 1$ at the data point $x_1$:

$$x_t = (1-t)\,x_0 + t\,x_1, \qquad \frac{d x_t}{dt} = x_1 - x_0$$

An image is the same thing with more coordinates.

<figure>

![Plane with two straight paths from noise to data. Pair A goes from (−1, 2) to (3, 0) with velocity (4, −2); pair B goes from (−1, 0) to (3, 2) with velocity (4, 2). They cross at (1, 1), at t = 0.5, and there a highlighted arrow marks the mean velocity, (4, 0): what the network learns.](./theory-figures/path.en.svg)

<figcaption>

Each pair travels its straight line at constant velocity. At the crossing, the network does not know which pair it is and answers with the average.

</figcaption>
</figure>

### Why the network learns an average, and why that is fine

When generating there is no arrival point: all that is known is the current position and the time. The network $v_\theta(x, t, c)$ must answer with a velocity from that.

Example: another pair goes from $(-1, 0)$ to $(3, 2)$, with velocity $(4, 2)$. It also passes through $(1, 1)$ at $t = 0.5$. At that point the network sees two answers, $(4, -2)$ and $(4, 2)$. The one that minimizes the squared error is the mean, $(4, 0)$.

The loss compares the prediction with the velocity of each sampled pair:

$$\mathcal{L}(\theta) = \mathbb{E}_{t,\,x_0,\,x_1}\,\lVert v_\theta(x_t, t, c) - (x_1 - x_0)\rVert^2$$

Its minimum is the conditional mean velocity:

$$v^*(x, t, c) = \mathbb{E}\,[\,x_1 - x_0 \mid x_t = x,\ c\,]$$

Here averaging does not ruin the image. What is averaged is **velocities at one point and one instant**, not final answers. Following that field from the noise produces the same distribution as the original paths at every $t$ (Lipman et al., 2023; Liu et al., 2023). Albergo and Vanden-Eijnden (2023) arrived at an equivalent construction.

Two consequences. The loss does not drop to zero even with a perfect network: in the example, answering $(4, 0)$ leaves an error of 4 on each pair. That is why its value does not say how much is left to improve. And the learned trajectories can be **curved**, even though each pair is straight, because the mean changes along the way.

### Relation to diffusion

Diffusion adds noise in stages and learns to undo it; its classic generation also draws randomness at every step (Ho et al., 2020). Song et al. (2021) showed that this process has a corresponding deterministic equation with the same intermediate distributions. Diffusion paths are particular cases of the flow matching family; the straight path is another (Lipman et al., 2023). The demo uses the straight path.

### Which instants are practiced

For each example a $t$ is drawn. Drawing it uniformly is not the only option. At $t = 0$ the best answer is simple: the mean of the data minus the noise. In the middle it is harder. **Logit-normal** sampling, $t = \operatorname{sigmoid}(z)$ with $z \sim \mathcal{N}(0,1)$, practices the middle more (Esser et al., 2024).

The arithmetic: with uniform sampling, 50% of the $t$ values fall between 0.25 and 0.75; with logit-normal, 73%. Below 0.03 fall 3% against 0.025%. The extremes are hardly practiced. The demo uses logit-normal in the model that is later distilled and uniform sampling in the distilled one.

## Generating is solving an equation

With the velocity field learned, generating means drawing a noise and letting it be carried along: solving $dx/dt = v_\theta(x, t, c)$ from 0 to 1. The **Euler method** looks at the velocity, moves along a straight segment and looks again:

$$x_{t+h} = x_t + h\, v_\theta(x_t, t, c)$$

A one-dimensional example with a known solution. Noise and data are independent standard Gaussians, and the mean velocity is:

$$v(x, t) = \frac{2t - 1}{(1-t)^2 + t^2}\; x$$

The exact solution from $x = 2$ goes down to 1.41 at $t = 0.5$ and returns to 2. With four steps of $h = 0.25$:

- $t = 0$: the velocity is $-2$, and $x = 2 - 0.5 = 1.5$
- $t = 0.25$: the velocity is $-1.2$, and $x = 1.5 - 0.3 = 1.2$
- $t = 0.5$: the velocity is 0, and $x$ stays at 1.2
- $t = 0.75$: the velocity is $0.96$, and $x = 1.2 + 0.24 = 1.44$

One step ends at 0, two at 1, four at 1.44, sixteen at 1.85. The correct value is 2.

The one-step case is instructive. It always gives 0, the **mean of the data**, whatever the noise: the regression from the beginning. With few steps, the result is shifted towards that average.

Euler's error at each step is of the order of $h^2$, and it accumulates (Karras et al., 2022). It comes from curvature. If the trajectory were straight and at constant velocity, a single step would be exact.

**Heun** also evaluates the velocity at the end of the segment and averages. It is more accurate per step and costs almost twice as much. Of the two, the demo uses Euler.

<figure>

![Plot of x against time t. The exact curve starts at 2, goes down to 1.41 at t = 0.5 and returns to 2. Euler ends at 0 with one step, at 1.44 with four and at 1.85 with sixteen.](./theory-figures/euler.en.svg)

<figcaption>

Euler moves in straight segments and drifts away where the curve bends. With more steps it gets closer to 2; with only one it lands on the mean of the data.

</figcaption>
</figure>

## How the network is told what to paint

### The map as channels

The map goes in as a stack of sheets, one per class, with 1 where the class is and 0 where it is not. This is ***one-hot*** encoding: with three classes, a water cell is $(0, 1, 0)$. One number per class would say that 2 lies between 1 and 3, and that means nothing.

The most direct way to use it is to **concatenate** those sheets to the noisy image. It is not the only one. Park et al. (2019) argue that, in the usual networks, normalization layers tend to wash out the information in the map, and propose feeding it back in through them (SPADE). Rombach et al. (2022) use concatenation or cross-attention, depending on the type of condition. Of these options, the demo uses concatenation.

### Classifier-free guidance

A conditioned network can follow the map half-heartedly. **Classifier-free guidance** compares two answers from the same network, with the map and without it, and exaggerates the difference (Ho and Salimans, 2022).

Example: for one channel of one pixel, the velocity without the map is 0.2 and with the map 0.5. With a scale of 2.5, the guided one is $0.2 + 2.5 \cdot 0.3 = 0.95$. The formula is:

$$v_w = v_{\text{uncond}} + w\,(v_{\text{cond}} - v_{\text{uncond}})$$

With $w = 1$ it is the conditioned model. With $w > 1$ it extrapolates. There are two costs: each step needs two evaluations, and variety is traded for fidelity to the condition. If $x = 0.3$ at $t = 0.5$, following that velocity to the end gives 0.775. With $w = 6$ the velocity is 2 and the end point, 1.3: outside the range $[-1, 1]$. Clipping it leaves a saturated color. Ho and Salimans observe that saturation with strong guidance.

For the network to know how to answer without a map, during training the condition is dropped in a fraction of the examples.

The effect depends on the instant. Kynkäänniemi et al. (2024) find that guidance is harmful at the beginning, useful in the middle and almost unnecessary at the end. The demo uses guidance to make the images it is distilled from, not when generating on the page.

## The network

### U-Net, patches and time

Painting well takes two views: one from afar, which places the horizon, and one from up close, which takes care of the edge. A **U-Net** lowers the resolution in stages, raises it again and connects each level on the way down with its counterpart on the way up, so as not to lose the detail (Ronneberger et al., 2015).

Before that, it helps to shrink the grid without throwing data away. With 2 × 2 **patches**, four neighboring pixels become four groups of channels in one cell. A $128 \times 128 \times 15$ input becomes $64 \times 64 \times 60$: the same 245,760 numbers, with a quarter of the positions. Splitting the image into patches is also the input of vision transformers (Dosovitskiy et al., 2021). The demo uses a U-Net with patches.

The network must know the time: at $t = 0.1$ almost everything is noise and at $0.9$ only touch-ups remain. Time is encoded with sines and cosines of several frequencies. That vector produces, in each block, a scale and a shift of the channels, a form of conditioning that Perez et al. (2018) call FiLM.

### Attention

A 3 × 3 convolution looks at its neighbors. For the sky on the left to know about the sky on the right, many layers are needed. In **self-attention**, each position queries all the others and builds a weighted average:

$$\operatorname{Att}(Q, K, V) = \operatorname{softmax}\!\Big(\frac{Q K^\top}{\sqrt{d}}\Big)\, V$$

Example: a cell scores two others with 2 and 0. The *softmax* turns them into 0.88 and 0.12. If they hold the values 1 and −1, the cell receives 0.76.

The cost grows with the square of the positions (Vaswani et al., 2017). A 16 × 16 grid has 65,536 pairs; a 64 × 64 one, almost 17 million. That is why it is usually placed at the small levels. The demo uses it only there.

<figure>

![Diagram of the U-shaped network. The noisy image, with 3 channels, and the condition, with 12, are concatenated and turned into 2 × 2 patches. Then come levels of 64, 32, 16 and 8 px, with 48, 96, 128 and 160 channels, and the way up to the 128 × 128 × 3 velocity. There are skip connections at 64, 32 and 16 px, and attention at 16 and 8 px. Time reaches the blocks of every level as a scale and a shift.](./theory-figures/unet.en.svg)

<figcaption>

Configuration of the demo. The map enters only once, at the beginning; time enters in every block. The levels with attention are highlighted.

</figcaption>
</figure>

## Distilling: from many steps to a few

### Straightening the trajectories

If the pairs are put together at random, the straight lines cross and the network learns curves. **Reflow** builds the pairs another way: it takes a noise, lets the already trained model carry it to an image, and stores that noise **with that image**. Then it repeats the training with those pairs (Liu et al., 2023).

In the Euler example, noise 2 ends at 2. The new pair is $(2, 2)$: its line is horizontal, the velocity is 0 and one step is enough.

The theory guarantees, with a perfect fit, that each round does not increase the transport cost and that repeating it straightens the paths (Liu et al., 2023). It does not guarantee perfect straight lines in one round, and the student inherits the teacher's errors. Another family, **progressive distillation**, trains students that do in one step what the teacher does in two, and repeats (Salimans and Ho, 2022).

### Distilling the guidance too

A guided teacher evaluates twice per step. But its result is an image, and nothing in it says how many evaluations it cost. A student that learns from those results absorbs the guidance and evaluates once. Meng et al. (2023) do it in two stages: first they match the guided output and then they reduce the steps. In exchange, if there was a single scale, it can no longer be adjusted. The demo does both things at once: it applies reflow and distills the guidance.

<figure>

![Chain of four stages: base model, teacher, 40,000 pairs of noise and image, and student. A dotted arrow carries the initial weights from the teacher to the student. Bars compare the network evaluations per image: 128 for the teacher when making the pairs, 16 for the teacher as it ran on the page and 4 for the student.](./theory-figures/distill.en.svg)

<figcaption>

Configuration of the demo. The student imitates images that cost 128 evaluations, not the 16-evaluation ones the teacher gave on the page.

</figcaption>
</figure>

## Data and labels

### Where a map comes from

One class per pixel is needed. **Panoptic segmentation** labels stuff with no shape of its own, such as sky or grass, and countable things, such as people (Kirillov et al., 2019). COCO is a set of annotated photos of everyday scenes (Lin et al., 2014). Open Images is much larger (Kuznetsova et al., 2020), and where a dataset does not include the map that is needed, it can be made by a segmenter such as DETR, a transformer-based detector that extends to the panoptic task (Carion et al., 2020).

Labeling with another model is cheap and inherits its errors. If it mistakes a pond for sand, the generator learns sand that looks like water. The demo uses COCO photos with their annotations and Open Images photos labeled by DETR.

<figure>

![Diagram of the labels. COCO 2017 contributes 5,245 photos with panoptic annotations and Open Images, 37,746 labeled offline by DETR. The 42,991 are mapped to seven classes plus other, in 64 × 64 maps. 25% stay clean and 75% are degraded. In the example, a narrow river disappears when the map is degraded and a lagoon is kept.](./theory-figures/labels.en.svg)

<figcaption>

Configuration of the demo. The labels have two origins: COCO annotations and maps made by DETR. Degradation, which aims to make the map look like a sketch, can erase what is narrow; the two maps are a made-up example.

</figcaption>
</figure>

### The demo photos and their licenses

The base network and the teacher were trained on 42,991 photos: 37,746 from Open Images (CC BY 2.0) and 5,245 from COCO 2017 (3,487 CC BY 2.0, 1,700 CC BY-SA 2.0 and 58 with no known copyright restrictions). In the base COCO set, about two thirds of the photos have at least one person, small; in the rest this was not measured. They fall into an “other” class, which has no brush.

The COCO maps come from its annotations; the Open Images maps were made offline by a third-party model, DETR (`facebook/detr-resnet-50-panoptic`, Apache-2.0). The annotations of both datasets are CC BY 4.0 (COCO Consortium and Google). The [COCO](/demos/sketch2landscape/credits/coco_landscape_manifest_land60.csv) and [Open Images](/demos/sketch2landscape/credits/openimages_pc_manifest.csv) manifests list the origin and license of the training and test photos (`split` column); the COCO one also includes 191 excluded photos, with that column empty.

The published student was not tuned on those photos, but on 40,000 images that the teacher generated from their maps and, in 45.4% of cases, also from their mean colors. Its weights are published under CC BY-SA 4.0.

### Two pieces of the training

- **AdamW** is Adam with weight decay applied separately from the gradient (Loshchilov and Hutter, 2019).
- **EMA** is an exponential moving average of the weights, $\bar\theta \leftarrow \beta\bar\theta + (1-\beta)\theta$, which smooths the last oscillations. With $\beta = 0.9999$ the memory is about 10,000 steps.

The demo uses both.

## How it is evaluated

### Realism: KID

There is no correct image to compare with. What is compared is **sets**: the generated images against real photos, in the feature space of Inception, a network trained to classify (Szegedy et al., 2016).

**FID** fits a Gaussian to each set and measures the distance between the two (Heusel et al., 2017). With few samples its estimate is biased. **KID**, the kernel inception distance, compares similarities between pairs with a kernel $k$ and has an unbiased estimator (Bińkowski et al., 2018):

$$\operatorname{KID} = \mathbb{E}[k(x, x')] + \mathbb{E}[k(y, y')] - 2\,\mathbb{E}[k(x, y)], \qquad k(a, b) = \Big(\frac{a^\top b}{d} + 1\Big)^3$$

Example with a single feature ($d = 1$). If the photos give 0 and 0, and the generated images 1 and 1, it is $1 + 8 - 2 \cdot 1 = 7$. If both groups give 0 and 1, it is $1 + 1 - 2 \cdot 2.75 = -3.5$. A negative value is not a mistake: the estimator is right on average and can fall below zero. The demo uses KID as its main metric.

### Map adherence: a segmenter

Another network reads the generated image and says which class it sees at each pixel. Example: the map asks for water, water, sky, sky, and the reading is water, sky, sky, sky. The accuracy is 3/4. The **IoU** (intersection over union) is 1/2 for water and 2/3 for sky; their mean, the mIoU, is 0.58.

The reader also makes mistakes. Its accuracy on real photos is a reference, not a maximum: a generated image can be easier to read. The demo uses a segmenter for this measure.

### Memorization

A generative model can return photos from its training; Carlini et al. (2023) extracted more than a thousand from diffusion models. One possible check compares maps of **seen** and **unseen** photos: if it copies, its images will land next to the photo they came from more often for the seen ones.

Example: it happens in 6 of 100 seen and in 5 of 100 unseen. The difference is 1 point, with a standard error of 3.2. Nothing is detected, but a difference of several points is not ruled out either. The demo's model went through a check of this kind.

### Results of the demo

The published model is the student, with 5.79 million parameters. KID is given multiplied by 1000 (lower is better) and is computed with the Inception network from the `pytorch-fid` package (Apache-2.0). Accuracy is read by the project's own segmenter; DETR was a second judge in some measurements. None of those third-party models is part of what is published.

- **500 COCO test maps**, degraded and with a single seed: accuracy 0.899 and KID 78.5 ± 3.3. The segmenter's accuracy is 0.799 on real photos with their clean maps, and 0.697 if those photos are held to the degraded maps.
- **24 sketches written by an agent**: accuracy 0.729 and 0.768 with two noise seeds, against 0.768 and 0.772 for the teacher as it ran on the page. The published model follows those maps less closely. There is no measured reference, because no photos correspond to them.
- **Baselines**, in the first round and over 500 maps: KID 16.6 ± 1.7 for the nearest neighbor, 99.9 ± 3.9 for the model of that time, at 64 pixels, and 175.2 ± 3.1 for a one-step regression. Between real photos it is −0.07 ± 0.18. This was not repeated with the published model.
- **Color hint**: the model that received it measured worse against real photos than the one then on the page, with KID 83.6 ± 3.6 against 73.6 ± 3.3, although the AI judges saw a plain change.
- **More photos**: going from 5,245 to 25,142, with the network of that time, improved KID and worsened accuracy.
- **Student against teacher**: two AI judges, in a blind comparison and with an earlier palette, saw it as sharper and clearly better than the teacher as it ran on the page. The student was always in the first column, which may have had an influence.
- **Variable guidance**: four AI judges saw another student, distilled with it, as equal to the published one.
- **Memorization**: the check met the conditions set in advance, but it does not prove that the model does not memorize. The test against the teacher had about half the sensitivity of earlier checks, and an open question remains on maps with snow.

## Sampling in the browser

Solving the equation on the visitor's machine requires an engine for networks. **ONNX Runtime Web** runs models from JavaScript and, on the CPU, uses WebAssembly. It splits the work across several threads only if the page is isolated from other origins (official documentation).

With Euler there is no randomness after the start. The same noise, the same map and the same model give the same image, up to rounding. Changing only the map shows its effect; changing only the noise, another sample of the same condition.

**Bicubic** enlargement computes each new pixel from its neighbors and a cubic kernel (Keys, 1981). The **unsharp mask** adds the difference from a blurred copy: if the pixel is worth 0.6 and its blurred copy 0.5, it becomes 0.7. It emphasizes edges; it adds no information. The demo enlarges the image and sharpens it only when drawing it on screen.

The demo runs on ONNX Runtime Web, on one thread. Emulating a phone on a PC, it took 0.69 to 0.95 s per image; this is not a benchmark or a real-phone test.

## References

- Albergo, M. S. and Vanden-Eijnden, E. (2023). *Building Normalizing Flows with Stochastic Interpolants*. ICLR 2023. [arXiv:2209.15571](https://arxiv.org/abs/2209.15571)
- Bińkowski, M., Sutherland, D. J., Arbel, M. and Gretton, A. (2018). *Demystifying MMD GANs*. ICLR 2018. [arXiv:1801.01401](https://arxiv.org/abs/1801.01401)
- Carion, N., Massa, F., Synnaeve, G., Usunier, N., Kirillov, A. and Zagoruyko, S. (2020). *End-to-End Object Detection with Transformers*. ECCV 2020, 213-229. [arXiv:2005.12872](https://arxiv.org/abs/2005.12872)
- Carlini, N. et al. (2023). *Extracting Training Data from Diffusion Models*. USENIX Security 2023, 5253-5270. [arXiv:2301.13188](https://arxiv.org/abs/2301.13188)
- Dosovitskiy, A. et al. (2021). *An Image is Worth 16x16 Words: Transformers for Image Recognition at Scale*. ICLR 2021. [arXiv:2010.11929](https://arxiv.org/abs/2010.11929)
- Esser, P. et al. (2024). *Scaling Rectified Flow Transformers for High-Resolution Image Synthesis*. ICML 2024, PMLR 235, 12606-12633. [arXiv:2403.03206](https://arxiv.org/abs/2403.03206)
- Heusel, M., Ramsauer, H., Unterthiner, T., Nessler, B. and Hochreiter, S. (2017). *GANs Trained by a Two Time-Scale Update Rule Converge to a Local Nash Equilibrium*. NIPS 2017. [arXiv:1706.08500](https://arxiv.org/abs/1706.08500)
- Ho, J., Jain, A. and Abbeel, P. (2020). *Denoising Diffusion Probabilistic Models*. NeurIPS 2020, 6840-6851. [arXiv:2006.11239](https://arxiv.org/abs/2006.11239)
- Ho, J. and Salimans, T. (2022). *Classifier-Free Diffusion Guidance*. [arXiv:2207.12598](https://arxiv.org/abs/2207.12598)
- Isola, P., Zhu, J.-Y., Zhou, T. and Efros, A. A. (2017). *Image-to-Image Translation with Conditional Adversarial Networks*. CVPR 2017, 5967-5976. [arXiv:1611.07004](https://arxiv.org/abs/1611.07004)
- Karras, T., Aittala, M., Aila, T. and Laine, S. (2022). *Elucidating the Design Space of Diffusion-Based Generative Models*. NeurIPS 2022. [arXiv:2206.00364](https://arxiv.org/abs/2206.00364)
- Keys, R. G. (1981). *Cubic convolution interpolation for digital image processing*. IEEE Transactions on Acoustics, Speech, and Signal Processing, 29(6), 1153-1160. [doi:10.1109/TASSP.1981.1163711](https://doi.org/10.1109/TASSP.1981.1163711)
- Kirillov, A., He, K., Girshick, R., Rother, C. and Dollár, P. (2019). *Panoptic Segmentation*. CVPR 2019, 9396-9405. [arXiv:1801.00868](https://arxiv.org/abs/1801.00868)
- Kuznetsova, A. et al. (2020). *The Open Images Dataset V4: Unified image classification, object detection, and visual relationship detection at scale*. International Journal of Computer Vision, 128(7), 1956-1981. [arXiv:1811.00982](https://arxiv.org/abs/1811.00982)
- Kynkäänniemi, T., Aittala, M., Karras, T., Laine, S., Aila, T. and Lehtinen, J. (2024). *Applying Guidance in a Limited Interval Improves Sample and Distribution Quality in Diffusion Models*. NeurIPS 2024. [arXiv:2404.07724](https://arxiv.org/abs/2404.07724)
- Lin, T.-Y. et al. (2014). *Microsoft COCO: Common Objects in Context*. ECCV 2014, 740-755. [arXiv:1405.0312](https://arxiv.org/abs/1405.0312)
- Lipman, Y., Chen, R. T. Q., Ben-Hamu, H., Nickel, M. and Le, M. (2023). *Flow Matching for Generative Modeling*. ICLR 2023. [arXiv:2210.02747](https://arxiv.org/abs/2210.02747)
- Liu, X., Gong, C. and Liu, Q. (2023). *Flow Straight and Fast: Learning to Generate and Transfer Data with Rectified Flow*. ICLR 2023. [arXiv:2209.03003](https://arxiv.org/abs/2209.03003)
- Loshchilov, I. and Hutter, F. (2019). *Decoupled Weight Decay Regularization*. ICLR 2019. [arXiv:1711.05101](https://arxiv.org/abs/1711.05101)
- Meng, C., Rombach, R., Gao, R., Kingma, D. P., Ermon, S., Ho, J. and Salimans, T. (2023). *On Distillation of Guided Diffusion Models*. CVPR 2023, 14297-14306. [arXiv:2210.03142](https://arxiv.org/abs/2210.03142)
- ONNX Runtime. *Web* and *The 'env' Flags and Session Options*. Official documentation, accessed December 2026. [Web](https://onnxruntime.ai/docs/tutorials/web/), [options](https://onnxruntime.ai/docs/tutorials/web/env-flags-and-session-options.html)
- Park, T., Liu, M.-Y., Wang, T.-C. and Zhu, J.-Y. (2019). *Semantic Image Synthesis with Spatially-Adaptive Normalization*. CVPR 2019, 2332-2341. [arXiv:1903.07291](https://arxiv.org/abs/1903.07291)
- Perez, E., Strub, F., de Vries, H., Dumoulin, V. and Courville, A. (2018). *FiLM: Visual Reasoning with a General Conditioning Layer*. AAAI 2018. [arXiv:1709.07871](https://arxiv.org/abs/1709.07871)
- Rombach, R., Blattmann, A., Lorenz, D., Esser, P. and Ommer, B. (2022). *High-Resolution Image Synthesis with Latent Diffusion Models*. CVPR 2022. [arXiv:2112.10752](https://arxiv.org/abs/2112.10752)
- Ronneberger, O., Fischer, P. and Brox, T. (2015). *U-Net: Convolutional Networks for Biomedical Image Segmentation*. MICCAI 2015, 234-241. [arXiv:1505.04597](https://arxiv.org/abs/1505.04597)
- Salimans, T. and Ho, J. (2022). *Progressive Distillation for Fast Sampling of Diffusion Models*. ICLR 2022. [arXiv:2202.00512](https://arxiv.org/abs/2202.00512)
- Song, Y., Sohl-Dickstein, J., Kingma, D. P., Kumar, A., Ermon, S. and Poole, B. (2021). *Score-Based Generative Modeling through Stochastic Differential Equations*. ICLR 2021. [arXiv:2011.13456](https://arxiv.org/abs/2011.13456)
- Szegedy, C., Vanhoucke, V., Ioffe, S., Shlens, J. and Wojna, Z. (2016). *Rethinking the Inception Architecture for Computer Vision*. CVPR 2016, 2818-2826. [arXiv:1512.00567](https://arxiv.org/abs/1512.00567)
- Vaswani, A. et al. (2017). *Attention Is All You Need*. NIPS 2017. [arXiv:1706.03762](https://arxiv.org/abs/1706.03762)
