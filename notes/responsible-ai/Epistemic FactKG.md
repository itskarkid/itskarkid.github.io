---
type: article
title: Epistemic FactKG
folder: responsible-ai
stage: budding
confidence: practical
created: 2026-06-12
lastTended: 2026-06-12
summary: Grounding automated fact verification in Pramana epistemology, source trust, and neuro-symbolic graph neural networks, and diagnosing the shortcuts that break naive benchmarks.
tags:
  - responsible-ai
  - epistemic-reasoning
  - fact-verification
  - graph-neural-networks
  - neuro-symbolic-ai
  - source-trust
publish: true
---

Suppose two pieces of text contain the exact same sentence: *"A large randomised controlled trial confirmed that regular low-dose aspirin reduces colorectal cancer incidence by 19% in adults over 50."* One appears in a peer-reviewed medical journal. The other appears as an unverified social media post. A standard fact-verification model reads the wording, sees a supporting stance, and marks the claim *supported* in both cases.

That gap motivated [Epistemic FactKG](https://github.com/itskarkid/epistemic-factkg), an open-source benchmark and neuro-symbolic verification pipeline I built to model *how* evidence is known, alongside what it says. The project grew out of a broader question that runs through my robotics and AI reading: when an autonomous system receives conflicting or uneven reports, how should it weigh the reliability of each source before acting on a claim?

## Grounding evidence weights in Pramana epistemology

Most automated fact-verification datasets treat every supporting text passage as epistemically equal. In classical Indian epistemology (*Pramana* theory), valid means of knowledge are distinguished by how information was acquired: direct perception carries a different standing from testimony, inference or hypothetical postulation.

In Epistemic FactKG, each evidence item receives three separate signals.

Source Trust ($ST_i \in [0, 1]$) is looked up from a 183-entry external source registry anchored to Media Bias/Fact Check ratings and closed-world simulation ground truth: 1.00 for direct simulator state, 0.88 to 0.92 for peer-reviewed scientific publications, 0.65 to 0.85 for news media, 0.30 to 0.40 for social media, and 0.40 for unknown sources. Web archive links resolve back to their original domain.

Evidence Weight ($EW_i \in [0, 1]$) comes from the Pramana taxonomy: 0.95 for perception, 0.80 for testimony, 0.75 for sensor-confirmed non-apprehension, 0.65 for comparison or analogy, 0.55 for multi-step inference, and 0.40 for hypothetical postulation (excluded from graph training). When multiple categories apply to one item, weights combine through diminishing returns, $EW = 1 - \prod (1 - w_k)$.

Inference Strength ($IS_i \in [0, 1]$) captures how tightly the evidence binds to the claim, from 1.0 for direct measurement and 0.8 for an extractive quote or official record down to 0.6 for abstractive synthesis and 0.2 for hedged speculation. For low-trust sources with $ST_i < 0.45$, inference strength is capped so an emphatic social media claim cannot inflate its own confidence:

$$IS_{\text{final}} = \max\bigl(0.10,\; \min(IS_{\text{raw}}, ST_i)\bigr)$$

Those three signals combine into a per-evidence Epistemic Confidence score:

$$EC_i = 1 - (1 - ST_i)^{EW_i \times IS_i}$$

Across a claim's supporting and refuting evidence items, confidence aggregates using product-of-complements:

$$\text{SupportScore} = 1 - \prod_{i \in \text{Supports}} (1 - EC_i), \qquad \text{RefuteScore} = 1 - \prod_{j \in \text{Refutes}} (1 - EC_j)$$

![[epistemic-factkg-framework.png|Two-panel diagram explaining how Source Trust, Pramana Evidence Weight and Inference Strength combine into per-evidence Epistemic Confidence, alongside a byte-identical source-trust probe where the same aspirin evidence yields Supported from a peer-reviewed journal and Not Enough Evidence from social media.]]

*Figure 1. Per-evidence Epistemic Confidence scoring (left) and a byte-identical source-trust probe (right).*

Under this formulation, holding the evidence text byte-identical while switching the source from a peer-reviewed journal ($ST = 0.90$) to a social media post ($ST = 0.35$, with $IS$ capped) drops $EC$ from roughly $0.77$ to roughly $0.11$, turning *supported* into *not enough evidence*.

You can test that behaviour directly below. Drop source trust from `0.90` to `0.35`, toggle the low-trust cap, or raise the number of agreeing social media posts to see how the score behaves across tiers.

```widget
{
  "title": "Explore Epistemic Confidence (EC)",
  "data": {
    "st_grid": [
      [0.90, 0.90, 0.90, 0.90],
      [0.75, 0.75, 0.75, 0.75],
      [0.55, 0.55, 0.55, 0.55],
      [0.35, 0.35, 0.35, 0.35]
    ]
  },
  "controls": [
    { "id": "source_trust", "type": "range", "label": "Source trust (ST)", "min": 0.1, "max": 1, "step": 0.05, "value": 0.9 },
    {
      "id": "pramana",
      "type": "select",
      "label": "Pramana type (EW)",
      "options": [
        "Perception (0.95)",
        "Testimony (0.80)",
        "Non-apprehension (0.75)",
        "Comparison (0.65)",
        "Inference (0.55)",
        "Postulation (0.40)"
      ],
      "value": "Testimony (0.80)"
    },
    { "id": "raw_is", "type": "range", "label": "Raw inference strength (IS)", "min": 0.2, "max": 1, "step": 0.05, "value": 0.8 },
    { "id": "apply_cap", "type": "checkbox", "label": "Cap IS when ST < 0.45", "value": true },
    { "id": "sources_count", "type": "range", "label": "Agreeing independent sources", "min": 1, "max": 5, "step": 1, "value": 1 }
  ],
  "views": [
    {
      "id": "ew",
      "type": "metric",
      "label": "Evidence weight (EW)",
      "expression": "pramana == 'Perception (0.95)' ? 0.95 : (pramana == 'Testimony (0.80)' ? 0.80 : (pramana == 'Non-apprehension (0.75)' ? 0.75 : (pramana == 'Comparison (0.65)' ? 0.65 : (pramana == 'Inference (0.55)' ? 0.55 : 0.40))))",
      "precision": 2
    },
    {
      "id": "eff_is",
      "type": "metric",
      "label": "Effective IS (after cap)",
      "expression": "(apply_cap && source_trust < 0.45) ? (source_trust < 0.1 ? 0.1 : (raw_is < source_trust ? raw_is : source_trust)) : raw_is",
      "precision": 2
    },
    {
      "id": "item_ec",
      "type": "metric",
      "label": "Single-item EC",
      "expression": "1 - (1 - source_trust) ** (ew * eff_is)",
      "precision": 3
    },
    {
      "id": "combined_ec",
      "type": "metric",
      "label": "Combined score across agreeing sources",
      "expression": "1 - (1 - item_ec) ** sources_count",
      "precision": 3
    },
    {
      "id": "verdict_band",
      "type": "metric",
      "label": "Threshold check (0.75)",
      "expression": "combined_ec >= 0.75 ? 'Decisive (Supported / Refuted)' : 'Not enough evidence (< 0.75)'"
    },
    {
      "id": "ec_grid",
      "type": "matrix",
      "label": "EC grid (rows ST 0.90/0.75/0.55/0.35; cols EW 0.95/0.80/0.65/0.55)",
      "source": "st_grid",
      "map": "1 - (1 - value) ** ((column == 0 ? 0.95 : (column == 1 ? 0.80 : (column == 2 ? 0.65 : 0.55))) * ((apply_cap && value < 0.45) ? (raw_is < value ? raw_is : value) : raw_is))",
      "scale": [0, 1],
      "precision": 2
    }
  ]
}
```

## Catching a 100% accuracy shortcut

The first version of the dataset combined two real sources: simulation-grounded perception and absence claims generated from AI2-THOR scenes, and web fact-checking claims from AVeriTeC (5,135 filtered records in total). On that dataset, the initial heterogeneous graph neural network reached 100% validation accuracy in its very first epoch.

A 100% score on epoch 1 is almost always a bug in the problem setup. Inspection showed the model was ignoring the claim text, sentence embeddings and Pramana features altogether. Because both upstream datasets labelled stance and verdict using internally consistent rules, stance edge types deterministically leaked the label: any *no evidence* edge meant *not enough evidence*, any *refutes* edge meant *refuted*, and everything else meant *supported*.

Running an ablation confirmed it. Removing stance edges dropped both the epistemic-aware model and a text-only baseline to the exact same majority-class collapse (57.25% accuracy, 0.2427 macro-F1, and 0 out of 75 correct on *non-apprehension* claims). Worse, the Pramana category itself acted as a proxy for dataset origin, since AI2-THOR supplied perception claims while AVeriTeC supplied web testimony.

Breaking that shortcut required a schema redesign (v3.0). Epistemic attributes moved from the claim level onto individual evidence items, and a third synthetic source was added specifically to produce shortcut-breaking cases where identical supporting or refuting stances lead to *not enough evidence* when source trust or inference strength is too weak, alongside Gaussian jitter on synthetic inference strength so the regression head could not memorise discrete template values.

## Evolving the neuro-symbolic model

Four model variants share the same heterogeneous graph attention backbone, a claim-aware stance head, and an inference-strength regression head, differing in how they turn evidence representations into a verdict:

| Variant | Verdict mechanism | Test Acc (657 claims) | Macro-F1 | IS RMSE |
|---|---|---|---|---|
| `baseline` | Claim embedding MLP (no EC formula) | 0.8158 | 0.8166 | 0.0981 |
| `v1-hgnn` | Linear head on 2D `[SupportScore, RefuteScore]` | 0.7047 | 0.6883 | 0.0966 |
| `v2-hgnn` | Hybrid head fusing EC scores with claim embedding | 0.7412 | 0.7451 | 0.0959 |
| `v3-nli` | Hybrid head + frozen DeBERTa NLI features + residuals | 0.7930 | 0.7903 | 0.0947 |

Each transition came from diagnosing a specific failure in the previous model.

When the verdict loss backpropagated through the EC formula into the inference-strength head, predicted $IS$ drifted away from epistemic ground truth toward whatever values helped classification (RMSE around 0.23). Detaching $IS$ before it enters the EC formula kept regression interpretable across every model, reaching 0.0947 RMSE (Pearson $r = 0.9069$) in `v3-nli`.

Purely symbolic aggregation (`v1-hgnn`) compressed all evidence into two scalars and discarded semantic context from the claim, dropping accuracy from 81.6% (`baseline`) to 70.5%. Fusing the EC scores with the 256-dimensional claim embedding (`v2-hgnn`) recovered semantic context while retaining explicit epistemic signals.

Appending frozen DeBERTa-v3-small MNLI probabilities to evidence nodes (`v3-nli`) lifted AI2-THOR test accuracy to 100.0% because contradiction scores separated absence-refuted perception claims from lexical overlap. Stripping question-and-answer prefixes before NLI scoring raised AVeriTeC accuracy by roughly 12 percentage points to 67.4% (the highest of all four models), and adding skip connections to each graph attention layer stopped those NLI features from being diluted during message passing.

![[epistemic-factkg-architecture.png|Architecture diagram of the v3-nli neuro-symbolic model showing claim-evidence graph inputs with frozen DeBERTa NLI probabilities, the heterogeneous GAT encoder with residuals, parallel stance and detached IS heads, the symbolic EC aggregator, the four inference decision paths across 767 analysed test claims, and the four evaluated model variants.]]

*Figure 2. The `v3-nli` neuro-symbolic pipeline, inference decision paths, and comparison across the four evaluated variants.*

## What the diagnostics exposed

On the trust-isolating benchmark, where evidence text is held byte-identical across trust tiers so source trust is the sole label-determining signal, the ranking flips sharply: trust-blind models collapse to chance (0.381 macro-F1), whereas trust-aware `v2-hgnn` reaches $0.924 \pm 0.005$ macro-F1. Mid-tier boundary probes also show that simple binary source filtering is not enough; the model needs continuous trust reasoning across tiers.

Auditing the four inference decision paths on 767 test claims showed where the neuro-symbolic boundary holds and where it leaks:

- The symbolic EC layer decided 64.4% of claims directly, with 91.6% accuracy on `symbolic_refuted` and 79.8% on `symbolic_supported`.
- Bilateral conflicts (both support and refute scores crossing threshold) made up 4.8% of claims, all from AVeriTeC, with 40.5% accuracy. Inspecting the 22 failures showed that in 20 cases the model followed the stronger EC score while human annotators overrode it using broader context or caution. That disagreement reflects an annotation-philosophy gap on contested claims, not a systematic bias in the classifier.
- On the mixed dataset, the low-EC fallback path (30.8% of claims, where neither score cleared threshold) still delegated to the learned verdict head. That gave the learned head a shortcut to read text style directly, explaining why the trust-blind baseline remained competitive on mixed splits.

## Open questions from building this

Two next steps follow directly from those diagnostics. One is closing the low-EC fallback shortcut so ambiguous, sub-threshold evidence outputs *not enough evidence* directly while reserving the learned head for genuine bilateral conflicts, paired with contrastive training pairs spanning the full $ST \times EW \times IS$ grid and ablations isolating each term of the formula. The other is a wider benchmark gap: standard real-world datasets such as FEVER rely on a single high-trust source (Wikipedia), leaving no source-trust variance to test, while crowdsourced datasets such as AVeriTeC annotate semantic support and leave epistemic reliability untested.

Working through these failures changed how I think about explainability as well. Just as in [[Why did the robot choose hot water]] and [[The Human Singularity]], an explicit reasoning structure only earns trust when you test whether the model relies on it instead of routing around it through a shortcut. The full code, 30 architecture decision records, epistemic probes and interactive demo app are available at [github.com/itskarkid/epistemic-factkg](https://github.com/itskarkid/epistemic-factkg).
