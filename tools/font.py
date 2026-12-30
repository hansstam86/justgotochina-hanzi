"""Cuts the pixel font down to the characters the game uses. python tools/font.py <fusion-pixel zh_hans .ttf> (needs fonttools, brotli)"""
import sys, glob, subprocess
text = ''.join(open(f).read() for f in ['index.html', *glob.glob('js/*.js')]) + 'āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜüĀÁǍÀ★▶←→↑↓“”‘’…·'
text = ''.join(sorted({c for c in text if ord(c) >= 32} | {chr(i) for i in range(32, 127)}))
subprocess.run([sys.executable, '-m', 'fontTools.subset', sys.argv[1], '--text=' + text, '--flavor=woff2', '--output-file=fonts/pixel.woff2'], check=True)
from fontTools.ttLib import TTFont
have = TTFont('fonts/pixel.woff2').getBestCmap(); print('missing:', [c for c in text if ord(c) not in have])
