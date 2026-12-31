// 문의하기: 폰의 메일 앱을 열어 받는 사람·제목·확인에 필요한 정보(버전·말·레벨)를 미리 적어 준다.
import app from '../../data/app.json';
import { Save } from '../save.js';
import { LANG, tr } from '../i18n/index.js';

export const VERSION = __APP_VERSION__;

export function openMail() {
  const phone = /Android [\d.]+/.exec(navigator.userAgent)?.[0] || '';
  const info = [`v${VERSION}`, LANG, `Lv.${Save.data.cleared || 0}`, phone].filter(Boolean).join(' / ');
  const body = `${tr('여기에 내용을 적어 주세요.')}\n\n\n----------\n${info}`;
  window.location.href = `mailto:${app.contactMail}?subject=${encodeURIComponent(tr('블록 퍼즐 문의'))}&body=${encodeURIComponent(body)}`;
}
