// 안드로이드 시험용 앱(APK) 만들기: npm run build:android  → apk/블록퍼즐_시험.apk (폰에 직접 설치)
//  순서: 안드로이드용 게임 빌드(dist-android) → npx cap sync android(게임 파일을 앱 안으로) → gradlew assembleDebug
//  준비물(이 맥에 있음): 자바 JDK 21(brew openjdk@21) · 안드로이드 SDK(~/Library/Android/sdk)
//  플레이 콘솔에 올릴 출시용은 npm run build:aab
import fs from 'fs';
import path from 'path';
import { root, androidEnv, buildWeb, gradle, adNotice } from './android-env.mjs';

const env = androidEnv();
buildWeb(env);
gradle('assembleDebug', env);
const apk = path.join(root, 'android', 'app', 'build', 'outputs', 'apk', 'debug', 'app-debug.apk');
fs.mkdirSync(path.join(root, 'apk'), { recursive: true });
const out = path.join(root, 'apk', '블록퍼즐_시험.apk');
fs.copyFileSync(apk, out);
console.log(`\n앱 파일: ${out} (${(fs.statSync(out).size / 1048576).toFixed(1)}MB)`);
adNotice();
