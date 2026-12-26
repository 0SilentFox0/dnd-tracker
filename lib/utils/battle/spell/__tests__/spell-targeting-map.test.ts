import { describe, expect, it } from 'vitest';

import { ParticipantSide } from '@/lib/constants/battle';
import { textRef } from '@/lib/i18n/translate/text-ref';
import {
    makeParticipant,
    resolved,
} from '@/lib/utils/abilities/__tests__/fixtures';
import type { Effect } from '@/lib/utils/abilities/schema';
import {
    resolveSpellTargets,
    type SpellMapContext,
} from '@/lib/utils/battle/spell/spell-targeting';
import { resolveTargeting } from '@/lib/utils/battle/spell/targeting/values';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { SpellTargeting } from '@/lib/utils/spells/model/schema';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig, GridPoint } from '@/types/battle/grid';

const map: BattleMapConfig = {
    cols: 20,
    rows: 20,
    background: null,
    opacity: 0.3,
};

const spell = { id: 'sp', groupId: 'chaos', level: 1 };

function at(
    id: string,
    position: GridPoint | undefined,
    side: ParticipantSide = ParticipantSide.ALLY,
    effects: Effect[] = []
): BattleParticipant {
    const p = makeParticipant({
        id,
        side,
        abilities: effects.length
            ? [resolved({ trigger: { event: 'passive' }, effects })]
            : [],
    });

    return { ...p, battleData: { ...p.battleData, position } };
}

const caster = at('c', { x: 2, y: 2 });

const ally = at('a', { x: 5, y: 2 });

const e1 = at('e1', { x: 7, y: 2 }, ParticipantSide.ENEMY);

const e2 = at('e2', { x: 6, y: 3 }, ParticipantSide.ENEMY);

const far = at('far', { x: 18, y: 18 }, ParticipantSide.ENEMY);

const ps = [caster, ally, e1, e2, far];

const fireball: SpellTargeting = {
    kind: 'template',
    shape: 'circle',
    size: 10,
    side: 'enemy',
    maxTargets: 3,
    range: 30,
};

const resolve = (
    targeting: SpellTargeting,
    chosen: string[],
    ctx: SpellMapContext = { map: null, rules: DEFAULT_RULES },
    list = ps,
    who = caster
) => resolveSpellTargets(list, who, spell, resolveTargeting(targeting, null), chosen, ctx);

