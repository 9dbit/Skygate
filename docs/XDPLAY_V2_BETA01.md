# XDPLAY V2 native Skygate display qualification

This isolated branch integrates the actual Skygate provider renderer with an authenticated, immutable sandbox display-session snapshot. The provider baseline is ae916b4d8348288fc5fe28e8592d7a44cd782235; the shared SDK comes byte-for-byte from [Soft-Tech commit 7d6339453a07dbcb9efa86a4810a56c9d2a1c167](https://github.com/9dbit/Soft-Tech/tree/7d6339453a07dbcb9efa86a4810a56c9d2a1c167/provider-dashboard/sdk). Exact SDK hashes are in xdplay-sdk-provenance.json and verified by CI.

## Actual native consumers

The server validates full V2 metadata before persisting launch admission and before session actions. Any V2 marker requires a complete valid synthetic sandbox contract. It projects a detached whitelist from stored session JSON, including canonical game/operator/session binding, XDPLAY identity/fingerprint, currency/scale, expiry and versioned display config. Wallet status fields cannot replace the stored display snapshot; secrets and legacy player keys are excluded.

play/agency-client.js binds that authenticated envelope once and rejects mutation or disappearance. Import, validation and expiry errors block further requests and controls. play/game.js uses the renderer for actual balances, selected stakes, settled wins, bonus completion, history and totals. Authoritative balance/payout minor-unit strings remain exact. Bounded numeric stake options use exact decimal conversion and reject unrepresentable values without rounding.

V2 intermediate monetary animation is suppressed until settlement; paytables retain multipliers, and the coin component remains a raw unit count. The scale-zero unrepresentable ante price displays unavailable and cannot be selected at that stake. History uses DOM text nodes so a currency symbol such as `<b>TC</b>` stays literal. The bundled splash logo correction originally recorded in commit 9b81b1d9479cf0f9539d93bb479ca951859dd06d is reused to replace a missing media URL with assets/scene/logo.png.

Original request payloads, engine/configuration, RNG and stake/settlement arithmetic remain intact. No V2 metadata retains legacy rendering.

## Qualification and provenance

The isolated branch workflow checks clean source before build, preserved math/config locks and SDK hashes; runs native validation, durable-journal, isolation and accounting regressions; prepares the original shipped assets; and exercises the actual UI with Playwright 1.58.2/Chromium.

The loopback fixture uses real native HTTP handling, SQLite and engine code with a synthetic wallet. Its proof route exists only in test code. Browser cases cover desktop/mobile V2, actual round settlement in original units, reload, legacy rendering, malformed V2 rejection before reservation, unavailable ante behavior and literal markup-like symbols in history.

Proof JSON records actual CI HEAD, source dirtiness before/after generation, allowed generated paths and SHA-256 values, runtime hashes, SDK hashes and original ledger units. Unexpected source changes fail CI. Screenshots come from that exact commit in a GitHub Actions loopback browser, not TradevicePC or public hosting. Only a passing retrieved browser proof qualifies the gate; unexecuted scripts and unit tests alone do not.

The source was reconstructed from its pinned baseline after a transient workspace replacement; no byte-identity claim to the lost temporary manifest is made. There is no public game deployment, production qualification, real-wallet test or commercial-invoice eligibility in this work.

Original PNG screenshots remain in the CI artifact. Compact JPEG previews from the same native browser are emitted in chunked logs so reviewers can inspect actual captures when the transient executor is unavailable.

The expiry browser case advances only the browser clock after a real native settlement has been accepted while its animation is still active. It asserts that animation cleanup completes, Spin and Auto remain disabled, no unhandled page error occurs, and a subsequent API attempt is blocked before network. The fixture server clock and already recorded ledger amounts are unchanged.

The unavailable ante label uses a dedicated V2-only line and hides the redundant OFF sublabel. Browser text-bound checks ensure that the exact message fits its desktop/mobile button; available options and legacy layout retain their existing presentation.
