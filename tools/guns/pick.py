"""Writes the `guns` option (end of each barrel) in web/models/*.json, for the gunfire shown by web/gunfire.js.

    pip install numpy scipy
    python3 tools/guns/pick.py

find.py lists what looks like a barrel in a model: thin, round, pointing forward, nothing in front of it.
It can't tell a gun from an antenna or a pipe, so PICKS keeps, by eye, the guns that count: those of the
pilot first, the turrets when they are most of the armament. A number is an index in find.py's list;
[x, y, z, width] is a gun it misses (square or ribbed barrel). [] : no gun drawn, or missiles only.
After changing a model, look at its list again: the indexes may have moved.
"""
import json, os, re, sys
from multiprocessing import Pool

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import find

MODELS = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'web', 'models')
both = lambda x, y, z, w: [[-x, y, z, w], [x, y, z, w]]

PICKS = {
    'aegis-gladius': [0, 3, 4], 'anvil-asgard': [2, 3, 6, 7, 8, 9],
    'ares-inferno': [[-4.1, 0.72, 13.34, 0.9]], 'ares-ion': [[-4.1, 0.72, 13.2, 0.7]],
    'argo-mole': [2, 3], 'arrow': [1, 2, 3, 4], 'aurora-mk-ii': [4, 5, 6, 7],
    'avenger-stalker': [0, 2, 3], 'avenger-titan': [0, 2, 3], 'avenger-warlock': [0, 2, 3],
    'ballista': [0, 1], 'ballista-dunestalker': [0, 1], 'ballista-snowblind': [0, 1],
    'blade': [0, 1], 'buccaneer': [4, 5, 6, 9, 10], 'c8-pisces': [0, 1], 'c8r-pisces': [0, 1],
    'carrack': [10, 11, 52, 53], 'carrack-expedition': [10, 11, 52, 53],
    'caterpillar': [2, 3, 14, 15], 'caterpillar-best-in-show': [2, 3, 14, 15], 'caterpillar-pirate': [2, 3, 14, 15],
    'centaurus': [2, 3, 4, 5, 6, 7, 8, 9], 'centurion': [1, 2, 3, 4],
    'constellation-andromeda': [2, 3, 4, 5], 'constellation-aquila': [2, 3, 4, 5], 'constellation-taurus': [2, 3, 4, 5],
    'constellation-phoenix': [2, 3, 4, 5], 'constellation-phoenix-emerald': [2, 3, 4, 5],
    'cutter': [0, 1], 'cutter-rambler': [0, 1], 'cutter-scout': [0, 1],
    'cyclone': [], 'cyclone-aa': [], 'cyclone-rc': [], 'cyclone-rn': [], 'cyclone-mt': [0], 'cyclone-tr': [0],
    'drake-clipper': [1, 2, 3, 4], 'drake-corsair': [0, 1, 2, 3],
    'drake-cutlass-black': [0, 1, 2, 3], 'drake-cutlass-blue': [0, 1, 2, 3], 'drake-cutlass-red': [0, 1, 2, 3], 'drake-cutlass-steel': [0, 1, 2, 3],
    'eclipse': both(5.3, -1.72, 1.7, 0.3),
    'f7a-hornet-mk-ii': [0, 1, 2, 3, 4, 5], 'f7c-hornet-mk-ii': [0, 1], 'f7c-m-hornet-mk-ii': [0, 1, 2, 3, 4, 5],
    'f7c-r-hornet-mk-ii': [2, 3], 'f7c-s-hornet-mk-ii': [0, 1],
    'glaive': [2, 3, *both(6.5, 0.3, 12.3, 0.6)], 'golem': [2, 3], 'golem-ox': [2, 3], 'herald': [0],
    'hercules-a2': [0, 1], 'hercules-m2': [0, 1], 'hercules-c2': [0, 1],
    'hull-a': both(0.36, -2.27, 15.22, 0.1), 'intrepid': [0],
    'ironclad': [0, 1, 4, 5, 6, 7], 'ironclad-assault': [0, 1, 4, 5, 6, 7],
    'lightning': [0, 5, 6, 7, 8], 'mantis': [0, 1], 'marauder': [0, 1, 6, 7, 12, 13, 14, 15], 'mercury': [0, 1],
    'misc-freelancer': [*both(5.35, 0.57, 7.1, 0.17), *both(5.35, -1.47, 7.1, 0.17)], 'misc-prospector': [6, 7],
    'mustang': [0, 1], 'mustang-alpha-vindicator': [0, 1], 'mustang-beta': [0, 1], 'mustang-delta': [0, 1, 6, 7],
    'mustang-gamma': [4, 5], 'mustang-omega': [4, 5],
    'nomad': [0, 1, 2], 'nova': [[0, 3.72, 8.17, 0.4]], 'origin-m80': [0, 1, 10, 11],
    'pitbull': [*both(1.62, 1.03, 0.95, 0.1), *both(1.68, -0.54, 1.9, 0.1), *both(1.7, -1.01, 1.65, 0.12)],
    'prowler': [0, 1], 'prowler-utility': [0, 1], 'redeemer': [0, 1, 2, 3, 4, 5, 6, 7],
    'reliant': [0, 1, 2, 3, 4], 'reliant-mako': [0, 1, 2], 'reliant-sen': [0, 1, 2], 'reliant-tana': [0, 1, 2, 3, 4],
    'retaliator': [0, 1, 4, 5], 'rsi-perseus': [0, 1, 2, 3], 'rsi-polaris': [0, 1, 8, 9, 10, 11, 12, 13, 14, 15],
    'sabre': [1, 2, 3, 4], 'shiv': both(3.42, 1.22, 11.4, 0.3), 'spartan': [0, 1],
    'spirit-a1': [0, 1, 22, 23], 'spirit-c1': [0, 1], 'stinger': [2, 3, 10, 11, 12, 13],
    'storm': [0], 'storm-aa': [], 'talon': [3, 4], 'talon-shrike': [],
    'ursa': [0, 1], 'ursa-fortuna': [0, 1], 'ursa-medivac': [0, 1], 'valkyrie': [0, 1, 6, 7],
    'vanguard': [0, 1, 2], 'vulture': [], 'zeus': [0, 1],
}