describe('resolveSpellTargets на карті', () => {
    it('точка прицілу за суцільною стіною відхиляється', () => {
        const walled: BattleMapConfig = {
            ...map,
            walls: ['3:0:e', '3:1:e', '3:2:e', '3:3:e', '3:4:e'],
        };

        expect(
            resolve(fireball, [], {
                rules: DEFAULT_RULES,
                map: walled,
                targetCell: { x: 6, y: 3 },
            })
        ).toEqual({
            ok: false,
            error: textRef('battleLog.reject.targetUnreachable'),
        });

        expect(
            resolve(fireball, [], {
                rules: DEFAULT_RULES,
                map: walled,
                targetCell: { x: 3, y: 3 },
            }).ok
        ).toBe(true);
    });

    it('emanation resolves from every cell of a 2x2 caster without a targetCell', () => {
        const large = {
            ...caster,
            combatStats: { ...caster.combatStats, gridSize: 2 },
        };

        const edge = at('edge', { x: 4, y: 4 }, ParticipantSide.ENEMY);

        const r = resolve(
            {
                kind: 'template',
                shape: 'emanation',
                size: 5,
                side: 'enemy',
                maxTargets: 10,
            },
            [],
            { rules: DEFAULT_RULES, map },
            [large, edge, far],
            large
        );

        expect(r).toMatchObject({ ok: true, targetIds: ['edge'] });
        expect(r.ok && r.cells).toHaveLength(12);
        expect(r.ok && r.cells).not.toContain('2:2');
        expect(r.ok && r.cells).not.toContain('3:3');
    });

    it('коло зачіпає союзника й ворогів, обраних ігнорує, порядок — від точки', () => {
        const r = resolve(fireball, ['far'], {
            rules: DEFAULT_RULES,
            map,
            targetCell: { x: 6, y: 3 },
        });

        expect(r.ok).toBe(true);
        expect(r.ok && r.targetIds).toEqual(['e2', 'a', 'e1']);
        expect(r.ok && r.cells).toContain('6:2');
    });

    it('коло біля заклинателя зачіпає й заклинателя', () => {
        expect(
            resolve(fireball, [], {
                rules: DEFAULT_RULES,
                map,
                targetCell: { x: 3, y: 2 },
            })
        ).toMatchObject({ ok: true, targetIds: ['c'] });

        const quake: SpellTargeting = { ...fireball, size: 20 };

        expect(
            resolve(quake, [], {
                rules: DEFAULT_RULES,
                map,
                targetCell: { x: 3, y: 2 },
            })
        ).toMatchObject({ ok: true, targetIds: ['c', 'a'] });
    });

    it('кільце: учасник у центральній клітинці не ціль, сусіди — цілі', () => {
        const ring: SpellTargeting = { ...fireball, hollow: true };

        const r = resolve(ring, [], {
            rules: DEFAULT_RULES,
            map,
            targetCell: { x: 6, y: 3 },
        });

        expect(r.ok && r.targetIds).toEqual(['a', 'e1']);
        expect(r.ok && r.cells).not.toContain('6:3');
        expect(r.ok && r.centre).toEqual({ x: 6, y: 3 });
    });

    it('лінія: falloff іде за відстанню від вершини', () => {
        const line: SpellTargeting = {
            kind: 'template',
            shape: 'line',
            size: 60,
            side: 'enemy',
            maxTargets: 3,
        };

        const r = resolve(line, [], {
            rules: DEFAULT_RULES,
            map,
            targetCell: { x: 10, y: 2 },
        });

        expect(r.ok && r.targetIds).toEqual(['a', 'e1']);
    });

    it('без точки — відмова', () => {
        expect(resolve(fireball, [], { rules: DEFAULT_RULES, map })).toEqual({
            ok: false,
            error: textRef('battleActions.spell.target.pickPoint'),
        });
    });

    it('точка поза дальністю — відмова', () => {
        expect(
            resolve(fireball, [], {
                rules: DEFAULT_RULES,
                map,
                targetCell: { x: 15, y: 2 },
            })
        ).toEqual({
            ok: false,
            error: textRef('battleActions.spell.target.pointOutOfRange'),
        });
    });

    it('порожній шаблон — каст у порожнечу з aimCell; із zone теж', () => {
        expect(
            resolve(fireball, [], {
                rules: DEFAULT_RULES,
                map,
                targetCell: { x: 2, y: 8 },
            })
        ).toMatchObject({ ok: true, targetIds: [], centre: { x: 2, y: 8 } });

        const wall: SpellTargeting = {
            kind: 'template',
            shape: 'line',
            size: 30,
            side: 'enemy',
            maxTargets: 6,
            zone: { rounds: 2 },
        };

        const r = resolve(wall, [], {
            rules: DEFAULT_RULES,
            map,
            targetCell: { x: 2, y: 10 },
        });

        expect(r.ok && r.targetIds).toEqual([]);
        expect(r.ok && r.cells?.length).toBe(6);
    });

    it('конус чи лінія в клітинку заклинателя не мають клітинок — відмова «Оберіть напрямок»', () => {
        const wall: SpellTargeting = {
            kind: 'template',
            shape: 'line',
            size: 30,
            side: 'enemy',
            maxTargets: 6,
            zone: { rounds: 2 },
        };

        const cone: SpellTargeting = {
            kind: 'template',
            shape: 'cone',
            size: 15,
            side: 'enemy',
            maxTargets: 6,
        };

        expect(
            resolve(wall, [], {
                rules: DEFAULT_RULES,
                map,
                targetCell: { x: 2, y: 2 },
            })
        ).toEqual({
            ok: false,
            error: textRef('battleActions.spell.target.pickDirection'),
        });
        expect(
            resolve(cone, [], {
                rules: DEFAULT_RULES,
                map,
                targetCell: { x: 2, y: 2 },
            })
        ).toEqual({
            ok: false,
            error: textRef('battleActions.spell.target.pickDirection'),
        });
    });

    it('без карти або без позиції заклинателя шаблон — ручний вибір як area', () => {
        expect(resolve(fireball, ['e1', 'e2'])).toEqual({
            ok: true,
            targetIds: ['e1', 'e2'],
        });
        expect(
            resolve(fireball, ['e1', 'e2'], {
                rules: DEFAULT_RULES,
                map: null,
                targetCell: { x: 6, y: 2 },
            })
        ).toEqual({ ok: true, targetIds: ['e1', 'e2'] });

        const unplaced = at('c', undefined);

        expect(
            resolve(
                fireball,
                ['e1'],
                { rules: DEFAULT_RULES, map, targetCell: { x: 6, y: 2 } },
                [unplaced, ally, e1],
                unplaced
            )
        ).toEqual({ ok: true, targetIds: ['e1'] });
        expect(resolve(fireball, ['a']).ok).toBe(false);
    });

    it('одиночна ціль поза range — відмова, у межах — ок, без range — ок', () => {
        const bolt: SpellTargeting = { kind: 'enemy', range: 20 };

        expect(resolve(bolt, ['far'], { rules: DEFAULT_RULES, map })).toEqual({
            ok: false,
            error: textRef('battleActions.spell.target.targetOutOfRange'),
        });
        expect(resolve(bolt, ['e2'], { rules: DEFAULT_RULES, map })).toEqual({
            ok: true,
            targetIds: ['e2'],
        });
        expect(
            resolve({ kind: 'enemy' }, ['far'], { rules: DEFAULT_RULES, map })
        ).toEqual({ ok: true, targetIds: ['far'] });
        expect(resolve(bolt, ['far'])).toEqual({
            ok: true,
            targetIds: ['far'],
        });
    });

    it('rangeAddFt widens a touch spell and a ranged one, rangeMul skips touch', () => {
        const touch: SpellTargeting = { kind: 'ally', range: 5 };

        const base = { rules: DEFAULT_RULES, map };

        expect(resolve(touch, ['a'], base).ok).toBe(false);
        expect(
            resolve(touch, ['a'], { ...base, extension: { rangeAddFt: 18 } }).ok
        ).toBe(true);
        expect(
            resolve(touch, ['a'], { ...base, extension: { rangeMul: 4 } }).ok
        ).toBe(false);

        const bolt: SpellTargeting = { kind: 'enemy', range: 20 };

        expect(resolve(bolt, ['far'], base).ok).toBe(false);
        expect(
            resolve(bolt, ['e1'], { ...base, extension: { rangeAddFt: 10 } }).ok
        ).toBe(true);
    });

    it('area з range перевіряє кожну обрану ціль; ціль без позиції не перевіряється', () => {
        const area: SpellTargeting = {
            kind: 'area',
            side: 'enemy',
            maxTargets: 3,
            range: 30,
        };

        expect(
            resolve(area, ['e1', 'far'], { rules: DEFAULT_RULES, map }).ok
        ).toBe(false);

        const unplacedEnemy = at('u', undefined, ParticipantSide.ENEMY);

        expect(
            resolve(area, ['e1', 'u'], { rules: DEFAULT_RULES, map }, [
                ...ps,
                unplacedEnemy,
            ])
        ).toEqual({ ok: true, targetIds: ['e1', 'u'] });
    });

    it('overcast extraTargets widens an area pick cap', () => {
        const area: SpellTargeting = {
            kind: 'area',
            side: 'enemy',
            maxTargets: 1,
        };

        const ctx = { rules: DEFAULT_RULES, map };

        expect(resolve(area, ['e1', 'e2'], ctx).ok).toBe(false);

        expect(
            resolve(area, ['e1', 'e2'], {
                ...ctx,
                extension: { extraTargets: 1 },
            })
        ).toEqual({ ok: true, targetIds: ['e1', 'e2'] });
    });
});

