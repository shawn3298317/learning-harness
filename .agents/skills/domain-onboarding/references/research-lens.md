# Research lens

Two tabs worked for the first page: how ability is measured, then how it should be tested. The second came from the learner's own question, so ask what they want to decide before you design it.

## Gather

- Search for candidates, then read the papers themselves. Search summaries were not reliable enough to quote.
- Ask for the learner's own collections. Theirs supplied one of the three benchmarks chosen.
- Take live scores from leaderboards, with the date read.

## Choose benchmarks

"Most canonical", "closest to real work" and "best measured" may name different benchmarks. If they do, choose one for each meaning, say so, and name the runner-up. If you count mentions as a sign of standing, publish the count and its bias.

For each benchmark, show how the data was made, how it is scored and by whom, the best models with the margin of error, and where the best model loses points. Say when a breakdown covers older models than the leaderboard does.

## Place the domain on the loop

Give every benchmark and training paper the highest rung that its evidence supports:

| Rung | Evidence needed |
|---|---|
| 0. Measured | A benchmark exists. |
| 1. Revised | Feedback improves the output, and the weights stay the same. |
| 2. Trained | Weights were updated from the domain's checks or verified runs, and a held-out test improved. |
| 3. Repeated | The improved model produces the next round's tasks, data or judge, and the gain holds for more than one round. |

- Record what gives the signal: tests, a model as judge, or people. Then record whether that signal agrees with people.
- Report any case where the automatic score rose and the human score fell. It shows what a closed loop would exploit.
- On rung 2, say whose runs the model learned from. Copying a stronger teacher is not self-improvement.
- Quote the gain from the training stage itself, taken from the ablation, and not the gain of the whole system.
- Keep proposals apart from results. "Future work" is not a rung.
- Spell out RSI the way each paper does. AAAWorld uses it for *reward-driven* self-improvement, which is rung 1, and not for recursive self-improvement.

### Worked example: game development, papers read in December 2026

| Work | Rung | Evidence |
|---|---|---|
| [CEGame-Bench](https://arxiv.org/abs/2610.26098), [GameDevBench](https://arxiv.org/abs/2602.11103) | 0 | They score models. GameDevBench has also served as the outside test for a trained model, below. |
| [AAAWorld](https://arxiv.org/abs/2611.38800) | 1 | Revising against the automatic score raised that score by 4.0 and lowered the human score by 3.4. Player feedback raised the human score by 5.1. It also trained a judge, but not a game builder on that judge. |
| [OpenGame](https://arxiv.org/abs/2604.18394) | 2, small gain | Reinforcement learning rewarded unit tests on single modules, and whole games were the test. That stage added 0.4 to 1.6 points on the paper's three scores (Table 2). |
| [GameEvoBench](https://arxiv.org/abs/2612.28293) | 2, from a teacher | A 27B model was fine-tuned on Kimi K3 runs that passed its checks. GameDevBench rose from 15.8% to 24.9%, and GameCraft-Bench from 32.1 to 50.5 (Table 6). It stayed below its teacher. |
| [2608.25518](https://arxiv.org/abs/2608.25518) | Proposal | It names recursive self-improvement as future work. |

No evidence of rung 3 turned up. The basis is a keyword search of the 26 arXiv papers saved for the page, some of them read closely. It is not a dedicated literature search.

## Present

- Code the comparisons as bars and tabs. Never compare raw scores across benchmarks.
- State what no study has tested. Label advice that combines separate papers as the assistant's view.
