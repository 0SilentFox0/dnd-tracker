import { readFileSync } from 'node:fs';
import { join as joinPath } from 'node:path';
import { describe, expect, it } from 'vitest';

import '@/lib/test/install-systems';
import { joinParticipant } from '@/lib/utils/battle/store/split-participant';
import type { StoredParticipant } from '@/lib/utils/battle/store/types';
import { upgradeReadyMechanics } from '@/lib/utils/battle/store/upgrade-ready-mechanics';
import { upgradeBattleScales } from '@/lib/utils/battle/store/upgrade-ready-scales';
import { parseRules } from '@/lib/utils/rules/schema';
import { extOf } from '@/lib/utils/rules/systems/module-ext';
import type { SystemSlot } from '@/lib/utils/rules/systems/slot';
import type { BattleParticipant } from '@/types/battle';

const ROWS = JSON.parse(
    readFileSync(
        joinPath(__dirname, 'fixtures/e2-legacy/homm5-participants.json'),
        'utf8'
    )
) as StoredParticipant[];

const homm = (over: object = {}) =>
    parseRules({ system: { key: 'homm', modules: ['morale'] }, ...over });

const RULES = homm();

// the retired module's own entry, as a battle stored it
const moduleState = (p: BattleParticipant) =>
    extOf(p.battleData.system!.data).morale as
        | { value?: number; cap?: number }
        | undefined;

const EMPTY: { sceneState?: SystemSlot } = {};

const joined = () => ROWS.map((row) => joinParticipant(row, 'b1'));

const upgrade = (p: BattleParticipant, scene = EMPTY, rules = RULES) =>
    upgradeBattleScales(p, scene, rules);

const pending = (id: string, over: object) => ({
    sceneState: {
        key: 'd20',
        data: {
            ext: {
                morale: {
                    pending: {
                        participantId: id,
                        d10Roll: 9,
                        moraleResult: {
                            hasExtraTurn: false,
                            shouldSkipTurn: false,
                            moralePositive: true,
                            message: '',
                            ...over,
                        },
                    },
                },
            },
        },
    },
});

describe('a battle started with the morale module', () => {
    it.each([0, 1])('row %i keeps its number and bound', (i) => {
        const before = joined()[i]!;

        const { participant } = upgrade(before);

        const { value = 0, cap = 3 } = moduleState(before) ?? {};

        expect(participant.battleData.scales?.courage).toEqual({
            value,
            min: -cap,
            max: cap,
        });
        expect(moduleState(participant)).toBeUndefined();
    });

    it('is given both mechanics, once', () => {
        const once = upgradeReadyMechanics(
            upgrade(joined()[0]!).participant,
            RULES
        );

        const keys = once.battleData.resolvedAbilities.flatMap((a) =>
            a.source.type === 'mechanic' ? [a.source.id] : []
        );

        expect(keys).toEqual(expect.arrayContaining(['courage', 'panic']));

        const twice = upgrade(once);

        expect(twice.participant).toBe(once);
        expect(twice.scene).toBe(EMPTY);
        expect(upgradeReadyMechanics(twice.participant, RULES)).toBe(once);
    });

    it('gives no scale where the module was off', () => {
        const rules = homm({ morale: { enabled: false, cap: 3 } });

        expect(
            upgrade(joined()[0]!, EMPTY, rules).participant.battleData.scales
        ).toBeUndefined();
    });

    it('turns a rolled extra turn into the flag of the turn', () => {
        const hero = joined()[0]!;

        const { participant, scene } = upgrade(
            hero,
            pending(hero.basicInfo.id, { hasExtraTurn: true })
        );

        expect(participant.actionFlags.hasExtraTurn).toBe(true);
        expect(participant.battleData.settledChecks).toEqual([
            { scale: 'courage', result: 'success' },
        ]);
        expect(JSON.stringify(scene)).not.toContain('pending');
    });

    it('turns a rolled panic into a lost turn and reaction', () => {
        const hero = joined()[0]!;

        const { participant } = upgrade(
            hero,
            pending(hero.basicInfo.id, {
                shouldSkipTurn: true,
                moralePositive: false,
            })
        );

        expect(participant.actionFlags).toMatchObject({
            hasUsedAction: true,
            hasUsedBonusAction: true,
            hasUsedReaction: true,
        });
        expect(participant.battleData.forcedAction).toEqual({ action: 'halt' });
        expect(participant.battleData.settledChecks).toEqual([
            { scale: 'courage', result: 'fail' },
        ]);
    });

    it('leaves the roll of somebody else in the scene', () => {
        const [hero, unit] = joined();

        const scene = pending(unit!.basicInfo.id, { hasExtraTurn: true });

        const out = upgrade(hero!, scene);

        expect(out.scene).toBe(scene);
        expect(out.participant.battleData.settledChecks).toBeUndefined();
    });
});
