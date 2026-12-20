// 안드로이드 빌드 공용 (마총사 scripts/android-env.mjs를 가져옴): 자바(JDK 21)·안드로이드 SDK 자리 찾기
import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import { fileURLToPath } from 'url';

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'); // 폴더 이름이 한글이라 URL 글자를 풀어서

export function androidEnv({ sdk = true } = {}) {
  const env = { ...process.env };
  if (!env.JAVA_HOME) {
    const base = '/Library/Java/JavaVirtualMachines';
    const jdk = fs.existsSync(base) && fs.readdirSync(base).filter((d) => /21/.test(d)).sort().pop();
    const brew = '/opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home';
    if (jdk) env.JAVA_HOME = path.join(base, jdk, 'Contents', 'Home');
    else if (fs.existsSync(brew)) env.JAVA_HOME = brew;
  }
  if (!env.JAVA_HOME || !fs.existsSync(env.JAVA_HOME)) throw new Error('자바(JDK 21)를 못 찾았어요. JAVA_HOME을 정해 주세요.');
  if (!sdk) return env; // 서명 열쇠 만들기는 자바만
  if (!env.ANDROID_HOME) env.ANDROID_HOME = path.join(env.HOME || '', 'Library', 'Android', 'sdk');
  if (!fs.existsSync(env.ANDROID_HOME)) throw new Error(`안드로이드 SDK를 못 찾았어요 (${env.ANDROID_HOME}).`);
  // gradle이 SDK 자리를 알게 (이 파일은 git에 안 올라감)
  fs.writeFileSync(path.join(root, 'android', 'local.properties'), 'sdk.dir=' + env.ANDROID_HOME + '\n');
  return env;
}

// 서명 열쇠 자리 (저장소 밖): <사용자 폴더>/.blockpuzzle
export const keyDir = path.join(process.env.HOME || '', '.blockpuzzle');
export const keyProps = process.env.BLOCKPUZZLE_KEY_PROPS || path.join(keyDir, 'upload-key.properties');

export function execSyncInherit(cmd, cwd, env) {
  return execSync(cmd, { stdio: 'inherit', cwd, env });
}

// 게임 빌드(안드로이드용, VITE_PLATFORM=android) → 앱 안으로 옮기기
export function buildWeb(env) {
  execSyncInherit('npx vite build --outDir dist-android --emptyOutDir', root, { ...env, VITE_PLATFORM: 'android' });
  execSyncInherit('npx cap sync android', root, env);
}

export function gradle(task, env) {
  execSyncInherit('./gradlew ' + task, path.join(root, 'android'), env);
}

// 광고가 시험 광고인지 진짜 광고인지 늘 알려 줌 (data/app.json admob.testing)
export function adNotice() {
  const ads = JSON.parse(fs.readFileSync(path.join(root, 'data', 'app.json'), 'utf8')).admob || {};
  console.log(ads.testing ? '광고: 구글 시험 광고로 만들었어요 (출시판은 data/app.json admob을 진짜 번호로)' : '광고: 진짜 광고로 만들었어요');
}
