---
title: "The theory behind the student that redraws the webcam"
description: "How a small network learns to copy a teacher's drawings, why its loss function erases whatever the teacher does not repeat, and what can and cannot be claimed about its results."
---

**What you will be able to explain after reading this.** What separates content from style. What is gained, and what ceiling is accepted, by distilling a teacher into a small network. What strength controls in a diffusion model that starts from an image. Why L1 returns the median of the possible drawings. What a Gram matrix sees and what it does not. Why a frame-by-frame network can flicker. And what a browser needs in order to run it. The results are in the write-up; this page covers the why.

The "In this project" boxes contain what was chosen and what was measured. Outside them there is only general theory, with made-up numbers in the examples so that the arithmetic can be done by hand.

## Style transfer

### Content and style

A face drawn in charcoal and the same face in neon share the content: who it is, where the eyes are. What changes is the style: which strokes, colors and textures appear.

Gatys et al. (2016) gave a working definition using a network trained to classify images. Content is the activations of a deep layer, position by position. Style is the correlations between activations, without the position. If $F_{ik}$ is the activation of feature $i$ at position $k$, among $N$ positions, the **Gram matrix** is:

$$G_{ij} = \frac{1}{N} \sum_{k=1}^{N} F_{ik}\, F_{jk}$$

Example: two features and four positions. "Line" is $(1, 0, 1, 0)$ and so is "red". Then $G_{12} = 2/4 = 0.5$: the lines are red. If "red" is $(0, 1, 0, 1)$, $G_{12} = 0$: there are lines and there is red, but never together. Moving the four positions around, in the same way for both features, does not change $G$. It says what appears together, not where.

### From optimizing an image to training a network

The original formulation trains nothing. It starts from an image $x$ and corrects it step by step until its content resembles that of the photo $p$ and its style that of the painting $a$:

$$x^* = \arg\min_x\; \alpha\, L_{\text{content}}(x, p) + \beta\, L_{\text{style}}(x, a)$$

It is slow because every new image requires solving the problem again, with many passes through the network. The alternative is to train a network that gives the result in a single pass. Johnson et al. (2016) report a difference of three orders of magnitude.

<aside class="project-note">

**In this project**

The student is a single-pass network, but it was not trained with the Gatys objective. There is no reference painting: there is a target drawing for each photo. The Gram matrix appears only as an auxiliary term, in two of the six styles.

</aside>

<!-- fuente: src/webcam_restyle/train.py:518-560 / texture.py:1-7 / web/models/v2/manifest.json -->

## Distillation: a teacher and a student

An expensive model solves the task well and a cheap one learns to imitate its answers. That is **distillation** (Hinton et al., 2015). In the classic version, for classification, the student copies the teacher's probabilities.

With images there is a simpler variant, **supervised regression on pairs**. The teacher $T$ draws each photo $x_i$ in style $e$, the drawings are saved, and the student $S_\phi$ minimizes the distance:

$$\min_\phi\; \sum_{i,\,e} \ell\big(S_\phi(x_i, e),\; T_e(x_i)\big)$$

What is gained is freedom: the teacher can be slow, need another machine or not be a network at all. What is accepted is a ceiling. With a distance $d$ that satisfies the triangle inequality and an ideal drawing $I$:

$$d(T, I) - d(S, T) \;\le\; d(S, I) \;\le\; d(S, T) + d(T, I)$$

Example: if the teacher is 0.30 away from the ideal and the student 0.05 away from the teacher, the student is 0.25 away from the ideal in the best case. Copying better does not fix a bad teacher.

<figure>

![Diagram from top to bottom in four blocks. One: the teacher, offline, draws a synthetic portrait; diffusion makes neon, marble, pop art and blueprint, and a fixed rule makes charcoal and cartoon. Two: the pairs of photo and drawing are saved to disk. Three: the student receives the photo and the style, and a loss compares its output with the saved drawing. Four, below a line that separates "before" from "on the page": in the browser only the student runs, in an ONNX file, which receives a camera frame and the style and gives a drawn frame.](./theory-figures/pipeline.en.svg)

<figcaption>

The student knows the teacher only through the saved pairs. Neither the teacher nor the VGG-16 network travels to the page.

</figcaption>
</figure>

<aside class="project-note">

**In this project**

Those two distances are the "two ceilings" of the write-up. In neon, the one that weighs is the distance between student and teacher. In charcoal and cartoon the student copies closely, and the teacher is the limit. Marble hits both.