describe('заклинання, розширене вмінням, на карті — радіус', () => {
    const widened = (mode: 'area' | 'all', maxTargets?: number) =>
        at('c', { x: 2, y: 2 }, ParticipantSide.ALLY, [
            {
                kind: 'flag',
                flag: 'spellTargeting',
                mode,
                ...(maxTargets && { maxTargets }),
            },
        ]);

    const near = at('n1', { x: 7, y: 3 }, ParticipantSide.ENEMY);

    const mid = at('n2', { x: 6, y: 2 }, ParticipantSide.ENEMY);

    const edge = at('n3', { x: 9, y: 3 }, ParticipantSide.ENEMY);

    const friend = at('a', { x: 6, y: 3 });

    const farFoe = at('far', { x: 18, y: 18 }, ParticipantSide.ENEMY);

    const scene = (c: BattleParticipant) => [
        c,
        near,
        mid,
        edge,
        friend,
        farFoe,
    ];

    const bolt: SpellTargeting = { kind: 'enemy', range: 30 };

    it('area: коло 10 футів, лише вороги, найближчі до точки, не більше maxTargets; обрані ігноруються', () => {
        const c = widened('area', 2);

        expect(
            resolve(
                bolt,
                ['far'],
                { rules: DEFAULT_RULES, map, targetCell: { x: 7, y: 3 } },
                scene(c),
                c
            )
        ).toMatchObject({ ok: true, targetIds: ['n1', 'n2'] });
    });

    it('all: уся ворожа сторона — без точки, дальності й зони; союзник не зачеплений', () => {
        const c = widened('all');

        const r = resolve(bolt, [], { rules: DEFAULT_RULES, map }, scene(c), c);

        expect(r).toEqual({ ok: true, targetIds: ['n1', 'n2', 'n3', 'far'] });
        expect(
            resolve(
                bolt,
                ['n1'],
                { rules: DEFAULT_RULES, map, targetCell: { x: 2, y: 2 } },
                scene(c),
                c
            )
        ).toEqual(r);
    });

    it('all: союзне заклинання — усі союзники разом із заклинателем, не вороги', () => {
        const c = widened('all');

        expect(
            resolve(
                { kind: 'ally', range: 5 },
                [],
                { rules: DEFAULT_RULES, map },
                scene(c),
                c
            )
        ).toEqual({ ok: true, targetIds: ['c', 'a'] });
    });

    it('all: без карти — так само вся сторона', () => {
        const c = widened('all');

        expect(resolve(bolt, ['n1'], undefined, scene(c), c)).toEqual({
            ok: true,
            targetIds: ['n1', 'n2', 'n3', 'far'],
        });
    });

    it('точка поза дальністю, без точки — відмова; порожній радіус — каст у порожнечу', () => {
        const c = widened('area');

        expect(
            resolve(
                bolt,
                ['n1'],
                { rules: DEFAULT_RULES, map, targetCell: { x: 12, y: 3 } },
                scene(c),
                c
            )
        ).toEqual({
            ok: false,
            error: textRef('battleActions.spell.target.pointOutOfRange'),
        });
        expect(
            resolve(bolt, ['n1'], { rules: DEFAULT_RULES, map }, scene(c), c)
        ).toEqual({
            ok: false,
            error: textRef('battleActions.spell.target.pickPoint'),
        });
        expect(
            resolve(
                bolt,
                [],
                { rules: DEFAULT_RULES, map, targetCell: { x: 2, y: 8 } },
                scene(c),
                c
            )
        ).toMatchObject({ ok: true, targetIds: [], centre: { x: 2, y: 8 } });
    });

    it('без карти чи без позиції заклинателя — ручний вибір як раніше', () => {
        const c = widened('area', 2);

        expect(resolve(bolt, ['n1', 'far'], undefined, scene(c), c)).toEqual({
            ok: true,
            targetIds: ['n1', 'far'],
        });

        const unplaced = {
            ...c,
            battleData: { ...c.battleData, position: undefined },
        };

        expect(
            resolve(
                bolt,
                ['n1', 'n3'],
                { rules: DEFAULT_RULES, map, targetCell: { x: 7, y: 3 } },
                scene(unplaced),
                unplaced
            )
        ).toEqual({ ok: true, targetIds: ['n1', 'n3'] });
    });

    it('без вміння одиночне заклинання на карті лишається вибором цілі', () => {
        expect(
            resolve(bolt, ['e2'], {
                rules: DEFAULT_RULES,
                map,
                targetCell: { x: 6, y: 3 },
            })
        ).toEqual({ ok: true, targetIds: ['e2'] });
    });
});

