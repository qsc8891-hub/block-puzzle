// 고른 말의 사전만 불러온다 (모듈 맨 위에서 기다림)
import { LANG } from './lang.js';

const LOADERS = import.meta.glob('./*.json');
async function loadDict(l) {
  if (l === 'ko') return null;
  const f = LOADERS[`./${l}.json`] || LOADERS['./en.json'];
  return f ? (await f()).default : null;
}
export const DICT = await loadDict(LANG);