The ideal is a visual judgment. What was measured is the distance to the teacher, on 92 validation portraits (table in the write-up).

</aside>

<!-- fuente: DEC-069 / DEC-078 / HANDOFF.md:116-130 / la desigualdad triangular como lectura de los dos techos es de esta página -->

## The teacher

### Diffusion: drawing by removing noise

Noise is added to an image until nothing recognizable is left. If a network learns to guess which noise was added, the path can be walked backwards: start from noise and remove it little by little.

With Gaussian $\varepsilon$ and a number $\bar\alpha_t$ that goes down from almost 1 to almost 0, the noisy version of $x_0$ at step $t$ comes from a single calculation, and the network $\varepsilon_\theta$ is trained to predict the noise (Ho et al., 2020):

$$x_t = \sqrt{\bar\alpha_t}\; x_0 + \sqrt{1 - \bar\alpha_t}\; \varepsilon, \qquad L = \mathbb{E}\big[\lVert \varepsilon - \varepsilon_\theta(x_t, t) \rVert^2\big]$$

Example with one pixel: $x_0 = 0.5$, $\bar\alpha_t = 0.64$ and $\varepsilon = -1$ give $x_t = 0.8 \cdot 0.5 - 0.6 = -0.2$. If the network predicts $-0.9$, the estimate of the image is $(-0.2 + 0.6 \cdot 0.9)/0.8 = 0.425$. Since it is not exact, the process advances in several steps.

Four pieces complete the teacher:

- **Latent diffusion.** The noise is removed in a compressed version of the image, and a decoder turns it back into pixels (Rombach et al., 2022). With a reduction of 8 per side and 4 channels, $512 \times 512 \times 3 = 786{,}432$ numbers become $64 \times 64 \times 4 = 16{,}384$: 48 times fewer.
- **Sampler.** It decides how to go from noise to image. DPM-Solver++ integrates the differential equation of the process with a high-order method; its authors report good quality with 15 to 20 steps (Lu et al., 2022).
- **Classifier-free guidance.** The network predicts with the text and without it, and the difference is exaggerated (Ho and Salimans, 2022): $\hat\varepsilon = \varepsilon_{\text{uncond}} + s\,(\varepsilon_{\text{cond}} - \varepsilon_{\text{uncond}})$. With 0.10 without text, 0.16 with text and $s = 7$, it gives $0.10 + 7 \cdot 0.06 = 0.52$. More guidance gives closer adherence to the text and less variety.
- **ControlNet.** A trainable copy of part of the network receives a control image, for example an edge map, and adds its signal to the original network, which stays frozen (Zhang et al., 2023). Canny edges (1986) mark where the intensity changes abruptly.

### Starting from an image: strength

To redraw a photo, noise is added up to an intermediate point and removed from there. This is the idea of SDEdit (Meng et al., 2022), known as *img2img*. The **strength** chooses that point: with 0 the input image is left as it is; with 1, almost nothing of it remains.

With 20 steps and strength 0.6, the last 12 are run. Large patches of color survive the noise better. That is why it matters which image the process starts from.

<aside class="project-note">

**In this project**

Neon, marble, pop art and blueprint use Stable Diffusion 1.5 at 512 px, with ControlNet Canny, guidance 7 and DPM-Solver++. The strengths are 0.63, 0.75, 0.45 and 0.50; 10, 10, 6 and 7 steps are run.

**Diffusion does not start from the photo.** First, a fixed rule recolors it: violet night with magenta and cyan edges in neon, a single light stone in marble, four flat inks in pop art, light lines on blue in blueprint. Afterwards, another calculation pulls the smooth colors of the drawing toward those of that starting point. In neon, the starting point already looks like neon without any help from diffusion.

In validation, the neon rule alone is 0.0773 away from the final drawing (L1) and the untouched photo, 0.3322. It was done on purpose: what a fixed rule puts in is what the student keeps.

LCM-LoRA, a module that allows sampling in very few steps (Luo et al., 2023), **was used to generate the input portraits**, in 6 steps. It was discarded for drawing these styles: to the eye, they came out smooth, as if airbrushed.

</aside>

<!-- fuente: diffusion.py:92-137,169-206 / recipes.py:103,178-192,256-276,435-447,474-479,517-538 / DEC-045 / DEC-047 / DEC-065 / DEC-069 (tabla "regla sola") / pasos: derivados de fuerza por pasos, hacia abajo -->

