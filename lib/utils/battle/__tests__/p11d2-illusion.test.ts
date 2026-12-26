import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

import { ParticipantSide } from '@/lib/constants/battle';
import { resolved } from '@/lib/utils/abilities/__tests__/fixtures';
import { placed, testMap } from '@/lib/utils/battle/__tests__/fixtures/placed';
import type { ServerStrike } from '@/lib/utils/battle/actions/types';
import { fogView } from '@/lib/utils/battle/fog/fog-view';
import {
    sightedTargets,
    wallsAllowSight,
} from '@/lib/utils/battle/grid/reach/sight';
import { touchIllusion } from '@/lib/utils/battle/spell/zones/illusion';
import {
    hasIllusions,
    illusoryCellsFor,
} from '@/lib/utils/battle/vision/illusion';
import { sightEnvOf } from '@/lib/utils/battle/vision/light-sources';
import { visibleFrom } from '@/lib/utils/battle/vision/shadowcast';
import { sightBlocked } from '@/lib/utils/battle/vision/sight';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { zoneSchema } from '@/lib/utils/spells/model/zone/schema-factory';
import { validateCoreAction } from '@/systems/d20/rules/actions/availability';
import { runCoreAction } from '@/systems/d20/rules/actions/run';
import { studiableZones } from '@/systems/d20/rules/actions/study';
import type { BattleMapConfig, SpellZoneRuntime } from '@/types/battle/grid';

const WALL = [0, 1, 2, 3, 4];

const wall = (zone: Partial<SpellZoneRuntime> = {}): BattleMapConfig =>
    testMap(16, 5, {
        terrain: Object.fromEntries(
            WALL.map((y) => [
                `5:${y}`,
                {
                    kind: 'hazard' as const,
                    zoneId: 'ill',
                    obscured: true,
                    blocksSight: true,
                },
            ])
        ),
        spellZones: {
            ill: {
                casterId: 'c',
                spellId: 'silent-image',
                spellName: 'Silent Image',
                side: 'all',
                triggers: {},
                dc: 14,
                illusion: { study: 'investigation' },
                ...zone,
            },
        },
    });

const plain = testMap(16, 5);

const hero = (abilities: ReturnType<typeof resolved>[] = []) =>
    placed('hero', {
        at: { x: 2, y: 2 },
        side: ParticipantSide.ALLY,
        abilities,
    });

const truesight = resolved({
    trigger: { event: 'passive' },
    effects: [
        { kind: 'flag', flag: 'sense', sense: 'truesight', range: 60 } as never,
    ],
});

const FAR = '8:2';

describe('ILL-1 sight', () => {
    it('without seenThroughBy and truesight the viewer sees exactly what he saw before', () => {
        const map = wall();

        const none = illusoryCellsFor(map, hero(), [hero()], { cellFeet: 5 });

        expect(none.size).toBe(0);
        expect(visibleFrom(map, { x: 2, y: 2 }, 10, new Set(), none)).toEqual(
            visibleFrom(map, { x: 2, y: 2 }, 10)
        );
        expect(visibleFrom(map, { x: 2, y: 2 }, 10).has(FAR)).toBe(false);
        expect(visibleFrom(plain, { x: 2, y: 2 }, 10).has(FAR)).toBe(true);
    });

    it('a viewer who studied the illusion sees through it, a different viewer does not', () => {
        const map = wall({ seenThroughBy: ['hero'] });

        const mine = illusoryCellsFor(map, hero(), [hero()], { cellFeet: 5 });

        expect(mine.size).toBe(WALL.length);
        expect(
            visibleFrom(map, { x: 2, y: 2 }, 10, new Set(), mine).has(FAR)
        ).toBe(true);

        const other = placed('ally', {
            at: { x: 2, y: 2 },
            side: ParticipantSide.ALLY,
        });

        expect(
            illusoryCellsFor(map, other, [other], { cellFeet: 5 }).size
        ).toBe(0);
    });

    it('truesight sees through without a study, within its range', () => {
        const map = wall();

        expect(
            illusoryCellsFor(map, hero([truesight]), [hero([truesight])], {
                cellFeet: 5,
            }).size
        ).toBe(WALL.length);
        expect(
            illusoryCellsFor(
                map,
                placed('far', { at: { x: 15, y: 2 }, abilities: [truesight] }),
                undefined,
                { cellFeet: 20 }
            ).size
        ).toBeLessThan(WALL.length);
    });

    it('obscurement and wall checks ignore the illusion only for those who see through it', () => {
        const aware = wall({ seenThroughBy: ['hero'] });

        const target = placed('t', { at: { x: 5, y: 2 } });

        const blind = (map: BattleMapConfig, viewer = hero()) =>
            sightBlocked(sightEnvOf(map, [viewer, target], 5), viewer, target);

        expect(blind(wall())).toBe(true);
        expect(blind(aware)).toBe(false);

        const behind = placed('b', { at: { x: 8, y: 2 } });

        expect(wallsAllowSight(wall(), hero(), behind, 5)).toBe(false);
        expect(wallsAllowSight(aware, hero(), behind, 5)).toBe(true);
        expect(
            sightedTargets(wall(), [hero(), behind], hero(), ['b'], 5)
        ).toEqual([]);
        expect(
            sightedTargets(aware, [hero(), behind], hero(), ['b'], 5)
        ).toEqual(['b']);
    });
});

