# Город на снимке или ещё экран загрузки? python3 test/screen.py снимок.bmp
# Фон загрузки одинаков по вертикали, у города внизу экрана цвета в столбцах разные.
import struct, sys
b = open(sys.argv[1], 'rb').read()
off, w, h, bpp = struct.unpack('<I', b[10:14])[0], *struct.unpack('<ii', b[18:26]), struct.unpack('<H', b[28:30])[0] // 8
row = (w * bpp + 3) // 4 * 4; H = abs(h); ys = range(int(H * .8), int(H * .97), 8)
g = lambda x, y: b[off + (y if h < 0 else H - 1 - y) * row + x * bpp + 1]
spread = [max(c) - min(c) for c in ([g(w * k // 12, y) for y in ys] for k in range(1, 12))]
n = sum(s > 40 for s in spread); print('столбцов с деталями', n, 'из 11'); sys.exit(n < 5)
