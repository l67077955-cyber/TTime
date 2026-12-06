---
name: verify-translation-request-control
description: Verify changes to translation request cancellation, request tracking, or stop/start ordering in TranslateRequestControl.ts and request.ts.
---

# Verify translation request control

Use this check when a change touches either of these files:

- `src/main/service/channel/TranslateRequestControl.ts`
- `src/main/utils/request.ts`

The property is: once a translation request is superseded or stopped, it stays aborted, every stop waits for the work that its request tracked, and completion of an older stop never aborts a newer request. A violation can show stale translation text or mix two users' request results in one window.

Run `npm run verify:translation-control` from the repository root. A pass reports the number of checked sequences. A failure reports the shortest action sequence that reaches the violation.

The checker runs the production `TranslateRequestControl` class. It explores every sequence through four actions over `start-A`, `start-B`, `track`, `stop`, and `resolve`. It also checks four five-action cases where a new request starts while an older stop waits. The bound covers replacement, repeated request IDs, empty stops, pending work, and overlapping stop and start operations. It does not prove Axios or Electron IPC behavior, the renderer's five-second timeout, or every sequence longer than four actions.

Coverage was last synchronized to the working tree based on commit `49be261341619149f2db85ff96420f32f4283f34`. Before moving that commit forward, compare the checker actions with both covered files and confirm that each production transition still has the same atomic boundary. Then run the checker and its mutation check.

For the mutation check, temporarily remove either abort call in `TranslateRequestControl`, run the command, and confirm that it prints a counterexample. Restore the source and rerun the command. Do not accept a verification change that has never rejected a broken production transition.
