import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
const fail = (s) => { throw new Error(s); };
const walk = (root) => readdirSync(root, { withFileTypes: true }).flatMap(x => x.isDirectory() ? walk(join(root,x.name)) : [join(root,x.name)]);
const familyFile = process.env.CINETOGETHER_FAMILY_KEY_FILE;
const familyKey = familyFile && readFileSync(familyFile, 'utf8').trim();
if (familyFile && !familyKey) fail('Empty family credential');
const files = walk('dist');
if (!existsSync('dist/index.html') || !files.some(p => p.endsWith('.woff2'))) fail('Missing packaged UI or fonts');
for (const p of files.filter(x => /\.(?:js|html|css)$/.test(x))) {
  const s = readFileSync(p, 'utf8');
  if (familyKey && (s.includes(familyKey) || /TMDB API Key|Read Access Token|Введите свой ключ|Получить личный ключ|Настроить API|tmdb_key_save|tmdb_key_delete/i.test(s))) {
    fail('Family build contains a credential or personal key controls');
  }
  if (/TMDB_(?:API_KEY|READ_TOKEN)|https:\/\/api\.themoviedb\.org|fonts\.googleapis\.com|api_key=/.test(s)) fail(`Unexpected browser-side transport or environment variable in ${p}`);
}
if (process.argv[2]) {
  const app = process.argv[2];
  const binary = join(app,'Contents/MacOS/cinetogether');
  console.log(execFileSync('lipo',['-archs',binary],{encoding:'utf8'}).trim());
  execFileSync('plutil',['-lint',join(app,'Contents/Info.plist')]);
  execFileSync('codesign',['--verify','--deep','--strict',app]);
}
console.log('Packaged frontend verified');
