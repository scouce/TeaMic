---
name: Bug report
about: Report a problem with TeaMic using the Description / Steps / Actual / Expected format
title: "[Bug]: "
labels: bug
assignees: ""
---

## Description
<!-- What happens, and what should happen instead. If the system fails
     silently or falls back to something unexpected, say what should be
     shown to the user instead. -->

## Steps to reproduce*
<!-- Numbered steps. Add NOTE checkpoints wherever a result can be observed. -->
1. Open the app and select an input.
2. Press START and use the feature.
   NOTE1: Check the observable result (meter, output, log).
3. Compare with a known-good path if one exists.
   NOTE2: Check the same observable on the known-good path.

## Actual result*
- NOTE1: <!-- what actually happened -->
- NOTE2: <!-- what actually happened on the comparison path -->

## Expected result
- NOTE1: <!-- what should have happened -->
- NOTE2: <!-- what should have happened on the comparison path -->

## Environment
- Device / OS:
- Browser + version:
- App URL / version:
- Reproduced with: <!-- headphones, loudspeaker, other inputs… -->

## Suspected area
<!-- File, function or component you suspect, if known. Leave empty if unknown. -->

## Plan
- [ ] Reproduce in a controlled environment (emulator / remote debugging)
- [ ] Fix on a branch, with before/after evidence (recordings, logs, screenshots)
- [ ] Regression tests updated
- [ ] PR for review before merge
