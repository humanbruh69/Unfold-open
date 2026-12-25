# UNFOLD · Interface cleanup

[Field guide](guide.md) · [README](../README.md)

## What changed

| Where | What was getting in the way | What you see now |
| --- | --- | --- |
| Library | Saved sources had a separate destination. | Lessons, Labs and Sources share one search. Backups are available from every tab. |
| Header | Switching engines on a phone took several taps, and thinking mode was buried in Settings. | Tap the engine name and current mode in the top right to change either one. |
| Reader | You had to scroll past learning tools to reach the next step. | Previous, Ask and Continue stay together. On phones they replace the app navigation while you read. |
| Reader | The Learning tools panel offered 14 actions in one place. | Ask offers three common prompts. The ⋯ menu holds extra prompts, cross-questioning, labs, highlighting and usage details. |
| Reader | Gemini tutor sounded like a second product. | Ask uses the connected engine and the current lesson step. |
| Reader | “What if” had a separate input. | Type “What if…” in Ask. Suggested prompts fill the same box so you can edit before sending. |
| Reader | Replies appeared in a second thread. | Each reply appears once, beneath its step. |
| Reader | Save this and Add note duplicated other controls. | Use the bookmark icon and Notes. |
| Learn | Finding your last lesson meant leaving Learn. | Continue learning opens the most recently viewed unfinished lesson at the saved step. Typing a new topic replaces it with matching lessons. |
| Workspace | A second lesson list competed with the dashboard. | The dashboard shows progress, reviews, queued questions and labs. Library still has the full lesson history. |
| Learn | Six starter questions and Surprise me competed with the prompt. | Discover owns the starter questions and the option to generate new ones. |
| Learn | A curve shortcut and promotions for sources and cross-questioning took up space. | Sources sits beside the prompt. Labs and cross-questioning are available from the relevant lesson. |
| Learn | Fourteen teaching styles, seven reasoning presets and engine information made starting a lesson feel like setup. | Lesson options shows length and four common styles, plus a saved advanced style if selected. Settings keeps the full set. The header handles engine selection. |
| Discover | Choosing a question required navigating lesson creation controls, filters and engine setup. | Six questions open as editable drafts without a key. Dynamic discovery adds a topic field and optional filters. |
| Discover | Recent lessons and another lesson composer repeated Learn. | The queue keeps ideas for later. A generated question can also launch a lesson directly. |

## What the settings actually do

**Style** tells the engine how to teach. **Thinking mode** changes the instructions and the reasoning level requested from supported engines. **Length** is a target reading time. It never starts a countdown. **Difficulty** describes how much prior knowledge a suggested lesson assumes.

For example, **From basics** starts a lesson on floating ice with what density means. It then compares equal masses of water and ice, explains how freezing changes volume and asks which sample is less dense.

| Style in Settings | What it asks the engine to do |
| --- | --- |
| First Principles · From basics | Build from basic facts and check each inference. |
| Feynman · Plain language | Explain in everyday words and ask you to explain it back. |
| Visual | Use a figure or interactive model to show a relationship. |
| Exam · Practice questions | Test your understanding with increasingly difficult questions. |
| Socratic | Ask a guiding question before explaining. |
| Deep Dive | Work through mechanisms and derivations in detail. |
| Crash Course | Compress the essentials into a short review. |
| Rabbit Hole | Follow surprising connections across subjects within a lesson. |
| Professor | Structure a lecture with checks after sections. |
| Debate | Examine opposing arguments. |
| Reverse | Start with the result and work backward. |
| Project | Teach through a practical task with milestones. |
| Chaos | Connect unexpected ideas and resolve apparent contradictions. |
| Raw | Use direct technical language. |

Changing these settings or toggling Dynamic discovery does not request content. Generating questions, generating a lesson and sending a follow-up are separate engine requests. Reopening saved work is local.

## What I would simplify next

These are recommendations. The controls below still work as before.

1. **Desk and Workspace** — Use one name for the dashboard on phones and desktop.
2. **Rabbit Hole, Chaos and Discover** — Reserve “rabbit hole” for discovering questions. Merge the two overlapping teaching styles if learners rarely use them separately.
3. **Confidence slider** — Make it optional after an answer so the question comes first. Keep it available for learners tracking confidence against accuracy.
4. **Usage details** — Keep token counts and model IDs in the usage inspector. Show cost warnings and errors where people can act on them.
5. **Settings** — Collapse custom pricing, paid routing and engine diagnostics until requested. Keep key storage, removal and privacy controls easy to find.
