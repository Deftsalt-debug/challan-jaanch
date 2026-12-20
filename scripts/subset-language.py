"""Build the small Hindi switch face from the bundled Devanagari font.

Optional maintainer script, tested with fonttools 4.61.1 and Brotli 1.2.0.
Ordinary development uses the committed WOFF2 and needs only npm.
"""
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

ROOT = Path(__file__).resolve().parents[1]
FONT = (ROOT / 'node_modules/@fontsource-variable/noto-sans-devanagari/files'
        / 'noto-sans-devanagari-devanagari-wght-normal.woff2')
OUT = ROOT / 'app/fonts/language-switch.woff2'
TEXT = 'हिन्दी'


def main():
    with TTFont(FONT, recalcTimestamp=False) as font:
        instantiateVariableFont(font, {'wght': 620}, inplace=True)
        options = subset.Options()
        options.name_IDs = [0, 1, 2, 3, 4, 5, 6, 8, 9, 11, 13, 14]
        options.layout_features = ['*']
        reducer = subset.Subsetter(options=options)
        reducer.populate(text=TEXT)
        reducer.subset(font)
        # Retain authorship and the OFL. Give the subset its own family and ID.
        names = {1: 'Jaanch Switch', 2: 'Regular', 3: 'JaanchSwitch-620-1',
                 4: 'Jaanch Switch', 6: 'JaanchSwitch-Regular'}
        for item in font['name'].names:
            if item.nameID in names:
                item.string = names[item.nameID].encode(item.getEncoding())
        if not all(ord(ch) in font.getBestCmap() for ch in TEXT):
            raise RuntimeError('The font is missing part of the Hindi label')
        OUT.parent.mkdir(exist_ok=True)
        font.flavor = 'woff2'
        font.save(OUT)
    print(f'{OUT.name} · {OUT.stat().st_size} bytes')


if __name__ == '__main__':
    main()
