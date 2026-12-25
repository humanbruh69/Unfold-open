import * as React from 'react'
const ink = 'currentColor',
  paper = 'var(--paper)',
  accent = 'var(--accent)'
const repeat = (n: number, draw: (k: number) => React.ReactNode) =>
  Array.from({ length: n }, (_, i) => <React.Fragment key={i}>{draw(i)}</React.Fragment>)
function plate(s: string) {
  if (/neuro|brain|nerv/.test(s))
    return (
      <g transform="translate(50 46)">
        {repeat(9, (i) => (
          <g transform={`rotate(${40 * i})`}>
            {repeat(4, (j) => (
              <path
                transform={`rotate(${j * 6 - 9})`}
                d="M0 0q-7-12 0-18t0-23m0 18-6-9-3-1m11 1 5-7m-9 9-1-9"
              />
            ))}
            <circle cx="0" cy="-41" r="1.7" fill={ink} />
          </g>
        ))}
        <circle r="12" fill={ink} />
        <circle r="6" fill={paper} />
        <circle r="4" fill={accent} stroke="none" />
      </g>
    )
  if (/mathem|geometry|algebra/.test(s))
    return (
      <g>
        {repeat(21, (i) => (
          <path
            d="M50 5 95 82H5Z"
            transform={`rotate(${i * 2.8} 50 52) translate(50,52) scale(${1 - i * 0.04}) translate(-50,-52)`}
          />
        ))}
        <circle cx="50" cy="52" r="5" fill={accent} />
      </g>
    )
  if (/psycholog|perception/.test(s))
    return (
      <g>
        {repeat(10, (i) => (
          <path d={`M4 48 Q50 ${-12 + i * 6} 96 48 Q50 ${108 - i * 6} 4 48Z`} />
        ))}
        <circle cx="50" cy="48" r="24" fill={paper} />
        {repeat(60, (i) => (
          <path d="M50 26v11" transform={`rotate(${i * 6} 50 48)`} />
        ))}
        <circle cx="50" cy="48" r="12" fill={ink} />
        <circle cx="55" cy="43" r="4" fill={accent} />
      </g>
    )
  if (/cinema|film/.test(s))
    return (
      <g transform="rotate(-14 50 48)">
        {repeat(3, (i) => (
          <g transform={`translate(${i * 5},${-i * 6})`}>
            <rect x="6" y="28" width="76" height="57" fill={paper} />
            {repeat(12, (k) => (
              <path d={`M${9 + k * 6} 33h4m-4 47h4`} strokeWidth="3" />
            ))}
          </g>
        ))}
        <rect x="22" y="25" width="64" height="39" fill={ink} />
        {repeat(24, (i) => (
          <path d={`M${22 + i * 2.75} 26v37`} stroke={paper} strokeWidth=".55" />
        ))}
        <path d="M47 32 68 44 47 57Z" fill={accent} />
      </g>
    )
  if (/philos|ethic|logic/.test(s))
    return (
      <g>
        {repeat(19, (i) => (
          <path
            d={`M${32 - i * 0.9} 85Q${62 - i} 71 ${33 - i} 47C${-12 + i * 0.7} -7 ${102 - i * 1.4} -9 ${81 - i * 1.4} 36L${89 - i} 48H${81 - i}L${78 - i} 62H${62 - i}V85Z`}
          />
        ))}
        <circle cx="50" cy="32" r="9" fill={accent} />
      </g>
    )
  if (/biology|genetic/.test(s))
    return (
      <g transform="rotate(30 50 47)">
        {repeat(42, (i) => {
          const dx = (21 * Math.sin(i * 0.15)).toFixed(1)
          return <path d={`M${50 - Number(dx)} ${6 + i * 2}h${2 * Number(dx)}`} strokeWidth="1.3" />
        })}
        <path d="M50 6 C122 47 -22 47 50 88 M50 6 C-22 47 122 47 50 88" strokeWidth="2" />
        <circle cx="50" cy="47" r="4" fill={accent} />
      </g>
    )
  if (/astronom|space|planet/.test(s))
    return (
      <g transform="rotate(-22 50 48)">
        <circle cx="50" cy="48" r="31" />
        {repeat(15, (i) => (
          <ellipse cx="50" cy="48" rx="31" ry={i * 2} />
        ))}
        <ellipse cx="50" cy="48" rx="49" ry="9" stroke={accent} strokeWidth="3" />
        <circle cx="90" cy="17" r="4" fill={ink} />
      </g>
    )
  if (/histor|archaeo/.test(s))
    return (
      <g>
        <path d="M10 16H90V28H10ZM20 30H80L74 37H26ZM17 78H83V86H17ZM24 77V72H76V77" />
        {repeat(15, (i) => (
          <path d={`M${28 + i * 3} 37v35m-2-53v6`} />
        ))}
        <path stroke={accent} strokeWidth="3" d="M10 12H90" />
      </g>
    )
  if (/engineer|mechanic/.test(s))
    return (
      <g transform="translate(50 46)">
        {repeat(24, (i) => (
          <path transform={`rotate(${15 * i})`} d="M-4-33V-42H4V-33L0-16Z" />
        ))}
        <circle r="34" />
        <circle r="16" strokeWidth="3" />
        <circle r="8" fill={accent} />
      </g>
    )
  if (/computer|software|code/.test(s))
    return (
      <g>
        {repeat(9, (i) => (
          <path d={`M10 ${22 + i * 6}l40-16 40 16-40 16Z`} fill={paper} />
        ))}
        <path d="M10 70l40 16 40-16" strokeWidth="3" stroke={accent} />
      </g>
    )
  if (/lingu|language/.test(s))
    return (
      <g>
        {repeat(40, (i) => {
          const h = Math.round(32 * Math.cos(i * 0.45) * Math.sin(i * 0.13))
          return (
            <path
              d={`M${10 + i * 2} ${48 - h}v${h * 2}`}
              stroke={i > 20 && i < 30 ? accent : ink}
              strokeWidth="1.6"
            />
          )
        })}
      </g>
    )
  if (/art|design/.test(s))
    return (
      <g>
        {repeat(30, (i) => (
          <rect x="19" y="16" width="62" height="62" transform={`rotate(${i * 3} 50 47)`} />
        ))}
        <circle cx="50" cy="47" r="16" fill={accent} />
      </g>
    )
  if (/physics|gravity|vacuum/.test(s))
    return (
      <g>
        {repeat(14, (i) => (
          <ellipse cx="50" cy="47" rx="44" ry="14" transform={`rotate(${i * 13} 50 47)`} />
        ))}
        <circle cx="50" cy="47" r="9" fill={accent} />
        <circle cx="91" cy="42" r="4" fill={ink} />
      </g>
    )
  return (
    <g>
      {repeat(23, (i) => (
        <ellipse cx="50" cy="47" rx={i * 1.75} ry="38" transform={`rotate(${i * 5} 50 47)`} />
      ))}
      <circle cx="50" cy="47" r="4" fill={accent} />
    </g>
  )
}
export function Engraving({ subject }: { subject: string }) {
  return (
    <svg
      className="engraving"
      viewBox="0 0 100 94"
      fill="none"
      stroke="currentColor"
      strokeWidth=".9"
      aria-hidden="true"
    >
      {plate(subject.toLowerCase())}
    </svg>
  )
}
