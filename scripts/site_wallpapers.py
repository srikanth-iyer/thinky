"""The wallpapers behind the website's own pictures (site/shots/add-*.png), drawn here so they are nobody
else's: hills and folds from sums of sine waves, in thinky's reds, cream and plum. Writes them as .jpg.
Needs numpy and Pillow. Usage: site_wallpapers.py [out folder]   (default dev/site-wallpapers)"""
import sys
import numpy as np
from PIL import Image

OUT = sys.argv[1] if len(sys.argv) > 1 else "dev/site-wallpapers"


def rgb(h):
    return np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], float)


class Canvas:
    """A picture drawn at twice its size (smooth edges). Positions are parts of its width and height."""

    def __init__(self, w, h, sky, zoom=1.0):
        self.w, self.h, self.out = w * 2, h * 2, (w, h)
        self.x, self.y = np.linspace(0, zoom, self.w), np.linspace(0, 1, self.h)[:, None]
        ys, cs = [s[0] for s in sky], np.array([rgb(s[1]) for s in sky])
        self.img = np.stack([np.interp(self.y[:, 0], ys, cs[:, k]) for k in range(3)], -1)[:, None, :].repeat(self.w, 1)

    def ridge(self, seed, base, amp):
        r = np.random.default_rng(seed)
        waves = [np.sin(2 * np.pi * (self.x * k * r.uniform(.55, .95) + r.random())) * r.uniform(.5, 1) / k ** 1.6 for k in range(1, 9)]
        return base + amp * sum(waves) / 1.6

    def below(self, line, top, bottom, deep=.35, shadow=0.0):
        d = self.y - line[None, :]  # (how far below the line)
        if shadow:  # what is above it, a little darker next to it
            self.img = self.img * (1 - shadow * np.exp(-np.clip(-d, 0, None) / .022) * (d < 0))[..., None]
        a, t = np.clip(d * self.h + .5, 0, 1)[..., None], np.clip(d / deep, 0, 1)[..., None]
        self.img = self.img * (1 - a) + (rgb(top) * (1 - t) + rgb(bottom) * t) * a

    def sun(self, cx, cy, r, colour, glow, much):
        d = np.hypot((np.linspace(0, 1, self.w)[None, :] - cx) * self.w, (self.y - cy) * self.h)
        self.img += (rgb(glow) - self.img) * (np.exp(-(d / (r * 3.6)) ** 1.3) * much)[..., None]
        a = np.clip(r - d + .5, 0, 1)[..., None]
        self.img = self.img * (1 - a) + rgb(colour) * a

    def stars(self, n, down):
        r = np.random.default_rng(4)
        for _ in range(n):
            cx, cy, s = int(r.integers(8, self.w - 8)), 8 + int(r.random() ** 1.6 * self.h * down), r.uniform(.8, 1.7)
            yy, xx = np.mgrid[cy - 6:cy + 7, cx - 6:cx + 7]
            g = np.exp(-((xx - cx) ** 2 + (yy - cy) ** 2) / (2 * s * s))[..., None] * r.uniform(.25, .75)
            self.img[yy, xx] = self.img[yy, xx] * (1 - g) + np.array([255, 240, 225]) * g

    def save(self, name):
        grain = np.random.default_rng(7).normal(0, 1.1, (self.h, self.w, 1))  # (no bands in the sky)
        Image.fromarray(np.clip(self.img + grain, 0, 255).astype("uint8")).resize(self.out, Image.LANCZOS).save(f"{OUT}/{name}.jpg", quality=90)


def morning():
    c = Canvas(1280, 800, [(0, "#e9b48f"), (.30, "#f2c9a4"), (.55, "#f8dfc0"), (1, "#f8dfc0")])
    c.sun(.69, .50, 92, "#fff3dc", "#ffe9c4", .7)
    for s, b, a, t, m in [(3, .56, .035, "#e8ad88", "#f0c5a2"), (11, .63, .045, "#d98a66", "#e6a985"), (5, .71, .05, "#bb5f45", "#cf8264"),
                          (21, .80, .05, "#85405a", "#a45a62"), (8, .90, .045, "#4b2c48", "#5d3550")]:
        c.below(c.ridge(s, b, a), t, m)
    c.save("morning")


def dusk(name, w, h, zoom, sun, down=0.0):
    """The same evening for the computer and the phone; `down` moves the hills lower."""
    c = Canvas(w, h, [(0, "#3a2742"), (.28 + down, "#6d3b56"), (.48 + down, "#b8584f"), (.62 + down, "#e89566"), (1, "#f0b27c")], zoom)
    c.stars(90, .34)
    c.sun(sun[0], sun[1], 70, "#ffe3b8", "#ffc98d", .6)
    for s, b, a, t, m in [(13, .64, .035, "#c06a55", "#d98662"), (6, .72, .05, "#8a4452", "#a45955"), (17, .81, .05, "#532e47", "#6b3a4c"),
                          (9, .91, .04, "#2a1c2f", "#352338")]:
        c.below(c.ridge(s, b + down, a * (.6 if h > w else 1)), t, m)
    c.save(name)


def paper():
    c = Canvas(1280, 800, [(0, "#a9b8a0"), (.5, "#b9c5ae"), (1, "#c9d2bd")])
    for p, b, a, f, tilt, t, m in [(.10, .42, .07, .8, -.16, "#e9dcc3", "#dccaa9"), (.42, .55, .075, .9, -.10, "#e2a57e", "#d58f68"),
                                   (.75, .69, .07, .8, .06, "#c4553a", "#b1452d"), (.20, .83, .06, 1., -.04, "#6f2f3c", "#5a2634")]:
        line = b + a * np.sin(2 * np.pi * (c.x * f + p)) + a * .35 * np.sin(2 * np.pi * (c.x * f * 2.1 + p * 3)) + tilt * (c.x - .5)
        c.below(line, t, m, .3, .30)
    c.save("paper")


morning()
paper()
dusk("dusk", 1280, 800, 1.0, (.30, .60))
dusk("dusk-phone", 1080, 2400, .55, (.68, .50), -.10)
