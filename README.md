# LLaVA-OneVision-2.5 — project page

A static, self-contained explainer page for **LLaVA-OneVision-2.5: Towards Codec-Native Full-Frame-Rate Streaming Intelligence**, styled after the one-column academic explainer format of [anxiangsir.com/pages/partial_fc](https://www.anxiangsir.com/pages/partial_fc/).

The page opens explicitly with the video-essence thesis: **video is not a stack of sampled frames** but a continuous, spatially complete stream. It then follows the technical report's own logic — what video asks of a model, why sampled frames misread video (two interrelated gaps: representation, and execution + training), the two designs + one training rule, and the layered evidence — with "native video representation" as the thread through every section title and claim.

## Preview

Open `index.html` directly in a browser, or serve the folder:

```powershell
python -m http.server 8000
# http://localhost:8000
```

Everything is local: no build step, no external fonts or CDNs.

## What is on the page

- **Explainer prose** in this order: *Video is not a stack of sampled frames* (hero) → *Right evidence, not more tokens* (Figure 1) → *What video asks of a model* → *Why sampled frames misread video* (two cards matching the paper's two challenges) → *Adaptive Peak-Canvas: video as a spatiotemporal mosaic* → *Watching is not a phase before answering* (fork-and-commit, unified training, SBFL, five-stage recipe) → Results → *Controlled analysis: isolating representation and execution* → conclusion & limitations. Math is rendered with a local copy of KaTeX.
- **Interactive method diagrams** (Figures 2–4): trace APC blocks, play or step through fork-and-commit, and switch the training target between the first and second answers. The original figures remain available through the caption links and as fallbacks.
- **Three.js token-efficiency Pareto figure** (Figure 1, the first section right after the hero): ten WebGL panels rendered with three.js r128 (local `assets/vendor/three/three.min.js`) — log-x visual tokens vs. score, Pareto frontiers, blue vertex-alpha gain fill, matched-budget arrows and canvas-texture labels. Hover or tap a point for its config, token budget and score; a fold below lists the exact numbers, and the original vector figure is kept as a no-WebGL fallback.
- **Three stacked benchmark tables** in Results — Offline video (24), Streaming video (14), Images (15) — with jump pills at the top. All tables on the page (Tables 1–5 and the Figure 1 data table) use one shared skin adapted from [llava_onevision2](https://www.anxiangsir.com/pages/llava_onevision2/): caption above with a bold table label, black top and bottom rules, 13 px hairline rows, a muted Group column with stronger group-top dividers, shaded highlighted columns (`col-hi`), blue best values (`.best`), and a sticky first column for the wide benchmark / data tables. Text-heavy comparison tables keep the same skin with wrapping cells.
- **Streaming-latency explorer** (Figure 7): interactive reply-length sweep for 4B/9B plus the input-rate sweep, plotted from the paper's released measurements (`summary_tables.csv`).
- **References** with BibTeX toggles and copy-to-clipboard buttons.

## Files

| Path | Purpose |
| --- | --- |
| `index.html` | All page content |
| `style.css` | Design tokens and layout (system UI type, 960 px column, blue accent, dashed figure frames) |
| `main.js` | KaTeX rendering, latency explorer, reference BibTeX/copy |
| `pareto.js` | Three.js renderer, reveal animation and hover tooltip for Figure 1 |
| `pareto-data.js` | Frontiers, limits, ticks and matched budgets for the ten panels, derived from the paper's point CSV |
| `apc.js` | Interactive Figure 2: window allocation, peak selection and animated P-canvas packing. Select a block in either grid or use the arrow keys to trace its origin and destination. |
| `assets/figures/apc-frames.webp` | Local photo atlas from `apc-overview.svg`: nine 240 × 160 thumbnails above three 720 × 480 source frames. The original SVG remains available as a fallback. |
| `stream.js` | Responsive SVG timelines for duplex inference (Figure 3) and offline/online training (Figure 4). |
| `assets/figures/stream-frames.webp` | Four columns of 180 × 120 crops from the paper figures: four rows of video frames, inference P-canvases, offline P-canvases, then online I- and P-canvases. Figure 4 also reuses the nine APC thumbnails. |
| `assets/paper.pdf` | Compiled technical report (21 pages) |
| `assets/figures/*.svg` | Vector figures exported from the paper's PDF figures (`token-pareto.svg` doubles as the Figure 1 fallback) |
| `assets/vendor/katex/` | Local KaTeX 0.16.11 CSS, JS, auto-render and fonts |
| `assets/vendor/three/` | Local three.js r128 UMD build |

## Content provenance

- Prose, numbers, tables and captions follow the pulled `ov25` LaTeX sources (`sections/06_evaluation.tex`, `07_codec_ablation.tex`, `07_streaming_latency.tex`, etc.). `assets/paper.pdf` is compiled from the latest `main.tex`.
- Latency data comes from `ov25/scripts/fig_streaming_latency/summary_tables.csv` (medians of three runs on one NVIDIA A800 80 GB GPU); the values are embedded in `main.js` so this folder is self-contained.
- Figure 1 data is derived from `ov25/scripts/fig_codec_pareto/fig1_codec_pareto_points.csv`: each model's non-dominated frontier, data-hugging axis limits, ticks, the lowest tested codec budget reaching Qwen3.5-9B's best score (with `≥` when that budget is the smallest tested), and the token ratio. Panels (f) and (h) get extra lower y-margin so the ratio callout clears the Qwen frontier. The data fold under the figure is generated from the same arrays.
- External resources: [Streaming Data](https://huggingface.co/datasets/mvp-lab/LLaVA-OneVision-2.5-Streaming-Data), [OneVision Encoder](https://github.com/EvolvingLMMs-Lab/OneVision-Encoder), [EvolvingLMMs Lab](https://github.com/EvolvingLMMs-Lab).
