// 테마: 블록 색·판·게임 배경을 바꾼다. 숫자(색, 여는 조건)는 data/themes.json.
import data from '../../data/themes.json';
import { Save } from '../save.js';
import { BLOCK_HEX, BOARD_LOOK } from '../ui/icons.js';
import { BLOCK_COLORS } from '../ui/kit.js';
import * as E from './economy.js';

export const THEMES = data.themes;

export function current() {
  return THEMES.find((t) => t.id === Save.data.theme && owned(t)) || THEMES[0];
}

// 가지고 있나: 처음부터 / 그 레벨을 깸 / 코인으로 샀음
export function owned(t) {
  const u = t.unlock;
  if (u.free) return true;
  if (u.level) return Save.data.cleared >= u.level;
  return (Save.data.themesOwned || []).includes(t.id);
}

export function buy(t) {
  if (owned(t) || !t.unlock.coins) return false;
  if (!E.spendCoins(t.unlock.coins)) return false;
  Save.data.themesOwned = [...(Save.data.themesOwned || []), t.id];
  Save.write();
  return true;
}

export function use(t) {
  if (!owned(t)) return false;
  Save.data.theme = t.id;
  Save.write();
  return true;
}

// 화면을 만들기 전에 부른다. 테마가 바뀌었으면 블록·빈칸·효과 그림을 지워서 새 색으로 다시 칠하게 한다.
let applied = null;
const SHARED = ['slot', 'fx_glow', ...[1, 2, 3, 4, 5, 6, 7].flatMap((i) => ['blk' + i, 'fx_shard' + i, 'fx_glow' + i])];
export function applyTheme(scene) {
  const t = current();
  t.blocks.forEach((c, i) => {
    BLOCK_HEX[i + 1] = c;
    BLOCK_COLORS[i + 1] = parseInt(c.slice(1), 16);
  });
  BOARD_LOOK.slot = t.slot;
  if (applied !== null && applied !== t.id) for (const k of SHARED) if (scene.textures.exists(k)) scene.textures.remove(k);
  applied = t.id;
  return t;
}
