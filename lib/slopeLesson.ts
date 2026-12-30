import { generated, type Study } from './schemas'

export function makeSlopeLesson(id: string, now: number): Study {
  return generated.parse({
    id,
    version: 1,
    title: 'How steep is a climb?',
    topic: 'Slope as a signed rate of change',
    subject: 'Mathematics',
    difficulty: 'Beginner',
    description:
      'Compare two paths, change a slope and use the same idea to predict how much water is left in a tank.',
    generationMeta: {
      modelId: 'unfold-starter',
      requestedThinkingMode: 'None',
      resolvedThinkingLevel: 'None',
      learningMode: 'First Principles',
      createdAt: now,
      latencyMs: 0,
    },
    concepts: [
      {
        name: 'Slope',
        definition:
          'The change in height divided by the horizontal change. Its sign gives direction and its magnitude gives steepness.',
      },
      {
        name: 'Rate of change',
        definition: 'How much one quantity changes per unit change in another.',
      },
    ],
    objectives: [
      'Predict how changing the horizontal distance affects steepness.',
      'Explain what the sign and size of a slope tell you.',
      'Use a constant rate of change to make a prediction.',
    ],
    prerequisites: [],
    relatedConcepts: ['Linear functions', 'Speed', 'Gradient'],
    references: [],
    sections: [
      { title: 'Pick a path', start: 0 },
      { title: 'Change the slope', start: 1 },
      { title: 'Read the sign', start: 2 },
      { title: 'Try it with water', start: 3 },
      { title: 'Teach it back', start: 4 },
    ],
    blocks: [
      {
        type: 'multiple_choice',
        text: 'Two straight paths climb the same 2 m hill. One covers 4 m horizontally, the other 8 m. Which path is steeper?',
        options: ['The 8 m path', 'The 4 m path', 'Both are equally steep'],
        correctIndex: 1,
        hints: [
          'Picture stretching a ramp out while keeping its top at the same height.',
          'After moving 4 m across, how far up the hill are you on each path?',
        ],
        answer:
          'The 4 m path has already climbed 2 m when the longer path has climbed just 1 m. It gains twice as much height per metre across, so it’s twice as steep.',
      },
      {
        type: 'experiment',
        text: 'Keep the height change at **+2 m**. Stretch the path to **8 m** across. What happens to the slope? Now lower the flag below the starting point. Which part of the number changes as you cross zero?',
      },
      {
        type: 'explanation',
        text: '**Slope = change in height ÷ horizontal distance.** Measure straight across, as if looking down at the path on a map.\n\nSay you start at 14 m above sea level. After moving 4 m across, you finish at 12 m.\n\n**Find the change.** Finish minus start gives 12 − 14 = −2 m.\n\n**Find the change per metre.** Divide −2 m by 4 m to get −0.5 m/m. You lose half a metre of height for every metre across.\n\nA climb of +0.5 and a descent of −0.5 are equally steep. The sign tells you which way you’re going. The distance from zero tells you how steep the path is.',
      },
      {
        type: 'short_answer',
        text: 'Water drains from a tank at a steady rate. It holds 18 L at the start and 6 L after 4 minutes. What is the signed rate of change in litres per minute? If it keeps draining at this rate, how much will be left at minute 5?',
        hints: [
          'Imagine a graph with minutes across and litres up. What takes the place of height change?',
          'Subtract the starting volume from the ending volume. Divide the result by the elapsed time.',
        ],
        answer:
          'The volume changes by 6 − 18 = −12 L. Spread over 4 minutes, that’s −12 ÷ 4 = −3 L/min. The minus sign means the tank loses 3 L each minute. One minute later it holds 6 − 3 = 3 L.',
        rubric: [
          'Find the total change of −12 L.',
          'Divide by 4 minutes to get −3 L/min.',
          'Apply one more minute of draining to the remaining 6 L to get 3 L.',
        ],
      },
      {
        type: 'teach_back',
        text: 'A friend says, “A slope of −0.8 is smaller than +0.2, so that downhill path must be gentler.” Both slopes are in metres per metre. How would you explain the mistake using one metre of horizontal travel?',
        hints: [
          'How much height would you lose on one path and gain on the other?',
          'Which value is farther from zero?',
        ],
        answer:
          'For every metre across, one path drops 80 cm and the other climbs 20 cm. The minus sign tells us we’re going downhill. Steepness depends on how much height changes either way, so the downhill path is four times as steep.',
        rubric: [
          'Use the sign to explain the direction of travel.',
          'Compare a drop of 0.8 m with a rise of 0.2 m for the same horizontal metre.',
          'Explain why the downhill path is steeper using the sizes of the changes.',
        ],
      },
    ],
    position: 0,
    viewed: now,
    notes: '',
    bookmarks: [],
    highlights: [],
    collection: '',
    saved: [],
    extras: [],
    results: {},
    completed: false,
  })
}
