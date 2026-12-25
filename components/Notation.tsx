import katex from 'katex'
import 'katex/dist/katex.min.css'
import Markdown from 'react-markdown'

export function Formula({ latex, display = false }: { latex: string; display?: boolean }) {
  const html = katex.renderToString(latex, {
    displayMode: display,
    throwOnError: false,
    trust: false,
    maxSize: 10,
    maxExpand: 500,
    strict: 'ignore',
  })
  return (
    <span
      className={display ? 'mathDisplay' : 'mathInline'}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  )
}

// Preserve Markdown code spans and currency. Protect TeX punctuation from Markdown parsing.
const tokens =
  /(`+)[^\n]*?\1|\$\$([^$]+)\$\$|\\\[([^\n]+?)\\\]|\\\(([^\n]+?)\\\)|(?<![\\\d])\$(?!\s)([^$\n]+?)(?<!\s)\$(?!\d)/g
export function Notation({ text, markdown = false }: { text: string; markdown?: boolean }) {
  const pieces = []
  const formulas: React.ReactElement[] = []
  let start = 0
  for (const m of text.matchAll(tokens)) {
    if (m[1]) continue
    pieces.push(text.slice(start, m.index))
    const formula = (
      <Formula key={m.index} latex={m[2] || m[3] || m[4] || m[5]} display={!!(m[2] || m[3])} />
    )
    pieces.push(markdown ? '`∎' + formulas.length + '`' : formula)
    formulas.push(formula)
    start = m.index + m[0].length
  }
  pieces.push(text.slice(start))
  if (!markdown) return <>{pieces}</>
  return (
    <Markdown
      skipHtml
      allowedElements={[
        'p',
        'em',
        'strong',
        'ul',
        'ol',
        'li',
        'code',
        'pre',
        'blockquote',
        'br',
        'h2',
        'h3',
      ]}
      unwrapDisallowed
      components={{
        code: ({ children }) => {
          const match = /^∎(\d+)$/.exec(String(children))
          return (match && formulas[+match[1]]) || <code>{children}</code>
        },
      }}
    >
      {pieces.join('')}
    </Markdown>
  )
}
