// Usage: node scripts/terrain/settlement-golden.mjs <path to world-proto/location.html> > proto-golden.json
import { readFileSync } from 'node:fs';

const L = readFileSync(process.argv[2], 'utf8').split('\n');
// lines 58..478 = rng, geometry, textures, build(), cityName, partsOf, planesOf (no DOM touched at load)
let src = L.slice(57, 478).join('\n');

src = src.replace(
    /function cityName\(R,type\)\{[^\n]*\}/,
    'function cityName(R,type){const a=Math.floor(R()*14),b=Math.floor(R()*5);return [a,b]}'
);
const api = new Function(
    `let W=1400,H=1000;\n${src}\nreturn {build,setSize(w,h){W=w;H=h}}`
)();

const r1 = (v) => Math.round(v * 1e6) / 1e6;
const sum = (a, f) => r1(a.reduce((s, x) => s + f(x), 0));

function run({ seed, type, w, h, wall, river, coast }) {
    api.setSize(w, h);
    const M = api.build({ seed, type, wall, river, coast });
    const road = M.roads[0];

    return {
        key: `${seed}|${type}|${w}x${h}|wall${+wall}|river${+river}|coast${+coast}`,
        counts: Object.fromEntries(
            ['houses', 'roads', 'paths', 'yards', 'lots', 'fields', 'trees', 'ponds', 'bridges', 'towers', 'gates', 'decor', 'docks', 'boats', 'plazas', 'greens'].map(
                (k) => [k, M[k].length]
            )
        ),
        houses: M.houses.slice(0, 5).map((b) => ({
            x: r1(b.x), y: r1(b.y), w: r1(b.w), h: r1(b.h), a: r1(b.a), kind: b.kind, rk: b.rk, wings: b.wings.length,
        })),
        roadsHead: road
            ? { w: road.w, kind: road.kind, n: road.pts.length, first: road.pts[0].map(r1), last: road.pts[road.pts.length - 1].map(r1) }
            : null,
        sums: {
            hx: sum(M.houses, (b) => b.x),
            tx: sum(M.trees, (t) => t.x),
            fx: sum(M.fields, (f) => f.poly[0][0]),
        },
        name: { prefix: M.name[0], suffix: M.name[1] },
        biome: M.biome,
        river: M.river ? { n: M.river.pts.length, w: M.river.w } : null,
        coastSide: M.coast ? M.coast.side : null,
    };
}

const out = [];

for (const seed of ['alpha', '42', 'mill']) {
    for (const type of ['village', 'town', 'city']) {
        out.push(run({ seed, type, w: 1400, h: 1000, wall: true, river: true, coast: false }));
        out.push(run({ seed, type, w: 1400, h: 1000, wall: false, river: false, coast: true }));
        out.push(run({ seed, type, w: 1400, h: 1000, wall: true, river: true, coast: true }));
    }
}

out.push(run({ seed: 'alpha', type: 'village', w: 1000, h: 720, wall: false, river: true, coast: false }));

process.stdout.write(JSON.stringify(out, null, 1) + '\n');
