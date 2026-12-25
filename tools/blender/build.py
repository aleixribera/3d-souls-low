"""Builds the models named on the command line (all of them by default). See build.sh."""
import importlib
import os
import pathlib
import sys

import bpy  # noqa: F401  (first: it is what makes mathutils importable)

HERE = pathlib.Path(__file__).parent
os.chdir(HERE.parent.parent)
sys.path.insert(0, str(HERE))

MODELS = ['clips', 'player', 'ropehand', 'verger', 'sexton', 'belfry', 'greatbell', 'shaft', 'canon', 'eeler', 'fontbearer', 'cistern', 'maudlin', 'slagman', 'raker', 'foundry', 'delver', 'canary', 'hush', 'lode', 'knell', 'crier', 'bearer', 'quiet',
          'novice', 'fowler', 'pavise', 'censer', 'cantor', 'penitent', 'carillonneur', 'ferryman', 'hammer', 'shotfirer', 'forerunner',
          'spire', 'loft', 'carillon', 'sluices', 'crypts', 'landing', 'yards', 'moulds', 'hammers', 'seam', 'galleries', 'shotworks', 'ashes', 'procession', 'camp']
# Those that are made in one file, from the same parts.
SHARED = {
    **{name: 'rabble' for name in ('novice', 'fowler', 'pavise', 'censer', 'cantor', 'penitent')},
    **{name: 'way' for name in ('spire', 'loft', 'carillon', 'sluices', 'crypts', 'landing', 'yards', 'moulds', 'hammers', 'seam', 'galleries', 'shotworks', 'ashes', 'procession', 'camp')},
    **{name: 'lords' for name in ('carillonneur', 'ferryman', 'hammer', 'shotfirer', 'forerunner')},
}

names = [a for a in sys.argv[1:] if not a.startswith('--')] or MODELS
for folder in ('public/models', 'out/look'):
    pathlib.Path(folder).mkdir(parents=True, exist_ok=True)
for name in names:
    look = '--look' in sys.argv
    if name in SHARED:
        importlib.import_module(SHARED[name]).build(name, look)
    else:
        importlib.import_module(name).build(look=look)