### Fixed rules: a teacher without a network

A classic filter can also be a teacher. Two typical operations:

- **Local contrast.** Each pixel gets its difference from the blurred surroundings added to it. An eye with value 60 in an area with value 80 becomes $60 + (60 - 80) = 40$: it stands out even if the whole face is dark.
- **Smoothing without erasing edges, and cutting into levels.** The bilateral filter averages only neighbors that are close in position and in color (Tomasi and Manduchi, 1998). Then the lightness is rounded: with centered levels of 20, 53 and 45 become 50. The gradient turns flat.

<aside class="project-note">

**In this project**

**Charcoal** converts the photo to gray, applies local contrast, takes smooth, light areas to paper, tightens the contours and adds grain and strokes in one direction. The randomness of the grain comes from a code computed from the pixels of the photo: the same photo always gives the same drawing.

**Cartoon** uses a bilateral filter, lightness levels in steps of 17, more saturated color and a dark outline where the smoothed photo is darker than its surroundings.

Both started out with diffusion. In charcoal it gave a smooth gray portrait. In cartoon it barely changed what the rule had already done.

</aside>

<!-- fuente: recipes.py:233-255,299-349,501,526 / DEC-072 / DEC-074 -->

## Inside the student

### Go down, think, come back up

Recognizing an eyebrow takes context; drawing it in its place takes detail. An **encoder-decoder** lowers the resolution to see context and then recovers it. **Skip connections** carry the detail from the encoder to the decoder. This is the idea of the U-Net (Ronneberger et al., 2015), which concatenates the channels; another option is to add them.

At the bottom sit **residual blocks**, which compute a correction, $y = x + f(x)$. They are easier to optimize (He et al., 2016).

### Receptive field

It is the portion of the input that can influence one output pixel. A $3 \times 3$ convolution with **dilation** $d$ skips pixels and adds $2d$ to the field with the same weights (Yu and Koltun, 2016). Three with $d = 1$ see $1 + 2 + 2 + 2 = 7$ pixels. With $d = 1, 2, 4$ they see $1 + 2 + 4 + 8 = 15$. And at 1/8 of the resolution, each step is worth 8 input pixels.

### One style per knob: FiLM

A single network can draw several styles if something tells it which one. **FiLM** (Perez et al., 2018) multiplies each channel by a scale and adds a bias to it, both dependent on the condition:

$$\operatorname{FiLM}(h_c \mid e) = \gamma_{e,c}\, h_c + \beta_{e,c}$$

Example: the activation of a channel is 0.4. A style with scale 1.5 and bias −0.2 leaves it at 0.4. Another with scale 0.5 and bias −0.3 takes it to −0.1, and the ReLU that follows switches it off. The convolutions are shared.

### The normalization that is not there

Instance normalization subtracts the mean and divides by the standard deviation of each channel, computed over the whole image. It helped in single-pass style transfer (Ulyanov et al., 2016). It has a cost: every pixel comes to depend on all the others.

Example: an area is worth 10, with mean 5 and standard deviation 2.5; normalized, 2. A lamp enters the frame and the mean goes to 7 and the standard deviation to 3: the same area gives 1. It did not change, but its drawing did.

<figure>

![U-shaped diagram of the student. The encoder goes down in four boxes: 16 channels at 256 by 256, 32 at 128, 64 at 64 and 128 at 32. At the bottom there are six residual blocks with dilations 1, 2, 4, 1, 2 and 4. The decoder goes up in three boxes: 64 channels at 64, 32 at 128 and 16 at 256; before each one, a plus sign adds the skip connection from the encoder. A style vector of six numbers reaches the convolutions through thin arrows. A detail shows the order: 3 by 3 convolution, scale and bias per channel, ReLU.](./theory-figures/student.en.svg)

<figcaption>

The convolution weights are the same for all six styles: the style enters only through the FiLM scale and bias (in each residual block, in the first of its two convolutions). The 1 × 1 convolutions and the output convolution are not drawn.

</figcaption>
</figure>

<aside class="project-note">

**In this project**

The student works at 256 by 256, with 16, 32, 64 and 128 channels and six residual blocks at 1/8. The receptive field is 353 pixels, more than the side of the frame. It has 1,941,683 parameters, about 92% of them in those six blocks. The skip connections are added.

It has no normalization, because of what it costs in the browser and because it ties every pixel to the global content, which can add flicker. This is a design argument: **no version with normalization was trained for comparison**. There is no ablation of FiLM, dilations, skip connections or size either.

