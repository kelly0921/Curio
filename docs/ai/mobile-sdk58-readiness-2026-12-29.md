# Mobile SDK 58 readiness

## Plan recorded before implementation

Base: merged main `d89aaa83eb63cfdcbb077869d00a24d79d4e626b`. Work in a separate clean clone and branch. Keep the existing SDK 57 source, original backups and deployed services unchanged. This prepares the remaining mobile dependency follow-up from PR #7; it is not a release.

1. Upgrade Expo from SDK 57 to SDK 58 and use Expo's dependency alignment command for the matching native packages. Preserve both independent app lockfiles and the processor's already verified dependency versions.
2. Review Curio's custom root HTML, metadata, navigation and safe-area use against the official migration guide. Change only compatibility requirements and keep static PWA output and existing authentication boundaries.
3. Run the 34 mobile tests, lint, typecheck, authenticated PWA export, dependency audit and Expo Doctor. Validate generated Android/iOS configuration in a disposable copy without installing Pods, signing, EAS or contacting application services. Check exported HTML includes metadata and hydration assets.
4. Add meaningful browser acceptance for the exported app using synthetic local responses only. Run the existing combined quality checks and independent Codex review before handing off a draft PR.
5. Leave native compilation/device sign-in, share-target behavior and release acceptance explicit. Do not merge or deploy an SDK major upgrade without those receipts.

## Research and applicability

- [Expo SDK upgrade workflow](https://docs.expo.dev/workflow/upgrading-expo-sdk-walkthrough/): upgrade one SDK at a time, align related packages, run Doctor and regenerate development builds.
- [SDK 58 release notes](https://expo.dev/changelog/sdk-58): native runtime changes accompany the SDK update; supported even-numbered Node releases match this project's Node 22 CI and Node 24 local validation.
- [Router 57 to 58 migration](https://docs.expo.dev/router/migrate/sdk-57-to-58/): Curio has a custom `+html.tsx`, shared metadata, static web output and safe-area components, so exported HTML/hydration and browser layout require direct verification. It does not use custom navigators or persisted navigation state.

## Acceptance receipt

Validated locally on Linux with Node 24.24.0 and npm 11.21.3, without application credentials:

| Check | Result |
| --- | --- |
| Mobile dependency audit, including development packages | Zero advisories; previous Router chain removed |
| Expo Doctor 1.21.9 | 20 of 20 checks passed |
| Existing combined tests | 112 processor and 34 mobile tests passed |
| Both app typechecks and lint | Passed |
| Authenticated PWA export, processor production build and local routes/health | Passed |
| Generated static HTML | Shared title, manifest and script resources retained |
| Disposable Android/iOS prebuild | Share intents, iOS scene lifecycle, app-group entitlements and extension identifier checked |
| Hosted browser acceptance and independent Codex review | Pending on the draft PR |

The Expo alignment command exposed a peer conflict with the old installed tree. Both dependency groups were aligned before generating a fresh mobile lockfile, without force or legacy-peer-deps. Processor manifests/lockfile are unchanged. The custom HTML now renders SDK 58 document nodes; shared metadata is present before hydration; web safe-area CSS avoids measurement updates during streaming. Native safe-area handling remains platform-specific.

## Remaining native acceptance and rollback

Keep this PR draft until a development build on a supported Android device and iOS device can verify cold launch, invited Google sign-in/return URL, sign-out, app background/restore, navigation and back behavior, and the OS share sheet for a link plus media. Verify an interrupted or cancelled share does not duplicate a save. Use a dedicated test account and synthetic content; record device/OS/build revision without personal account values.

The source is ready for a native toolchain. iOS compilation requires a compatible macOS/Xcode host and signing setup; installable testing requires an available device. This Linux check generated native projects without Pods, native compilation or signing. No EAS build, live provider call, remote database write, app-store action or deployment occurred. Before merge, retain current main as the fallback; before release, record the prior deployed artifact. A source revert alone is not proof an installed native binary was rolled back.

## Native compilation plan before implementation

The existing GitHub-hosted public-repository CI can also compile native projects without device credentials. Add bounded Android debug and iOS simulator build jobs on standard Ubuntu 26.04 and macOS 26 runners. Each job creates native projects only in its disposable checkout, installs the platform dependencies, and compiles without production signing, device registration, EAS, provider credentials or artifact publication. This separates build failures we can repair now from physical-device/OAuth acceptance that still needs a device. Source: [official runner image inventory](https://github.com/actions/runner-images/blob/main/README.md); use standard labels, never larger runners.

The first hosted browser run passed four scenarios and exposed ambiguous accessible tab names: decorative glyphs were included. Explicit Library/For you labels now preserve the visible UI and make assistive navigation unambiguous. The repaired test also checks selected-tab state. The first head's independent Codex review was clear; new head verification remains required.

The second browser run confirmed navigation works but caught missing selected-state semantics in the web DOM. The installed React Native Web adapter reads `aria-selected`, not native `accessibilityState`; tabs now provide both supported properties. Native accessibility state is retained.
