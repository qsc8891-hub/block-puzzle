# 다른 말 글꼴 만들기: 사전에 쓴 글자만 뽑아 작은 글꼴 한 개로 (public/fonts/latin·ja·zh-Hant.woff2)
#  python3 scripts/i18n/fonts.py <글꼴 꾸러미 폴더(node_modules/@fontsource가 있는 곳)>
#  꾸러미(무료, OFL)는 저장소에 안 둔다. 임시 폴더에서: npm i --ignore-scripts @fontsource/fredoka @fontsource/mochiy-pop-one @fontsource/chiron-goround-tc
#  ja·zh-Hant.json 사전에 새 글자가 들어가면 다시 만든다. (npm run i18n 이 빠진 글자를 알려 준다)
import sys, os, glob, json, io
from fontTools.ttLib import TTFont
from fontTools import subset, merge

root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
src = os.path.join(sys.argv[1], 'node_modules', '@fontsource')
ASCII = ''.join(chr(c) for c in range(0x20, 0x7f)) + '\u00a0×·…–—‘’“”„«»¡¿•'
LATIN = ''.join(chr(c) for c in range(0xc0, 0x180))
KANA = ''.join(chr(c) for c in range(0x3041, 0x30ff)) + '、。・ー「」『』！？：（）％＋〜～'
TCP = '，。、！？：；（）「」『』％＋～・'
SETS = {
    'latin': ('fredoka', '600', ['en', 'de', 'fr', 'es', 'pt'], ASCII + LATIN),
    'ja': ('mochiy-pop-one', '400', ['ja'], ASCII + KANA),
    'zh-Hant': ('chiron-goround-tc', '800', ['zh-Hant'], ASCII + TCP),
}
CHARS = {}
for out, (pkg, wt, langs, base) in SETS.items():
    want = set(base)
    for l in langs:
        want |= set(''.join(json.load(open(f'{root}/src/i18n/{l}.json', encoding='utf8')).values()))
    want = {ord(c) for c in want if ord(c) >= 0x20}
    parts, have = [], set()
    files = sorted(glob.glob(f'{src}/{pkg}/files/*-{wt}-normal*.woff2'), key=lambda f: ('latin-' not in f, 'latin-ext' in f, f))
    for f in files:
        ft = TTFont(f)
        use = (want - have) & set(ft.getBestCmap())
        if not use: continue
        have |= use
        o = subset.Options(); o.layout_features = []; o.hinting = False; o.notdef_outline = True; o.name_IDs = [0, 1, 2, 13, 14]; o.drop_tables += ['GSUB', 'GPOS', 'GDEF', 'STAT', 'vhea', 'vmtx', 'VORG', 'BASE', 'DSIG', 'gasp', 'meta']
        s = subset.Subsetter(o); s.populate(unicodes=use); s.subset(ft)
        ft.flavor = None
        b = io.BytesIO(); ft.save(b); b.seek(0); parts.append(b)
    font = merge.Merger().merge(parts) if len(parts) > 1 else TTFont(parts[0])
    font.flavor = 'woff2'
    p = f'{root}/public/fonts/{out}.woff2'
    font.save(p)
    miss = ''.join(chr(c) for c in sorted(want - have) if c not in (0x2063,))
    CHARS[out] = ''.join(chr(c) for c in sorted(have))
    print(f'{out}: 글자 {len(have)}개, {os.path.getsize(p)//1024}KB, 글꼴에 없는 글자: {miss or "없음"}')
json.dump(CHARS, open(f'{root}/scripts/i18n/font-chars.json', 'w', encoding='utf8'), ensure_ascii=False, indent=1)  # npm run i18n 이 빠진 글자를 찾을 때 씀
