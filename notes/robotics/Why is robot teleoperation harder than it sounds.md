---
title: Why is robot teleoperation harder than it sounds?
folder: robotics
stage: budding
confidence: practical
created: 2026-11-13
lastTended: 2026-11-13
tags: [robotics, teleoperation, human-robot-interaction, multi-agent-systems, localisation, uncertainty]
publish: true
summary: Reflections from navigating for Team Green2 at the 2026 Telepresence Robotics Competition in Bristol, where blind camera control and false-positive penalties exposed how difficult remote perception really is.
---

If a human is holding the joystick, why is driving a mobile robot through an indoor maze still so easy to get wrong?

![[telepresence-team-green2.jpg#right|Team Green2 with the three competition robot platforms at the 2026 Telepresence Competition in Bristol: AgileX Bunker Mini, AgileX Scout Mini and the articulated SCUT platform]]

*Team Green2 with the three competition platforms: AgileX Bunker Mini (tracked), AgileX Scout Mini (wheeled) and Ground Control Robotics SCUT.*

Before the 2026 Telepresence Robotics Competition on 13 November 2026 at UWE Bristol's Z Block Atrium, teleoperation sounded straightforward compared with full autonomy. You have human eyes on the video feed and human judgement at the controls. Once we sat down at the remote command station, that assumption fell apart within the first minute.

I competed as one of the navigators for Team Green2. Teams were never allowed to view the arena beforehand or look directly at the floor during a run. Everything had to happen from the control station using joysticks, onboard robot camera feeds and a printed zone map. Every hidden object we found had to be localised on that map and submitted to the judges before the timer ran out.

## The mission structure and why the clock bites

The challenge simulated a structural incident across five arena zones: a shared deployment area (Zone A), an open search region (Zone B), robot-specific search zones (Zones C and D) and marked no-go hazard zones (Zone E).

Each round split into two sequential stages. In Activity A, only one robot could leave the start zone to find an Emergency Data Capsule, scan its QR code through the onboard camera and report its mapped location (worth 30 points). Recovering the capsule unlocked the search parameters for Activity B, when two or more robots deployed to locate and map matching casualty markers, hazards and medical signs (5 points each) while avoiding no-go entries, rescue resets and false claims (each carrying a 5-point penalty).

The two rounds escalated uncertainty deliberately. Round 1 ran for six minutes with a known count of four red casualty markers. Round 2 ran for seven minutes with green markers and withheld the total count completely, forcing teams to decide when the arena had been covered thoroughly enough to declare it clear.

![[telepresence-mission-loop.png|Diagram of the 2026 Telepresence Competition blind-navigation loop between the unseen five-zone arena and Team Green2's remote command station]]

*The control loop we actually experienced: narrow camera views coming back from an unseen five-zone arena, joystick commands going out blind, and heavy penalties whenever visual identification missed.*

## What actually went wrong for Team Green2

Team Green2 finished fifth overall with a score of 75. Looking back at the breakdown, raw driving speed was not what cost us the most ground. Penalties from wrong object detections did.

Three difficulties kept compounding each other under the six- and seven-minute clocks:

1. Low-mounted cameras flatten depth and kill peripheral awareness. Without a bird's-eye view of the maze, it is surprisingly hard to tell how far a robot has actually travelled down a corridor, whether a turn was 70 degrees or 90 degrees, or which exact cell on the paper map corresponds to the wall in front of the lens.
2. Partial views tempt you into premature calls. When the timer is running down and a coloured marker appears half-occluded behind an obstacle or slightly washed out by lighting, you face an immediate trade-off: spend thirty seconds repositioning for a clean visual confirmation, or mark it now and move on. When we called objects without rock-solid visual proof, the 5-point false-claim penalties wiped out valid finds elsewhere.
3. Splitting attention across multiple robots breaks shared mental models. Coordinating which corridors one platform has already cleared while tracking another robot's restricted zone boundaries takes constant verbal handover between operators and the map recorder. Even small misunderstandings about where a robot sits turn into duplicated search or missed corners.

## What the run taught me about autonomy and uncertainty

Watching a human team lose points to false positives changed how I think about human-in-the-loop robotics. Handing control to a human operator does not automatically solve perception or situational awareness. When the sensing channel is narrow, noisy and stripped of spatial context, humans fall into the exact same traps we worry about in autonomous agents: drifting position estimates, overconfident classifications from weak views and poor stopping decisions when the true target count is unknown.

Two connections to my wider robotics and AI reading stood out immediately after the event:

First, the penalty structure rewarded epistemic restraint as much as exploration speed. Reporting an uncertain detection actively hurt the mission compared with verifying or abstaining, which mirrors the reliability and abstention problem I have been testing in [[Epistemic FactKG]].

Second, operating three physically different platforms (wheeled, tracked and articulated) inside one shared search task showed how quickly platform limits shape strategy. Every robot shared the same mission map and search rules, yet each needed different path choices and clearance margins, the same split between shared task knowledge and embodiment constraints I sketched in [[How can robots adapt shared knowledge to different bodies]].

Teleoperation looks effortless from the outside because we imagine ourselves standing inside the room. Sitting behind a single low camera feed with a countdown timer makes it clear why good interfaces, reliable localisation and calibrated uncertainty matter just as much as the motors on the wheels.
