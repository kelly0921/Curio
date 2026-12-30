import assert from 'node:assert/strict';
import { cp, mkdtemp, readFile, rm, symlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const app = fileURLToPath(new URL('..', import.meta.url));
const scratch = await mkdtemp(join(tmpdir(), 'curio-native-preflight-'));
try {
  for (const path of ['package.json', 'package-lock.json', 'app.json', 'assets', 'src', 'tsconfig.json']) {
    await cp(join(app, path), join(scratch, path), { recursive: true });
  }
  await symlink(join(app, 'node_modules'), join(scratch, 'node_modules'), process.platform === 'win32' ? 'junction' : 'dir');
  const generated = spawnSync(process.execPath, [join(app, 'node_modules/expo/bin/cli'), 'prebuild', '--no-install', '--platform', 'all'], {
    cwd: scratch,
    env: { ...process.env, CI: '1', EXPO_NO_DOTENV: '1', EXPO_NO_TELEMETRY: '1' },
    stdio: 'inherit',
    timeout: 300_000,
  });
  if (generated.error) throw generated.error;
  assert.equal(generated.status, 0, 'Disposable Expo native generation failed');
  const read = path => readFile(join(scratch, path), 'utf8');
  const [android, ios, appEntitlements, shareInfo, shareEntitlements, project] = await Promise.all([
    read('android/app/src/main/AndroidManifest.xml'),
    read('ios/Curio/Info.plist'),
    read('ios/Curio/Curio.entitlements'),
    read('ios/expo-sharing-extension/Info.plist'),
    read('ios/expo-sharing-extension/expo-sharing-extension.entitlements'),
    read('ios/Curio.xcodeproj/project.pbxproj'),
  ]);
  assert.match(android, /android:scheme="curio"/);
  assert.match(android, /android\.intent\.action\.SEND"/);
  assert.match(android, /android\.intent\.action\.SEND_MULTIPLE"/);
  for (const mime of ['text/plain', 'text/*', 'video/*', 'image/*']) assert.ok(android.includes(`android:mimeType="${mime}"`));
  assert.match(ios, /<key>UIApplicationSceneManifest<\/key>/);
  for (const entitlements of [appEntitlements, shareEntitlements]) {
    assert.match(entitlements, /<key>com\.apple\.security\.application-groups<\/key>[\s\S]*<string>group\.com\.kelly\.curio<\/string>/);
  }
  assert.match(shareInfo, /<key>NSExtensionPointIdentifier<\/key>\s*<string>com\.apple\.share-services<\/string>/);
  assert.match(shareInfo, /<key>MainTargetUrlScheme<\/key>\s*<string>curio<\/string>/);
  assert.match(shareInfo, /<key>NSExtensionActivationSupportsText<\/key>\s*<true\s*\/>/);
  assert.ok(/PRODUCT_BUNDLE_IDENTIFIER = "?com\.kelly\.curio\.ShareExtension"?;/.test(project), 'Generated share-extension bundle identifier is missing');
  console.log('PASS: generated Android share intents, iOS scene lifecycle, shared app group and share-extension target.');
  console.log('Native compilation, signing and physical-device behavior are not covered by this preflight.');
} finally {
  await rm(scratch, { recursive: true, force: true });
}
