# Dependency maintenance plan and receipt

## Plan recorded before dependency edits

Start from merged main `0b9cba702d449967a88360a79ea7622139ad65c4` in an isolated checkout. Preserve backup branches and existing application data. This follow-up implements the dependency review deferred by the workspace migration.

1. Record the production dependency audits for both independent npm lockfiles.
2. Patch Better Auth and its Expo package together on the current 1.7 line. Update Next and its ESLint config together to the current patched 16.5 release, and Zod on its current major.
3. Refresh affected compatible transitive dependencies. Inspect any remaining findings individually; do not accept npm audit's suggested Expo downgrade or force a major SDK upgrade just to remove an audit count.
4. Run the existing processor/mobile tests, lint, typechecks, PWA export, Next build and isolated local serving check; repeat dependency audits. Test the Cloudflare bundle without deploying.
5. Open a reviewed PR with the exact version changes, validation and any residual limits. No production deployments, live Google sign-in, remote database writes or native releases are part of this dependency change.

## Research and applicability

- [Next.js December 2026 security release](https://nextjs.org/blog/december-2026-security-release) recommends patched 16.5 releases. The current lockfile contains Next 16.3.5. Curio uses default `.next` output and the inspected source has no explicit `next/og`, `use cache`, `use server` or `next/image` use; that is not proof all framework paths are unreachable.
- [Better Auth coordinated security release](https://vercel.com/kb/bulletin/better-auth-november-2026-security-release) calls for updating the main package and companion packages together. Curio enables the Expo server plugin and Google sign-in, so the Expo integration warrants a patched version. No live exploitation or account-impact assessment was performed.
- [npm audit](https://docs.npmjs.com/cli/v11/commands/npm-audit/) reports installed dependency ranges, not proof of production exploitability. Keep before/after results and application tests separate from deployment acceptance.

Registry versions checked: Better Auth and Expo companion 1.7.32; Next and eslint-config-next 16.5.3; Zod 4.6.7. Compatible Expo SDK 57 remains in scope; native SDK major migration is separate.

## Baseline audit

`npm audit --omit=dev` against the original lockfiles:

| App | Critical | High | Moderate | Low | Total |
| --- | --- | --- | --- | --- | --- |
| Processor | 4 | 5 | 9 | 1 | 19 |
| Mobile | 3 | 9 | 7 | 1 | 20 |

These include build tooling shipped as production dependencies. They are advisory package counts, not distinct confirmed application vulnerabilities.

## Additional tooling decisions

- Vitest moves from 3.2 to patched 4.1.12; its [official migration guide](https://v4.vitest.dev/guide/migration) removes Tinypool and supports the existing Node 22 CI. Curio uses a simple Node test configuration without the removed pool options.
- Cloudflare Puppeteer moves to the documented 2.0.0 line; [Cloudflare examples](https://developers.cloudflare.com/browser-run/puppeteer/) retain the Worker binding launch API. Runtime compatibility flags already include nodejs_compat with a September 2026 date. Types and bundle validation must pass before acceptance; live browser retrieval remains a separate service check.
- A scoped override updates the pinned Terser child of @node-minify/terser to 5.51.4; it avoids changing the OpenNext major or accepting an audit-suggested downgrade.
- A scoped @expo/fingerprint override selects patched minimatch 11.0.31. Validate the full Expo export and fingerprint API; this build-time dependency does not change the Expo SDK.
- The remaining Expo Router/query-string chain needs compatibility review because blindly overriding its CommonJS decoder with the patched ESM decoder would break imports.

## Validation receipt

Validated in a clean Linux checkout with Node 24.24.0 and npm 11.21.3, without application credentials:

| Check | Result |
| --- | --- |
| `bash scripts/agent-setup.sh` | Passed; frozen installs for both lockfiles |
| `bash scripts/agent-check.sh --full` | Passed: 112 processor tests, 34 mobile tests, both lint/typechecks, authenticated PWA export, Next production build, local home pages and manifest |
| Local health through PWA proxy | HTTP 200 using local Wrangler bindings; no live D1 or OpenAI claim |
| `npm run cf:dry-run` | Passed; Worker bundled, no upload or deployment |
| Expo fingerprint API | Passed; 145 source entries after scoped minimatch override |
| Full processor audit, including dev dependencies | 0 advisories |
| Full mobile audit, including dev dependencies | 3 high findings, one shared Expo Router/query-string/decode-uri-component dependency chain; no critical/moderate/low findings |

Hosted CI on Node 22 remains the merge gate. Live Google sign-in, native device share targets and remote browser retrieval remain unverified; these are not implied by local build results.

### Remaining mobile release gate

Expo Router 57.0.32 imports the CommonJS query-string 7 API as a namespace. The patched decoder is ESM; forcing it under the old CommonJS package is unsafe. Query-string 9.5.1 also changes the module interface, while version 10 has additional documented parsing/serialization changes. The audit recommends Expo Router 58.1.2, which requires a coordinated Expo SDK migration and native validation. This PR preserves SDK 57 and records that follow-up rather than installing an incompatible router or hiding the audit finding. Do not call this a fully clean mobile security audit or a production release.

References: [query-string major-release changes](https://github.com/sindresorhus/query-string/releases/tag/v10.0.0), [Expo SDK upgrade workflow](https://docs.expo.dev/workflow/upgrading-expo-sdk-walkthrough/).
