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
