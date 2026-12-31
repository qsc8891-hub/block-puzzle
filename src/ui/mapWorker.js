// 지도 바닥 화가: 화면과 따로(뒤에서) 바닥 조각을 칠해서 보내 준다. 칠하는 동안에도 스크롤이 멈추지 않는다.
import { MapWorld, CH, X0, X1 } from './mapWorld.js';

let world = null, gen = -1;
self.onmessage = ({ data: m }) => {
  if (m.init) {
    world = new MapWorld(m.init);
    gen = m.gen;
    return;
  }
  if (m.gen !== gen) return;
  try {
    const cv = new OffscreenCanvas(Math.ceil((X1 - X0) * m.res), Math.ceil((CH + 2) * m.res));
    world.paintTo(cv.getContext('2d'), m.i, m.res);
    const bmp = cv.transferToImageBitmap();
    self.postMessage({ gen, i: m.i, low: m.low, bmp }, [bmp]);
  } catch (e) {
    self.postMessage({ gen, fail: String(e) });
  }
};
