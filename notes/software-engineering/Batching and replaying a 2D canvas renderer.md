---
type: article
title: Batching and replaying a 2D canvas renderer
folder: software-engineering
stage: evergreen
confidence: practical
created: 2025-04-15
lastTended: 2025-05-15
summary: A two-stage approach to reducing HTML 2D canvas state changes and avoiding repeated geometry recomputation in a browser-based CAD viewer without replacing the existing renderer.
tags:
  - software-engineering
  - rendering
  - html-canvas
  - cad
  - software-architecture
  - performance
publish: true
---

Open a dense 2D CAD drawing in a browser viewer and try panning across it or zooming into a corner. On light files the viewport feels responsive. Once the drawing grows heavy, navigation lags, and basic tasks like inspecting a detail or measuring part of a design become awkward.

I worked on this problem in a browser-based 2D and 3D CAD viewer built to run either standalone or embedded inside another web application. It renders, measures and lets users interact with designs in the browser while matching the appearance of a desktop CAD tool as closely as possible. A related problem on the UI side is [[Sharing a React viewport across web and desktop|sharing the viewport component itself across web and desktop]].

## What slowed the original render loop

In the original 2D pipeline, the viewer loaded a vector drawing, computed its renderable geometry, drew each entity onto an HTML 2D canvas and handed control back to the browser. Whenever the user panned, zoomed or moved the mouse, the event handler looped straight back to geometry recomputation.

Investigation pointed to two causes behind the slow frames. First, entities drew in model order one after another, forcing the 2D canvas context to switch fill style, line style and text style repeatedly within a single frame. Even when hundreds of lines or fills shared the same appearance, interleaving them with other styles produced constant state transitions. Second, every pan, zoom or mouse interaction triggered a fresh geometry recomputation before anything reached the canvas again, repeating work when the underlying drawing had not changed.

## Four constraints that shaped the approach

Replacing a working CAD renderer in one step is risky when a new design has not yet been tested across real drawings. Before writing code, we agreed on four constraints so the new approach could run beside the existing implementation:

1. Avoid or minimise changes to the existing renderer.
2. Collect statistics showing whether the new approach improves efficiency.
3. Make the behaviour configurable so switching between the old and new renderers is easy during testing.
4. Confine the new code to its own module, with minimal alterations to each entity's drawing routine.

Under those constraints, the optimisation had to sit behind the existing graphics interface and observe the canvas from the outside.

## First stage: grouping draw calls by style

To cut down render state changes without editing the base 2D renderer, I introduced a batched renderer as an extension of the existing graphics interface. The design borrows from the decorator pattern, adapted through inheritance so the batched renderer can stand in for the original one whenever configuration enables it. Existing entities call the same drawing interface they always called, while the batched extension intercepts those calls and groups primitives that share a fill, line or text style before painting them.

The batching subsystem is split into seven responsibilities:

| Responsibility | Role in the batching pass |
|---|---|
| Drawable primitives | Represents the native geometry objects captured from incoming draw calls. |
| Shape styles | Captures how shapes are drawn, including fill, stroke and text properties. |
| Line styles | Defines how lines are stroked, such as solid or patterned lines. |
| Grouping policy | Controls how primitives are grouped and ordered into batches. |
| Batch containers | Holds drawable primitives belonging to one compatible batch. |
| Batch pool manager | Maintains a pool of batches and routes incoming primitives to them. |
| Batch output stage | Renders each assembled batch onto the HTML 2D canvas. |

During a frame, incoming draw calls are captured as drawable primitives paired with their shape and line styles. The batch pool manager looks up or allocates a container from its pool according to the grouping policy, appending primitives that can share a single canvas state. Once the drawing pass finishes submitting geometry, the output stage walks through the containers, applies a batch's style once and draws all primitives stored inside it.

Inserting this batching stage between recomputation and rendering reduces canvas state switches within each frame. On its own, however, it only solves half of the problem. Every pan, zoom or mouse event still loops back through recomputation, rebuilding geometry and reassembling batches on every interaction.

## Second stage: skipping geometry recomputation with replay

Most interactive navigation events do not modify the underlying CAD geometry. Recomputing coordinates and re-running batch assembly on every pointer or wheel event repeats work the viewer already completed on the previous pass.

To avoid that, the second stage stores the precomputed rendering output and adds a decision check on the event path: is recomputation required?

![[canvas-render-pipeline.png|Comparison of the original 2D rendering pipeline, where every browser event triggers full geometry recomputation, against the batched and watched replay pipeline, where events bypass recomputation and reuse recorded calls whenever geometry stays valid.]]

