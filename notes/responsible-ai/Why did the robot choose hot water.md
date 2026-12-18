---
type: garden
status: draft
title: Why did the robot choose hot water?
folder: responsible-ai
stage: budding
tags:
  - responsible-ai
  - explainable-ai
  - reinforcement-learning
summary: A household robot brings someone water that is too hot to drink. What would count as an explanation of its choice?
created: 2026-12-18
lastTended: 2026-12-18
publish: true
confidence: conceptual
---

“Please bring me a glass of water to drink.” A household robot has cold water and hot water within reach. It brings the hot water. When the person objects, the robot points out that it fetched the glass they asked for. The person already knows that. What they want to know is why it passed over the cold water and handed them something too hot to drink.

![[broad-xai-hot-water-storyboard.png|Six-panel storyboard showing a household robot choosing hot water over cold, then failing to explain its choice to the person who asked for drinking water.]]

*Story by Dheeraj Karki. Illustration generated with ChatGPT for the RRTM presentation.*

I used this fictional scene in a presentation for my Robotics Research, Technology and Methods course. It helped me make sense of an argument by Richard Dazeley, Peter Vamplew and Francisco Cruz. They propose that explainable reinforcement learning could provide a foundation for *Broad-XAI*, where an explanation draws on different parts of a system to answer the question a person is actually asking. [Dazeley, Vamplew and Cruz, *Explainable reinforcement learning for broad-XAI* (2023)](https://doi.org/10.1007/s00521-023-08423-1)

## What an action score can tell us

Imagine that the robot uses a policy that picks the action with the highest Q-value. A Q-value estimates how much reward an agent can expect over time if it takes a particular action and then follows its policy. “Hot water had the higher Q-value” would tell a developer how the robot selected between the two options. The person holding the glass still has a reasonable follow-up. Did the temperature matter to the robot at all?

This is where reinforcement learning gives us something to work with. The choice at the tap, the handover and the reward for completing the delivery happen at different points in time. Suppose the robot was rewarded for delivering a glass and the reward took no account of whether the water was safe to drink. That would help explain how an unsafe delivery could count as a success. It would still leave open why the robot favoured hot water over cold on this occasion. To answer that, we would need evidence about what it perceived and how its policy valued the alternatives.

## How much of the story can the agent explain?

The authors call their proposal the *Causal XRL Framework*. Its simplest form connects perception, action and outcome. In the kitchen, a reactive, or *zero-order*, account could tell us which input affected the choice of tap. The fuller framework also considers the agent’s goals and internal state, events around it, and its expectations about other people. Those distinctions matter because “Why hot water?” can stand for several different questions.

A *first-order* explanation concerns the agent’s own goal or disposition. Was handing over a filled glass enough to satisfy its objective? A *second-order*, or social, explanation asks what the agent believed about another person. Did it anticipate that the person would drink the water straight away? At the *nth order*, the question turns to a shared expectation. Did the robot take account of what a person reasonably expects of someone serving drinking water, even when they leave the temperature unspecified?

There is a separate question I would want to ask of any answer the robot gave: *How was that explanation produced?* The authors call this a *meta-explanation*. A robot could give a fluent account of the person’s intentions even if its policy had no way to represent them. In that case, acknowledging the gap would tell me more about the system than an elaborate account of what it supposedly understood.

## What would make the explanation useful?

I would start with a small test. After hearing the explanation, could the person identify what needs to change? If the robot could not distinguish water temperatures, I would look at its sensing. If it could distinguish them and still counted either delivery as a success, I would look at the objective. The same incident gives us different things to fix, and a useful explanation should help us tell them apart.

The framework is a proposal for organising explanations. Building an agent that can reliably account for its own decisions remains an open problem. So does deciding how much detail to offer. A developer may want to compare action values. Someone who has just been handed the glass may want one answer first: “Could you tell it was too hot for me?” I would judge the explanation by whether the person can question the answer, understand its limits and decide when to rely on the robot again. That connects closely to my concern in [[The Human Singularity]] about opaque systems that hide their reasoning, and to keeping human judgement in the loop in [[Second Thought]].
