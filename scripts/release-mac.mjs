// Release build for macOS (Apple Silicon), same process as Rigvane:
//   1. app signed with Developer ID + hardened runtime
//   2. app notarized by Apple and its ticket stapled (opens even offline)
//   3. DMG built from that stapled app, then signed, notarized and stapled
// Uploads retry up to 3 times. Output: release/EN8BLOR-<version>-arm64.dmg
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const PROFILE = process.env.APPLE_KEYCHAIN_PROFILE || 'montesito-notary';
const { version } = JSON.parse(readFileSync('package.json', 'utf8'));
const APP = 'release/mac-arm64/EN8BLOR.app';
const DMG = `release/EN8BLOR-${version}-arm64.dmg`;
const env = { ...process.env };
delete env.ELECTRON_RUN_AS_NODE; // set by VS Code terminals; breaks Electron tooling

function run(cmd, args, opts = {}) {
  console.log(`\n▶ ${cmd} ${args.join(' ')}`);
  const r = spawnSync(cmd, args, { stdio: 'inherit', env, ...opts });
  if (r.status !== 0) throw new Error(`${cmd} failed (exit ${r.status})`);
}

function out(cmd, args) {
  return execFileSync(cmd, args, { encoding: 'utf8', env });
}

function identity() {
  const m = /"(Developer ID Application: [^"]+)"/.exec(out('security', ['find-identity', '-v', '-p', 'codesigning']));
  if (!m) throw new Error('No Developer ID Application certificate found (see docs/RELEASE.md).');
  return m[1];
}

/** Sends a file to Apple and waits for the verdict. Retries if the upload is interrupted. */
function notarize(file, what) {
  for (let attempt = 1; attempt <= 3; attempt++) {
    console.log(`\n▶ Notarizing the ${what}, attempt ${attempt}/3 (uploading to Apple, then waiting)…`);
    const r = spawnSync('xcrun', ['notarytool', 'submit', file, '--keychain-profile', PROFILE, '--wait', '--timeout', '3h'], { encoding: 'utf8', env });
    process.stdout.write(r.stdout ?? '');
    process.stderr.write(r.stderr ?? '');
    if (/status: Accepted/.test(r.stdout ?? '')) return;
    if (/status: (Invalid|Rejected)/.test(r.stdout ?? '')) {
      const id = /id: ([0-9a-f-]{36})/.exec(r.stdout ?? '')?.[1];
      if (id) spawnSync('xcrun', ['notarytool', 'log', id, '--keychain-profile', PROFILE], { stdio: 'inherit', env });
      throw new Error(`Apple rejected the ${what} (see log above).`);
    }
  }
  throw new Error(`Notarization of the ${what} did not complete after 3 attempts (network?).`);
}

try {
  const signer = identity();
  console.log(`Signing as: ${signer}`);
  run('npm', ['test']);
  run('npx', ['vite', 'build']);

  // 1. App signed with Developer ID + hardened runtime.
  run('npx', ['electron-builder', '--mac', 'dir', '--arm64', '-c.mac.notarize=false', '--publish=never']);
  if (!existsSync(APP)) throw new Error(`${APP} was not produced.`);
  run('codesign', ['--verify', '--deep', '--strict', '--verbose=2', APP]);

  // 2. Notarize the app (zipped in a temporary folder) and staple its ticket to it.
  const zip = join(mkdtempSync(join(tmpdir(), 'en8blor-notarize-')), `EN8BLOR-${version}.zip`);
  run('ditto', ['-c', '-k', '--keepParent', APP, zip]);
  notarize(zip, 'app');
  run('xcrun', ['stapler', 'staple', APP]);
  run('xcrun', ['stapler', 'validate', APP]);

  // 3. DMG from that exact stapled app, without re-signing it.
  run('npx', ['electron-builder', '--mac', 'dmg', '--arm64', '--prepackaged', APP,
    '-c.mac.identity=null', '-c.mac.notarize=false', '--publish=never']);
  if (!existsSync(DMG)) throw new Error(`${DMG} was not produced.`);

  // 4. Sign, notarize and staple the DMG itself.
  run('codesign', ['--sign', signer, '--timestamp', '--force', DMG]);
  notarize(DMG, 'DMG');
  run('xcrun', ['stapler', 'staple', DMG]);
  run('xcrun', ['stapler', 'validate', DMG]);
  run('spctl', ['-a', '-vvv', '-t', 'open', '--context', 'context:primary-signature', DMG]);

  // 5. The app inside the DMG must carry its own ticket too (DMG opened read-only).
  const mount = /\/Volumes\/.*/.exec(out('hdiutil', ['attach', '-readonly', '-nobrowse', '-noautoopen', DMG]))?.[0];
  if (!mount) throw new Error('Could not open the DMG to check it.');
  try {
    run('xcrun', ['stapler', 'validate', join(mount, 'EN8BLOR.app')]);
    run('spctl', ['-a', '-vv', join(mount, 'EN8BLOR.app')]);
  } finally {
    spawnSync('hdiutil', ['detach', mount, '-quiet'], { env });
  }
  console.log(`\n✅ Ready: ${DMG} (app and DMG signed, notarized and stapled)`);
} catch (e) {
  console.error(`\n❌ Release stopped: ${e.message}`);
  process.exit(1);
}
