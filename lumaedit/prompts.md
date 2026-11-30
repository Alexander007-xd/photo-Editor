# Prompts for Claude Code

Open a NEW Claude Code session in the `lumaedit` folder for every phase. Copy the prompt below.

## Phase 0 starter
```
Read CLAUDE.md, HANDOFF.md and docs/Plan.md (Phase 0 only), plus docs/TRD.md and docs/UI_Spec.md (design tokens only).
Do Phase 0 tasks only, following the test-driven loop in CLAUDE.md.
When done, tick the tasks in Plan.md and update HANDOFF.md. Do not start Phase 1.
```

## Generic phase prompt (change N)
```
Fresh session. Read CLAUDE.md, HANDOFF.md and docs/Plan.md.
Do Phase N only. Read only the docs those tasks need.
For each task: write test first, see it fail, implement, make it pass, run full suite, tick Plan.md.
For shader tasks, tell me exactly what to look at in the app for the Visual check.
If blocked or the docs are unclear, stop and ask me. Do not guess.
Finish by updating HANDOFF.md.
```

## Bug fix prompt
```
Bug: <describe what you saw>. Read CLAUDE.md and the relevant doc only.
First write a failing test that reproduces the bug, then fix it, then run the full suite.
Do not change the schema or view states. If the fix needs that, stop and tell me.
```

## Add-feature prompt
```
I want to add: <feature>. Do NOT write code yet.
Update docs first: PRD.md, AppFlow.md, Schema.md (if data changes), Plan.md (new tasks).
Show me the doc changes and wait for my approval.
```

## Review prompt (end of each phase)
```
Review Phase N against docs. Check: names match Schema.md and AppFlow.md, no out-of-scope code, tests meaningful, no unused code. List problems only, do not fix yet.
```

## Adding your own AI model (after Phase 6)
```
I have an ONNX model at <path>. Read docs/Schema.md (ModelManifest only) and write me a manifest.json for it.
Inspect the model's input/output names and shapes with a small script, then fill the manifest fields. Do not change app code.
```
