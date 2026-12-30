import { StarterLink } from './Starter'
import { Campaign } from './Print'
import Link from 'next/link'
import { ArrowRight, Asterisk, Plus, FlaskConical } from 'lucide-react'
import { BrainFigure } from './Brain'
import { Engraving } from './Engraving'
import { LabShelf } from './LabShelf'

const midnightQuestion = 'How did a press conference help open the Berlin Wall on November 9, 1989?'
const steps = [
  [
    'philosophy',
    'Why',
    'Why does a song give you goosebumps? Ask the question you nearly scrolled past. Gemini builds a lesson around it.',
  ],
  [
    'mathematics',
    'How',
    'How does a wave carry energy? Make a prediction in the Lab. Double the frequency. See if you were right.',
  ],
  [
    'neuroscience',
    'Wait, what',
    'What do waves have to do with goosebumps? Follow the connections in your Atlas, then test yourself in Recall.',
  ],
]
const questions = [
  [
    'How do I start the engine?',
    'Try the slope lesson, make flashcards from your notes or explore the labs without a key. You can also reopen saved lessons and review cards. Add your Gemini API key to generate labs and lessons, ask follow-up questions or get new challenges.',
  ],
  [
    'Where is my progress saved?',
    'Your lessons, notes and review schedule stay in this browser. Use Library to export a backup before switching browsers or clearing site data. Keep your original sources. Saved source text and cross-questioning sessions stay on this device and are excluded from backups.',
  ],
  [
    'What does it cost?',
    'UNFOLD has no subscription. Gemini requests use your Google project’s quota and may incur charges depending on your billing settings and engine.',
  ],
  [
    'What gets sent to Gemini?',
    'Your browser sends requests directly to Google. Depending on the tool, they can include your question, selected passages from attached sources, lesson excerpts, answers or selected notes. You can remove your key in Settings.',
  ],
]
export function Landing() {
  return (
    <>
      <section className="hero">
        <div>
          <h1>
            <span>MORE FOLDS</span> <span>IN YOUR</span>{' '}
            <span>
              BRAIN<i>.</i>
            </span>
          </h1>
          <p>
            No cheap dopamine hits.
            <br />
            Close the feed. Open a rabbit hole.
          </p>
          <div className="row startLinks">
            <Link href="/app" className="primary">
              Start learning <ArrowRight size={20} />
            </Link>
            <a href="#labs">
              <FlaskConical size={17} /> Explore labs
            </a>
          </div>
        </div>
        <BrainFigure />
      </section>
      <StarterLink />
      <section id="how" className="frontSection">
        <h2 className="mono">
          <Asterisk />
          How it works
        </h2>
        <div className="steps">
          {steps.map(([subject, title, copy]) => (
            <article key={title}>
              <Engraving subject={subject} />
              <div>
                <h3>
                  {title}
                  <i>?</i>
                </h3>
                <p>{copy}</p>
              </div>
            </article>
          ))}
        </div>
      </section>
      <Link
        className="nightQuestion"
        href={{ pathname: '/learn', query: { topic: midnightQuestion } }}
      >
        <div className="nightClock" aria-hidden="true">
          <svg viewBox="-60 -60 120 120" fill="none" stroke="currentColor">
            {Array.from({ length: 60 }, (_, n) => (
              <path
                key={n}
                transform={`rotate(${6 * n})`}
                d={n % 5 ? 'M0 -56v4' : 'M0 -56v10'}
                strokeWidth={n % 5 ? 1 : 2.5}
              />
            ))}
            <path d="M0 -40V0L27 -15.59" strokeWidth="4" />
            <path d="M-7 -8L29 35" stroke="var(--accent)" strokeWidth="1.6" />
            <circle r="4" fill="var(--accent)" stroke="none" />
          </svg>
        </div>
        <div>
          <span className="mono">Rabbit hole 01 / Berlin, 1989</span>
          <h2>
            German history at 2 AM<i>.</i>
          </h2>
          <p>{midnightQuestion}</p>
        </div>
        <span className="nightAction">
          Ask this <ArrowRight size={18} />
        </span>
      </Link>
      <section id="labs" className="frontSection">
        <div className="between">
          <h2 className="mono">
            <Asterisk />
            Pre-made previews
          </h2>
          <Link className="row" href="/lab">
            Create your own lab <ArrowRight size={16} />
          </Link>
        </div>
        <LabShelf />
      </section>
      <Campaign />
      <section id="faq" className="frontSection faq">
        <h2>
          FAQ<i>.</i>
        </h2>
        <div>
          {questions.map(([q, a]) => (
            <details key={q}>
              <summary>
                {q}
                <Plus size={20} />
              </summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
      </section>
    </>
  )
}
