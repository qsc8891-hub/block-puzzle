// 마총사 scripts/android-emu.mjs를 가져옴. 가짜 폰(에뮬레이터)에서 앱 시험: npm run android:emu  [-- --no-build]
//  ① 가짜 폰 'majongsa_phone'(안드로이드 15, 1080×2400)이 안 켜져 있으면 켜고 다 뜰 때까지 기다림
//  ② 시험용 앱을 만들어(build-android, --no-build면 건너뜀) 깔고 켬
//  화면 사진: adb exec-out screencap -p > 사진.png · 누르기: adb shell input tap x y (x·y는 1080×2400 기준)
//  준비(한 번, 11월 21일에 함): SDK 'emulator' · 'system-images;android-35;google_apis;x86_64' · 가짜 폰 만들기(avdmanager -d pixel_7)
//   + 가속 도우미(Android Emulator hypervisor driver, 관리자 허락이 필요해 사용자가 설치)
import fs from 'fs';
import path from 'path';
import { spawn, execFileSync } from 'child_process';
import { root, androidEnv, execSyncInherit } from './android-env.mjs';

const AVD = process.env.AVD || 'majongsa_phone'; // 마총사와 같은 가짜 폰을 같이 씀
const env = androidEnv();
const adb = path.join(env.ANDROID_HOME, 'platform-tools', process.platform === 'win32' ? 'adb.exe' : 'adb');
const emu = path.join(env.ANDROID_HOME, 'emulator', process.platform === 'win32' ? 'emulator.exe' : 'emulator');
const sh = (...a) => {
  try {
    return execFileSync(adb, a, { env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return '';
  }
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

if (!/emulator-\d+\s+device/.test(sh('devices'))) {
  if (!fs.existsSync(emu)) throw new Error('가짜 폰 프로그램이 없어요 (SDK emulator).');
  console.log('가짜 폰을 켜요…');
  spawn(emu, ['-avd', AVD, '-no-snapshot-save', '-no-boot-anim'], { env, detached: true, stdio: 'ignore' }).unref();
}
for (let i = 0; i < 120 && sh('shell', 'getprop', 'sys.boot_completed') !== '1'; i++) await sleep(2000);
if (sh('shell', 'getprop', 'sys.boot_completed') !== '1') throw new Error('가짜 폰이 4분 안에 안 켜졌어요.');
console.log('가짜 폰 켜짐');

if (!process.argv.includes('--no-build')) execSyncInherit('node scripts/build-android.mjs', root, env);
const apk = path.join(root, 'apk', '블록퍼즐_시험.apk');
execFileSync(adb, ['install', '-r', apk], { env, stdio: 'inherit' });
sh('shell', 'am', 'start', '-n', 'com.rootforestgames.blockpuzzle/.MainActivity');
console.log('게임을 켰어요.');
