import { isUtf8 } from 'node:buffer';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const tauri = join(root, 'src-tauri');
const config = name => JSON.parse(readFileSync(join(tauri, name), 'utf8'));
const base = config('tauri.conf.json');
const sevenZip = process.env.SEVEN_ZIP || (
  existsSync('C:/Program Files/7-Zip/7z.exe') ? 'C:/Program Files/7-Zip/7z.exe' : '7z'
);
const normalized = path => path.replaceAll('\\', '/');
const hash = data => createHash('sha256')
  .update(isUtf8(data) ? data.toString('utf8').replaceAll('\r\n', '\n') : data).digest('hex');
const walk = dir => readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
  const path = join(dir, entry.name);
  if (entry.isDirectory()) return walk(path);
  if (entry.isFile()) return [path];
  throw new Error(`Unexpected resource type: ${path}`);
});

function expectedFiles(platform) {
  // Tauri merges these objects using JSON Merge Patch. The entries are strings.
  const overlay = config(`tauri.${platform}.conf.json`);
  const resources = { ...base.bundle.resources, ...overlay.bundle.resources };
  const expected = new Map();
  for (const [source, target] of Object.entries(resources)) {
    const path = resolve(tauri, source);
    const directory = statSync(path).isDirectory();
    const files = directory ? walk(path) : [path];
    if (files.length === 0) throw new Error(`Empty resource directory: ${source}`);
    for (const file of files) {
      const name = directory ? normalized(join(target, relative(path, file))) : normalized(target);
      if (!name.startsWith('LICENSES/') || name.split('/').includes('..') || expected.has(name)) {
        throw new Error(`Invalid or duplicate license destination: ${name}`);
      }
      expected.set(name, hash(readFileSync(file)));
    }
  }
  for (const name of [
    'LICENSE', 'README.md', 'THIRD_PARTY_NOTICES.md',
    'public/literata-OFL.txt', 'public/manrope-OFL.txt', 'docs/desktop-rust-licenses.csv',
    'common/client.txt', 'common/rust-dependencies.txt', 'common/SOURCE-NOTICES.md',
    'common/rust-std/COPYRIGHT-library.html', 'common/rust-std/LICENSE-MIT.txt', 'common/rust-std/LICENSE-APACHE.txt',
    `${platform}/rust-dependencies.txt`,
    ...(platform === 'windows' ? [
      'windows/INSTALLER-NOTICES.md', 'windows/NSIS-3.13-COPYING.txt',
      'windows/nsis-tauri-utils-0.6.1-LICENSE_MIT.txt', 'windows/nsis-tauri-utils-0.6.1-LICENSE_APACHE-2.0.txt',
      'windows/WiX-3.14.1-LICENSE.txt', 'windows/WebView2-SDK-1.0.3800.47-LICENSE.txt',
      'windows/WebView2-SDK-1.0.3800.47-NOTICE.txt', 'windows/WebView2-Evergreen-EULA.html',
    ] : ['macos/client.txt']),
  ]) {
    if (!expected.has(`LICENSES/${name}`)) throw new Error(`Missing resource mapping: ${name}`);
  }
  return expected;
}

const seven = args => execFileSync(sevenZip, args, { maxBuffer: 32 * 1024 * 1024 });
const entries = archive => seven(['l', '-slt', '-ba', '--', archive]).toString('utf8')
  .split(/\r?\n/).filter(line => line.startsWith('Path = ')).map(line => normalized(line.slice(7)));
const extract = (archive, path) => seven(['x', '-so', '-spd', '--', archive, path]);

function verifyArchive(archive, expected, roots) {
  const names = entries(archive);
  for (const [name, digest] of expected) {
    const matches = roots.map(root => root + name).filter(candidate => names.includes(candidate));
    if (matches.length !== 1 || hash(extract(archive, matches[0])) !== digest) {
      throw new Error(`Missing, ambiguous, or different resource: ${name} in ${archive}`);
    }
  }
}

function verifyMsi(archive, expected) {
  const temp = mkdtempSync(join(tmpdir(), 'cine-licenses-'));
  try {
    const cab = join(temp, 'app.cab');
    writeFileSync(cab, extract(archive, 'app.cab'));
    // WiX names cabinet members by File table identifier. Compare the payload bytes.
    const payload = join(temp, 'payload');
    seven(['e', '-y', `-o${payload}`, '--', cab]);
    const digests = new Map();
    for (const path of walk(payload)) {
      const digest = hash(readFileSync(path));
      digests.set(digest, (digests.get(digest) ?? 0) + 1);
    }
    for (const [name, digest] of expected) {
      const count = digests.get(digest) ?? 0;
      if (count === 0) throw new Error(`MSI cabinet missing resource payload: ${name}`);
      digests.set(digest, count - 1);
    }
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
}

const args = process.argv.slice(2);
const windows = expectedFiles('windows');
const macos = expectedFiles('macos');
if (args.length === 1 && args[0] === '--config-only') {
  console.log(`Resource mappings verified: Windows ${windows.size}, macOS ${macos.size}`);
} else {
  if (!args.length) throw new Error('Provide --config-only or paths to .exe, .msi, .app, .dmg, or .app.zip');
  for (const path of args.map(path => resolve(path))) {
    const lower = path.toLowerCase();
    if (lower.endsWith('.msi')) {
      verifyMsi(path, windows);
    } else if (lower.endsWith('.exe')) {
      verifyArchive(path, windows, ['', '$INSTDIR/']);
    } else if (lower.endsWith('.dmg') || lower.endsWith('.app.zip')) {
      verifyArchive(path, macos, ['CineTogether.app/Contents/Resources/', 'CineTogether/CineTogether.app/Contents/Resources/']);
    } else if (lower.endsWith('.app')) {
      for (const [name, digest] of macos) {
        if (hash(readFileSync(join(path, 'Contents', 'Resources', name))) !== digest) {
          throw new Error(`Different resource: ${name} in ${path}`);
        }
      }
    } else {
      throw new Error(`Unsupported artifact: ${path}`);
    }
    console.log(`License payload verified: ${path}`);
  }
}
