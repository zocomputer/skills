---
name: zo-workflow-replay
description: >-
  Designs and builds a bespoke, human-readable replay of a factory, research
  campaign, agent workflow, or other complex run. Use when someone wants to
  watch how an outcome came together, explore decisions and intermediate
  artifacts, or prepare another run for an existing replay. Replays explain
  recorded history without executing the workflow again.
metadata:
  author: kousun12
  category: Community
  display-name: Zo workflow replay
---

# Zo workflow replay

Give someone who missed the run the experience of watching it unfold. By the
end they should be able to show what changed, point to the evidence, and
explain why the work ended where it did.

## Start where the viewer is

Open the project as its audience would. Where do people encounter the result?
What would they still want to understand after seeing it? Learn the project's
vocabulary, visual language, navigation, and access model. If a replay already
exists, find its preparation guide and publishing conventions. When adding
another run, reuse the player and spend the creative effort on the new story.

Identify the workspace, effective caller, project, run, and exact output
revision. In Zo, use the signed-in context with an explicit workspace. Consult
the live action contracts and the `build-in-zo` skill when available. Keep
reference projects read-only. Work from completed examples or a bounded
snapshot of a live run. Leave active workers and queues undisturbed.

## Find the story in the evidence

Follow one result **backward** to the inputs and decisions that produced it.
Then walk the history **forward** to see what was known at each point. Compare
the intended process with the records of what actually happened.

- Trace stable run, attempt, parent, and artifact version IDs across saved
  outputs, drafts, reviews, events, database rows, and traces. Check pagination,
  overwritten files, clock differences, and missing intervals. A newer file
  can be a rejected alternative.
- Look for a promising lead that failed, a side artifact that proved decisive,
  or a disagreement that survived release. Distinguish a retry from a change
  of direction. If the run stalled, show where and what remained unresolved.
- For each important moment, capture **what changed, why it mattered, and
  what the viewer can inspect**. Keep the source and time behind each claim.
  Separate recorded reasons from interpretation. Preserve concurrent work
  and uncertainty where the records cannot establish order or cause.

Follow a detail across stages. Suppose a line in a film script disappears
from the recorded dialogue and reappears in a handwritten note on screen.
Let the viewer read the exchange, hear the takes, and see the frame. The
gap between those artifacts is the story.

## Choose what to show

Ask **what should the viewer be watching change?** Sketch a couple of answers
against the same real turning point. Try the strongest one with actual data
before building the rest. Favor the one that makes the consequence easiest to
see and feels at home in the project.

- In a compression contest like the Hutter Prize, a branching diagram can
  trace a winning experiment back to its ancestors. Plotting the best file
  size against compute spent can show the cost of the last few bytes saved.
- In a film factory, a synchronized comparison can reveal what a critic's
  objection did to the next cut.
- In a fulfillment operation, following one order through a queue can explain
  a bottleneck that disappears in aggregate throughput.

Borrow the question a reference replay answers. Choose the form, pace, and
medium for this project. When asked to build, implement the design with a
real run and integrate it where the audience already goes.

## Make it watchable and worth pausing

Give the viewer a clear starting question. Reveal the work as it arrives.
Compress idle time, group repetitive attempts, and slow down where a choice
changed the result. Make elapsed production time distinguishable from playback
time. Label forecasts, previews, missing history, and reconstructed sequences.

Write each moment in language a newcomer can follow. Translate a metric into
its consequence. Put exact numbers, alternative attempts, and source material
within reach at the moment they matter. Let viewers watch hands-free and
investigate a detail without losing their place. For interactive playback,
make seeking backward restore the earlier state, including which artifacts
and scores were known.

Integrate the entry point beside the result and give the viewer a way back.
Reuse the project's controls, permissions, and publishing process. Preserve
the original experience when a replay is absent or stale.

## Make the next run practical

Prefer the history the factory already saves. Choose the lightest approach
that preserves the useful evidence and editorial judgment.

- A curated snapshot and a short preparation guide can be enough. Precompute
  expensive queries and save durable copies of selected media when that
  speeds up playback or protects against expiring links.
- Automate repeatable extraction or validation when volume warrants it. Keep
  room for an agent to notice a different story next time.
- If a consequential fact is missing, explain the gap. Only add recording
  within scope, at the point where that fact is known. Check that capture
  failures cannot interrupt the work.

Bind the replay to the exact run and result version. Check which evidence
the audience may see, including files the player downloads but never displays.
Exclude credentials, sensitive traces, and drafts outside that audience's
access. When authorized to publish, verify the assets before linking the
replay and recheck the result version so a newer release stays intact.

Leave a project-local example and instructions for another agent to find the
sources, assemble the next replay, validate it, and attach or withdraw it
without overwriting concurrent work. Let the format belong to the project.

## Watch it through

Start from the normal entry point. Watch one real run without clicking. Then
jump to a decision, inspect its evidence, rewind across it, and return to the
result. Check timestamps, verdicts, and final state against the sources. Test
a different run or a gap in the record to catch assumptions from the first.
For a site, verify the rendered experience on desktop and mobile, including
keyboard use, motion preferences, missing media, and signed-in access where
available.

Report where to watch, a moment worth visiting, how to prepare the next run,
and any missing evidence or unverified access. Say what changed in the
underlying workflow, if anything.