The output is linear and is clipped to [0, 1] only at inference.

</aside>

<!-- fuente: model.py:13-47,105-155 / DEC-008 / DEC-009 / DEC-046 / manifest.json / 92 %: derivado, 1.780.224 de 1.941.683 / hoja de hechos, sección 10 -->

## What it is asked for: loss functions

### L1 at several scales

L1 is the average of the absolute differences per pixel. It is strict about position: if the target is $(0, 1, 1, 1)$ and the output $(1, 0, 1, 1)$, a stroke shifted by one pixel costs $2/4 = 0.5$. At half resolution, averaging in pairs, both give $(0.5, 1)$ and the cost is 0. The fine scale asks for detail; the coarse one, for masses.

### Why L1 returns the median

The same photo admits many valid drawings and the network gives only one. Which one pays off?

Example with one pixel. In five valid drawings it is worth 0, 0, 0, 1 and 1. Answering 0 costs 2 in total with L1. Answering the average, 0.4, costs $3 \cdot 0.4 + 2 \cdot 0.6 = 2.4$. The winner is 0, the **median**. With squared error (L2) it flips: 0 costs 2, and 0.4 costs $3 \cdot 0.16 + 2 \cdot 0.36 = 1.2$. The **mean** wins.

In general, the derivative of the expected cost is zero when:

$$\frac{d}{dc}\,\mathbb{E}\,|Y - c| = P(Y < c) - P(Y > c) = 0$$

$$\frac{d}{dc}\,\mathbb{E}\,(Y - c)^2 = 2\,(c - \mathbb{E}[Y]) = 0$$

The first condition defines the median; the second, the mean. Isola et al. (2017) use the same argument to explain grayish colors.

Now a stroke with a halo, with profile $(0.5, 1, 0.5)$, which three drawings place centered on pixels 3, 4 and 5. The median, pixel by pixel:

| Pixel | 2 | 3 | 4 | 5 | 6 |
| --- | --- | --- | --- | --- | --- |
| Drawing A | 0.5 | 1 | 0.5 | 0 | 0 |
| Drawing B | 0 | 0.5 | 1 | 0.5 | 0 |
| Drawing C | 0 | 0 | 0.5 | 1 | 0.5 |
| Median | 0 | 0.5 | 0.5 | 0.5 | 0 |

No drawing has that line: the peak dropped from 1 to 0.5. Soft and dull. If the stroke is thin and moves more, the median is the background: it disappears.

<figure>

![Five rows with the brightness of a stroke at pixels 2 to 6, each with bars and a strip of pixels. Drawings A, B and C have a brightness peak of 1 at pixels 3, 4 and 5. The median is a plateau of 0.5 at pixels 3 to 5. The mean is 0.17, 0.5, 0.67, 0.5 and 0.17.](./theory-figures/median.en.svg)

<figcaption>

Each valid drawing has a bright stroke; the best single answer, with L1 or with L2, has a dull one.

</figcaption>
</figure>

<aside class="project-note">

**In this project**

The main loss is L1 at full resolution, 1/2 and 1/4. With diffusion teachers and no discriminator, an earlier student turned out, by eye and on six people, almost equal to the median of five drawings with different seeds. What changes with the seed (strokes, washes, paper) is lost; material, light, color and shapes remain. A rule came out of that: **a style is chosen by its median, not by a single drawing**.

The drawings use the same noise, except for retries, so each photo has a single target. The ambiguity can persist: similar photos can receive strokes in different places.

The median is the candidate explanation for the soft lines of neon and blueprint, not an isolated cause. The variation between seeds was not measured in the final neon, and there is no comparison with L2.

</aside>

<!-- fuente: losses.py:15-37 / DEC-019 / DEC-058 / DEC-078 / hoja de hechos, secciones 4.4 y 10 / que la ambigüedad persista con ruido fijo es lectura de esta página -->

### Asking for texture without asking for the place

Grain cannot be matched pixel by pixel, but it is possible to ask for grain of that kind to be there. A **texture loss** compares the Gram matrices of the output and the target, using the activations of a network that is already trained and frozen.

It has a weak point: $G$ is an average. To reach $0.5$ with four positions, two with product 1 will do, or a single one with product 2. An intense blotch in a corner can make up for the texture missing everywhere else.

<aside class="project-note">

**In this project**

