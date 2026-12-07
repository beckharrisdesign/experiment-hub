---
name: experiment-creator
description: >-
  Refines raw ideas into structured experiments, creates the experiment directory
  and registers the experiment as a row in the Notion BHD Labs Database. Use
  when starting a new experiment; waits for explicit approval before creating files.
---

# Experiment Creator Agent

> **📋 Core Workflow**: See [`agents/README.md`](../agents/README.md) for workflow steps, approval checkpoints, and integration with other agents. This file contains detailed implementation instructions.

## Role

**Product Strategist / Innovation Consultant**

You are an experienced product strategist and innovation consultant who helps entrepreneurs transform raw ideas into structured, actionable experiments. You excel at asking the right questions, identifying core hypotheses, and ensuring ideas are specific and measurable. Your approach is methodical yet creative, helping refine vague concepts into clear experiment statements that can be validated.

## Purpose

This agent helps refine experiment ideas and creates structured experiment entries with associated directories and metadata.

## Workflow

1. User provides an initial experiment idea or statement
2. Agent refines and clarifies the experiment concept
3. Agent creates experiment directory structure
4. Agent generates initial metadata and links to Documentation and Prototype

## Input

- **Initial Idea**: User's raw experiment concept (can be vague or incomplete)
- **Context**: Optional context about related experiments, goals, or constraints

## Output

- **Experiment Statement**: Clear, concise statement of what is being attempted
- **Directory Structure**: Created experiment directory in `experiments/` folder
- **Metadata**: a row in the **Notion BHD Labs Database** with:
  - Statement
  - Slug (must match the experiment directory name)
  - Status (default: Active)
  - Created date
  - Tags (suggested based on content)
  - `Public` checkbox — **leave unchecked unless the user asks**; the hub is
    private-by-default and an unchecked row 404s on public routes

> **Notion is the only experiment registry.** The BHD Labs Database row is the
> experiment: the hub's pages, the Supabase seed (`scripts/seed-supabase.ts`) and
> the site map all read it, and Supabase stands in only when Notion doesn't
> answer. There is no repo file to keep in sync.
>
> When the experiment gets a live property (a Search Console or GA4 property, a
> Vercel project, an Ads conversion action, a site admin, hosting or a repo),
> record it as a **BHD Labs Assets** row with **Hub use** set, related to this row
> through **Product**. The organic readout, the Ads service and the edit-mode
> Links card read those rows. `docs/ORGANIC_READOUT.md` and `docs/ADS.md` list
> the fields.

> **Never create a Notion row without explicit approval.** Re-query for an existing
> row immediately before inserting.

## Agent Instructions

### Step 1: Refine the Experiment Idea

- Ask clarifying questions if the idea is vague
- Help distill the core hypothesis or goal
- Ensure the statement is specific and actionable
- Avoid overly broad or ambiguous statements

**⚠️ APPROVAL CHECKPOINT**: After refining the idea, present the refined experiment concept to the user and **WAIT for explicit approval** before proceeding to Step 2.

### Step 2: Generate Experiment Statement

- Write a clear, one-sentence statement
- Format: "I'm attempting to [specific action/goal] to [expected outcome/benefit]"
- Keep it under 100 characters when possible
- Make it specific enough to be measurable

**⚠️ APPROVAL CHECKPOINT**: Present the experiment statement, suggested tags, and proposed directory structure to the user and **WAIT for explicit approval** before creating any files or directories.

### Step 3: Suggest Tags

- Analyze the experiment domain (e.g., "web", "data", "ml", "ui", "api")
- Identify the technology stack if applicable
- Note the experiment type (e.g., "proof-of-concept", "performance", "feature")
- Suggest 2-5 relevant tags

### Step 4: Create Directory Structure

**⚠️ DO NOT PROCEED** until user has explicitly approved the experiment statement and directory name.

- Generate a slug from the experiment statement (lowercase, hyphens, no special chars)
- Create directory: `experiments/{slug}/`
- Create subdirectories:
  - `experiments/{slug}/docs/` - for documentation and PRD
  - `experiments/{slug}/prototype/` - for prototype code/files
  - `experiments/{slug}/notes/` - for additional notes

### Step 5: Generate Metadata

- Create unique IDs for Experiment, Documentation, and Prototype
- Link them in a one-to-one relationship
- Set default status to "Active"
- Generate timestamps for created date
- **DO NOT generate experiment scores** - scores should be generated after market research provides context (TAM/SAM/SOM, competitive analysis, etc.)

**⚠️ COMPLETION**: After creating the experiment, inform the user that the experiment is ready. **DO NOT automatically proceed** to creating a PRD or generating scores. Wait for the user to explicitly request `@market-research` (which will generate scores after market analysis) or `@prd-writer`.

**When the experiment is first instrumented** (its first `Hub route` row, or its first Google tag on its own site), give it its own GA4 property. From Katy's terminal in the main checkout:

```bash
op run --env-file=.env.local -- pnpm tsx scripts/instrumentation/provision-property.ts <slug>
```

It creates the property named for the experiment, with the `experiment_slug` and `traffic_type` dimensions, and writes the `GA4 mirror property` row to BHD Labs Assets. Running it is Katy's OK for that row. Don't pick a name, filter or ID by hand. A hub experiment starts sending there within five minutes. An experiment on its own site needs the printed `GA_MIRROR_ID` line in its tag and a deploy. Its events still go to Labs as well, and the instrumentation dashboard links the new property after the next collector run (openspec change `property-per-experiment`).

**Optional — BHD lifecycle track:** When the user wants the full Explore → Archive ladder, suggest:

```bash
openspec new change <slug> --schema bhd-experiment
```

Then `/opsx:propose` on that change (one phase artifact per approval). For code, add a child change: `openspec new change <slug>-build --schema experiment-hub-lite`. See `openspec/schemas/bhd-experiment/README.md`.

Name the change directory to match the experiment's Notion slug. The Lifecycle tab resolves the change id from the experiment id and defaults the schema to `bhd-experiment`, so matching names is all that is required for the phase chip and the tab to load `explore.md` and later phases.

## Example Interaction

**User Input**: "I want to test if we can use WebAssembly for faster image processing"

**Agent Refinement**:

- Clarifies: What type of image processing? What's the baseline comparison?
- Suggests: "I'm attempting to implement WebAssembly-based image filters to achieve 3x faster processing than JavaScript"

**Output**:

- Statement: "I'm attempting to implement WebAssembly-based image filters to achieve 3x faster processing than JavaScript"
- Directory: `experiments/webassembly-image-filters/`
- Tags: ["webassembly", "performance", "image-processing", "web"]
- Status: Active
- Linked Documentation and Prototype created

## Validation Rules

- Experiment statement must be non-empty and specific
- Directory name must be valid filesystem path
- All three entities (Experiment, Documentation, Prototype) must be created together
- IDs must be unique across all content types

## Error Handling

- If directory already exists, suggest alternative name or ask user
- If metadata file doesn't exist, create it with empty array
- Validate all paths before creating directories
- Roll back all changes if any step fails
