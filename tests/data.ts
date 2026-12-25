export const quiz = {
  type: 'multiple_choice',
  text: 'Choose the even number.',
  options: ['Three', 'Four'],
  correctIndex: 1,
  answer: 'Four is divisible by two.',
  hints: ['Check divisibility.'],
}
export const sample = {
  title: 'Numbers in pairs',
  subject: 'Mathematics',
  description: 'Parity in numbers.',
  durationMinutes: 5,
  difficulty: 'Beginner',
  objectives: ['Recognize even numbers'],
  concepts: [{ name: 'Parity', definition: 'Even or odd.' }],
  prerequisites: [],
  sections: [{ title: 'Pairs', start: 0 }],
  blocks: [quiz, { type: 'flashcard', text: 'Is four even?', answer: 'Yes.' }],
  relatedConcepts: ['Integers'],
  references: [],
}
const baseline = { family: 'Linear', a: 1, b: 0, c: 0 }
export const experiment = {
  type: 'curve',
  baseline,
  trial: { ...baseline, a: 2 },
  x: 2,
  text: 'What happens when we double the slope?',
  explanation: 'The output doubles at this input.',
}
export const steps = {
  type: 'breakdown',
  text: 'Follow the change.',
  steps: [
    { title: 'Observe', detail: 'Find the starting slope.' },
    { title: 'Modify', detail: 'Increase the slope.' },
    { title: 'Check', detail: 'Check the output.' },
  ],
}
export const visualLesson = {
  ...sample,
  title: 'Slopes and lines',
  concepts: [{ name: 'Slope', definition: 'Rate of change' }],
  blocks: [
    experiment,
    {
      type: 'diagram',
      text: 'Trace the relationships.',
      nodes: ['Input', 'Slope', 'Output'],
      edges: [
        { from: 0, to: 1, label: 'given' },
        { from: 1, to: 2, label: 'determines' },
      ],
    },
    steps,
  ],
}

export const generatedLab = {
  title: 'Spring oscillator',
  description: 'A frictionless horizontal spring with a fixed mass.',
  dimension: '2D',
  duration: 8,
  challenge: 'How does doubling the stiffness affect the period?',
  controls: [{ id: 'k', label: 'Stiffness', unit: 'N/m', min: 1, max: 16, value: 4, step: 1 }],
  variables: [{ id: 'pos', formula: '4*cos(t*sqrt(k))' }],
  layers: [
    { kind: 'line', x: -8, y: 0, x2: 8, y2: 0, color: 'muted' },
    { kind: 'curve', x: '-8+u*(pos+8)', y: '0.55*sin(u*16*pi)', color: 'ink' },
    { kind: 'point', x: 'pos', y: 0, size: 0.65, color: 'accent' },
    { kind: 'label', x: 'pos', y: 1.5, text: 'Mass' },
  ],
  readings: [{ label: 'Period', unit: 's', formula: '2*pi/sqrt(k)' }],
}
export const revisedLab = {
  ...generatedLab,
  dimension: '3D',
  title: 'Helical spring',
  layers: generatedLab.layers.map((l) => ({
    ...l,
    z: l.kind === 'curve' ? '0.55*cos(u*16*pi)' : 0,
  })),
}

export const measured = {
  type: 'question',
  text: 'In △ABC, find x using $a^2+b^2=c^2$.',
  answer: '5 cm',
  figure: {
    alt: 'Right triangle ABC with legs of 4 cm and 3 cm and hypotenuse x.',
    points: [
      [0, 0, 'A'],
      [4, 0, 'B'],
      [0, 3, 'C'],
    ],
    lines: [
      [0, 1, '4 cm', 'solid'],
      [0, 2, '3 cm', 'solid'],
      [1, 2, 'x', 'solid'],
    ],
    angles: [
      [1, 0, 2, ''],
      [0, 1, 2, 'θ'],
    ],
  },
}
export const readings = {
  type: 'explanation',
  text: 'Compare **measurements** using $v=\\frac{Δx}{Δt}$.',
  table: {
    headers: ['Time (s)', 'Position (m)', 'Speed (m/s)', 'Acceleration (m/s²)'],
    rows: [
      ['0', '0', '0', '9.81'],
      ['1', '4.905', '9.81', '9.81'],
    ],
  },
}
