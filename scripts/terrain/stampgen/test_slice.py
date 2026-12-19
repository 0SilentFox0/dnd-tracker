import sys
import os
import tempfile
import unittest

import numpy as np
from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import slice as S  # noqa: E402

MAG = (255, 0, 255)


def sheet(shapes, size=512):
    im = Image.new("RGB", (size, size), MAG)
    d = ImageDraw.Draw(im)
    for kind, box, color in shapes:
        getattr(d, kind)(box, fill=color)
    return im


def run(im, hashes=None):
    with tempfile.TemporaryDirectory() as t:
        p = os.path.join(t, "s.png")
        im.save(p)
        rej = []
        return S.slice_sheet(p, hashes if hashes is not None else [], rej), rej


THREE = [
    ("ellipse", (40, 40, 160, 160), (30, 120, 40)),
    ("polygon", [(300, 60), (420, 200), (240, 200)], (150, 90, 40)),
    ("ellipse", (60, 300, 140, 460), (60, 60, 160)),
]


class SliceTest(unittest.TestCase):
    def test_three_shapes_three_stamps(self):
        out, rej = run(sheet(THREE))
        self.assertEqual(len(out), 3, rej)

    def test_edge_touching_rejected(self):
        shapes = THREE[:2] + [("ellipse", (400, 400, 520, 520), (30, 120, 40))]
        out, rej = run(sheet(shapes))
        self.assertEqual(len(out), 2)
        self.assertIn("edge", rej)

    def test_duplicates_rejected(self):
        shapes = [("ellipse", (40, 40, 160, 160), (30, 120, 40)), ("ellipse", (300, 300, 420, 420), (30, 120, 40))]
        out, rej = run(sheet(shapes))
        self.assertEqual(len(out), 1)
        self.assertIn("duplicate", rej)

    def test_no_magenta_fringe(self):
        out, _ = run(sheet(THREE))
        for im in out:
            self.assertLess(S.fringe_ratio(im), 0.001)

    def test_shadow_on_key_removed(self):
        im = sheet([("ellipse", (120, 150, 260, 290), (110, 0, 110)), ("ellipse", (100, 130, 240, 270), (150, 140, 120))])
        out, _ = run(im)
        self.assertEqual(len(out), 1)
        a = np.asarray(out[0].convert("RGBA"))
        vis = a[..., 3] > 128
        self.assertLess((vis & (a[..., 1] < 40)).sum(), 0.01 * vis.sum())

    def test_size_budget_and_dimensions(self):
        out, _ = run(sheet(THREE))
        for im in out:
            self.assertLessEqual(max(im.size), S.MAX_SIDE)
            self.assertLessEqual(len(S.to_webp(im)), S.MAX_BYTES)

    def test_from_png_rejects_opaque_rectangle(self):
        with tempfile.TemporaryDirectory() as t:
            Image.new("RGBA", (100, 100), (230, 220, 200, 255)).save(f"{t}/00.png")
            rej = []
            self.assertIsNone(S.convert_png(f"{t}/00.png", [], rej))
            self.assertEqual(rej, ["rectangle"])

    def test_from_png_despills_and_trims(self):
        im = Image.new("RGBA", (200, 200), (0, 0, 0, 0))
        d = ImageDraw.Draw(im)
        d.ellipse((50, 50, 150, 150), fill=(250, 20, 250, 255))
        d.ellipse((53, 53, 147, 147), fill=(40, 120, 50, 255))
        with tempfile.TemporaryDirectory() as t:
            im.save(f"{t}/00.png")
            rej = []
            out = S.convert_png(f"{t}/00.png", [], rej)
        self.assertIsNotNone(out, rej)
        self.assertLess(max(out.size), 120)


if __name__ == "__main__":
    unittest.main()
