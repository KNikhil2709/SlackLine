# Fog Mode: missed-connection alerts for Indian Railways

In winter fog, trains into Delhi and across North India run hours late. A
passenger changing trains often learns too late that the connection is gone.
**Fog Mode** watches both trains of a two-train journey and alerts you
**before** the transfer: whether you will make it, and which later train to
take if you won't.

Built for the WeMakeDevs × AWS Winter Hackathon, serverless on AWS.

## Architecture

```mermaid
flowchart TB
    user(["Traveller enters 2 trains"])
    api["API Gateway → Lambda: createTrip"]
    trip[("DynamoDB: trip saved")]
    user --> api --> trip

    subgraph P1["Person 1 · Train data"]
        sched["EventBridge Scheduler<br/>every 30 → 10 → 2 min"]
        poll["Lambda: pollTrain"]
        rail[["RailRadar · live Indian trains"]]
        sched --> poll
        poll <-->|"ETA · delay · platform"| rail
        poll -.->|"books next poll"| sched
        ops["Secrets · SQS dead-letter · CloudWatch"]
        poll -.- ops
    end
    trip --> sched

    status[("DynamoDB: STATUS")]
    poll --> status

    subgraph P2["Person 2 · Risk engine"]
        risk["Lambda: assessRisk<br/>OK · AT_RISK · MISSED"]
    end
    status --> risk

    subgraph P3["Person 3 · Alerts"]
        notify["Lambda: notify → SNS email"]
    end
    risk -->|"ALERT"| notify
    notify -.->|"take 12230 at 18:45"| user

    style P1 fill:#fff4e5,stroke:#e8890c
    style P2 fill:#e8f1ff,stroke:#2f6fdb
    style P3 fill:#eaf7ee,stroke:#2e9d4f
```

Dashed lines: next-poll booking, monitoring, and the email step (planned).

### One trip, end to end

```mermaid
sequenceDiagram
    autonumber
    actor U as Traveller
    participant D as API + DynamoDB
    participant T as Train data
    participant R as RailRadar
    participant K as Risk engine
    U->>D: Create trip (2 trains, date)
    D-->>T: New trip: book first poll
    loop Until transfer done or missed
        T->>R: Where are both trains?
        R-->>T: ETA, delay, platform (IST)
        T->>D: Save STATUS, book next poll
        D-->>K: New STATUS
        K->>D: Save RISK (+ ALERT if at risk)
    end
    D-->>U: Alert: "Tight transfer, take 12230 at 18:45"
```

### Data model

Everything for one trip shares `pk = TRIP#<tripId>` in one DynamoDB table and
expires a week after travel (TTL).

| Sort key | Written by | Contents |
| --- | --- | --- |
| `META` | createTrip | Trip legs, date, contact |
| `POLL` | pollTrain | Poll count, failures, cached train start dates and later trains, stop reason |
| `STATUS` | pollTrain | One [`ConnectionStatus`](shared/types.ts) per poll |
| `RISK` | assessRisk | Latest risk level, reason, warning history |
| `ALERT#<eventId>` | assessRisk | One row per alert, for notify to deliver |

### Team ownership

| | Person 1: train data | Person 2: risk engine | Person 3: user and alerts |
| --- | --- | --- | --- |
| Code | `services/train/`, `infra/trainData.ts` | `services/risk/` | `services/api/`, frontend, notify |
| AWS | EventBridge Scheduler, Lambda, SQS, Secrets Manager, CloudWatch | Lambda, DynamoDB Streams | API Gateway, Lambda, SNS |

## Prerequisites

