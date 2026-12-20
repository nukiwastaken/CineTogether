import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';

const [command, version, ...args] = process.argv.slice(2);
const sumsFile = 'SHA256SUMS.txt';
const updaterFile = 'latest.json';
const releaseRepository = 'nukiwastaken/CineTogether';

if (!/^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)$/.test(version ?? '')) {
  throw new Error('Provide a version in MAJOR.MINOR.PATCH form, for example 0.1.3');
}

const nsis = `CineTogether-windows-x64/nsis/CineTogether_${version}_x64-setup.exe`;
const msi = `CineTogether-windows-x64/msi/CineTogether_${version}_x64_ru-RU.msi`;
const macos = 'CineTogether-macos-arm64/macos/CineTogether.app.tar.gz';
const inputPaths = [
  nsis, `${nsis}.sig`,
  msi, `${msi}.sig`,
  `CineTogether-macos-arm64/dmg/CineTogether_${version}_aarch64.dmg`,
  'CineTogether-macos-arm64/CineTogether.app.zip',
  macos, `${macos}.sig`,
];
const names = [...inputPaths.map(path => basename(path)), updaterFile].sort();
if (new Set(names).size !== names.length) throw new Error('Duplicate release asset names');

function files(directory, prefix = '') {
  return readdirSync(join(directory, prefix), { withFileTypes: true }).flatMap(entry => {
    const path = prefix + entry.name;
    if (entry.isFile()) return [path];
    if (entry.isDirectory()) return files(directory, path + '/');
    throw new Error(`Unexpected artifact entry: ${path}`);
  });
}

function requireFiles(directory, expected) {
  const actual = files(directory).sort();
  if (actual.length !== expected.length || actual.some((path, i) => path !== expected[i])) {
    throw new Error(`Unexpected files in ${directory}. Expected ${expected.join(', ')}. Found ${actual.join(', ')}.`);
  }
}

function sums(directory) {
  return names.map(name => {
    const path = join(directory, name);
    if (statSync(path).size === 0) throw new Error(`Empty release asset: ${name}`);
    const digest = createHash('sha256').update(readFileSync(path)).digest('hex');
    return `${digest}  ${name}\n`;
  }).join('');
}

function updateManifest(directory, notes) {
  if (!notes?.trim()) throw new Error('Provide user-facing release notes in RELEASE_NOTES');
  const platforms = Object.fromEntries([
    ['windows-x86_64', nsis],
    ['darwin-aarch64', macos],
  ].map(([platform, path]) => {
    const name = basename(path);
    const signature = readFileSync(join(directory, `${name}.sig`), 'utf8').trim();
    if (!signature) throw new Error(`Empty updater signature: ${name}.sig`);
    const url = `https://github.com/${releaseRepository}/releases/download/v${version}/${encodeURIComponent(name)}`;
    return [platform, { url, signature }];
  }));
  return JSON.stringify({ version, notes: notes.trim(), platforms }, null, 2) + '\n';
}

function verify(directory) {
  requireFiles(directory, [...names, sumsFile].sort());
  if (readFileSync(join(directory, updaterFile), 'utf8') !== updateManifest(directory, process.env.RELEASE_NOTES)) {
    throw new Error('latest.json does not match the release version, notes and updater artifacts');
  }
  if (readFileSync(join(directory, sumsFile), 'utf8') !== sums(directory)) {
    throw new Error('SHA256SUMS.txt does not match the exact asset names and SHA-256 digests');
  }
  console.log(`Verified ${names.length} release assets and ${sumsFile}`);
}

function checkTag(sha) {
  if (!/^(?:[0-9a-f]{40}|[0-9a-f]{64})$/.test(sha)) throw new Error('Expected the full build commit SHA');
  const tag = `v${version}`;
  const ref = `refs/tags/${tag}`;
  const peeled = `${ref}^{}`;
  const result = spawnSync('git', ['ls-remote', '--exit-code', 'origin', ref, peeled], { encoding: 'utf8' });
  if (result.status === 2) throw new Error(`Tag ${tag} is missing on origin. The owner must create it at ${sha} before running releases.`);
  if (result.status !== 0) throw new Error(`Cannot read tag ${tag} on origin: ${result.error ?? result.stderr.trim()}`);
  const refs = new Map(result.stdout.trim().split(/\r?\n/).map(line => {
    const [objectId, name] = line.split('\t');
    return [name, objectId];
  }));
  if (!refs.has(ref) || (refs.get(peeled) ?? refs.get(ref)) !== sha) {
    throw new Error(`Tag ${tag} on origin does not point to the build commit ${sha}`);
  }
  console.log(`Tag ${tag} verified at ${sha}`);
}

if (command === 'prepare' && args.length === 2) {
  const [incoming, output] = args;
  requireFiles(incoming, [...inputPaths].sort());
  mkdirSync(output);
  for (const path of inputPaths) copyFileSync(join(incoming, path), join(output, basename(path)));
  writeFileSync(join(output, updaterFile), updateManifest(output, process.env.RELEASE_NOTES), { flag: 'wx' });
  writeFileSync(join(output, sumsFile), sums(output), { flag: 'wx' });
  verify(output);
} else if (command === 'verify' && args.length === 1) {
  verify(args[0]);
} else if (command === 'check-tag' && args.length === 1) {
  checkTag(args[0]);
} else {
  throw new Error('Usage: desktop-release.mjs prepare VERSION INCOMING OUTPUT | verify VERSION OUTPUT | check-tag VERSION SHA');
}
