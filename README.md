# Missed-connection alerts

## Run it
    npm install
    npm run typecheck
    npm test

## Deploy (needs an AWS account with credentials configured)
    npx cdk bootstrap   # once per account and region
    npm run deploy

## Try it (use a future date)
    curl -X POST "$API_URL/trips" -H 'content-type: application/json' -d '{
      "email":"you@example.com","date":"YYYY-MM-DD",
      "legs":[{"trainNo":"12951","from":"MMCT","to":"NDLS"},
              {"trainNo":"12004","from":"NDLS","to":"LKO"}]}'

## Not done yet
- No login or rate limit: do not share the API URL publicly
- GET and DELETE trip, web form, notify

## Fog Mode risk engine (Person 2)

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