def moving(options):
    """Names of the nodes the app turns."""
    names = set()
    for part in ('ramp', 'gear', 'vtol'):
        for c in options.get(part) if isinstance(options.get(part), list) else [options.get(part) or {}]:
            names.update(c.get('nodes', []) + ([c['node']] if 'node' in c else []))
    return names


def job(name):
    model, found, _ = find.find(os.path.join(MODELS, name + '.glb'))
    path = os.path.join(MODELS, name + '.json')
    text = open(path).read()
    turned = moving(json.loads(text))
    guns = []
    for pick in PICKS[name]:
        if isinstance(pick, list):
            guns.append(pick)
            continue
        x, y, z, width, _, barrels, parents = found[pick][:7]
        # Several barrels side by side make a gun wider than each of them.
        gun = [x, y, z, round(width * (1 + 0.5 * min(barrels - 1, 4)), 2)]
        node = next((n for n in reversed(parents) if n in turned), None)
        guns.append(gun + [node] if node else gun)
    text = re.sub(r',?\s*"guns": \[.*\](?=\s*\}\s*$)', '', text)
    body = text.rstrip()[:-1].rstrip()
    body += ('' if body.endswith('{') else ',') + '\n  "guns": ' + json.dumps(guns) + '\n}\n'
    json.loads(body)
    open(path, 'w').write(body)
    return name, guns


if __name__ == '__main__':
    names = sorted(f[:-4] for f in os.listdir(MODELS) if f.endswith('.glb'))
    missing = [n for n in names if n not in PICKS]
    if missing:
        sys.exit(f'No pick for {missing}: look at find.py and at the model, then add them.')
    with Pool() as pool:
        for name, guns in pool.imap(job, names):
            print(name, guns)
