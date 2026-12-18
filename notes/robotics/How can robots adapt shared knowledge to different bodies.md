---
title: How can robots adapt shared knowledge to different bodies?
folder: robotics
stage: seedling
confidence: conceptual
created: 2026-12-19
lastTended: 2026-12-19
tags:
  - robotics
  - multi-agent-systems
  - neuro-symbolic-ai
  - knowledge-graphs
  - small-language-models
  - explainability
publish: true
summary: If a wheeled robot and a bipedal robot share a workspace and a goal, how can shared domain knowledge be adapted into lightweight, hardware-specific operational contexts?
---

If a wheeled robot and a bipedal robot work in the same building on the same task, how much of their intelligence should be shared and how much has to stay tied to their hardware?

Most robots deployed in warehouses, factories and field settings today still rely on classical stacks built around SLAM, hand-tuned planners, state machines and feedback controllers. Those systems are fast and predictable inside expected conditions, though they can be brittle when environments or tasks shift. In response, recent robot-learning research is pushing toward large data-driven foundation models and vision-language-action policies aimed at broader generalisation.

Running or calling large models across a mixed fleet of physical robots brings its own practical constraints. Smaller mobile platforms have tight power and onboard compute budgets, field links can be unreliable for cloud round-trips, and end-to-end neural policies remain difficult to audit when something goes wrong. Intelligence in robotics still has to connect perception, context awareness and explicit reasoning inside decision-making, rather than relying on data processing alone.

This note outlines an early architectural sketch I have been thinking through around that gap. The idea is to hold general domain knowledge in a shared central store while each robot builds a lightweight, hardware-specific operational context tailored to its own body.

## Shared knowledge, different bodies

When heterogeneous robots share a building, most of the high-level knowledge they need is identical: room layouts, object properties, safety boundaries and task structure. What changes from one machine to the next is how its body meets the physical world.

A wheeled rover needs policies built around turning radius, traction, wheel odometry and planar clearance. Give a bipedal robot the exact same delivery goal and its low-level reasoning has to centre on balance, footstep placement, gait stability and joint limits. Training a separate end-to-end model for each platform forces the system to re-learn all of the shared task knowledge simply to cope with a different set of actuators.

Conceptually, the separation resembles how we think about human cognition and the body: the same high-level understanding of a task can be carried out through very different physical mechanics.

![[operational-context-architecture.png|Conceptual three-tier architecture showing a shared central knowledge base, on-robot SLM and modular knowledge-graph adaptation, and separate operational contexts for wheeled and bipedal platforms]]

*Three-tier conceptual sketch: shared domain knowledge sits at the top, an on-robot adaptation layer compiles a hardware-specific operational context, and low-level control stays tailored to each body.*

## How the three layers work

The framework splits the problem across three layers so shared memory scales centrally while physical execution stays fast and local.

At the top sits a central knowledge base holding shared task knowledge, domain relations, symbolic rules and distilled updates from earlier runs. When a robot is deployed or enters a new zone, it pulls down only the slice relevant to its current mission and environment.

On the robot itself, a small language model works alongside a modular knowledge graph and lightweight neural models. Rather than trying to control actuators directly, the small language model acts as an adapter. It maps the downloaded task slice onto the robot's own hardware description, sensors and kinematic constraints to produce an operational context.

Low-level perception and control then run against that operational context. On a wheeled chassis, the context prioritises wheel-based locomotion, stability and planar navigation. On a bipedal robot, the same central knowledge compiles into leg coordination and balance constraints. Both platforms draw from the same high-level reasoning layer without needing retraining from scratch.

Keeping that operational context inside a modular knowledge graph alongside probabilistic learning also helps with transparency. When a robot refuses a route or changes its plan, you can trace which constraint or observation drove the decision, a question I looked at earlier in [[Why did the robot choose hot water]].

## Feeding observations back across a fleet

The feedback loop on the right of the diagram brings in a harder multi-agent problem. Suppose the wheeled robot encounters a wet floor or a blocked doorway and sends that observation back to the central knowledge base. Sharing it lets other robots adapt before they walk or roll into the same hazard.

Once multiple robots write back to a common store, though, the central system cannot treat every report as equally accurate or equally current. A reading logged twenty minutes ago may already be outdated, and a noisy sensor on one platform can easily contradict a cleaner measurement from another. Before an observation reshapes another robot's operational context, the system has to weigh source reliability, structural consistency and freshness (such as Age of Information). That is the same epistemic trust problem I started testing on text and graph claims in [[Epistemic FactKG]].

## What still has to be tested

This is a seedling architectural sketch, and several hard engineering and research questions sit between the diagram and anything running on real hardware:

1. Symbolic adaptation and continuous control live on very different timescales. A small language model and knowledge graph can update task constraints or waypoints every few seconds, whereas balance and torque loops run at hundreds of hertz. Defining a safe boundary between the two is still open.
2. Even a small language model can hallucinate an invalid kinematic constraint or drop a safety rule. Any real deployment would need strict schema validation and deterministic checks before an adapted context ever reaches a motion controller.
3. Describing sensors, kinematics and failure modes inside a modular graph that actually transfers cleanly across wheeled, tracked and legged robots is a representation problem in its own right.
4. Until a stripped-down prototype runs on physical robots with noisy sensors and imperfect links, it remains unclear whether the adaptation overhead genuinely saves compute compared with fine-tuning platform-specific models.

Putting the idea into the Garden now gives me a concrete reference point to challenge and refine as my MSc lab work moves deeper into sensing, motion control and multi-agent uncertainty.