describe('ILL-1 fog of war', () => {
    const base = (
        map: BattleMapConfig,
        participants: ReturnType<typeof hero>[],
        shareAllies = true
    ) =>
        fogView({
            shareAllies,
            map,
            participants,
            mode: 'vision',
            viewerId: 'u1',
            isDM: false,
            revealed: [],
            radius: 10,
            cellFeet: 5,
        });

    const mine = () => ({
        ...hero(),
        basicInfo: { ...hero().basicInfo, controlledBy: 'u1' },
    });

    it('is untouched without a study', () => {
        const withZone = base(wall(), [mine()]);

        expect(withZone.visible.has(FAR)).toBe(false);
        expect([...base(plain, [mine()]).visible].length).toBeGreaterThan(
            withZone.visible.size
        );
    });

    it('opens when a participant of the viewer side studied, not when an enemy did', () => {
        const ally = {
            ...placed('ally', {
                at: { x: 1, y: 1 },
                side: ParticipantSide.ALLY,
            }),
        };

        const foe = placed('foe', {
            at: { x: 1, y: 3 },
            side: ParticipantSide.ENEMY,
        });

        foe.basicInfo.controlledBy = 'dm';
        ally.basicInfo.controlledBy = 'dm';

        expect(
            base(wall({ seenThroughBy: ['ally'] }), [
                mine(),
                ally,
                foe,
            ]).visible.has(FAR)
        ).toBe(true);
        expect(
            base(wall({ seenThroughBy: ['foe'] }), [
                mine(),
                ally,
                foe,
            ]).visible.has(FAR)
        ).toBe(false);
    });

    it('an ally study does not open the fog when ally vision is not shared', () => {
        const ally = placed('ally', {
            at: { x: 1, y: 1 },
            side: ParticipantSide.ALLY,
        });

        ally.basicInfo.controlledBy = 'dm';

        const map = wall({ seenThroughBy: ['ally'] });

        expect(base(map, [mine(), ally], false).visible.has(FAR)).toBe(false);
        expect(base(map, [mine(), ally], true).visible.has(FAR)).toBe(true);
    });
});

describe('ILL-1 contact and reveal', () => {
    it('walking in adds the mover to seenThroughBy once', () => {
        const once = touchIllusion(wall(), 'ill', 'm');

        expect(once.spellZones?.ill.seenThroughBy).toEqual(['m']);
        expect(touchIllusion(once, 'ill', 'm')).toBe(once);
    });

    it('a hidden zone with revealOnTrigger shows itself on contact', () => {
        const out = touchIllusion(
            wall({ hidden: true, revealOnTrigger: true }),
            'ill',
            'm'
        );

        expect(out.spellZones?.ill.hidden).toBeUndefined();
    });

    it('a plain zone is left alone', () => {
        const map = wall({ illusion: undefined });

        expect(touchIllusion(map, 'ill', 'm')).toBe(map);
        expect(hasIllusions(plain)).toBe(false);
    });
});

describe('ILL-1 Study action', () => {
    const run = (map: BattleMapConfig | null, rng: () => number) =>
        runCoreAction({
            body: { action: 'study', participantId: 'hero' },
            participants: [hero()],
            map,
            round: 1,
            rules: DEFAULT_RULES,
            rng,
            strike: vi.fn<ServerStrike>(),
            battleId: 'b',
        });

    it('is refused when there is nothing to study', () => {
        expect(
            validateCoreAction('study', hero(), [hero()], plain, DEFAULT_RULES)
        ).not.toBeNull();
        expect(
            validateCoreAction('study', hero(), [hero()], wall(), DEFAULT_RULES)
        ).toBeNull();
        expect(
            studiableZones(
                wall({ seenThroughBy: ['hero'] }),
                hero(),
                DEFAULT_RULES
            )
        ).toEqual([]);
    });

    it('skips hidden illusion zones', () => {
        expect(
            studiableZones(wall({ hidden: true }), hero(), DEFAULT_RULES)
        ).toEqual([]);
        expect(
            validateCoreAction(
                'study',
                hero(),
                [hero()],
                wall({ hidden: true }),
                DEFAULT_RULES
            )
        ).not.toBeNull();
    });

    it('a success records the viewer and spends the action', () => {
        const r = run(wall(), () => 0.99);

        expect(r.map?.spellZones?.ill.seenThroughBy).toEqual(['hero']);
        expect(r.participants[0].actionFlags.hasUsedAction).toBe(true);
    });

    it('a failure leaves the map as it was but still spends the action', () => {
        const r = run(wall(), () => 0);

        expect(r.map).toBeUndefined();
        expect(r.participants[0].actionFlags.hasUsedAction).toBe(true);
    });
});

describe('ILL-1 schema', () => {
    const schema = zoneSchema(z.number());

    it('accepts the illusion fields and rejects another study skill', () => {
        expect(
            schema.safeParse({
                illusion: { study: 'investigation' },
                hidden: true,
                revealOnTrigger: true,
                seenThroughBy: ['a'],
            }).success
        ).toBe(true);
        expect(
            schema.safeParse({ illusion: { study: 'arcana' } }).success
        ).toBe(false);
    });
});
