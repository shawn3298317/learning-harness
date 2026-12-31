---
name: domain-onboarding
description: Build or extend an interactive HTML page that teaches a whole unfamiliar domain through systems the learner already knows. Use when the user asks to be onboarded to a domain, to rework a seed page and its generated figures, or to add a research and benchmark tab to one.
---

# Domain onboarding

Draft, taken from one artifact (`artifacts/game-dev-mental-model/`). Lines marked **[trying]** have not been confirmed by the learner. Treat them as defaults to test, and record the learner's reaction.

A stage can be the entry point. With a seed page in hand, start at stage 3. To add research to an existing page, go to stage 5.

## 1. Calibrate

- Read any saved memory or profile you have for the learner's background and learning preferences. State what you inferred so they can correct it.
- Interview the learner when their goal, depth or known domain is still unclear. Ask one question at a time, offer your best guess with each, and skip what the profile or the request already answers.
- When the intent needs harder questioning, invoke the `poteto-mode` skill from pstack (`/pstack:poteto-mode` in Claude Code) to challenge it and pin it down. If it is not installed, continue the interview yourself.
- Collect one real artifact from the domain (screenshot, repo, video) and the learner's current beliefs as claims that can be proved wrong.
- Answer each claim first: right, partly right or wrong, with a source.

Done when the learner has confirmed a one-sentence goal, and you can name the chapters that need depth, the ones that need little, and the known domain that analogies will draw on.

## 2. Outline the domain

Start from these six questions **[trying]**. Rename, merge or drop any that the domain does not have.

1. **Topology.** What are the stages, and what passes between them? Where does the best-known tool sit?
2. **Micro-operations.** What happens inside the one component that matters most?
3. **Hard budget.** Which physical or time limit rules the design, and which cheap stand-ins make it workable?
4. **Tools.** Which one when, and which work well with coding agents?
5. **Core solver.** What does the computing, and where do learned models replace it?
6. **Runtime.** How does state sync, scale and fail?

Done when each chapter has one question that it answers and one form of interaction that earns its place.

## 3. Assign each figure to image or code

**Use an image for what the learner must recognize by sight. Use code for what they must trace, compare or change.** Give a verdict for every figure, and show the learner the table before you edit the page.

Read [references/figures.md](references/figures.md) before you write an image prompt, crop an image or judge one.

Done when every figure has a verdict, and every claim drawn inside a figure has been checked. A seed page and its images often share the same mistake, because one was made from the other.

## 4. Build and check

- Give a detailed image one large frame per step, with what to look for and why the step exists beside it (confirmed).
- Put a labelled analogy to the known domain on each step **[trying]**. Label it as the assistant's view when no source makes it.
- Make a mechanism something the learner can operate: a slider for a budget, a stepper for order and timing, a switch that turns the fix off so the failure shows.
- Write full sentences everywhere, captions and table cells included.
- Mark on the page which chapters are unchecked.
- Follow the repository's root `README.md` for the folder layout, metadata and review script.

Done when every control has been operated in a browser, screenshots at desktop and phone widths have been looked at, and each factual claim has a source or a visible "unchecked" mark.

## 5. Add the research lens

Do this after the learner has the basic vocabulary, so benchmark tasks can link back to earlier chapters. Read [references/research-lens.md](references/research-lens.md) first.

Done when the page answers three questions: how is ability in this domain measured, where do the best models fail, and **how far has the training loop closed?**

## 6. Review and keep what was learned

- Collect the learner's comments with the site's review mode, and fix them by component.
- When the learner wants to be tested, switch to asking one question at a time **[trying]**. Use a tutoring skill if one is installed.
- Save confirmed and rejected choices to memory, or to a file the learner names if you have no memory. Update a **[trying]** mark here only after the learner reacts to it.