*Figure 1. Evolution of the 2D render loop from repeated per-event recomputation to style batching with a watched replay path.*

When an event does require fresh geometry, execution takes the full path through recomputation and batching (observed by a context observer) before reaching rendering. When an event does not require recomputation, the viewer skips geometry calculation and batch construction altogether, routing directly through replay to rendering.

Batching lowers the cost of a full recompute frame by reducing canvas state transitions, while replay avoids paying that recompute-and-batch cost during repeated navigation events.

The controls below give a simplified, illustrative cost model (not measured production telemetry) showing how style batching and replay scale across a session of pan and zoom interactions:

```widget
{
  "title": "Illustrative batching and replay cost model",
  "controls": [
    { "id": "entities", "type": "range", "label": "Entities in drawing", "min": 500, "max": 10000, "step": 500, "value": 4000 },
    { "id": "styles", "type": "range", "label": "Distinct render styles", "min": 2, "max": 40, "step": 2, "value": 10 },
    { "id": "interactions", "type": "range", "label": "Interaction frames (pan/zoom)", "min": 10, "max": 100, "step": 10, "value": 60 },
    { "id": "recompute_pct", "type": "range", "label": "Frames needing recomputation (%)", "min": 0, "max": 100, "step": 5, "value": 10 },
    { "id": "use_batching", "type": "checkbox", "label": "Enable style batching", "value": true },
    { "id": "use_replay", "type": "checkbox", "label": "Enable watched replay", "value": true }
  ],
  "views": [
    {
      "id": "switches_per_frame",
      "type": "metric",
      "label": "Estimated state switches per recomputed frame",
      "expression": "use_batching ? styles : round(entities * (styles - 1) / styles)",
      "precision": 0
    },
    {
      "id": "switch_reduction",
      "type": "metric",
      "label": "State-switch reduction factor (x)",
      "expression": "use_batching ? (round(entities * (styles - 1) / styles) / styles) : 1",
      "precision": 1
    },
    {
      "id": "recompute_frames",
      "type": "metric",
      "label": "Frames running geometry recomputation",
      "expression": "use_replay ? (round(interactions * recompute_pct / 100) < 1 ? 1 : round(interactions * recompute_pct / 100)) : interactions",
      "total": "interactions",
      "precision": 0
    },
    {
      "id": "entity_passes",
      "type": "metric",
      "label": "Total entity geometry passes",
      "expression": "recompute_frames * entities",
      "precision": 0
    }
  ]
}
```

## Observing the canvas context

Two requirements remained: gathering statistics to compare the old and new renderers, and capturing canvas calls so the replay path could redraw them without touching individual entities.

To handle both, I built a general observer wrapper that silently monitors a target object and records its activity as the application runs. It takes the object to observe alongside an optional list of method names to ignore. An HTML 2D canvas context exposes many helper and query methods that add noise if everything is logged; passing an exclusion list keeps the recorded trace limited to the calls relevant to analysis and replay.

For the 2D renderer, a specialised version of that observer wraps the browser's 2D canvas context.

![[canvas-batching-architecture.png|Layered architecture showing unchanged entity drawing routines switching by configuration between the base 2D renderer and the batched 2D renderer with its seven internal roles, above the canvas context observer and the HTML 2D canvas.]]

*Figure 2. Module boundaries connecting unchanged entity drawing routines, the configurable batched renderer extension and the canvas context observer over the HTML 2D canvas.*

During testing and debugging, the canvas observer records actual canvas operations and state transitions so we can measure whether the batched path reduces canvas work compared with the original renderer on the same drawing. On the batched path, it also captures the drawing sequence emitted by the batch output stage so replay can re-run it whenever an interaction event does not require recomputation.

## Boundaries and trade-offs in this approach

Grouping primitives by style assumes that reordering draw calls will not break visual layering. When filled regions, hatches or annotations overlap in ways that depend on strict draw order, the grouping policy has to limit how aggressively primitives are merged so the browser view stays faithful to desktop CAD output.

The recomputation check carries the main correctness risk. Returning "no" when an interaction alters what needs to be drawn leaves stale visuals on screen, while returning "yes" too broadly gives up the responsiveness gained from replay.

Recording canvas calls also introduces a thin interception layer and holds recorded operations in memory. On small drawings that overhead brings little gain, whereas on dense CAD drawings with frequent panning and zooming, paying the batching and recording cost once lets many subsequent frames replay cheaply. Keeping the batched renderer selectable through configuration alongside the original renderer made it possible to verify visual fidelity and canvas statistics on the same heavy drawings before committing to the new path.
