/*
 * Diagram definitions for ::diagram (see diagram.js). One entry per
 * diagram, keyed by the id written after the marker in Notion:
 *
 *   ::diagram mvds-design-loop
 *
 * The copy lives here, not in Notion: a diagram's structure (which stop sits
 * on which axis position, where an arc starts and ends) is too fiddly to
 * keep straight in nested Notion bullets, and here it is reviewed in a PR
 * like the code that draws it.
 *
 * Kinds so far:
 *   lanes  one row per lane, each a line through the same axis positions.
 *          Stops can be `round` (the mint dot: the one thing the figure is
 *          about), carry label lines and a note, and a lane can carry arcs
 *          (a dashed loop from one axis position back to another).
 */

/** @typedef {{ round?: boolean, lines?: string[], note?: string }} Stop */
/** @typedef {{ from: string, to: string, label: string }} Arc */
/** @typedef {{ title: string, subtitle?: string, stops: Record<string, Stop>, arcs?: Arc[] }} Lane */
/** @typedef {{ kind: 'lanes', title: string, meta?: string, axis: string[], lanes: Lane[] }} LanesDiagram */

/** @type {Record<string, LanesDiagram>} */
export const DIAGRAMS = {
  // /bhd-labs-mvds-case-study, "MVDS in use: the design loop"
  'mvds-design-loop': {
    kind: 'lanes',
    title: 'Where the first Figma round happens',
    meta: 'experiment-hub-lite schema · PR #489 · 2026-09-17',
    axis: ['proposal.md', 'specs/', 'design.md', 'tasks.md'],
    lanes: [
      {
        title: 'Before',
        subtitle: 'first round arrives two artifacts late',
        stops: {
          'proposal.md': { lines: ['Scope written before anyone has seen the thing'] },
          'design.md': { round: true, lines: ['01 As-is', '02 Proposed — first round lands HERE'] },
        },
        arcs: [{ from: 'design.md', to: 'proposal.md', label: 're-author the proposal ×4' }],
      },
      {
        title: 'After',
        subtitle: 'the round makes the scope arguable',
        stops: {
          'proposal.md': {
            round: true,
            lines: ['+ 01 As-is', '+ 02 Proposed', 'Rough round lands HERE'],
            note: "Create the change's Figma file, put a rough round on 02 Proposed, link file + page from the proposal. Rough is the point.",
          },
          'design.md': {
            lines: ['03+ continues the numbering'],
            note: 'Gate unchanged: as-is + proposed pair, breakpoints, Visual design table. Still not skippable — it continues, not starts.',
          },
        },
      },
    ],
  },
};
