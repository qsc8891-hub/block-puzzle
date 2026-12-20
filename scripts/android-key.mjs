// 마총사 scripts/android-key.mjs를 가져옴. 출시용 서명 열쇠 만들기 (한 번만): npm run android:key
//  · 비밀번호는 사용자가 이 창에 직접 입력 (화면엔 * 로만, 영어·숫자 6자 이상)
//  · 만드는 곳(저장소 밖): <사용자 폴더>/.blockpuzzle/upload-key.jks + upload-key.properties
//  · 이 열쇠 = '올리기 열쇠'(upload key). 앱의 진짜 서명은 구글이 보관(Play 앱 서명) → 잃어버려도 플레이 콘솔에서 바꿀 수 있지만 번거로움 → 꼭 백업
//  · 이미 있으면 덮어쓰지 않음 (잘못 덮으면 그 뒤로 업데이트를 못 올림)
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { androidEnv, keyDir, keyProps } from './android-env.mjs';

const jks = path.join(keyDir, 'upload-key.jks');
if (fs.existsSync(keyProps) || fs.existsSync(jks)) {
  console.log(`\n이미 서명 열쇠가 있어요: ${keyDir}\n(덮어쓰지 않아요. 새로 만들려면 그 폴더를 직접 옮긴 뒤 다시 돌려 주세요.)`);
  process.exit(0);
}
if (!process.stdin.isTTY) {
  console.error('터미널 창에서 돌려 주세요 (비밀번호를 입력해야 해요).');
  process.exit(1);
}

function ask(q) {
  return new Promise((res) => {
    process.stdout.write(q);
    const stdin = process.stdin;
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding('utf8');
    let s = '';
    const on = (chunk) => {
      for (const ch of chunk) {
        if (ch === '\r' || ch === '\n') {
          stdin.setRawMode(false);
          stdin.pause();
          stdin.off('data', on);
          process.stdout.write('\n');
          return res(s);
        }
        if (ch === '\u0003') {
          process.stdout.write('\n그만뒀어요.\n');
          process.exit(1);
        }
        if (ch === '\u007f' || ch === '\b') {
          if (s.length) {
            s = s.slice(0, -1);
            process.stdout.write('\b \b');
          }
          continue;
        }
        s += ch;
        process.stdout.write('*');
      }
    };
    stdin.on('data', on);
  });
}

console.log('\n출시용 서명 열쇠를 만들어요. 비밀번호를 정해 주세요.');
console.log('· 영어·숫자로 6자 이상 (한글 X) · 어딘가에 꼭 적어 두세요\n');
let pw;
for (;;) {
  pw = await ask('비밀번호: ');
  if (pw.length < 6 || /[^\x21-\x7e]/.test(pw)) {
    console.log('영어·숫자·기호로 6자 이상, 띄어쓰기 없이 다시 입력해 주세요.\n');
    continue;
  }
  const again = await ask('한 번 더: ');
  if (again === pw) break;
  console.log('두 번 입력한 것이 달라요. 다시 해 주세요.\n');
}

const env = androidEnv({ sdk: false });
const keytool = path.join(env.JAVA_HOME, 'bin', process.platform === 'win32' ? 'keytool.exe' : 'keytool');
fs.mkdirSync(keyDir, { recursive: true });
execFileSync(
  keytool,
  ['-genkeypair', '-keystore', jks, '-storetype', 'PKCS12', '-alias', 'upload', '-keyalg', 'RSA', '-keysize', '2048', '-validity', '10000',
   '-storepass:env', 'MJ_KEY_PW', '-keypass:env', 'MJ_KEY_PW', '-dname', 'CN=Block Puzzle, O=Rootforest Games, C=KR'],
  { stdio: ['ignore', 'ignore', 'inherit'], env: { ...env, MJ_KEY_PW: pw } },
);
const esc = (s) => s.replace(/\\/g, '\\\\');
fs.writeFileSync(
  keyProps,
  `# 출시용 서명 열쇠 (npm run android:key가 만듦). 절대 git·메신저에 올리지 않기\nstoreFile=${esc(jks.replace(/\\/g, '/'))}\nstorePassword=${esc(pw)}\nkeyAlias=upload\nkeyPassword=${esc(pw)}\n`,
);
console.log(`\n다 만들었어요: ${keyDir}`);
console.log('· 이 폴더(upload-key.jks · upload-key.properties)를 USB나 개인 클라우드에 한 벌 백업해 두세요.');
console.log('· 다른 컴퓨터에서 앱을 올릴 때도 이 폴더를 같은 자리에 두면 돼요.');
