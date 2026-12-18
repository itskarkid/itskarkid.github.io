---
type: article
title: Flashcards and the Learning Matrix
folder: thinking
stage: seedling
confidence: conceptual
created: 2024-03-31
lastTended: 2026-12-18
concept_date: 2024-03-31
summary: A proposed learning application combining flashcards, spaced review, interleaving and progress feedback.
tags:
  - learning
  - flashcards
  - spaced-learning
  - interleaving
  - software-design
publish: true
---

A rectangular garden is six metres long and four metres wide. One flashcard asks how much fencing would enclose it. Another asks how much turf would cover it. In separate decks labelled *Perimeter* and *Area*, the headings give away which calculation to use. Mix the cards and leave off the headings, and the learner has to decide whether to measure the boundary or the ground inside it.

That decision is what interests me about flashcards. A learner might remember both formulas and still choose the wrong one. I call my proposed revision app the **Learning Matrix**. The idea is to use what happens on one card to decide which question would be worth asking a few days later.

## What a card can test

The front of a flashcard gives the learner a prompt. The answer stays hidden while they try it. On the fencing card, I would ask for a number and a short explanation. “Twenty metres, because I need to go around all four sides” tells me how the learner read the problem. If they answer “24 square metres”, I would ask them to trace where the fence would go before revealing the calculation. If they trace the boundary correctly and make an error in addition, they need different feedback.

**Spacing** determines when a question returns. Getting the fencing problem right just after a lesson leaves open whether the learner can solve it a week later. Ebbinghaus’s forgetting curve illustrates why that delay matters. It gives us a reason to revisit material, though it cannot tell an app the best day to show this particular learner a card.

**Interleaving** determines what appears alongside it. A run of perimeter problems gives the learner practice adding side lengths. Mixing fencing and turf problems gives them practice choosing the calculation as well. Research on interleaved mathematics practice makes this distinction between selecting a strategy and carrying it out. [Rohrer, Dedrick and Burgess on interleaved practice](https://pubmed.ncbi.nlm.nih.gov/24578089/)

## How the Learning Matrix would work

I use *matrix* to mean a record with one row per concept. Across that row, I would want to see what the learner could recall, whether they could apply it to an unfamiliar problem, and where they needed a hint. The app could use that record to choose the next review.

![[learning-matrix-workflow.png|Learning Matrix workflow from capturing notes through spaced and interleaved practice to recall, feedback and progress tracking]]

*Figure 1. The proposed review cycle. A learner’s response at the end of one session informs the choice of cards for the next.*

| Stage | What happens in the garden example |
|---|---|
| 1. Capture notes | Turn a geometry note into two prompts, one about fencing and one about turf. |
| 2. Schedule a review | Bring the concept back after an interval so the learner has a chance to recall it from memory. |
| 3. Mix related cards | Include problems about boundaries and surfaces without naming the method in advance. |
| 4. Attempt recall and give feedback | Ask for an answer before revealing the worked solution. Record whether a hint helped and which part was difficult. |
| 5. Track progress and choose the next card | Use that record to decide whether to revisit the distinction or try it in a new setting. |

## What would count as progress?

Correct answers could earn points and unlock achievements. A learner might enjoy seeing those rewards build up over a month. But someone could earn a high score by answering familiar turf cards and still struggle every time a fencing problem appears. I would keep the points as an incentive and use the individual responses to judge what the learner can do.

For a later review, I would change the fencing card. The same garden now has a wall along one entire six-metre side. How much fence should the owner buy for the other three sides? The garden still has a perimeter of twenty metres, but the owner needs only fourteen metres of fencing. A learner who explains that difference a week later without a hint has given me better evidence of understanding than a run of correct answers to the original card.

The Learning Matrix is still a design proposal. The first thing I would test is what happens after a mix-up. On the next review, does a learner who received the boundary-tracing hint recognise for themselves which sides need fencing? Their explanation would help me decide whether to keep that hint or try a different one.