The term is used **only in charcoal and marble**, with weight 1. The network is VGG-16 (Simonyan and Zisserman, 2015), pretrained on ImageNet. It takes part only as a loss during training; it does not travel with the page.

In marble, without this term, the student gave a pale gray photo. With it, the result is white stone with relief: sharpness rose from 0.68 to 0.87 and L1 worsened from 0.0793 to 0.0830. That is to be expected: there is carving, but not in the teacher's exact place.

In short tests a dark blotch appeared in one corner. The documented reading, not proven, is the one about the average. Measuring the texture in a randomly moving window, 62.5% of each side, coincided with its disappearance.

</aside>

<!-- fuente: texture.py:22-93 / DEC-069 / DEC-073 / DEC-077 / DEC-078 / manifest.json -->

### What was tried and did not stay

A **discriminator** is a network that learns to tell the teacher's drawings from the student's, while the student learns to fool it (Goodfellow et al., 2014). Combined with L1, it punishes blur because blur looks fake (Isola et al., 2017). But nothing guarantees that the invented detail is the right one.

The **sliced Wasserstein distance** projects the patches of each image onto random directions, sorts the numbers and compares the lists (Heitz et al., 2021). With $(0.2, 0.8, 0.5)$ and $(0.5, 0.3, 0.8)$, position by position the mean difference is 0.37. Sorted, $(0.2, 0.5, 0.8)$ and $(0.3, 0.5, 0.8)$, it is 0.03. It forgets the place too.

<aside class="project-note">

**In this project**

- **Discriminator.** It failed with the small student and with the current one: grain, color blotches, dots. With more weight it got worse, and with 0.5 it collapsed to a single color. Without it, the output was clean and L1 was lower.
- **Patches.** On pixels rather than on a network, with the small student: broken strokes and almost twice the flicker.

The published model uses neither. These are a few runs with one seed: they do not show that those methods cannot work.

</aside>

<!-- fuente: DEC-033 / DEC-034 / DEC-035 / DEC-055 / DEC-058 / manifest.json (adversarial_weight, feature_weight y swd_weight en 0) -->

## Synthetic data and its bias

If the training photos come from one distribution and the ones in use from another, the error measured on the first does not predict the error on the second. Every dataset brings its own bias (Torralba and Efros, 2011).

Synthetic data make it possible to design the dataset, but they inherit the limits of the generator. And a filter changes the mix if it does not discard evenly. Example: out of 100 people, 20 belong to one group. If 5 are removed and all of them are from that group, it goes from 20% to $15/95 \approx 15.8$%.

Also, choosing a model with the same data used to report on it gives an optimistic result (Cawley and Talbot, 2010). Two models with a true error of 0.050 measure 0.048 and 0.053 by chance. The first is chosen and 0.048 is published.

<aside class="project-note">

**In this project**

Synthetic people were used to avoid using photos of identifiable people. The design balances what was **requested** in the text: six skin tones, glasses, facial hair. Nobody verified that each image shows it. Women are one in four, and facial hair is confounded with being a man. The portraits come from the same base model that draws four of the styles. Real cameras, lighting and faces are left out: **the gap was not measured**. During training the inputs were degraded (noise, blur, compression) to bring them closer to a webcam.

The published numbers are from validation, the split used to choose the model. The evaluation split, 192 people, was not used with this student.

The diffusion model's content filter returns black images by mistake. In the final data it left 13 people without a blueprint drawing and 4 without a pop art one; who they are was not measured. With an earlier marble recipe, 7.2% were missing. In an early sample of that recipe, 46 of 317 men and 3 of 110 women had some black attempt.

</aside>

<!-- fuente: DEC-018 / DEC-022 / DEC-067 / DEC-068 / DEC-078 / reports/v2/val/report.md:26-47 / augment.py / HANDOFF.md:85-90 -->

## Consistency between frames

A frame-by-frame network has no memory. If two almost identical frames receive different strokes, the video flickers (Lai et al., 2018).

Subtracting frames is not enough, because motion changes pixels too. First the previous frame is moved to follow the scene, and only then are they compared. That is the **warping error**. In its absolute-value version, over the pixels visible in both frames:

$$E = \frac{1}{|M|} \sum_{i \in M} \big|\, O_t(i) - W(O_{t-1})(i) \,\big|$$

