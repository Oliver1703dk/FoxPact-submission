# FoxPact supplementary package

We explored how students can keep shared movement agreements clear and voluntary when plans change. This supplement to our report includes interviews, ideation records, pitch feedback, prototypes, walkthrough results and reflections.

## Contents

```text
FoxPact-submission/
├── README.md
├── 01-research/
│   ├── critical-items.md
│   ├── interview-a.md
│   ├── interview-b.md
│   ├── interview-c.md
│   └── interview-synthesis.md
├── 02-ideation/
│   ├── brainstorming.md
│   ├── brainwriting.md
│   ├── candidate-selection.md
│   ├── concept-sketches.html
│   ├── finalists-and-sketches.md
│   └── pitch-and-feedback.md
├── 03-prototypes/
│   ├── 05-agreement-prototype.html
│   ├── 06-agreement-engine.js
│   ├── 07-agreement-checks.cjs
│   ├── dark-horse-cards.md
│   ├── experience-cards.md
│   ├── function-prototype.md
│   └── testing-sheets.md
├── 04-test/
│   ├── dark-horse-test.md
│   ├── experience-test.md
│   ├── feedback-grid.md
│   ├── function-test.md
│   ├── sus-results.md
│   └── walkthrough-procedure.md
└── 05-reflection/
    ├── lean-canvas.md
    ├── lessons-learned.md
    ├── next-testing-sheet.md
    └── reflection-grid.md
```

## Running the functional prototype

Open `03-prototypes/05-agreement-prototype.html` in a browser. Keep `06-agreement-engine.js` in the same folder. Reloading the page resets the example.

To run the 20 automated checks, install Node.js and run this from the package root.

```sh
node 03-prototypes/07-agreement-checks.cjs
```

## Anonymisation

We use A–C for interviewees, P1–P6 for participants and Peer 1–4 for pitch peers.
