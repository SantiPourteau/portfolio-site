# Portfolio MVP content

Status: English working draft for review. This is not yet public copy.

The first public version must provide equivalent English and Spanish content.
This document currently holds the English source draft; the Spanish copy should
be written and reviewed after the claims and structure are approved, and before
the site is published. Both locales must share the same underlying facts, dates,
links, and content status so they cannot drift independently.

Use stable locale routes such as `/en/` and `/es/`, with a visible language
switch that preserves the equivalent page or section. The final root redirect
and default locale remain implementation decisions.

## Page metadata

**Title**

Santiago Pourteau - AI Engineer

**Description**

AI engineer building reliable machine-learning systems, data pipelines, and
software products. Experience with production-oriented LLM applications,
distributed services, and end-to-end AI engineering.

## Navigation

- About
- Experience
- Selected work
- Education
- Contact

The MVP is a single page. Project detail pages may be added later when the case
studies have approved visuals and enough substance.

## Hero

**Eyebrow**

AI Engineer

**Headline**

Reliable AI, end to end.

**Supporting copy**

I design and implement end-to-end AI systems, from classical machine learning
to agentic systems, bringing together data, models, rigorous evaluation, and
production software to solve real-world problems. I am completing a degree in
Artificial Intelligence Engineering at Universidad de San Andrés.

**Primary actions**

- View selected work
- GitHub
- LinkedIn

Do not include a "Download CV" action until a current public CV exists.

## About

I am an AI engineer interested in the full path from an ambiguous problem to a
system that can be evaluated, integrated, and operated. My professional work has
focused on LLM and agent-based applications connected to real business data and
tools, while my academic background spans machine learning, algorithms, data
systems, software engineering, and responsible AI.

I am deliberately keeping my next step broad: I want to work on technically
demanding ML/AI problems where sound evaluation and strong engineering matter.

## Experience

### AI Engineer - Wollen Labs (now Luno)

**April 2025 - April 2026**

- Translated client and business requirements into feasible AI system designs.
- Built Python services for LLM and agent workflows integrated with databases,
  queues, business data, messaging channels, and external APIs.
- Developed data ingestion, transformation, matching, and reporting pipelines.
- Contributed across backend APIs, conversational interfaces, asynchronous
  processing, deployment support, and model-execution observability.
- Worked on applications including workflow automation, master-data
  harmonization, conversational business analytics, automated research, and
  messaging assistants.

**Selected publications**

Papers and technical articles I co-authored:

