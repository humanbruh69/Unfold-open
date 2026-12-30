# UNFOLD field guide

[← Back to the README](../README.md) · [Run locally](../README.md#run-locally) · [Deploy on Vercel](../README.md#deploy-on-vercel)

| Explore | Experiment | Maintain |
| --- | --- | --- |
| [Workspace](#homepage-and-workspace) | [Build a lab](#build-a-lab-with-gemini) | [Engine profiles](#engine-profiles) |
| [Rabbit holes](#rabbit-hole-mode) | [Carbon in 3D](#carbon-in-3d-and-mobile-navigation) | [Code map](#code-map) |
| [Passport and neurons](#passport-and-neurons) | [Math and diagrams](#scientific-notation-tables-and-diagrams) | [Verification](#verification) |
| [Start an engine](#start-an-engine) | [Interactive figures](#interactive-figures-and-navigation) | [Limits](#limits) |
| [Sources](#sources) | [Cross-questioning](#read-it-defend-it) | [Privacy and backups](../README.md#privacy-and-backups) |

## Production setup

Run `npm run build` followed by `npm start`. Use HTTPS outside localhost for browser security and `crypto.randomUUID()`. The app needs no server-side keys or database. Once the app loads, the five lab previews and saved experiments run locally. Generating new educational content requires a Gemini key.

## Homepage and workspace

The homepage at `/` introduces the learning tools, with an explorable brain, links to all five pre-made previews and answers about keys and storage. **Open app** and **Start learning** lead to `/app`. Bookmark that address to go straight to your workspace.

**Workspace** at `/app` is your dashboard. Check your neurons and streak, review due cards, open a saved lab or pick a question from your queue. The app logo and **Desk** on mobile take you back here.

**What are we learning today?** opens **Learn** at `/learn`. **Continue learning** returns to the saved step in your most recent unfinished lesson. Start typing a new question and matching lessons replace that shortcut. Reopening a lesson uses no Gemini quota.

Open [How steep is a climb?](https://unfold-open-source.vercel.app/learn/slope) on the site to try a five-step lesson without a key. The two sliders change the vertical and horizontal distances independently. The same lesson reopens on this browser with its saved answers.

Draft your own question and attach sources before connecting an engine. Open **What part is confusing?** to share your current thinking with the engine when you generate the lesson. **Lesson options** lets you set lesson depth and teaching style. **From basics** (First Principles) builds an explanation one fact at a time. **Plain language** uses everyday examples. **Visual** asks for a figure and **Practice questions** tests what you know. Tap the engine name in the top right to change the engine or thinking mode. Find all teaching styles under **Settings → Lesson defaults**. Select **Generate lesson** to send your prompt.

**Lesson depth** guides coverage. Quick targets 5–6 steps, Standard 7–10, In-depth 11–14 and Comprehensive 15–18. The engine can vary the count. Longer lessons may use more tokens.

### Check an explanation

New lessons finish with a question that uses the idea in a different situation. Drafts in open questions stay in the lesson on this device. **Check answer** shows the worked solution and available criteria for a self-check. **Evaluate with Gemini** sends your answer and the current exercise for feedback. You can revise before confirming the proposed mark. A first missed multiple-choice answer offers a clue and a retry. When an earlier explanation is available, you can reopen it after a hint or miss.

The results panel separates self-checks, assisted answers, incorrect attempts and open questions. Select a row to revisit that step. Completion awards the usual neurons even if you leave a check open.

For new lessons, completion schedules the first Recall review for answered cards. An independent correct answer uses the first interval in Settings. An incorrect or assisted answer comes back in ten minutes. Skipped cards stay due. Existing review history takes precedence. Only a separate Recall pass counts toward concept recall for these lessons.

### Discover

In **Discover** at `/discover`, pick any of six starter questions to edit in Learn. Turn on **Dynamic discovery** to see your last generated questions or request a new set. Optionally enter a topic or expand **Filters**. **Generate questions** or **New questions** asks Gemini for six ideas using your topic, filters, recent lesson topics and titles to avoid repeating. Browsing and switching modes use no Gemini quota. Queue a suggestion for later or select **Generate lesson** to send a separate request.

Opening a queued question from Workspace fills in the Learn prompt without generating anything. Keep the suggested difficulty and depth or select **Use my settings**. Editing the question switches to your own settings. Completing generation with the original question clears it from the queue.

## Library

Open **Library** in the sidebar or phone dock. One search filters all three tabs, and each tab shows its result count. Your search stays in the browser as you move between tabs.

- **Lessons** at `/library` searches titles, topics, subjects, collections, notes, saved concepts and highlights. Open **Filters** to pick a collection or sort by title. Each lesson’s options include collection editing, Markdown export, review card generation and deletion.
- **Labs** at `/library?tab=labs` searches lab titles and prompts. Select a saved experiment or revision to run it again.
- **Sources** at `/library?tab=sources` searches titles. Open **View text** to search passages inside a document. The old `/sources` address opens this tab.

Select **Backups** on any tab to export or import a JSON backup of the whole library. Search and filters never narrow the export. Keep your original source files. The backup excludes saved source text, cross-questioning sessions and keys.

## Rabbit Hole Mode

Finish a lesson in any teaching style. At the last step, **Go sideways** asks Gemini for three questions from different fields and a short explanation of each link. It sends the lesson title, subject and up to six concept names. It does not send the whole lesson. Choosing **Generate lesson** requests a new lesson connected to the original. Suggestions and lessons are saved in the current browser. Revisiting a generated path uses no Gemini quota. Look for the link back to the source at the top of a new lesson. The Atlas and Passport also show these connections.

## Passport and neurons

Open **Passport** from the workspace, menu or command palette. Subject stamps open saved lessons. A concept counts as recalled when at least one completed lesson covering it has a current independent pass on all of its Recall cards. Lessons with no cards remain in practice. This is an estimate based on the lesson as a whole.

Neurons are fictional points for learning activity. Each browser starts at 1,000,000. The illustration adds points over the prefrontal cortex as the balance grows.

- Earn 100 once per local calendar day by pressing Continue, completing a lesson, submitting a marked exercise or scheduled review, or creating or revising a lab. Passive reading time does not affect the balance.
- Earn another 25 for each consecutive day after day one, capped at 150 extra per day from day seven.
- Earn 300 once for each new lesson completion. Earn 50 per independent correct answer without corrections, up to ten answers per day.
- Each fully missed day after study begins resets the streak and deducts 50, up to 150 per break. The starting million is protected. An unfinished day never counts as missed.
- The score is calculated from local activity and saved lab creation dates when you return. Previous answers and lab builds count. Older completions without a recorded completion event do not get a retroactive bonus. Deleting a lesson or lab removes its contribution. Use Library's JSON backup to transfer saved activity, suggestions and trails.

## Start an engine

1. Get a key from [Google AI Studio](https://aistudio.google.com/apikey) for an eligible project. Restrict it to the Gemini API and appropriate referrers where supported. Set project spending and quota limits with Google.
2. Select **Add engine** in Learn or open the engine room in Settings. Add your Gemini API key and select **Start engine**. UNFOLD calls each Gemini model an engine. Remember in browser is selected by default. The validated key stays in localStorage for this site and browser profile. Choose Session only for tab-scoped sessionStorage. Changing this setting for a connected key moves it immediately. Both are readable by same-origin scripts and potentially by extensions or other users of the browser. Avoid shared devices. Wipe key removes both copies in this tab. Other open tabs may retain their own in-memory/session copies. Revoke a compromised key in AI Studio.
3. Validation lists engines over HTTPS directly from the browser. The SDK sends the credential in a request header. There is no application server proxy. This avoids giving a key to the app server but requires browser CORS access to Google and exposes the credential to the local browser runtime. Never embed it in source, URLs or shared screenshots.
4. Google may use free-tier inputs and outputs to improve products. Billing-enabled projects use paid data terms. See [Google’s terms](https://ai.google.dev/gemini-api/terms) and [billing guide](https://ai.google.dev/gemini-api/docs/billing). Do not submit secrets or sensitive data. Selected lesson excerpts, answers, notes chosen for card generation, recent topics and graph labels may be sent with relevant prompts.
5. models.list does not expose billing status. A validated key starts in free access. To enable paid profiles, explicitly verify with a Neon generation capped at one output token (potential charge), or declare billing manually. Access is scoped to the current app session. The API remains authoritative. A zero free-tier quota response re-locks paid profiles. Ordinary rate limits and daily caps are surfaced without background retries.
6. Choose a topic or a seed. Reopening in Library uses IndexedDB. Stop cancels local streaming, but cannot guarantee cancellation of Google processing or charges. An invalid JSON response can incur one additional repair call.

The button at the top right shows the current engine and thinking mode. Before connecting a key, tap **Add engine** to see both selectors. After connecting, tap the pair of names, such as **Helium · Standard**. Changes save immediately in this browser. Selecting a setting uses no generation tokens. **Manage key** opens storage and billing controls. Paid auto-routing can override the selected engine. The Lab builder keeps its own compatible engine list.

The loading text changes with the task. A 503 service outage shows “Our engines are frying. Try again later.” Retry submits the original request again, including any attached passages. To change the material, submit an edited request.

## Sources

Engines in UNFOLD cannot search the web. For a more specific explanation, open **Sources** under the prompt in Learn, in **Ask** during a lesson, or in the Lab builder. Attach up to three files (20 MB each) or paste notes. Supported files include searchable PDF, DOCX, DRM-free EPUB, plain text and Markdown. Image-only pages have no readable text. For a scanned source, paste the relevant text or supply a searchable copy.

Files are read in your browser. UNFOLD selects up to 8,000 characters of text across all sources using query terms and page numbers. It samples across the document for general questions. Open **Preview excerpts** to see the selection. Long books can lose context, so try a chapter or a specific page. There is no indexing call to Google.

When you generate a lesson, send a question, start cross-questioning or build a lab, Google receives selected passages and file names with that prompt. Sources added in **Ask** stay attached to subsequent typed questions in the same lesson until removed. Other tools and automatic suggestions do not attach your files. One-off attachments stay in memory until you leave the page. Select **Save** to keep the full extracted text for later use. Source names for lessons and replies are saved with the generated text, which may include quotations. These can appear in backups. Check citations against the original documents.

## Read it. Defend it.

**Library → Sources** stores the extracted text of books, papers and named notes in this browser’s IndexedDB. Keep your originals. Search by title, open **View text** to rename or find a passage, or choose **Lesson**, **Lab** or **Cross-question me** to attach the source to a new prompt. No engine runs until you submit. In any composer, open **Sources → Use saved sources** to reuse material. Removing an attachment leaves the library copy intact. Deleting a library copy leaves open attachments and previously generated answers intact.

**Cross-questioning** at `/cross` also works from **⋯ → Cross-question me** in a lesson. It sends the title and up to four short concept definitions from that lesson. You can inspect these before starting. Describe your topic or claim and optionally attach sources. The first request generates an opening question and compact grading criteria. Each answer triggers a single request for feedback and the next question or final takeaway. A malformed response may trigger one repair request. Follow-ups use the criteria, current question, answer and a brief history instead of resending the full source selection. Check feedback and citations against your originals.

The five stages are Explain, Connect, Apply, Challenge and Defend. A solid answer advances one stage, a partial answer keeps the current stage and a miss drops one stage, within those bounds. Five answers finish a session. A solid answer counts toward the usual daily cap for independent answers. Answers autosave after grading. Open **Previous sessions** to resume or review without regenerating, or delete a session and its associated study activity.

Saved source text and cross-questioning sessions live only in this browser on this site. Library JSON backups omit both. Backups still include study events, material quoted in saved lessons and source names used there. Clearing site data or changing the site address can make local material unavailable.

## Build a lab with Gemini

Open `/lab`, describe the system, adjustable quantities and measurements, and select Auto, 2D or 3D. Start an engine and check its ID before choosing **Create lab**. The selector lists Gemini text profiles and compatible Flash IDs returned by Google, subject to access settings. Inclusion in the engine list does not guarantee access or quota. A failed design can trigger one additional repair request.

The Lab opens on your prompt and saved work. **Pre-made previews** opens all five original tools at `/lab/tools`. They are also available directly from the homepage. **Customize in Lab** carries the preview settings into an editable prompt without calling Google. Navigating to the previews and back keeps a new draft in memory until refresh. Your workspace and lessons also have links into the builder.

Gemini returns a scene description, parameters, formulas, measurements and a suggested experiment. Drag sliders, scrub time or press Play for timed scenes. Rotate 3D scenes by dragging or using the arrow keys. **Save settings** changes the initial slider values. A revision sends your instructions, the previous design and current controls to Google, then saves a separate lab. A failed revision leaves the previous lab intact.

Generated labs are stored in this browser and included in Library JSON backups. Other browsers need an import to open a saved lab link. Use Library to back up your projects before clearing site data. Backups include prompts and may contain personal information. Never enter credentials as part of a prompt.

The custom scene renderer supports points, rings, labels, lines, arrows, rectangles and sampled curves, up to eight controls, five readings and 720 samples per frame. The arithmetic parser in `lib/simulations/expression.ts` accepts bounded formulas over declared numeric controls and common math functions. Scene validation checks identifiers, ranges and sample values. It cannot establish scientific accuracy. This is a geometric and formula-based simulation tool. It does not run arbitrary programs, generate meshes, or solve general differential equations.

## Carbon in 3D and mobile navigation

Open `/lab/3d` or select **Carbon in 3D** in the gallery. Drag a model or focus it and press the arrow keys to rotate. Shift increases the step. Use the slider or plus and minus keys for zoom. Tap an atom or use the previous and next atom buttons to inspect its visible bonded neighbors. Orange marks the selection and its bonds. Switch between ball and stick and packed spheres. Rotate starts automatic motion, which pauses while the viewer is hidden. Reset restores the current model’s initial view.

The models are idealized. C₆₀ is a truncated icosahedron. Diamond and graphite show finite fragments with incomplete coordination at cut edges. Graphite uses two AB-stacked layers. Sphere sizes and bond lengths are illustrative. These are geometric models, without force or energy calculations. The viewer uses local 3D coordinates, perspective projection and a depth-sorted canvas renderer. It requires neither WebGL nor an API key. **Study** opens a related question in the lesson composer, where generation requires a key.

On small screens the bottom navigation opens Desk, Discover, Learn, Lab and Library. The top menu lists the remaining destinations. The reader’s step strip jumps to a block and marks bookmarked steps with a dot. Use the bookmark icon to toggle a mark. During a lesson, **Previous**, **Ask** and **Continue** replace the bottom navigation. The back arrow returns to Learn. On the last step, select **Complete lesson** to finish. **Go deeper** or **Challenge this** asks Gemini for up to three new steps in the same lesson, up to 100 total. It sends a short summary of the topic, section titles and recent steps. You can resume in Learn. The completion bonus applies once per lesson.

**Ask** opens a question box for the current step. Type a follow-up, try “What if…”, or pick a suggestion to fill the box. **Send question** sends the question and context from your lesson to your engine. Replies stay with that step. Open **⋯** for extra prompts, highlights, labs, cross-questioning and usage details.

Reduced motion in the browser or Settings suppresses decorative motion. You can still rotate models manually or start playback.

## Scientific notation, tables and diagrams

**Learn** and **Ask** accept prompts like “Give me a right triangle problem with a labeled diagram” and “Compare copper and aluminum by density and conductivity in a table.” Use “text only” to skip drawings and tables, including in Visual mode. A lesson can combine both formats, and a follow-up reply can include both alongside the same question.

UNFOLD checks the request in the browser. It sends Gemini a smaller set of allowed formats for that request. No separate engine call chooses a format or draws the result. The selection rules recognize English cues and can miss ambiguous requests. Ask explicitly for a diagram or table if needed. Invalid model output can still trigger one repair attempt. Check actual usage in Observatory.

- Unicode symbols such as Δ, π, Ω, H₂O and m/s² display directly. Inline math between dollar signs and display equations render with KaTeX.
- Tables have 2–6 columns and up to 12 rows. Scroll sideways on narrow screens.
- The app turns validated points, line segments, arrows, circles and angles into an SVG. Distances use the same scale on each axis. The app never runs model-provided SVG markup. Check generated measurements and labels against the problem.
- JSON backups keep the diagrams and data. Markdown exports include the figure description and a readable table.

## Interactive figures and navigation

- Open `/lab/curves` without a key. Drag the underlined coefficients, press the arrow keys over a focused number, or use the sliders. Shift and an arrow change a coefficient by one. Move the probe along the plot and pin a baseline for comparison. The vertical tick interval adjusts to keep both probe values visible. Sine uses radians. Exponential uses base two.
- Select **Visual** when generating a lesson to require a figure. A curve asks for a prediction before revealing the changed output. Numerical results come from the local math functions. Gemini supplies the prompt and interpretation. Each curve changes one coefficient at fixed x. Saved predictions and diagram frames travel with the lesson in a JSON backup. Temporary drag positions and slider edits reset when you leave the block.
- Select or drag diagram nodes. Focus a node to move it with arrow keys. Use the step controls or play the sequence. Existing diagram blocks get these controls when reopened. Open **⋯ → More ways to ask** for **Show visual**, **Step by step** or **Plot a curve**. Review the prompt before sending it. Only use the plot tool for topics where the supported functions make sense. Treat generated models as proposals to check.
- **Focus mode** hides the site navigation and side panels. Outline and Notes remain available as drawers. In the app use **Ctrl+K** or **⌘K** to open the command palette, then search for a page, lesson, lab or theme. Enter opens the selection. Escape closes the palette.
- The home illustration has six approximate anatomical landmarks. Labels can be explored without a key. Region explanations and follow-up questions use Gemini on demand. The last region answer and graph-specific scenario are cached separately from lesson exports.
- In Atlas select a concept to isolate neighbors, expand by one connection or trace a shortest path to another concept. Traversal works in both directions. Arrows preserve the direction of the stored relationship. A connection is not necessarily a prerequisite.

The Curve preview only accepts the registered function families and bounded numeric inputs in `lib/simulations/curves.ts`. The custom Lab uses its own numeric interpreter. Never execute model-provided JavaScript or insert model-supplied SVG. The interactive diagrams in `components/Figures.tsx` construct SVG with React from validated labels and indices.

## Engine profiles

These are the engine IDs configured in [the registry](../lib/ai/models.ts). Google determines which engines your project can use and what they cost. Check [Google's model page](https://ai.google.dev/gemini-api/docs/models) and the list returned for your key. Settings shows reported input and output caps. Switch engines explicitly when an ID is missing or incompatible.

|Symbol|Profile|ID|Access|Supported depth|Default|
|---|---|---|---|---|---|
|H|Hydrogen|gemini-4-hydrogen|Free|low → xhigh|high|
|He|Helium|gemini-helium|Free|minimal → xhigh|high|
|Li|Lithium alias|gemini-3.5-flash-lite|Free|minimal → high|minimal|
|Si|Silicon alias|gemini-3.8-flash|Free|low → high|medium|
|Ne|Neon|gemini-4-neon|Paid|low → xhigh|high|
|C|Carbon|gemini-4-carbon|Paid|low → high|medium|
|Xe|Xenon alias|gemini-3.1-pro-preview|Paid|low → high|high|
|U|Uranium alias|custom Gemini text ID|Paid|low → high for unknown IDs|medium|

Reflex, Standard, Deep, Overthink, Dialectic and Research request minimal, low, medium, high, high and xhigh respectively. Adaptive begins at medium and adjusts between low and xhigh. The resolver clamps to the nearest allowed level for the actual ID. No thinking budget is sent. Summaries are opt-in and may be absent. Thinking tokens count toward the output cap and are billed at the output rate. Deep reasoning can substantially increase latency and cost. Auto-route on a paid key uses Helium for light requests and Neon or Carbon for demanding modes. Unknown custom models may reject the settings.

## Code map

- `app/[[...path]]/page.tsx` dispatches App Router paths. `components/Shell.tsx` hydrates preferences and revalidates the selected browser key. Zustand holds UI state. Canvas converts an original stippled anatomic illustration to a cached, theme-colored mask.
- `lib/ai/client.ts` isolates SDK access, validation, abort signals, JSON streaming, one repair and usage collection. Only validated artifacts render. SDK retries are disabled. `models.ts`, `errors.ts` and `skills.ts` hold capabilities, failure policy and teaching instructions.
- `lib/schemas` defines Zod block, lesson, export and tool contracts. To add a block, add a unique type literal and bounded fields to the discriminated union, implement its renderer and exhaustive switch case in Blocks, then add malformed and valid tests. The runner passes a JSON schema in the system instructions and requests JSON MIME output. Use JSON-representable Zod fields. Keep custom refinements for cross-field validation. Never pass generated HTML through. Markdown is allowlisted, KaTeX disables trusted commands, diagrams are data only and simulations use registered IDs.
- Extend the skills registry with an objective, allowed block kinds, activation conditions and completion criterion. The factory supplies the contract, prompt and progression instruction. Wire an action to the skill and test its output. Extend the mode registry separately for sequencing and learning style.
- `lib/db` stores generated lessons, progress, study events, recall cards, batches, edges, source documents, exam sessions, usage and preferences with Dexie. Library JSON merges by ID and includes study data, without credentials, settings or telemetry. Export before clearing site data. Backups can contain private notes. Redaction covers the active key and common token patterns. Never paste credentials into learning material. Browser storage can be cleared or evicted and does not sync across devices.
- `lib/simulations` holds vacuum, sinusoidal wave and geometry functions. Lab animation uses elapsed time, visibility-aware frames and slider controls for keyboard access. Large chart, graph, simulation and reader modules load on demand.

## Verification

Run `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`, and `npm run e2e`. Playwright uses system Chromium at /usr/bin/chromium when present, otherwise install it with `npx playwright install chromium`. The suite serves the project on port 3105 after the production build. Vitest mocks the SDK inside tests. Playwright intercepts model list, billing probe and streamed generation at the Google HTTPS boundary. No live API key is needed. Test fixtures are excluded from production imports.

## Limits

Google responses, references, generated challenges and rubric marks require independent checking. Reviews use configurable intervals after independent correct answers and a ten-minute retry after errors or assistance. Atlas shows Practiced after an independent pass on each card in the lesson. Learning time counts visible 15-second intervals in the reader. Usage shows only returned token fields. The optional USD estimates use locally configured reference rates per million tokens and omit unpriced calls. Xenon has a reference rate through 200k input tokens. Caching, tier discounts, partial responses, tools and other pricing factors can make estimates incomplete. Consult Google for actual charges.