- Node.js 22 and npm
- Git
- For deploying only: [AWS CLI v2](https://docs.aws.amazon.com/cli/latest/userguide/getting-started-install.html)
  and an AWS access key. The AWS CDK comes with `npm install` and runs through `npx cdk`.

## Get the code

```bash
git clone https://github.com/KNikhil2709/SlackLine.git
cd SlackLine
npm install
```

## Project structure

```
shared/types.ts          Types shared by everyone (Trip, ConnectionStatus, RiskEvent)
services/api/            Person 3: createTrip, view and cancel trip
services/train/          Person 1: train data, polling, RailRadar, replay
services/risk/           Person 2: risk engine
infra/app.ts             CDK app: table, API, all Lambdas
infra/trainData.ts       CDK resources for train data
test/                    Tests, demos and recorded RailRadar responses (fixtures/)
scripts/                 Live RailRadar tools (record, check, dry run)
.github/workflows/ci.yml CI: typecheck, test, synth on every push and PR
```

## Commands

| Command | What it does | Needs |
| --- | --- | --- |
| `npm test` | All tests | nothing |
| `npm run typecheck` | TypeScript check | nothing |
| `npm run demo:feed` | Replayed fog evening: train data into the risk engine | nothing |
| `npm run demo:risk` | Risk engine on its own | nothing |
| `npx cdk synth` | Builds the AWS template without deploying | nothing |
| `npm run feed:check -- <train> <station> [date]` | Live status of one train at one station | RailRadar key |
| `npm run feed:dry-run -- <in> <station> <out> <to> [date]` | One real poll through the risk engine | RailRadar key |
| `npm run feed:record -- <train> [date]` | Saves a raw response to `test/fixtures/` | RailRadar key |
| `npm run feed:record -- between <from> <to>` | Saves trains between two stations | RailRadar key |
| `npm run deploy` / `npx cdk deploy` | Deploys to AWS | AWS key |

## Run it locally (no AWS, no keys)

```bash
npm test             # all tests, offline
npm run typecheck
npm run demo:feed    # replayed fog evening at New Delhi -> train data -> risk engine
npm run demo:risk    # the risk engine on its own
npx cdk synth        # checks the AWS setup builds, deploys nothing
```

`demo:feed` shows 12951 running late into New Delhi: an AT_RISK alert at
18:05 suggesting 12230, a feed timeout handled at 18:08, and MISSED at 18:34.

## Keys and accounts

Nothing secret is in this repo. Each person keeps their own keys on their own
machine.

| What | Needed for | How to get it | Where it goes |
| --- | --- | --- | --- |
| RailRadar API key | Live Indian data (optional) | Free at [railradar.in](https://railradar.in/docs), 500 requests a month | Your PC: `setx RAILRADAR_KEY "..."` (Windows) or `export RAILRADAR_KEY=...`. On AWS: Secrets Manager (below) |
| AWS access key | Deploying | IAM user in the team's AWS account, ask whoever owns it | `aws configure --profile team` |

**AWS region:** the team account only allows **ap-southeast-2 (Sydney)**.
Other regions fail with `explicit deny in a service control policy`. Train
times are handled in IST, so the region does not affect Indian data.

## Live Indian data (optional)

With `RAILRADAR_KEY` set:

```bash
npm run feed:check -- 12951 NDLS 2026-12-20                 # one train at one station
npm run feed:dry-run -- 12951 NDLS 12004 LKO 2026-12-20     # one full poll -> STATUS -> risk engine
npm run feed:record -- 12951 2026-12-20                     # save a raw response to test/fixtures
npm run feed:record -- between NDLS LKO
```

These use real API requests (dry-run about 4–8).

## Deploy

```bash
aws configure set region ap-southeast-2 --profile team
npx cdk bootstrap --profile team                   # once per account and region
npx cdk deploy --profile team                      # team stack: MissedConnection
npx cdk deploy -c stage=yourname --profile team    # your own test copy, cannot touch the team's
```

It prints `ApiUrl`. Defaults to **replay data**, so no RailRadar key is needed.
For live data:

```bash
npx cdk deploy -c feed=railradar --profile team
aws secretsmanager put-secret-value --secret-id MissedConnection-FeedKey \
  --secret-string "$RAILRADAR_KEY"--profile team
```

(With `-c stage=yourname`, the secret is `MissedConnection-yourname-FeedKey`.)

Remove everything after testing: `npx cdk destroy [-c stage=yourname] --profile team`.

### Try a deployed stack

In replay mode the fog story starts at the first poll, so create the trip with
**today's IST date** using these legs. The AT_RISK alert arrives after about 6
minutes and MISSED after about 35.

PowerShell:
```powershell
$body = '{"email":"you@example.com","date":"YYYY-MM-DD","legs":[{"trainNo":"12951","from":"MMCT","to":"NDLS"},{"trainNo":"12004","from":"NDLS","to":"LKO"}]}'
Invoke-RestMethod -Method Post -Uri "$api/trips"-ContentType "application/json"-Body $body
```

bash:
```bash
curl -X POST "$API_URL/trips"-H 'content-type: application/json' -d '{
  "email":"you@example.com","date":"YYYY-MM-DD",
  "legs":[{"trainNo":"12951","from":"MMCT","to":"NDLS"},
          {"trainNo":"12004","from":"NDLS","to":"LKO"}]}'
```

Check the rows (expect META, POLL, STATUS, RISK and ALERT#...):
```bash
aws dynamodb list-tables --profile team
aws dynamodb scan --table-name <Trips table> --query "Items[].sk.S"--profile team
```

## Troubleshooting

| Problem | Fix |
| --- | --- |
| `Cannot find package '@aws-sdk/...'` | Run `npm install` again after pulling new code |
| `aws` is not recognized | Install AWS CLI v2, then open a new terminal |
| `explicit deny in a service control policy` | Wrong region: use `ap-southeast-2` (`aws configure set region ap-southeast-2 --profile team`) |
| `RAILRADAR_KEY` is empty after `setx` | `setx` only affects new terminals: close and reopen |
| `HTTP 401` from RailRadar | Wrong key |
| `HTTP 404` or "no run" from RailRadar | That train does not run on that date: try another date or number |
| Deployed trip shows no STATUS | Replay mode needs today's IST date and the legs from the example |

## Train data (Person 1)

### How polling works

1. A new `META` row wakes `onTripCreated`, which books the first poll as a
   one-time EventBridge schedule. In live mode that is the day before travel
   at 06:00 IST, or now if sooner.
2. `pollTrain` fetches the incoming train, the connection and up to 3 later
   trains (2 in live mode), writes one `STATUS` row and books its own next
   poll. Each schedule deletes itself after it runs. Its name comes from the
   trip and minute, so a retried poll cannot book twice.
3. Polls get closer as the transfer nears: every 30 minutes 3–6 hours out,
   every 10 minutes 1–3 hours out, every 2 minutes in the last hour (every
   minute in replay). More than 6 hours out, it sleeps until 3 hours before.
4. It stops when the transfer is over, the connection is missed, the trip is
   deleted or 150 polls are used.

### Indian data handled

Checked against real RailRadar responses recorded in `test/fixtures/`.

- IST times as clock text ("08:32", "Day 2") or full timestamps.
- Overnight trains that started a day or two before the transfer date (12951
  leaves Mumbai on the 19th and reaches Delhi on the 20th).
- Times that cross midnight, and fog delays of many hours.
- Delay text: "RIGHT TIME", "Delayed by 1 Hr 12 Min", "01:12", "72 min",
  "Before 5 Min". Platforms: "PF 6", "Platform 6", and "--"for not yet known.
- Station names like "New Delhi (NDLS)", and **city station groups**: 12004
  ends at Lucknow Junction (LJN), which counts as Lucknow (LKO). Covers Delhi,
  Lucknow, Mumbai, Kolkata, Chennai, Bengaluru, Hyderabad, Pune, Ahmedabad,
  Kanpur, Prayagraj, Varanasi, Jaipur and Patna.
- RailRadar puts **predictions** in `actualArrival` for stops not yet reached.
  Only a stop's status (`departed` / `at-station`) counts as confirmed.
- Full vs partial cancellation and diverted trains. A missing stop is not a
  cancellation.
- Later-train suggestions only include trains that run on that weekday and
  leave after the connection.
- Bad data is dropped: delays over 36 hours, "actual"times in the future,
  departures before arrivals.

### When the feed fails

A failed poll still writes `STATUS` with the last good data: `checkedAt`
(UTC) moves on, `lastUpdated` does not, so the risk engine sees the estimate
age, widens its margin and then says UNKNOWN. An older response never
replaces a newer one, and a confirmed arrival or departure is never lost. The
next poll is retried in 2 minutes. Scheduler retries 3 times, then sends the
failed poll to an SQS dead-letter queue.

**Known limit:** if a poll crashes outright (for example DynamoDB is down),
that trip's polling chain stops. The dead-letter alarm fires but polling does
not restart by itself.

### API budget

RailRadar's free plan is 500 requests a month. Each train's start date is
remembered after the first lookup, and later trains are refreshed every 30
minutes, so a poll uses about 4 requests.

### Monitoring

CloudWatch namespace `FogMode/TrainData`: `Polls`, `FeedErrors`,
`FeedLatencyMs`, `FeedStaleMinutes`, `StatusWritten`. Alarms: repeated feed
errors, estimates older than 15 minutes, anything in either dead-letter
queue, and `pollTrain` errors.

### Files

| File | Does |
| --- | --- |
| `services/train/ist.ts` | Indian time, delay, platform and station parsing |
| `services/train/feed.ts` | Feed types, data cleaning, city groups, finding the right run |
| `services/train/buildStatus.ts` | Builds the `STATUS` snapshot |
| `services/train/pollTrain.ts` | One poll: fetch, write, book next |
| `services/train/schedule.ts` | Poll timing and when to stop |
| `services/train/scheduler.ts` | EventBridge one-time schedules |
| `services/train/handler.ts` | Lambda entry points and DynamoDB access |
| `services/train/railradar.ts` | Live RailRadar client and mapping |
| `services/train/replay.ts`, `scenarios/` | Replay feed for demos and tests |
| `infra/trainData.ts` | AWS resources for train data |

## Risk engine (Person 2)

Run `npm run demo:risk` after installing dependencies. It replays six simulated
polls offline. Run `npm test` for scenario and handler tests.

### How the decision works

At 18:00 a train is due in at 18:14. The connection leaves at 18:30. Walking
from platform 1 to 6 takes an estimated 8 minutes, leaving 8 minutes spare.
At 18:06 the feed still says 18:14. Allowing 3 minutes for uncertainty now
leaves 5 minutes. The engine warns once and suggests the 18:45 service.

`slack = floor(minutes from arrival to departure) - walk - uncertainty`

These are adjustable demo assumptions in [assessRisk.ts](services/risk/assessRisk.ts).

- Walk takes 2 minutes on the same platform, 5 for adjacent numbers, 8 for
  other changes and 10 if either platform is unknown. These are estimates.
- The incoming report is fresh for 5 minutes. From over 5 through 15 minutes
  the engine adds a 3-minute margin. An older, missing, out-of-order or expired
  forecast produces UNKNOWN. A confirmed arrival takes precedence.
- More than 5 minutes spare is OK. At 5 or less, including negative slack,
  send AT_RISK. Only a cancellation or confirmed departure at or before
  confirmed arrival produces MISSED. A passed departure without proof is UNKNOWN.
- Only AT_RISK and MISSED create alert rows. Repeated warnings stay muted
  through uncertainty and small changes. Two safe reports at least 2 minutes
  apart, each with at least 8 minutes spare and no intervening unsafe poll,
  rearm warnings. MISSED escalates once and ends monitoring for that trip.
- For an alert, choose the earliest later service on the same route that is
  still running and reachable using its own platform and the uncertainty
  margin. If none can be established, return `nextService: null`.

### Team handoff

All rows share `pk = TRIP#<tripId>` in Trips and use the META row's TTL.

| Sort key | Writer | Contents |
| --- | --- | --- |
| META | createTrip | Existing trip, legs and contact details |
| STATUS | Person 1 | One [ConnectionStatus](shared/types.ts) snapshot per poll |
| RISK | assessRisk | Latest RiskEvent, reason, walking and uncertainty minutes, warning history |
| ALERT#<eventId> | assessRisk | Immutable snapshot for Person 3 to deliver |

**Person 1** should write `{ pk, sk: "STATUS", ttl, ...snapshot }`. See
[test/connection.ts](test/connection.ts) for a complete example. Use ISO times
with a timezone. Generate a strictly increasing UTC `checkedAt` with
`new Date().toISOString()` for every poll, even during feed outages. Protect
writes with `attribute_not_exists(checkedAt) OR checkedAt < :newCheck`.
Preserve the feed's original `incoming.lastUpdated` on a timeout. Without a
new poll there is no stream event to age the data. Supply the latest trusted
onward departure or schedule, alternatives (possibly empty), and only set
`arrivedAt`, `departedAt` or `cancelled` when confirmed. Stop polling after
the journey. Times and train numbers in the demo are fictional.

**Person 3** should consume only new ALERT# rows, use `eventId` to deduplicate
delivery retries and look up the contact via META. The engine writes RISK and
any new alert together, with conditions on the trip, poll and previous state.
It reads the latest snapshot when polls queue up. The Lambda's stream filter
selects STATUS writes only. SNS delivery and the train feed are separate integrations.

## Not done yet

- notify Lambda and SNS email (Person 3)
- Web form (Person 3)
- No login or rate limit: do not share the API URL publicly
