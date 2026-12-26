import { describe, expect, it } from 'vitest';

import { lossyEffectWrites } from './helpers/effect-writes';
import { readSource, sources } from './helpers/source-files';

const SCANNED = [
    'lib/utils/battle',
    'lib/utils/abilities',
    'lib/server/battles',
    'systems',
];

/** An effect ends only through `removeEffects`; these files write the list without ending anything. */
const ALLOWED: Record<string, string> = {
    'lib/utils/battle/conditions/query.ts': 'removeEffects and reapplyEffect',
    'lib/utils/abilities/engine/core/participants.ts':
        'withActiveEffects itself; its callers are checked',
    'lib/server/battles/participant/from-character/resources.ts':
        'new participant',
    'lib/utils/battle/participant/sources/from-unit.ts': 'new participant',
    'lib/utils/battle/summon/phantom-summon.ts': 'new participant',
    'lib/utils/battle/preview/mock-participants.ts': 'made-up participant',
    'lib/utils/battle/store/split-participant.ts': 'storage shape',
    'lib/utils/battle/modes/maze/visibility/illusion-mask.ts': 'player view',
    'lib/utils/battle/view/redaction/redact-participants.ts': 'player view',
    'lib/utils/battle/pipeline/player-order.ts': 'player view',
    'lib/utils/battle/view/redaction/player-fields.ts':
        'field visibility table',
};

const lossy = (text: string) => lossyEffectWrites('x.ts', text).length;

describe('effect removal guard: fixtures', () => {
    it.each([
        'const o = { ...d, activeEffects: p.battleData.activeEffects.filter((e) => e.ok) };',
        'const kept = p.battleData.activeEffects.filter((e) => e.ok); const o = { ...d, activeEffects: [...kept, x] };',
        'const activeEffects = p.battleData.activeEffects.flatMap((e) => []); const o = { ...d, activeEffects };',
        'const o = { ...d, activeEffects: p.battleData.activeEffects.filter((e) => e.ok).map((e) => e) };',
        'const o = { ...d, activeEffects: [] };',
        'p.battleData.activeEffects = [];',
        'const kept = []; for (const e of p.battleData.activeEffects) kept.push(e); const o = { ...d, activeEffects: kept };',
        'withActiveEffects(p, (list) => list.filter((e) => e.ok));',
        'withActiveEffects(p, () => saved.filter((e) => e.ok));',
        'withActiveEffects(p, dropSome);',
    ])('flags %s', (text) => {
        expect(lossy(text)).toBe(1);
    });

    it.each([
        'const o = { ...d, activeEffects: p.battleData.activeEffects.map((e) => ({ ...e, armed: true })) };',
        'const o = { ...d, activeEffects: [...p.battleData.activeEffects, ...fresh] };',
        'const o = { ...d, activeEffects: addActiveEffect(p, x, 1) };',
        'const current = p.battleData.activeEffects; const next = i >= 0 ? current.map((e) => e) : [...current, x]; const o = { ...d, activeEffects: next };',
        'const unit = { attacks: [], activeEffects: [] };',
        'withActiveEffects(p, (list) => list.map((e) => e));',
        'withActiveEffects(p, (list) => [...list, x]);',
        'const n = p.battleData.activeEffects.filter((e) => e.ok).length;',
    ])('accepts %s', (text) => {
        expect(lossy(text)).toBe(0);
    });
});

describe('effect removal guard: repo', () => {
    const found = new Map(
        SCANNED.flatMap(sources).flatMap((file) => {
            const lines = lossyEffectWrites(file, readSource(file));

            return lines.length ? [[file, lines] as const] : [];
        })
    );

    it('nothing drops an effect past removeEffects', () => {
        expect(
            [...found]
                .filter(([file]) => !(file in ALLOWED))
                .map(([file, lines]) => `${file}:${lines.join(',')}`)
        ).toEqual([]);
    });

    it('every allowed file still needs its entry', () => {
        expect(Object.keys(ALLOWED).filter((f) => !found.has(f))).toEqual([]);
    });
});
