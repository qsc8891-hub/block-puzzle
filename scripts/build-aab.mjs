// 플레이 콘솔에 올릴 출시용 앱 파일: npm run build:aab  (마총사 scripts/build-aab.mjs를 가져옴)
//  · 서명 열쇠(npm run android:key로 한 번 만듦, 저장소 밖 <사용자 폴더>/.blockpuzzle)로 서명한 .aab → apk/블록퍼즐_<버전>_<번호>.aab
//  · 플레이 콘솔은 같은 번호(versionCode)를 두 번 못 받음 → 새로 올릴 때는 npm run build:aab -- --next
import fs from 'fs';
import path from 'path';
import { root, androidEnv, buildWeb, gradle, keyProps, adNotice } from './android-env.mjs';

if (!fs.existsSync(keyProps)) {
  console.error(`\n서명 열쇠가 없어요 (${keyProps}).\n먼저 npm run android:key 로 한 번 만들어 주세요.`);
  process.exit(1);
}
const gpath = path.join(root, 'android', 'app', 'build.gradle');
let g = fs.readFileSync(gpath, 'utf8');
let code = Number(g.match(/versionCode (\d+)/)[1]);
let name = g.match(/versionName "([^"]+)"/)[1];
if (process.argv.includes('--next')) {
  code += 1;
  const p = name.split('.').map(Number);
  p[p.length - 1] += 1;
  name = p.join('.');
  g = g.replace(/versionCode \d+/, `versionCode ${code}`).replace(/versionName "[^"]+"/, `versionName "${name}"`);
  fs.writeFileSync(gpath, g);
  console.log(`버전을 올렸어요: ${name} (${code})`);
}
const env = androidEnv();
buildWeb(env);
gradle('bundleRelease', env);
const aab = path.join(root, 'android', 'app', 'build', 'outputs', 'bundle', 'release', 'app-release.aab');
fs.mkdirSync(path.join(root, 'apk'), { recursive: true });
const out = path.join(root, 'apk', `블록퍼즐_${name}_${code}.aab`);
fs.copyFileSync(aab, out);
console.log(`\n출시용 앱 파일: ${out} (${(fs.statSync(out).size / 1048576).toFixed(1)}MB) · 버전 ${name} · 번호 ${code}`);
adNotice();
