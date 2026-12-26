import { describe, expect, it } from 'vitest';

import '@/lib/test/install-systems';
import { ParticipantSide } from '@/lib/constants/battle';
import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import { pruneExpiredMapEffects } from '@/lib/utils/battle/fog/sensors';
import { spellMapEffects } from '@/lib/utils/battle/spell/map-effects';
import type { CastableSpell } from '@/lib/utils/battle/types/spell-process';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { BattleMapEffect } from '@/lib/utils/spells/model/fields/map-effects';
import type { BattleMapConfig } from '@/types/battle/grid';

const map: BattleMapConfig = {
    cols: 20,
    rows: 20,
    background: null,
    opacity: 1,
};

const spell = { id: 'eye', name: 'Eye', level: 4 } as CastableSpell;

const caster = makeParticipant({ id: 'hero' });

const foe = {
    ...makeParticipant({ id: 'foe', side: ParticipantSide.ENEMY }),
};

const run = (effects: BattleMapEffect[], over = {}) =>
    spellMapEffects({
        map,
        effects,
        spell,
        caster,
        participants: [caster, foe],
        targetIds: ['foe'],
        centre: { x: 9, y: 9 },
        round: 3,
        rules: DEFAULT_RULES,
        visionRadius: 8,
        ...over,
    });

describe('spellMapEffects', () => {
    it('places a sight sensor at the aim point for the rounds given', () => {
        const { map: next } = run([
            { kind: 'revealFog', radiusFeet: 30, rounds: 10, at: 'aim' },
        ]);

        const [[id, sensor]] = Object.entries(next?.sensors ?? {});

        expect(id).toContain('#sensor0');
        expect(sensor).toMatchObject({
            kind: 'sight',
            anchor: { cell: { x: 9, y: 9 } },
            radius: 6,
            untilRound: 12,
        });
        expect(sensor.eye).toBeUndefined();
    });

    it('a remote sensor is an eye, takes the vision radius and carries concentration', () => {
        const tag = { casterId: 'hero', castId: 'hero:eye@3#0' };

        const { map: next } = run(
            [
                {
                    kind: 'remoteSensor',
                    rounds: 60,
                    at: 'aim',
                    move: { feet: 30, by: 'bonusAction' },
                },
            ],
            { concentrationOf: tag }
        );

        expect(next?.sensors?.['hero:eye@3#0#sensor0']).toMatchObject({
            eye: true,
            radius: 8,
            move: { feet: 30, by: 'bonusAction' },
            concentrationOf: tag,
        });
    });

    it('follows a participant for at: target and caster', () => {
        const { map: next } = run([
            { kind: 'revealFog', radiusFeet: 20, rounds: 1, at: 'target' },
            { kind: 'revealFog', radiusFeet: 20, rounds: 1, at: 'caster' },
        ]);

        expect(
            Object.values(next?.sensors ?? {}).map((s) => s.anchor)
        ).toEqual([{ participantId: 'foe' }, { participantId: 'hero' }]);
    });

    it('showTokens fixes the filtered participants at cast time, without the caster', () => {
        const { map: next } = run([
            {
                kind: 'showTokens',
                radiusFeet: 60,
                rounds: 5,
                at: 'caster',
                filter: undefined,
            },
        ]);

        expect(Object.values(next?.sensors ?? {})[0]).toMatchObject({
            kind: 'tokens',
            tokenIds: ['foe'],
        });
    });

    it('counts only creatures inside the radius in the log', () => {
        const at = (p: typeof foe, x: number, y: number) => ({
            ...p,
            battleData: { ...p.battleData, position: { x, y } },
        });

        const far = at(makeParticipant({ id: 'far', side: ParticipantSide.ENEMY }), 19, 19);

        const { messages } = run(
            [{ kind: 'showTokens', radiusFeet: 20, rounds: 5, at: 'caster', filter: undefined }],
            {
                caster: at(caster, 5, 5),
                participants: [at(caster, 5, 5), at(foe, 6, 6), far],
            }
        );

        expect(messages[0]).toMatchObject({ params: { count: 1 } });
    });

    it('logs weather as a nested translatable ref', () => {
        const { messages } = run([{ kind: 'setWeather', weather: 'storm' }]);

        expect(messages[0]).toMatchObject({
            params: { weather: { message: 'battleCommon.weather.storm' } },
        });
    });

    it('sets and clears the weather', () => {
        const stormy = run([{ kind: 'setWeather', weather: 'storm' }]).map;

        expect(stormy?.weather).toBe('storm');

        const clear = spellMapEffects({
            map: stormy,
            effects: [{ kind: 'setWeather', weather: 'clear' }],
            spell,
            caster,
            participants: [caster],
            targetIds: [],
            round: 3,
            rules: DEFAULT_RULES,
            visionRadius: 8,
        });

        expect(clear.map?.weather).toBeUndefined();
    });

    it('reports instead of failing without a map or an anchor', () => {
        expect(
            run([{ kind: 'setWeather', weather: 'rain' }], { map: null })
        ).toMatchObject({ map: null, messages: [expect.anything()] });

        const noAim = run(
            [{ kind: 'revealFog', radiusFeet: 20, rounds: 1, at: 'aim' }],
            { centre: undefined }
        );

        expect(noAim.map).toBeNull();
        expect(noAim.messages).toHaveLength(1);
    });
});

describe('pruneExpiredMapEffects', () => {
    it('drops expired sensors and keeps the boundary round', () => {
        const withSensors: BattleMapConfig = {
            ...map,
            sensors: {
                a: {
                    casterId: 'hero',
                    spellId: 'eye',
                    spellName: 'Eye',
                    kind: 'sight',
                    anchor: { cell: { x: 1, y: 1 } },
                    radius: 2,
                    untilRound: 4,
                },
            },
        };

        expect(pruneExpiredMapEffects(withSensors, 4)).toBeNull();
        expect(pruneExpiredMapEffects(withSensors, 5)?.sensors).toBeUndefined();
        expect(
            pruneExpiredMapEffects(withSensors, Number.POSITIVE_INFINITY)
        ).not.toHaveProperty('sensors');
    });

    it('disperseZones clears gas cells around the aim and leaves other zones', () => {
        const cell = (zoneId: string) => ({ kind: 'hazard' as const, zoneId });

        const zone = (spellName: string, gas?: true) => ({
            casterId: 'x',
            spellId: spellName,
            spellName,
            side: 'all' as const,
            triggers: {},
            ...(gas && { gas }),
        });

        const withGas = {
            ...map,
            terrain: { '9:9': cell('fog'), '10:9': cell('fog'), '2:2': cell('fog'), '9:10': cell('web') },
            spellZones: { fog: zone('Fog', true), web: zone('Web') },
        } as BattleMapConfig;

        const out = run([{ kind: 'disperseZones', tag: 'gas', radiusFeet: 15, at: 'aim' }], {
            map: withGas,
        });

        expect(Object.keys(out.map?.terrain ?? {}).sort()).toEqual(['2:2', '9:10']);
    });
});
