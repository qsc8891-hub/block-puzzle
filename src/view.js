// 화면 크기: 게임 안 좌표는 항상 540 x 960 (세로).
// 실제로 그리는 해상도는 기기 화면에 맞춰 ZOOM배로 키운다 (도형·글자가 흐려지지 않게). 카메라가 ZOOM배 확대한다.
export const W = 540;
export const H = 960;
const fit = Math.min(window.innerWidth / W, window.innerHeight / H);
export const ZOOM = Math.round(Math.min(3, Math.max(1, fit * (window.devicePixelRatio || 1))) * 100) / 100;

export function setupCamera(scene) {
  const cam = scene.cameras.main;
  cam.setZoom(ZOOM);
  cam.centerOn(W / 2, H / 2);
  return cam;
}
