<p align="center">
  <img src="docs/images/unfold.png" width="100%" alt="UNFOLD. More folds in your brain. Ask why, build a lab, defend your take.">
</p>

<p align="center">
  <strong>A learning workspace for the questions that keep you up at 2 AM.</strong><br>
  Turn a question into a lesson, test an idea in an interactive lab, then explain it in your own words.
</p>

<p align="center">
  <a href="https://unfold-open-source.vercel.app/app"><strong>Open&nbsp;UNFOLD</strong></a> &nbsp; · &nbsp;
  <a href="#run-locally"><strong>Run&nbsp;locally</strong></a> &nbsp; · &nbsp;
  <a href="#deploy-on-vercel"><strong>Deploy</strong></a> &nbsp; · &nbsp;
  <a href="docs/guide.md"><strong>Field&nbsp;guide</strong></a>
</p>

<p align="center">
  <img src="docs/images/workspace.png" width="32%" alt="Workspace with a link to Learn, the neuron balance, streak, curiosity queue and labs">
  <img src="docs/images/curves.png" width="32%" alt="Curve lab comparing a shifted sine wave with its dashed baseline">
  <img src="docs/images/carbon.png" width="32%" alt="Carbon in 3D showing a fullerene cage with one atom and its three bonds highlighted">
</p>

## Can you use the idea somewhere else?

[**Try the slope lesson →**](https://unfold-open-source.vercel.app/learn/slope) No key needed. Two paths climb the same hill. Which is steeper? Stretch one path, lower the flag below the starting point, then use the same idea to predict how much water is left in a tank.

For your own topic, open **Learn** and describe the part that confuses you. The engine builds a lesson with a final challenge in a new setting. Write your reasoning before opening the worked answer. **Check answer** lets you compare it with the criteria yourself. **Evaluate with Gemini** asks the engine for feedback.

Afterward, jump back to a question you missed or skipped. **Recall** brings back questions that needed help sooner.

## Close the feed. Open a rabbit hole.

**Why does graphite leave a mark on paper while diamond can cut glass?** Both are carbon. Start with the atoms.

1. **Look closer.** Open **Lab → Pre-made previews → Carbon in 3D**. Switch between graphite and diamond. Tap an atom away from the edges and count its neighbors. Which structure has layers?
2. **Bring receipts.** Save a textbook chapter in **Library → Sources**. Attach it to a lesson and ask how those bonds explain the difference. Preview the passages before you send them.
3. **Defend your take.** In the lesson, choose **⋯ → Cross-question me**. You get five rounds. A solid answer earns a harder question. A gap gets a follow-up. Come back later to see where your explanation changed.

**All five previews work without a key.** Try Curve lab, Free fall, Wave explorer, Coordinate geometry or Carbon in 3D. Generating a lesson, building a custom lab and cross-questioning use your own Gemini key.

## Study without an engine

Open [Make flashcards](https://unfold-open-source.vercel.app/learn/cards) and write both sides, or paste a list from your notes. Use one pair per line. A tab between spreadsheet columns works too.

```text
Capital of Kenya :: Nairobi
Capital of Ghana :: Accra
```

Check the imported cards, name the set and choose **Save & study**. Turn a card over to compare your answer. **Practice again** brings it back in ten minutes. **Got it** uses your review intervals. The set lives in **Library**, and **Recall** shows cards when they're due.

**Settings → Install UNFOLD & read offline** shows whether the offline reader is ready. Saved lessons and flashcards stay on this device. Export a backup before clearing browser data.

## Run locally

Use **Node.js 22 or newer** and npm.

```bash
git clone https://github.com/humanbruh69/Unfold-open.git
cd Unfold-open
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000) or jump straight to the [lab gallery](http://localhost:3000/lab/tools).

To generate content, open **Learn → Add engine**, enter a [Gemini API key](https://aistudio.google.com/apikey) and select **Start engine**. UNFOLD calls each Gemini model an *engine*. Availability, quotas and charges depend on your Google project. [Check engine settings and costs →](docs/guide.md#start-an-engine)

The top-right button shows your engine and thinking mode together. Tap **Helium · Standard** to change either one. Select **Manage key** there to change storage or remove your key.

## Deploy on Vercel

[Import this repository into Vercel](https://vercel.com/new/import?s=https%3A%2F%2Fgithub.com%2Fhumanbruh69%2FUnfold-open), keep the **Next.js** preset and select **Deploy**. For automatic deployments from your own commits, fork the repository and import your fork.

Each visitor supplies their own key in the browser. **Keep API keys out of the repository and deployment settings.**

## Find your way around

| If you want to… | Open | Try this |
| --- | --- | --- |
| Pick up where you left off | **Learn** | Choose **Continue learning** to return to your saved step. Use **Ask** for a follow-up as you read. |
| Plan your session | **Workspace** | Check the last seven days, review due cards, and open queued questions or labs. |
| Follow an unexpected question | **Discover** | Browse six starter questions for free or turn on **Dynamic discovery** and request a fresh set from Gemini. |
| Find saved work | **Library** | Search once and switch between Lessons, Labs and Sources. The numbers show how many matches are in each tab. |
| Work from your own reading | **Library → Sources** | Save a PDF, EPUB, DOCX, Markdown file or plain text. Attach up to three sources at once. |
| See the math | **Learn** | Ask for a labeled triangle, a worked equation or a comparison table. |
| Change the rules | **Lab** | Ask for a falling ball with adjustable gravity and a live speed reading. |
| Connect two ideas | **Atlas** | Pick two concepts and trace the shortest path between them. |
| Check what stuck | **Recall** | Review the cards due today, then revisit the lesson behind a missed answer. |
| Track your streak | **Passport** | Start with one million fictional neurons and earn more as you study. |

**Shortcut** · Press <kbd>Ctrl</kbd> + <kbd>K</kbd> or <kbd>⌘</kbd> + <kbd>K</kbd> to search notes, jump to a matching lesson step, find a saved lab or source by name, or change your theme.

## Privacy and backups

- **Your key.** The browser talks directly to Google. **Remember in browser** is on by default. Choose **Session only** for the current tab. Scripts on the same site can read browser storage. Use **Wipe key** to remove the stored key.
- **Your sources.** UNFOLD extracts text locally. Engines cannot browse the web. When you submit a request with sources attached, Google receives the source names and up to 8,000 characters of selected text in total, along with the prompt. Avoid sensitive material.
- **Your progress.** Data stays in this browser for this site. Before clearing site data or switching domains, use **Library → Backups → Export JSON**. Keep your original documents. Backups omit keys, saved source text and cross-questioning sessions, but can include notes, source names and quotations.

## Under the hood

[Next.js](app) and React power the interface. [Dexie](lib/db) stores study data in IndexedDB. The [Gemini client](lib/ai/client.ts) checks generated responses against [Zod schemas](lib/schemas) before rendering. [Lab calculations](lib/simulations) run locally.

<details>
<summary><strong>Run checks and browser tests</strong></summary>

```bash
npm run typecheck
npm run lint
npm test
npm run build
npm run e2e
```

Playwright uses system Chromium when available. Otherwise, run `npx playwright install chromium` before the browser tests. The suite starts a production server on port 3105 and simulates Gemini responses, so it needs no live key.

</details>

[Full field guide](docs/guide.md) · [Code map](docs/guide.md#code-map) · [Known limits](docs/guide.md#limits)

---

<p align="center"><strong>UNFOLD.</strong> &nbsp; No cheap dopamine hits.</p>
