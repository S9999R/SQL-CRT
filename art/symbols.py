# Draws the few relational algebra symbols that VT323 does not have and writes them as a small pixel font.
# Run: python art/symbols.py prototype/vendor/symbols.woff2   (needs fonttools and brotli)
import sys
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
W, H, LEFT = 40, 56, 20                                          # one dot in font units; VT323 letters are 400 wide
# nine dots wide; the last row stands on the line, rows after "_" hang below it
ART = {
 'σ': '..####### .######## ##...##.. ##...##.. ##...##.. ##...##.. .#####...',
 'π': '######### ######### ..##.##.. ..##.##.. ..##.##.. ..##.##.. .##...##.',
 'ρ': '..#####.. .##...##. .##...##. .##...##. .##...##. .######.. .##...... _ .##...... .##......',
 '∪': '##.....## ##.....## ##.....## ##.....## ##.....## ##.....## .##...##. ..#####..',
 '∩': '..#####.. .##...##. ##.....## ##.....## ##.....## ##.....## ##.....## ##.....##',
 '⋈': '#.......# ##.....## #.#...#.# #..#.#..# #...#...# #..#.#..# #.#...#.# ##.....## #.......#',
 '⟕': '###....## ..##...## ..#.#.#.# ..#..#..# ..#..#..# ..#.#.#.# ..##...## ###....##',
 '⟖': '##....### ##...##.. #.#.#.#.. #..#..#.. #..#..#.. #.#.#.#.. ##...##.. ##....###',
 '⟗': '###...### ..#...#.. ..##.##.. ..#.#.#.. ..#.#.#.. ..##.##.. ..#...#.. ###...###',
 'ℱ': '..####### .##..##.. ##...##.. ....##... ...#####. ...##.... #..##.... #.##..... .##......',
 '→': '.....#... .....##.. ######### ######### .....##.. .....#... ......... .........',
 '←': '...#..... ..##..... ######### ######### ..##..... ...#..... ......... .........',
 '≤': '......##. ....##... ..##..... ..##..... ....##... ......##. ......... .#######.',
 '≥': '.##...... ...##.... .....##.. .....##.. ...##.... .##...... ......... .#######.',
 '≠': '......##. .####### .....##.. ....##... .######## ..##..... .##......',
}
def glyph(art):
    pen, up, _, down = TTGlyphPen(None), *art.partition('_'); rows = [(r, i) for i, r in enumerate(reversed(up.split()))] + [(r, -1 - i) for i, r in enumerate(down.split())]
    for row, y in rows:
        x = 0
        while x < len(row):                                      # one box for each run of dots
            if row[x] == '.': x += 1; continue
            end = x
            while end < len(row) and row[end] == '#': end += 1
            a, b, c, d = LEFT + x * W, y * H, LEFT + end * W, (y + 1) * H; pen.moveTo((a, b)); pen.lineTo((a, d)); pen.lineTo((c, d)); pen.lineTo((c, b)); pen.closePath(); x = end
    return pen.glyph()
names = {c: f'uni{ord(c):04X}' for c in ART}; order = ['.notdef', *names.values()]; fb = FontBuilder(1000, isTTF=True)
fb.setupGlyphOrder(order); fb.setupCharacterMap({ord(c): n for c, n in names.items()}); fb.setupGlyf({'.notdef': TTGlyphPen(None).glyph(), **{names[c]: glyph(a) for c, a in ART.items()}})
fb.setupHorizontalMetrics({n: (400, LEFT) for n in order}); fb.setupHorizontalHeader(ascent=800, descent=-200); fb.setupNameTable({'familyName': 'Symbols', 'styleName': 'Regular'}); fb.setupOS2(sTypoAscender=800, usWinAscent=1040, usWinDescent=200); fb.setupPost(isFixedPitch=1)
fb.font.flavor = 'woff2'; fb.font.save(sys.argv[1]); print(len(ART), 'symbols')