describe('ланцюг на карті', () => {
    const chain: SpellTargeting = {
        kind: 'area',
        side: 'enemy',
        maxTargets: 4,
        range: 30,
        chain: true,
    };

    const k1 = at('k1', { x: 6, y: 2 }, ParticipantSide.ENEMY);

    const k2 = at('k2', { x: 8, y: 2 }, ParticipantSide.ENEMY);

    const k3 = at('k3', { x: 8, y: 5 }, ParticipantSide.ENEMY);

    const k4 = at('k4', { x: 12, y: 2 }, ParticipantSide.ENEMY);

    const k5 = at('k5', { x: 13, y: 2 }, ParticipantSide.ENEMY);

    const friend = at('a', { x: 6, y: 3 });

    const dead = {
        ...at('dead', { x: 7, y: 2 }, ParticipantSide.ENEMY),
        combatStats: {
            ...k1.combatStats,
            currentHp: 0,
            status: 'dead' as const,
        },
    };

    const unplaced = at('u', undefined, ParticipantSide.ENEMY);

    const list = [caster, k5, k4, k3, k2, k1, friend, dead, unplaced];

    it('від першої цілі — до найближчого живого ворога на карті від попередньої, без повторів, до maxTargets', () => {
        expect(
            resolve(chain, ['k1'], { rules: DEFAULT_RULES, map }, list)
        ).toEqual({ ok: true, targetIds: ['k1', 'k2', 'k3', 'k4'] });
    });

    it('рівна відстань — за порядком ініціативи; ворогів менше за ліміт — коротший ланцюг', () => {
        const left = at('l', { x: 4, y: 2 }, ParticipantSide.ENEMY);

        const right = at('r', { x: 8, y: 2 }, ParticipantSide.ENEMY);

        const mid = at('m', { x: 6, y: 2 }, ParticipantSide.ENEMY);

        expect(
            resolve(chain, ['m'], { rules: DEFAULT_RULES, map }, [
                caster,
                right,
                left,
                mid,
            ])
        ).toEqual({ ok: true, targetIds: ['m', 'r', 'l'] });
    });

    it('без обмеження довжини стрибка', () => {
        const farFoe = at('far', { x: 19, y: 19 }, ParticipantSide.ENEMY);

        expect(
            resolve(chain, ['k1'], { rules: DEFAULT_RULES, map }, [
                caster,
                k1,
                farFoe,
            ])
        ).toEqual({ ok: true, targetIds: ['k1', 'far'] });
    });

    it('на карті рівно одна перша ціль у межах дальності', () => {
        expect(
            resolve(chain, ['k1', 'k2'], { rules: DEFAULT_RULES, map }, list)
        ).toEqual({
            ok: false,
            error: textRef('battleActions.spell.target.pickChainFirst'),
        });
        expect(
            resolve(chain, ['k5'], { rules: DEFAULT_RULES, map }, list)
        ).toEqual({
            ok: false,
            error: textRef('battleActions.spell.target.targetOutOfRange'),
        });
        expect(
            resolve(chain, ['a'], { rules: DEFAULT_RULES, map }, list).ok
        ).toBe(false);
    });

    it('без карти чи без позиції заклинателя — ручний вибір у порядку вибору', () => {
        expect(resolve(chain, ['k3', 'k1'], undefined, list)).toEqual({
            ok: true,
            targetIds: ['k3', 'k1'],
        });

        const off = at('c', undefined);

        expect(
            resolve(
                chain,
                ['k3', 'k1'],
                { rules: DEFAULT_RULES, map },
                [off, ...list.slice(1)],
                off
            )
        ).toEqual({ ok: true, targetIds: ['k3', 'k1'] });
    });
});
