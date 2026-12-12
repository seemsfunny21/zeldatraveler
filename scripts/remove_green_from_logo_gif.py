from PIL import Image, ImageSequence
from collections import deque
from pathlib import Path

path = Path("gifs/zeldalogowalking.gif")
source = Image.open(path)
frames = []
durations = []

def is_green_background(pixel):
    r, g, b, a = pixel
    return a > 0 and g >= 70 and g - max(r, b) >= 38 and g >= r * 1.22 and g >= b * 1.22

for frame in ImageSequence.Iterator(source):
    rgba = frame.convert("RGBA")
    w, h = rgba.size
    px = rgba.load()
    seen = bytearray(w * h)
    q = deque()

    # Flood-fill only green-dominant pixels connected to the canvas edge.
    for x in range(w):
        for y in (0, h - 1):
            i = y * w + x
            if not seen[i] and is_green_background(px[x, y]):
                seen[i] = 1
                q.append((x, y))
    for y in range(h):
        for x in (0, w - 1):
            i = y * w + x
            if not seen[i] and is_green_background(px[x, y]):
                seen[i] = 1
                q.append((x, y))

    while q:
        x, y = q.popleft()
        for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
            if 0 <= nx < w and 0 <= ny < h:
                i = ny * w + nx
                if not seen[i] and is_green_background(px[nx, ny]):
                    seen[i] = 1
                    q.append((nx, ny))

    # Remove the connected green screen and green spill on its immediate edge.
    for y in range(h):
        for x in range(w):
            i = y * w + x
            if seen[i]:
                px[x, y] = (0, 0, 0, 0)
            else:
                r, g, b, a = px[x, y]
                near_key = any(
                    0 <= nx < w and 0 <= ny < h and seen[ny * w + nx]
                    for nx, ny in ((x-1,y),(x+1,y),(x,y-1),(x,y+1))
                )
                if near_key and g > max(r, b) + 22:
                    # Decontaminate the green fringe without affecting interior pixels.
                    px[x, y] = (min(255, r + (g-r)//3), max(r, min(g, b + 8)), b, 255)

    # GIF supports binary transparency; reserve palette index 0 for transparent pixels.
    alpha = rgba.getchannel("A")
    rgb = Image.new("RGB", rgba.size, (0, 0, 0))
    rgb.paste(rgba.convert("RGB"), mask=alpha)
    pal = rgb.quantize(colors=255, method=Image.Quantize.MEDIANCUT)
    palette = [0, 0, 0] + (pal.getpalette() or [])[: 255 * 3]
    palette += [0] * (768 - len(palette))
    pal.putpalette(palette)
    mask = alpha.point(lambda a: 255 if a >= 128 else 0)
    # Force transparent pixels to palette index 0; visible palette indices start at 1.
    indexed = pal.point(lambda p: p + 1)
    indexed.paste(0, mask=mask.point(lambda a: 255 - a))
    indexed.info["transparency"] = 0
    indexed.info["duration"] = frame.info.get("duration", source.info.get("duration", 100))
    frames.append(indexed)
    durations.append(frame.info.get("duration", source.info.get("duration", 100)))

if not frames:
    raise RuntimeError("No frames found in source GIF")

frames[0].save(
    path,
    save_all=True,
    append_images=frames[1:],
    duration=durations,
    loop=source.info.get("loop", 0),
    transparency=0,
    disposal=2,
    optimize=False,
)
print(f"Processed {len(frames)} frames at {frames[0].size[0]}x{frames[0].size[1]}")

# Keep this script deterministic so repeated runs produce the same transparent sprite.

# Re-run with serialized workflow after the initial parallel attempts.
