# LumaEdit: Agent Instructions

LumaEdit is a lightweight, GPU-accelerated photo editor for a Windows PC (Tauri 2 + React + WebGL2) with strong colour grading and a plug-in system for the user's own local ONNX AI models.

## Source of truth
The blueprint in `/docs` is locked. Do not change the data models, view states, stack, shader pipeline order or UI spec on your own.
If something is missing or seems wrong, STOP and ask the user. Never guess or invent.

Read only what the current task needs:
- Always: this file, `docs/Plan.md` (current phase only), `HANDOFF.md`
- Data models / file formats: `docs/Schema.md`
- Views, state machine, user flows: `docs/AppFlow.md`, `docs/UI_Spec.md`
- Stack, folders, shader pipeline, tests: `docs/TRD.md`
- Product questions: `docs/PRD.md`

## Rule 1: Architecture first, never guess
- Type names, field names and value ranges in `docs/Schema.md` are exact. Copy them, never rename.
- View names and state transitions in `docs/AppFlow.md` are exact.
- No new dependency, crate, npm package, feature or Tauri command unless it is in the docs or the user approves.
- Items under "Non-goals" in PRD.md must not be built.
- Editing is non-destructive: never modify or overwrite the user's original image file.

## Rule 2: Test-driven loop
For every task in Plan.md:
1. Write the test first.
2. Run `npm run test:all` and confirm it FAILS for the right reason.
3. Write the minimum code to pass.
4. Run again. If it fails, read the error, fix, rerun.
5. After 3 failed attempts on the same error, stop and report the error and what you tried.
6. When green, run the full suite, then tick the task in Plan.md.
Never mark a task done with failing tests. Never delete or weaken a test to make it pass.
GLSL shader code cannot be unit tested here. For shader tasks, the pure-TS reference function is tested, and the task's "Visual check" line is done by the user and reported back.

## Rule 3: Context hygiene
- One phase per session. Do not build the whole project in one chat.
- Do only the task(s) the user names. Do not "improve" unrelated files.
- Do not paste big files into chat; read the specific file or lines needed.
- At the end of a session, update `HANDOFF.md` (done, next, open problems).

## Commands
- Install: `npm install`
- Run app (dev): `npm run tauri dev`
- Test everything: `npm run test:all` (runs `vitest run` then `cargo test --manifest-path src-tauri/Cargo.toml`)
- TS tests only: `npm test`
- Rust tests only: `cargo test --manifest-path src-tauri/Cargo.toml`
- Lint/format: `npm run lint`
- Release build: `npm run tauri build`

## Code conventions
- TypeScript strict mode. No `any`. Shared types live only in `src/types/`.
- Colour math lives in `src/engine/colorMath.ts` (pure functions, tested). The GLSL in `src/engine/shaders/` must mirror it exactly.
- State changes only through the reducer in `src/state/editReducer.ts`. UI never mutates EditState directly.
- Rust commands return `Result<T, String>` with a human-readable error. No `unwrap()` in non-test code.
- Keep files under about 300 lines. Split by responsibility.
- Comments only where the maths or a GPU quirk is not obvious.
- Performance rule: slider drags must re-render on the GPU only. No CPU pixel loops in the editing path.

## Definition of done
Test written first, test passes, full suite passes, Plan.md ticked, HANDOFF.md updated.