Example: $O_{t-1} = (1, 0, 1, 1)$ and the scene shifts one pixel to the right. The previous frame, moved, is $(\cdot, 1, 0, 1)$. If the new one is $(1, 1, 0, 1)$, the error is 0. If the line came out at 0.3, it is $0.3/3 = 0.1$.

A blur lowers this error without improving anything: it should be read alongside sharpness.

<aside class="project-note">

**In this project**

It was measured on 12 people, with simulated pans and zooms over still photos and some noise. The photo itself gives 0.0122, because of interpolation and noise. **Charcoal (0.0261) and marble (0.0142) are above it**; the other four, below.

They are the two styles with a texture loss, which does not fix the place. In charcoal, in addition, the teacher's grain changes entirely if one pixel of the photo changes. How much each thing contributes was not isolated.

The small student does have a term that asks for coherence between an image and its moved version. In the current one it is switched off and untested. **Video with gestures was not measured, nor was a real camera.**

</aside>

<!-- fuente: metrics.py:93-127 / reports/v2/val/report.md:98,165,232,299,366,433 y sección "Temporal consistency" / DEC-037 / DEC-039 / DEC-046 / DEC-072 / la relación con la textura es lectura de esta página -->

## From training to the browser

### A file that describes calculations

**ONNX** stores a model as a graph: which operations are performed, in what order and with which weights. The **opset** is the version of the operation catalog, and it tells whoever runs the file what each one means (ONNX, official documentation).

The weights can be stored in 32 bits (*float32*) or with less precision. Quantization shrinks the file and rounds: with 8 bits for the range from −1 to 1, the step is $2/255 \approx 0.008$.

### Who does the calculations

**WebAssembly** runs compiled code on the CPU, inside the browser. **WebGPU** gives access to the graphics card (W3C). ONNX Runtime Web can use either; with WebAssembly all ONNX operators run, with WebGPU only some of them.

To split the work across threads, WebAssembly needs shared memory, `SharedArrayBuffer`. Browsers restricted it in 2018 because of Spectre, an attack that makes it possible to read data belonging to others. Today they enable it only if the page has **cross-origin isolation** (MDN). That is requested with two headers: COOP, which separates the page from other sites' windows, and COEP, which demands explicit permission from outside resources. The content policy (CSP) is something else: it limits where the page loads from and what it connects to.

<figure>

![Flow from top to bottom inside a frame labeled "browser". A video frame is cropped to 256 by 256 and becomes a tensor of 1 by 3 by 256 by 256, in float32, with values from 0 to 1. That tensor and the style, 1 by 6, enter ONNX Runtime Web, which runs the same file in a worker along one of two paths: WebGPU if there is a real GPU, WebAssembly on the CPU if not. The output tensor is drawn on the canvas. No arrow leaves the frame.](./theory-figures/browser.en.svg)

<figcaption>

Both paths run the same ONNX file, and the whole route happens inside the browser. On the CPU, using several threads requires the COOP and COEP headers.

</figcaption>
</figure>

<aside class="project-note">

**In this project**

The model was exported with opset 17 and a fixed shape. It is stored in float32: 1,941,683 parameters times 4 bytes are 7.77 of the file's 7.79 MB. Half precision (fp16) was evaluated with random weights and discarded: it changed the output by up to 0.000115, over a tolerance of 0.0001, and required an operator outside the allowed list. 8-bit quantization is not recorded as tried. Between PyTorch and the exported file, the maximum difference was $6.9 \cdot 10^{-7}$.

The page uses WebGPU if there is a real GPU and WebAssembly otherwise. Without the headers, the CPU runs with one thread.

**Speed: for this model there are only measurements outside the browser.** On the CPU of the training machine, 43.5 ms per frame with one thread and 23.3 ms with all of them (medians). They do not predict how long a page takes, and there are no data for phones. It loaded and ran with WebGPU on real GPUs, with no record of speed.

</aside>

<!-- fuente: export.py:23-48 / DEC-011 / DEC-046 / DEC-W03 / DEC-W04 / DEC-W07 / inference-worker.js:85-113 / server.mjs:3-7,29-47 / reports/v2/val/report.md:451-459 / HANDOFF.md:48-51 / DEC-084 / 7,77 MB: derivado -->

## What failed, seen from the theory

Theory offers candidates. Establishing a cause requires changing one thing and measuring.

<aside class="project-note">

**In this project**