- [Convolutional Kolmogorov-Arnold
  Networks](https://arxiv.org/abs/2406.13155), a 2024 paper introducing
  convolutional KAN layers and evaluating them against conventional CNNs on
  Fashion-MNIST, including configurations with similar accuracy and roughly
  half the parameters.
- [The Unseen Threat: Building Trust by Eradicating Algorithmic
  Bias](https://wollenlabs.substack.com/p/the-unseen-threat-building-trust),
  a technical overview of group-level evaluation, fairness criteria and their
  trade-offs, causal reasoning, mitigation, governance, and monitoring.
- [Navigating modern LLM
  architectures](https://wollenlabs.substack.com/p/navigating-modern-llm-architectures),
  a practical comparison of ReAct, Plan-and-Execute, ReWOO, Tree-of-Thoughts,
  and multi-agent patterns.

Present the Conv-KAN paper as co-authored research without claiming a specific
individual contribution until that contribution is documented. Present the two
Wollen Labs articles as evidence of technical synthesis and communication. The
MVP should use a compact publication block rather than a full archive.

**Publication note:** keep examples anonymized until project-level disclosure
permission and Santiago's exact ownership are confirmed. Add metrics only when
they are documented and safe to publish.

## Selected work

### Bumbledesa

**Team academic project - distributed product engineering**

Bumbledesa is a social-location application composed of a Flutter mobile app, a
Vue administration backoffice, an API gateway, and specialized backend services
written in Python, TypeScript, and Go. The system uses PostgreSQL, MongoDB, Redis,
Docker, Kubernetes manifests, CI pipelines, and a centralized observability
stack.

**My contribution**

I contributed across all major components, with a particular focus on
cross-service observability, security boundaries, automated testing, service
integration, mobile and social flows, infrastructure, and an AI-assisted meetup
planning workflow.

**Engineering highlights**

- Correlated structured logs, RED metrics, and distributed traces across a
  polyglot microservice system using OpenTelemetry and Grafana/Victoria tooling.
- Identity and authorization boundaries through a central API gateway, together
  with rate limiting, idempotency, privacy, and secret-handling decisions.
- Unit and integration suites and CI coverage gates across backend, web, and
  mobile repositories.
- A bounded LangGraph meetup workflow with human approval, streaming,
  checkpointing, observability, and cross-service side effects.

**Evidence actions**

- Explore the GitHub organization: https://github.com/Bumbledesa
- Architecture and case-study detail: add only after sanitized assets are ready.

### TensorTonic Solutions

**Ongoing individual practice - ML and AI foundations**

A growing public record of verified, from-scratch implementations completed
through TensorTonic study plans across machine learning and related AI fields.

**Evidence action**

- Inspect the verified solutions:
  https://github.com/SantiPourteau/TensorTonic-Solutions

**Before publication**

- Confirm the preferred wording for Santiago's primary ownership.
- Add final grade or evaluator feedback only if available and useful.
- Generate a sanitized architecture diagram and product screenshots.
- Run a fresh verification snapshot; do not publish old coverage percentages.

### Academic breadth

Rather than listing every university assignment, summarize the experience:

Coursework and project work have included classical and deep learning, computer
vision, NLP, reinforcement learning, autonomous robotics, databases, networks,
algorithms, software architecture, cybersecurity, and responsible AI. Individual
academic projects will be featured only when they add evidence not already shown
by professional work or Bumbledesa.

The thesis remains in progress and is intentionally excluded from the MVP's
selected-work section until Santiago chooses to revisit it.

## Playable demos

Added after the MVP (Portfolio HQ, D-017). A home-page section after "Selected
work", with a navigation item and one card per demo. Each demo has a page per
locale at `/en/demos/<name>/` and `/es/demos/<name>/`.

- Card and page facts live in `src/content/demos.ts`: shared facts once per
  demo, prose per locale.
- The playable part is the generated folder `public/demos/<name>/`, embedded in
  a frame that loads only when the visitor asks, with the download size stated.
  The folder is packaged from the demo's own repository and is never edited by
  hand.
- The "how it was built" account is `src/content/demos/<name>/<locale>.md`:
  what was meant, the central idea in plain words, how it was built, what works
  and what fails, the limits of the environment and what could be tried
  elsewhere, in both languages with the same facts. It is high-level prose with
  few numbers; data, licences and evaluation figures go on the theory page.
- Authorship is stated as it is. Where the code was written by AI coding agents
  and Santiago has not reviewed it, the page says so. The AI coding assistants
  that wrote the code are not named; methods, architectures, third-party models
  used offline and datasets are named as usual, with their license where it
  applies.
- Every number must trace to the demo's own record. No "real time" and no
  performance claim that was not measured.

- A demo that needs response headers gets one block in `public/_headers`, scoped
  to its own paths. A demo that needs cross-origin isolation (WebAssembly threads)
  needs it on its folder and on the pages that embed it.

### Theory pages

A demo can have a theory page per locale, at `/en/demos/<name>/theory/` and
`/es/demos/<name>/teoria/`, linked from its demo page. It explains the ideas
behind the demo from intuition to formalism.

- The file is `src/content/demos/<name>/theory.<en|es>.md`, with `title` and
  `description` in its frontmatter (the build fails without them). The body
  starts at `##`; those headings make the table of contents.
- The page is general theory of what the demo uses, for a reader who already
  knows the basics of the field. It does not cite the code, file names, the
  project's documents or implementation values, and it does not speak of
  Santiago in the third person. Decisions live in the account.
- Two subsections are the exception and carry project facts: the data with its
  licences and manifests, and the results of the demo with their figures.
- A section may say in one sentence, without numbers, which of the options the
  demo uses. Every reference was checked against its source.
- Formulas are TeX, `$x$` inline and `$$x$$` on their own paragraph, rendered
  to MathML at build time (`src/markdown/math.mjs`, with `temml` as a
  development dependency): no script, style sheet or font reaches the browser.
  A formula that does not compile stops the build. A literal dollar sign is
  `\$`. No formulas in headings.
- Figures are hand-written SVG files next to the Markdown, one per locale when
  they carry text, inside `<figure>` with a Markdown image and a
  `<figcaption>`, each separated by blank lines.
- Both languages carry the same facts, numbers, boxes, figures and references.

Status: RL racing is in place in both languages. Webcam restyle was archived on
2026-12-31 at Santiago's decision (he judged it weak); its pages, package and
headers were removed and can be recovered from commit `63ad2ab`. Sketch to landscape is listed on the home page
at Santiago's request, with its hands-on test, the confirmation of its licences and
the approval of its texts still pending before the merge to main. A demo can be
held back with `listed: false` in `src/content/demos.ts` (no home-page card,
`noindex`, not in the sitemap).

## Education

### Universidad de San Andrés

**Ingeniería en Inteligencia Artificial - in progress**

Coursework completed. Thesis defense planned for mid-2027.

The degree combines mathematical and algorithmic foundations with classical
machine learning, deep learning, computer vision, natural language processing,
reinforcement learning, autonomous robotics, data systems, software engineering,
cybersecurity, and responsible AI.

The program has been practical as well as theoretical: coursework and projects
involved implementing and evaluating models, building data and training
pipelines, and taking software systems through testing, integration, deployment,
and observability.

**Representative areas**

- Models and representations: neural networks, CNNs, recurrent models,
  transformers, normalizing flows, diffusion models, multimodal models,
  self-supervised and contrastive learning, and multitask learning.
- Learning and decision-making: classical ML, reinforcement learning, value- and
  policy-based methods, actor-critic architectures, probabilistic robotics,
  planning, and sensor fusion.
- Systems and responsibility: databases, streaming, APIs, distributed systems,
  testing, CI/CD, Kubernetes, observability, security, fairness, privacy, and AI
  governance.

Do not publish the current course count or grade average unless Santiago decides
that it improves the page and the figures are refreshed immediately before
release.

## Contact

I am open to conversations about ML/AI engineering roles and technically
ambitious projects.

- GitHub: https://github.com/SantiPourteau
- LinkedIn: https://www.linkedin.com/in/santiago-pourteau-1bba8619a/
- Email: santi.pourteau@gmail.com

Do not mention YPF in the page copy. The portfolio should support that goal
without reading as an application to a single company.

## Explicit exclusions from the MVP

- Thesis detail while the research remains in progress.
- Unverified performance, adoption, scale, or business-impact metrics.
- Exhaustive technology or course lists.
- Testimonials, personal blog, CMS, analytics, contact form, or backend without
  a clear need.
- A top-level Publications page or navigation item; the MVP only needs a compact
  Selected publications block.
- A claim of sole authorship for Bumbledesa.

## Content still required before implementation

1. Approve the claims and structure in the English source draft, then write and
   review natural Spanish copy with equivalent meaning.
2. Prepare the current CV in the language versions that will be offered.
3. Confirm Wollen Labs disclosure and ownership wording.
4. Confirm Bumbledesa ownership wording and any final result or grade.
5. Prepare sanitized Bumbledesa assets.
6. Decide whether a portrait is useful or the first version remains text-led.
