# Socialish trust and safety development report

## Scope

This branch starts from the scrolling-approved app and its notification follow-up. All database and Edge Function work targets `after-hours-dev`. Production data, domains, and branch `main` are outside this release.

## Legal pages and registration

The three routes are linked from signed-out entry screens and Settings. The Guidelines route contains the approved 18+ content standard summary. Terms and Privacy show source status. The Launch Guide, saved files search, and retrieved project conversation approval did not provide the authenticated full drafts. The preview pauses registration. No policy version or acceptance was fabricated. The development acceptance RPC requires a live session, adult attestation, and the current approved versions, and records database timestamps. Approved version publication, registration integration, and a server-side registration gate for all auth entry paths still need the final text and rollout decision.

Missing or unverified against approved text: operator legal name, contact details, governing terms, effective dates and version identifiers, privacy rights and request process, processor disclosures and retention schedules.

## Deletion audit

Relationships checked: profile, friendships, member and Ask Me blocks, wall posts, comments, reactions, media metadata, Ask Me questions and dependent engagement, reports, conversation membership, retained messages, notification queue, push preferences, push subscriptions, and auth sessions. Existing Ask Me report foreign key can prevent question deletion. The transactional finalizer removes affected legacy report rows before deleting Auth. Verified cascades remove member rows and revoke refresh sessions. Retained messages lose their sender link and attachment path. Anonymous questions are deleted in this preview because the current schema requires real sender and recipient IDs. Membership in other people's favorites is represented by their customization JSON and needs an explicit cross-profile cleanup decision. Media is removed through Storage before finalization. Concurrent uploads can require a retry. The optional departure reason is discarded.

The endpoint requires a verified session, same-account password reauthentication and exact DELETE confirmation. The caller cannot supply a deletion target. The server confines deletion to trusted, explicitly tagged disposable accounts in the specified development project. Continued access from already-issued JWTs requires reviewing all legacy RPCs and Storage authorization, as revoking refresh sessions does not universally invalidate already-issued JWTs. Final retention and backup behavior remain to be approved. A transactional test used only temporary Auth fixtures and rolled back. Password reauthentication and actual uploaded-object removal still need an end-to-end disposable-account check.

## Reporting and owner review

The shared report intake checks the live session and target visibility. Its development UI covers profiles, wall posts and comments, messages, and received Ask Me questions. Private report tables have no direct member grants. The owner view omits reporter IDs, and actions use a live-session check and trusted Auth app metadata. No account received an owner role during this work. Owner designation is required before the dashboard can show real reports.

The development owner flow records dismissals, warnings and removal on supported targets, plus resolution history and member appeals. Temporary restrictions, suspensions, permanent bans, appeal adjudication, unified legacy report ingestion and complete removal semantics still need implementation. These actions must be enforced across direct table access, security-definer RPCs, session lifecycle, and file access before release. Local Tea and additional feed/Ask Me variants are not covered by the new report intake. Local Tea storage is absent from the audited development schema. Existing block enforcement was verified in the wall helper and friendship removal on a disposable fixture. The message RPC checks both block directions. Full feature and media blocking regression testing is pending.

## Actual practices to compare with final Privacy Policy

Development uses Supabase Auth, database, and private profile and wall media buckets. The app stores profile preferences and some activity locally. Web Push uses a device endpoint and delivery records. Browser and infrastructure logs and backups are outside this branch's deletion transaction. Retained messages may preserve text other people received. Moderation records contain report reasons and action history under restricted access. Verify Vercel, Supabase, Apple/browser push and any other processors, logging/backups, deletion scope and retention periods against the approved copy before registration opens.

## Verification

JavaScript syntax checked. Development database migration applied. Disposable transactional checks covered reporting, owner-only access, reporter omission, warnings, appeals, policy fail-closed behavior, friendship blocking, restricted grants and account cleanup. The deletion Edge Function was deployed only to development. No production release.

## Safety Center layout follow-up

The private Safety Center uses stacked, full-width rows. The existing delete confirmation, report intake, and moderation RPCs are unchanged. The blocked-members screen lists outgoing blocks through the existing member-scoped database policy. Display names and unblocking are unavailable there. Report a concern explains how to report an item through the existing flow. A general ticket inbox is unavailable.

A new rolled-back disposable fixture exercised report submission, reporter omission, owner authorization, warning resolution, appeal intake, backend block enforcement, and deletion scope, including session and push-preference cleanup. The physical iPhone dashboard and the live password plus media deletion flow were not retested.

The project conversation confirms all three drafts were approved. The full text still could not be retrieved. The private policy routes retain their existing status text and explicitly flag missing operator information and effective dates. No personal identity or residential address was added.
