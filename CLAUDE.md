# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev      # start server with nodemon (auto-restarts on changes)
node index.js    # start server without auto-restart
```

Server runs on **port 4003**. No test runner is configured.

## Architecture

Single-file Express proxy (`index.js`) that forwards LTL rate requests to the WWEX SpeedShip staging API and reshapes the response.

**External API:** `POST https://speedship.staging-wwex.com/svc/shopFlow`  
**Auth:** Bearer JWT hardcoded as `token` in `index.js` (staging credential, expires periodically — replace when it does)

**Only route:** `GET /rates`  
- Sends a hardcoded `payload` (or `hazPayload` for hazmat — currently unused/commented) to the WWEX shop-flow endpoint
- Maps `response.offerList` into a flat array and returns `{ totalCarriers, data[] }`
- Each item in `data`: `broker_source`, `is_tsa_approved`, `carrier`, `carrier_scac`, `markup_total`, `rating`, `service_level`, `transit_days`

**Key design details:**
- `payload` and `hazPayload` are static objects defined at the top of `index.js`. Origin/destination/weight/dimensions are hardcoded there — there is no request-body pass-through yet.
- `is_tsa_approved` is always `true` (static placeholder).
- `rating` is always `"-"` (static placeholder).
- `liftgateDeliveryFlag` / `liftgatePickupFlag` are commented out in `payload`; `residentialDeliveryFlag` / `residentialPickupFlag` are active.
- The 30-second axios timeout is set explicitly.

**Reference docs:** `SpeedShip_myUnishippers_WebService_Guide_v1.9b.pdf` and `SpeedshipAPI V3.postman_collection.json` are in the repo root for API field reference.
