import { defineConfig } from 'vite';
import fs from 'fs';
import path from 'path';

// 개발 서버 전용: tools/icon.html이 코드로 그린 앱 아이콘·시작 화면을 PNG로 저장하는 곳 (빌드에는 안 들어감)
//  저장할 수 있는 곳은 android/app/src/main/res 와 docs/store 안만
const savePng = {
  name: 'save-png',
  apply: 'serve',
  configureServer(server) {
    server.middlewares.use('/__save-png', (req, res) => {
      let body = '';
      req.on('data', (c) => (body += c));
      req.on('end', () => {
        try {
          const { file, data } = JSON.parse(body);
          const out = path.resolve(file);
          const ok = ['android/app/src/main/res', 'docs/store'].some((d) => out.startsWith(path.resolve(d) + path.sep));
          if (!ok || !out.endsWith('.png')) throw new Error('저장할 수 없는 곳: ' + file);
          fs.mkdirSync(path.dirname(out), { recursive: true });
          fs.writeFileSync(out, Buffer.from(data.replace(/^data:image\/png;base64,/, ''), 'base64'));
          res.end('ok');
        } catch (e) {
          res.statusCode = 400;
          res.end(String(e.message));
        }
      });
    });
  },
};

export default defineConfig({
  base: './',
  server: { host: true, port: 5281 },
  define: { __APP_VERSION__: JSON.stringify(JSON.parse(fs.readFileSync('package.json', 'utf8')).version) },
  build: { target: 'es2022' },
  plugins: [savePng],
});
