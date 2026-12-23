# Spec: upwork-job-ledger

## Outcomes

See [proposal.md](../../proposal.md#outcomes). In short: Katy can see whether this makes money,
how much of her time it takes, and when to stop.

**Written on an open pick:** the stop line and hourly value are D4 A: 60 Connects or 30 days,
whichever comes first, at $30 an hour. If Katy picks differently, only the numbers change.

## ADDED Requirements

### Requirement: Katy can see the real profit on each job and overall

The ledger counts money and Katy's minutes, so a job that eats her time shows up as a loss.

**Fails until:** the proposal's worked example, entered as made-up data, gives $58.50 at 2 hours
and -$1.50 at 4 hours.

Profit SHALL be the price minus Upwork's fee, Connects at $0.15 each, and Katy's minutes at her
hourly value.

#### Scenario: Katy sees profit on a finished job

- **WHEN** a job is paid
- **THEN** she sees its price, fee, Connects, minutes and profit, plus a running total that
  includes the Connects and minutes spent on proposals that lost

#### Scenario: Katy's time is counted

- **WHEN** Katy finishes a review or a file check
- **THEN** her minutes are recorded from what she says, and a missing time shows as missing, never
  as zero

#### Scenario: The ledger holds no client content

- **WHEN** a job is recorded
- **THEN** the entry has a plain code such as "Job 3", dates, numbers and Katy's decisions, with no
  client name, job text, message or link, and it is stored outside the public repo

### Requirement: The experiment stops when it should

Katy gets a clear end point and an answer, instead of a test that drifts.

**Fails until:** made-up data that crosses each limit pauses new bids and produces the summary.

New proposals SHALL pause as soon as the Connects limit or the day limit is reached.

#### Scenario: The stop line is reached

- **WHEN** 60 Connects are spent or 30 days have passed since the first proposal was sent
- **THEN** no new jobs are drafted, open client work continues, and Katy gets one summary:
  proposals sent, replies, wins, minutes and total profit

#### Scenario: Too few tries to judge

- **WHEN** the summary covers only a handful of proposals
- **THEN** it says what was learned about the process, and doesn't present a win rate as proof

#### Scenario: Upwork asks for ID or warns the account

- **WHEN** Upwork requests ID verification or raises a policy warning
- **THEN** new proposals pause, and Katy is told what Upwork asked for and by when