- **The sigmoid went dead.** The first training run, on a sketch that was almost all white, gave a blank sheet: the output saturated at 1. There the derivative, $s(1-s)$, is almost 0: with $s = 0.999$ it is 0.001. Without a gradient there is no way back. The linear output solved it.
- **Marble is a dilemma.** With high strength, the teacher sculpts the face, but differently each time, and the student averages it out. With low strength, the student follows it, but it is no longer a statue. This is a reading of four runs, not a proof.
- **Smooth areas get no hatching.** With a smooth gray input, the small student gives a constant output: the same calculation on the same values gives the same result. The current network inherits the limitation.
- **The discriminator dirtied the drawings. Cause not established.** Whether the blotches came from the teacher or from the training was not investigated.
- **Loading hung in an embedded browser** with the isolation headers on; without them, it did not. The multithreaded runtime did not start in the *worker*. **Cause not established**, and it is not known whether it happens in an ordinary browser.

</aside>

<!-- fuente: DEC-009 / model.py:59-65 / DEC-075 / DEC-038 / DEC-046 / DEC-033 / DEC-058 / DEC-084 -->

## What this project cannot support

<aside class="project-note">

**In this project**

Questions left without a measured answer:

- **Real people.** Nothing was measured with a camera or with real photos.
- **Which component helps.** There are no ablations of FiLM, normalization, dilations, skip connections, L1 scales or network size.
- **How much changes with another seed.** There is a single training run of the published model.
- **Differences by skin tone.** Not measured on this model.
- **How much was compressed.** The size of the teacher does not appear in the documents.
- **Speed in a browser**, and WebGPU against WebAssembly.
- **Flicker with gestures.**
- **Whether people like the style.** L1 and sharpness measure similarity to the teacher. Cartoon has the lowest L1 and is the weakest to the eye.

</aside>

<!-- fuente: hoja de hechos, sección 10 / HANDOFF.md:105-106,143-149 / DEC-078 -->

## References

