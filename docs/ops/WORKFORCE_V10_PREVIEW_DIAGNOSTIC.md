# Workforce V10: protected Preview-only plan diagnostic
Based on 23615f35895e1c86e3097d0a0015e6f8856a503a and the previously staged draft + scheduled runner bundles. No changes to production or active Antigravity checkout. Files in this archive add the private diagnostic and update the scheduled work helper's optional reservation policy. No config changes, hosted reading, model call, publication, contact, scheduler activation, or spend were performed.

## Root's one-shot staging probe
Use exact owned branch/hash hostname e.g. https://<preview>.power-to-tech-ai-company.pages.dev (not production project hostname, other wildcard, or unauthenticated alias). Verify separate native AI and synthetic D1 bindings under the same Preview account in dashboard. Configure only Preview:
- `P2TECH_WORKFORCE_PREVIEW_DIAGNOSTIC_MODE=probe_only`
- `P2TECH_WORKFORCE_PREVIEW_ORIGIN` exact preview origin with no trailing slash.
- `P2TECH_WORKFORCE_PREVIEW_DIAGNOSTIC_KEY` a separate random URL-safe 43+ character secret, not founder, scheduler, reviewer or Billing key.
- `P2TECH_WORKFORCE_V10_CF_ACCOUNT_ID` exact approved native account ID; `P2TECH_WORKFORCE_BILLING_READ_TOKEN` dedicated single-account Billing Read token, never sent to user/CLI logs.
- Leave `P2TECH_WORKFORCE_PREVIEW_WORKERS_FREE_PLAN_ID` unset for first observation; then set it only to the recognized official ID observed on that exact account. Fresh probe should return verified true, if API behavior is compatible. Do not guess a new ID to match fixtures.

One authorized GET to `/api/ops/workforce-v10-preview-diagnostic`, no body, query or input account. It makes at most one read-only Billing GET, no alternate auth/follow redirects/pagination fallback. It reports recognized known plan id/name/state/scope/zero-price only when structurally accepted. Does not expose account, subscription, customer, raw billing, contact, token or evidence ID. If pagination metadata or authority cannot be established, a precise blocked reason comes back and no unverified plan fields are returned. Headroom is explicitly not measured. Native API shape `typeof AI.run==='function'` and D1 presence are only presence checks; no binding ownership claims from object shape. Diagnostic never invokes AI even if all fields are verified and does not turn on scheduler; production origin is always 404.

Safe operator curl pattern (no shell xtrace):
```bash
read -r -s -p 'Preview diagnostic key: ' KEY; printf '\n'
printf 'header = "Authorization: Bearer %s"\n' "$KEY" |
  curl --config - --fail --silent --show-error --max-time 12 \
  'https://<verified-preview>.power-to-tech-ai-company.pages.dev/api/ops/workforce-v10-preview-diagnostic' |
  jq '{state,subscription,native_ai_binding_present,d1_binding_present,provider_hard_free_limit_verified,headroom_state,model_calls}'
unset KEY
```
After smoke, remove mode/key from authorized Preview configuration when no longer needed. Never run on production. Only root has authority to deploy or verify real Billing responses.

## Optional trusted composition, deliberately not wired
Official subscription API: https://developers.cloudflare.com/api/resources/accounts/subresources/subscriptions/methods/get/. Official Workers AI pricing: https://developers.cloudflare.com/workers-ai/platform/pricing/ . While exact Workers Free remains verified, the platform rejects usage beyond 10,000 neurons per UTC day, rather than charging; pinned Gemma is not listed in the paid-billing-only model set. This does not prove today’s headroom or that an invocation will succeed. An explicit code-injected native AI deployment/account verifier must freshly authenticate exact Preview origin, account, model, native AI binding and no gateway. Do not let environment flags self-attest any of those facts. No separate Analytics scope required for the hard-free branch, none was requested. Prefer independently measured quota when provided and do not fall back when that source says blocked or exhausted. One authorized later-stage synthetic review can be scoped separately after verifying full policy; this package never enables it.

`buildPreviewReviewerFactory` accepts trusted immutable configured allowed origin plus callbacks. Caller must supply actual request origin in deps; the existing scheduler onRequest never wires the factory. `combinePreviewHardFreePolicy` consumes fresh Billing and same-account native proof, outputs a hard-free limit policy without any fabricated remaining quota. Existing D1 cap of 256 neurons/4 reservations per UTC day is still enforced, with unique role/digest attempts and no automatic retries, paid fallback or gateway. Lost or denied proof fails closed. Keep live code, production flags, publication, model calls and staff operations unchanged.

## Evidence
9/9 tests passed using synthetic provider fixtures and actual Miniflare D1 for the measured vs provider-hard-limit quota branches (does not contact provider). Tested exact host/default-off/role key, query/method negatives, one request, redaction, signature/shape mismatches, unknown/paid/ambiguous/paginated plans, absence of gateway/native binding/pin evidence, precise headroom labels, unchanged draft run/revision/lease. No actual provider subscription envelope, native account mapping, free quota usage, real AI output or production event validated by this package.
