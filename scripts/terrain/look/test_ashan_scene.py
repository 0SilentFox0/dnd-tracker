import importlib.util
import os
import tempfile

import unittest
from PIL import Image

spec = importlib.util.spec_from_file_location('ashan_scene', os.path.join(os.path.dirname(__file__), 'ashan-scene.py'))
mod = importlib.util.module_from_spec(spec)
spec.loader.exec_module(mod)


def styles(root, ink_alpha):
    os.makedirs(os.path.join(root, 'ink'))
    Image.new('RGBA', (10, 10), (0, 0, 0, ink_alpha)).save(os.path.join(root, 'ink', 'a.png'))
    return {'color': {'c': {'variants': ['/x.png']}}, 'ink': {'c': {'variants': ['/ink/a.png']}}}


class Check(unittest.TestCase):
    def test_missing_variant_fails(self):
        with tempfile.TemporaryDirectory() as root:
            with self.assertRaisesRegex(ValueError, 'out of range'):
                mod.check_variant('c', 1, styles(root, 0), root)

    def test_paper_ink_variant_fails(self):
        with tempfile.TemporaryDirectory() as root:
            with self.assertRaisesRegex(ValueError, 'paper rectangle'):
                mod.check_variant('c', 0, styles(root, 255), root)

    def test_valid_variant_passes(self):
        with tempfile.TemporaryDirectory() as root:
            mod.check_variant('c', 0, styles(root, 0), root)


if __name__ == '__main__':
    unittest.main()