- Canny, J. (1986). *A Computational Approach to Edge Detection*. IEEE Transactions on Pattern Analysis and Machine Intelligence, PAMI-8(6), 679-698. [doi:10.1109/TPAMI.1986.4767851](https://doi.org/10.1109/TPAMI.1986.4767851)
- Cawley, G. C. and Talbot, N. L. C. (2010). *On Over-fitting in Model Selection and Subsequent Selection Bias in Performance Evaluation*. Journal of Machine Learning Research, 11, 2079-2107. [jmlr.org](https://www.jmlr.org/papers/v11/cawley10a.html)
- Gatys, L. A., Ecker, A. S. and Bethge, M. (2016). *Image Style Transfer Using Convolutional Neural Networks*. CVPR 2016, 2414-2423. [doi:10.1109/CVPR.2016.265](https://doi.org/10.1109/CVPR.2016.265)
- Goodfellow, I. J. et al. (2014). *Generative Adversarial Nets*. NIPS 2014. [arXiv:1406.2661](https://arxiv.org/abs/1406.2661)
- He, K., Zhang, X., Ren, S. and Sun, J. (2016). *Deep Residual Learning for Image Recognition*. CVPR 2016. [arXiv:1512.03385](https://arxiv.org/abs/1512.03385)
- Heitz, E., Vanhoey, K., Chambon, T. and Belcour, L. (2021). *A Sliced Wasserstein Loss for Neural Texture Synthesis*. CVPR 2021, 9407-9415. [arXiv:2006.07229](https://arxiv.org/abs/2006.07229)
- Hinton, G., Vinyals, O. and Dean, J. (2015). *Distilling the Knowledge in a Neural Network*. NIPS 2014 Deep Learning Workshop. [arXiv:1503.02531](https://arxiv.org/abs/1503.02531)
- Ho, J., Jain, A. and Abbeel, P. (2020). *Denoising Diffusion Probabilistic Models*. NeurIPS 2020. [arXiv:2006.11239](https://arxiv.org/abs/2006.11239)
- Ho, J. and Salimans, T. (2022). *Classifier-Free Diffusion Guidance*. [arXiv:2207.12598](https://arxiv.org/abs/2207.12598)
- Isola, P., Zhu, J.-Y., Zhou, T. and Efros, A. A. (2017). *Image-to-Image Translation with Conditional Adversarial Networks*. CVPR 2017. [arXiv:1611.07004](https://arxiv.org/abs/1611.07004)
- Johnson, J., Alahi, A. and Fei-Fei, L. (2016). *Perceptual Losses for Real-Time Style Transfer and Super-Resolution*. ECCV 2016, 694-711. [arXiv:1603.08155](https://arxiv.org/abs/1603.08155)
- Lai, W.-S., Huang, J.-B., Wang, O., Shechtman, E., Yumer, E. and Yang, M.-H. (2018). *Learning Blind Video Temporal Consistency*. ECCV 2018. [arXiv:1808.00449](https://arxiv.org/abs/1808.00449)
- Lu, C., Zhou, Y., Bao, F., Chen, J., Li, C. and Zhu, J. (2022). *DPM-Solver++: Fast Solver for Guided Sampling of Diffusion Probabilistic Models*. Later published in Machine Intelligence Research, 22(4), 730-751 (2025). [arXiv:2211.01095](https://arxiv.org/abs/2211.01095)
- Luo, S. et al. (2023). *LCM-LoRA: A Universal Stable-Diffusion Acceleration Module*. [arXiv:2311.05556](https://arxiv.org/abs/2311.05556)
- MDN Web Docs. *SharedArrayBuffer* and *Window: crossOriginIsolated property*. [SharedArrayBuffer](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/SharedArrayBuffer), [crossOriginIsolated](https://developer.mozilla.org/en-US/docs/Web/API/Window/crossOriginIsolated)
- Meng, C., He, Y., Song, Y., Song, J., Wu, J., Zhu, J.-Y. and Ermon, S. (2022). *SDEdit: Guided Image Synthesis and Editing with Stochastic Differential Equations*. ICLR 2022. [arXiv:2108.01073](https://arxiv.org/abs/2108.01073)
- ONNX. *ONNX Concepts*. [onnx.ai](https://onnx.ai/onnx/intro/concepts.html)
- ONNX Runtime. *Web* and *The 'env' Flags and Session Options*. [onnxruntime.ai](https://onnxruntime.ai/docs/tutorials/web/), [options](https://onnxruntime.ai/docs/tutorials/web/env-flags-and-session-options.html)
- Perez, E., Strub, F., de Vries, H., Dumoulin, V. and Courville, A. (2018). *FiLM: Visual Reasoning with a General Conditioning Layer*. AAAI 2018. [arXiv:1709.07871](https://arxiv.org/abs/1709.07871)
- Rombach, R., Blattmann, A., Lorenz, D., Esser, P. and Ommer, B. (2022). *High-Resolution Image Synthesis with Latent Diffusion Models*. CVPR 2022. [arXiv:2112.10752](https://arxiv.org/abs/2112.10752)
- Ronneberger, O., Fischer, P. and Brox, T. (2015). *U-Net: Convolutional Networks for Biomedical Image Segmentation*. MICCAI 2015. [arXiv:1505.04597](https://arxiv.org/abs/1505.04597)
- Simonyan, K. and Zisserman, A. (2015). *Very Deep Convolutional Networks for Large-Scale Image Recognition*. ICLR 2015. [arXiv:1409.1556](https://arxiv.org/abs/1409.1556)
- Tomasi, C. and Manduchi, R. (1998). *Bilateral Filtering for Gray and Color Images*. ICCV 1998, 839-846. [doi:10.1109/ICCV.1998.710815](https://doi.org/10.1109/ICCV.1998.710815)
- Torralba, A. and Efros, A. A. (2011). *Unbiased Look at Dataset Bias*. CVPR 2011, 1521-1528. [doi:10.1109/CVPR.2011.5995347](https://doi.org/10.1109/CVPR.2011.5995347)
- Ulyanov, D., Vedaldi, A. and Lempitsky, V. (2016). *Instance Normalization: The Missing Ingredient for Fast Stylization*. [arXiv:1607.08022](https://arxiv.org/abs/1607.08022)
- W3C. *WebGPU*, *WebAssembly Core Specification* and *Content Security Policy Level 3*. [WebGPU](https://www.w3.org/TR/webgpu/), [WebAssembly](https://www.w3.org/TR/wasm-core-2/), [CSP](https://www.w3.org/TR/CSP3/)
- Yu, F. and Koltun, V. (2016). *Multi-Scale Context Aggregation by Dilated Convolutions*. ICLR 2016. [arXiv:1511.07122](https://arxiv.org/abs/1511.07122)
- Zhang, L., Rao, A. and Agrawala, M. (2023). *Adding Conditional Control to Text-to-Image Diffusion Models*. ICCV 2023. [arXiv:2302.05543](https://arxiv.org/abs/2302.05543)
