---
title: Detecting holes in 2D CAD geometry with planar graphs, half-edges and quadtrees
folder: software-engineering
stage: evergreen
confidence: practical
created: 2024-06-15
lastTended: 2024-06-15
tags: [software-engineering, computational-geometry, cad, data-structures, spatial-indexing, algorithms]
publish: true
summary: Turning unordered 2D CAD line segments into explicit outer boundaries, cutouts and nested islands by combining planar graph cycle extraction, half-edge topology and quadtree spatial indexing.
---

When you look at a 2D mechanical plate or architectural floor plan on screen, spotting the cutouts takes a fraction of a second. To the underlying geometry engine, though, that drawing often arrives as an unordered collection of line segments, polylines and tessellated curves. Nothing in the raw stream tells you which edges form a closed boundary, which loops represent holes, or whether a smaller solid island sits inside a cutout.

Accurate hole detection matters for almost everything downstream in CAD software: hatch filling, area calculation, CNC toolpath generation, triangulation and 3D extrusion all break if an interior cutout is treated as solid material or missed altogether. In 2024 I built a four-stage geometric pipeline to extract closed regions and resolve polygon nesting reliably across dense 2D CAD drawings.

![[cad-hole-detection-pipeline.png|Four-stage 2D CAD hole-detection pipeline from planar graph construction and cycle extraction to half-edge topology and quadtree-accelerated containment hierarchy]]

*Pipeline overview: raw CAD linework is normalised into a planar graph, extracted into closed cycles, represented as directed half-edges and organised into a containment tree with a quadtree.*

## Building a clean planar graph from raw segments

The first step is to decompose incoming 2D CAD entities into elementary line segments and vertices so the drawing can be treated as a planar graph. Curved primitives such as arcs or splines are sampled into polylines at a controlled chord tolerance beforehand, keeping every downstream stage uniform.

Real CAD drawings are rarely topologically spotless. Two lines that look joined on screen may miss each other by $10^{-6}$ units due to floating-point rounding, edges may cross without sharing a vertex, or stray construction segments may hang off a corner as degree-one spurs. Before any region extraction can happen, endpoints within tolerance are snapped into shared vertices, crossing segments are split at their intersection points, and duplicate overlapping edges are merged.

Once connectivity is clean, dangling spurs and ambiguous connections that cannot enclose area are pruned iteratively. Removing degree-one vertices until none remain leaves behind only edges that actually participate in closed loops.

## Extracting closed regions with a cycle basis

With a clean planar graph in place, the next problem is turning raw edge connectivity into discrete closed regions. Walking arbitrary paths through a dense drawing easily produces redundant composite loops or misses adjacent faces sharing an edge.

Filtering ambiguous junctions and applying a cycle basis algorithm extracts a set of independent closed loops covering the planar graph. On a complex plate containing dozens of cutouts, slots and shared partition walls, extracting the minimal closed cycles cleanly separates each candidate face so later stages never have to untangle overlapping boundary walks.

## Converting regions into a half-edge topology

A flat list of vertex rings is enough to draw outlines, yet it becomes awkward as soon as you need neighbourhood queries, orientation checks or incremental edits. Converting the extracted cycles into a half-edge data structure (a doubly connected edge list) makes topological traversal direct and predictable.

Each undirected segment becomes a pair of oppositely directed twin half-edges. Every half-edge stores links to its origin vertex, its twin, the next and previous half-edges around its loop, and the face it bounds. Walking a closed boundary becomes a simple pointer chase around `next`, and checking whether two regions share an edge is a constant-time look across `twin`.

This representation also enforces consistent winding orientation. Using signed polygon area, outer boundaries can be normalised to counter-clockwise order and interior cutouts to clockwise order, which downstream triangulators and renderers expect when filling complex shapes on screen, a concern that also comes up on the display side in [[Batching and replaying a 2D canvas renderer]].

## Resolving polygon containment with a quadtree

Extracting closed loops and building half-edge faces still leaves one crucial question: which loop sits inside which? Two disjoint rectangles and a rectangle with a hole inside it look identical at the individual-loop level until their spatial containment is known.

A naive approach tests every extracted polygon against every other polygon using point-in-polygon checks. On drawings with thousands of closed contours, that scales as $O(n^2)$ and quickly dominates processing time.

Inserting each polygon's axis-aligned bounding box into a quadtree cuts that work down sharply. For any candidate region, the quadtree returns only the small subset of larger bounding boxes that actually overlap it. Point-in-polygon verification then runs only against those surviving candidates, ordered from smallest enclosing area upward to find the immediate parent contour.

Once every loop has its immediate parent, the entire drawing forms a containment tree. Nesting depth immediately separates solid geometry from cutouts using even-odd parity:

- Depth $0$ loops are outer solid shells.
- Depth $1$ loops inside a shell are interior holes.
- Depth $2$ loops inside a hole are nested solid islands, which can themselves contain depth $3$ holes.

Handling arbitrary nesting depth naturally avoids the brittle special cases that fail on real mechanical parts, such as mounting bosses sitting inside recessed pockets.

## Practical trade-offs in production CAD drawings

Separating topology from spatial indexing kept each stage small enough to test independently, though a few engineering details matter a great deal in practice.

Geometric tolerance has to be chosen carefully during vertex snapping. Too tight a tolerance leaves microscopic gaps that break a loop open and hide a hole; too loose a tolerance collapses legitimately thin walls or fine chamfers into degenerate edges. Similarly, quadtree leaf capacity and maximum subdivision depth need sensible caps so dense clusters of tiny bolt holes do not trigger pathological tree depth while sparse regions stay shallow.

Keeping the planar graph cleanup, cycle extraction, half-edge representation and quadtree containment queries cleanly decoupled made it straightforward to inspect intermediate states whenever a difficult CAD file surfaced an unexpected junction or self-touching boundary.
