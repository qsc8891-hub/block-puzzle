// 화면 크기: 게임 안 좌표는 가로 540, 세로 960이 기본 (세로 화면).
// 폰이 9:16보다 길면 위아래로 더 보여 준다 (EXTRA). 판·창은 가운데 그대로, 위 칸(TOP)·아래 칸(BOT)은 화면 끝에 붙인다.
// 실제로 그리는 해상도는 기기 화면에 맞춰 ZOOM배로 키운다 (도형·글자가 흐려지지 않게). 카메라가 ZOOM배 확대한다.
export const W = 540;
export const H = 960;
const MAX_EXTRA = 400; // 이보다 더 긴 화면은 위아래를 비운다

export let EXTRA = 0; // 기본보다 더 보이는 세로 길이 (게임 좌표)
export let TOP = 0; // 화면 맨 위의 y (길면 0보다 작음)
export let BOT = H; // 화면 맨 아래의 y
export let ZOOM = 1;

// main.js가 게임을 만들기 전에 한 번 부른다 (게임 틀 크기, CSS 픽셀)
export function measure(w = window.innerWidth, h = window.innerHeight) {
  EXTRA = Math.max(0, Math.min(MAX_EXTRA, Math.round((W * h) / w - H)));
  EXTRA -= EXTRA % 2;
  TOP = -EXTRA / 2;
  BOT = H + EXTRA / 2;
  const fit = Math.min(w / W, h / (H + EXTRA));
  ZOOM = Math.round(Math.min(3, Math.max(1, fit * (window.devicePixelRatio || 1))) * 100) / 100;
}
if (typeof window !== 'undefined') measure(); // 뒤에서 도는 지도 화가(mapWorker.js)에는 화면이 없다

export function setupCamera(scene) {
  const cam = scene.cameras.main;
  cam.setZoom(ZOOM);
  cam.centerOn(W / 2, H / 2);
  return cam;
}
