import { tmpdir } from 'node:os';
import { mkdtempSync, writeFileSync, unlinkSync, rmdirSync, readdirSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
const fail = (s) => { throw new Error(s); };
const walk = (root) => readdirSync(root, { withFileTypes: true }).flatMap(x => x.isDirectory() ? walk(join(root,x.name)) : [join(root,x.name)]);
const files = walk('dist');
const conf = JSON.parse(readFileSync('src-tauri/tauri.conf.json','utf8'));
const endpoint = readFileSync('.env.production','utf8').match(/^NEXT_PUBLIC_POCKETBASE_URL=(https:\/\/[^\s]+)$/m)?.[1];
if (!endpoint || !conf.app.security.csp.split(/[ ;]/).includes(endpoint) ||
    !files.some(f=>f.endsWith('.js') && readFileSync(f,'utf8').includes(endpoint))) {
  fail('Production HTTPS endpoint missing from bundle or CSP');
}
if (!existsSync('dist/index.html') || !files.some(p => p.endsWith('.woff2'))) fail('Missing packaged UI or fonts');
for (const p of files.filter(x => /\.(?:js|html|css)$/.test(x))) {
  const s = readFileSync(p, 'utf8');
  if (/TMDB API Key|Read Access Token|Введите свой ключ|Получить личный ключ|Настроить API|tmdb_key_save|tmdb_key_delete/i.test(s)) {
    fail('Family build contains a credential or personal key controls');
  }
  if (/TMDB_(?:API_KEY|READ_TOKEN)|https:\/\/api\.themoviedb\.org|fonts\.googleapis\.com|api_key=/.test(s)) fail(`Unexpected browser-side transport or environment variable in ${p}`);
}
if (process.platform === "win32" && existsSync("src-tauri/target/release/cinetogether.exe")) {
  const binary = readFileSync("src-tauri/target/release/cinetogether.exe");
  const forbidden = ["tmdb-family-key", "api.themoviedb.org", "tmdb_key_save", "CINETOGETHER_FAMILY_KEY_FILE", "TMDB_READ_TOKEN", "TMDB_API_KEY", "firestore.googleapis.com", ".supabase.co"];
  const inspect = (data, name) => {
    if (data.subarray(0,2).toString() !== "MZ") fail("Expected executable in "+name);
    for (const marker of forbidden) {
      if (data.includes(marker) || data.includes(Buffer.from(marker,"utf16le"))) fail("Found retired transport in "+name);
    }
  };
  inspect(binary,"release");
  const root = "src-tauri/target/release/bundle";
  if (existsSync(root)) {
    const extract = (args, input) => execFileSync(existsSync("C:/Program Files/7-Zip/7z.exe") ? "C:/Program Files/7-Zip/7z.exe" : "7z",["e","-so",...args],{input,maxBuffer:64000000});
    for (const file of walk(root)) {
      if (file.endsWith("-setup.exe")) inspect(extract([file,"cinetogether.exe"]),file);
      if (file.endsWith(".msi")) {
        const dir = mkdtempSync(join(tmpdir(),"cine-verify-"));
        const cab = join(dir,"app.cab");
        try {
          writeFileSync(cab,extract([file,"app.cab"]));
          inspect(extract([cab,"Path"]),file);
        } finally {
          if (existsSync(cab)) unlinkSync(cab);
          rmdirSync(dir);
        }
      }
    }
  }
}
if (process.argv[2]) {
  const app = process.argv[2];
  const binary = join(app,'Contents/MacOS/cinetogether');
  console.log(execFileSync('lipo',['-archs',binary],{encoding:'utf8'}).trim());
  execFileSync('plutil',['-lint',join(app,'Contents/Info.plist')]);
  execFileSync('codesign',['--verify','--deep','--strict',app]);
}
console.log('Packaged frontend verified');
