import { describe, expect, it } from 'vitest';

import '@/lib/test/install-systems';
import { AttackType, ParticipantSide } from '@/lib/constants/battle';
import { textRef } from '@/lib/i18n/translate/text-ref';
import { resolved } from '@/lib/utils/abilities/__tests__/fixtures';
import { everyParticipant } from '@/lib/utils/battle/__tests__/fixtures/every-field';
import { PLAYER_VIEWER, sanitizeLogEntry } from '@/lib/utils/battle/view';
import {
    redactParticipantsForViewer,
    redactPatchesForViewer,
} from '@/lib/utils/battle/view/redaction/redact-participants';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { SCALE_COLORS, ScaleSchema } from '@/lib/utils/rules/scales/schema';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { BattleParticipant } from '@/types/battle';
import type { BattleAction } from '@/types/battle/actions';

const NAME = 'Whisper of doom';

const slot = { key: 'd20', data: {} };

const base = everyParticipant({
    abilities: slot,
    battle: slot,
}) as BattleParticipant;

const mechanic = resolved(
    {
        name: NAME,
        trigger: { event: 'turnStart' },
        condition: {
            type: 'scaleAtLeast',
            who: 'self',
            scale: 'hidden',
            value: 2,
        },
        effects: [],
    },
    { type: 'mechanic', id: 'secret', name: NAME }
);

const rulesWith = (visibleTo: 'all' | 'allies' | 'dm'): Ruleset => ({
    ...DEFAULT_RULES,
    scales: {
        list: [
            ScaleSchema.parse({
                id: 'hidden',
                name: 'Hidden',
                enabled: true,
                color: SCALE_COLORS[0],
                appliesTo: 'all',
                min: -10,
                max: 10,
                start: 0,
                visibleTo,
                keep: 'battle',
                recovery: [],
                fear: false,
                thresholds: [],
            }),
        ],
    },
    customMechanics: {
        ...DEFAULT_RULES.customMechanics,
        list: [
            {
                id: 'secret',
                name: NAME,
                enabled: true,
                inBook: true,
                appliesTo: 'all',
                ability: mechanic,
            },
        ],
    } as Ruleset['customMechanics'],
});

const PLAYER = { ...PLAYER_VIEWER, userId: 'me' };

const fighter = (side: ParticipantSide): BattleParticipant => ({
    ...base,
    basicInfo: {
        ...base.basicInfo,
        side,
        controlledBy: side === ParticipantSide.ALLY ? 'me' : 'dm',
    },
    battleData: {
        ...base.battleData,
        resolvedAbilities: [mechanic],
        activeEffects: [
            {
                ...base.battleData.activeEffects[0]!,
                name: NAME,
                concealed: false,
            },
        ],
        pendingChecks: [
            {
                kind: 'strike',
                id: 's',
                ownerId: base.basicInfo.id,
                abilityKey: mechanic.key,
                ability: { key: mechanic.key, name: NAME },
                targetId: 'x',
                attackKind: AttackType.MELEE,
                usesReaction: false,
                refundable: false,
                round: 1,
            },
        ],
    },
});

const views = (p: BattleParticipant, rules: Ruleset, viewer = PLAYER) => [
    redactParticipantsForViewer(viewer, [p], rules)[0]!.battleData,
    redactPatchesForViewer(
        viewer,
        [{ id: p.basicInfo.id, battleData: p.battleData }],
        [p],
        rules
    )[0]!.battleData!,
];

const SIDES = [ParticipantSide.ALLY, ParticipantSide.ENEMY];

describe('a queued strike of a hidden mechanic', () => {
    it.each(SIDES)('carries no name to a player (%s)', (side) => {
        for (const data of views(fighter(side), rulesWith('dm'))) {
            expect(JSON.stringify(data)).not.toContain(NAME);

            expect(data.pendingChecks?.[0]).toMatchObject({
                id: 's',
                abilityKey: mechanic.key,
                ability: {
                    label: { message: 'abilityText.log.hiddenAbility' },
                },
            });
        }
    });

    it('keeps the target for the one who rolls', () => {
        for (const data of views(
            fighter(ParticipantSide.ALLY),
            rulesWith('dm')
        ))
            expect(data.pendingChecks?.[0]).toMatchObject({ targetId: 'x' });
    });

    it.each(SIDES)('keeps the name of an open mechanic (%s)', (side) => {
        for (const data of views(fighter(side), rulesWith('all')))
            expect(JSON.stringify(data.pendingChecks)).toContain(NAME);
    });

    it('closes an allies mechanic of the other side only', () => {
        const rules = rulesWith('allies');

        for (const data of views(fighter(ParticipantSide.ENEMY), rules))
            expect(JSON.stringify(data)).not.toContain(NAME);

        for (const data of views(fighter(ParticipantSide.ALLY), rules))
            expect(JSON.stringify(data.pendingChecks)).toContain(NAME);
    });

    it('tells the DM everything', () => {
        const dm = { ...PLAYER, isDM: true };

        for (const data of views(
            fighter(ParticipantSide.ENEMY),
            rulesWith('dm'),
            dm
        ))
            expect(JSON.stringify(data.pendingChecks)).toContain(NAME);
    });
});

describe('log lines of a hidden mechanic', () => {
    const hero = fighter(ParticipantSide.ALLY);

    const who = hero.basicInfo.name;

    const entry = {
        id: 'e',
        actorId: hero.basicInfo.id,
        actorName: who,
        targets: [{ participantId: hero.basicInfo.id, participantName: who }],
        actionDetails: { skillName: NAME },
        resultText: `📜 ${NAME}`,
        log: [
            textRef('abilityText.log.immune', { ability: NAME, target: who }),
            textRef('abilityText.log.immuneTo', {
                ability: NAME,
                target: who,
                type: 'fire',
            }),
            textRef('abilityText.log.withChance', {
                chance: 50,
                text: textRef('abilityText.log.extraTurn', {
                    ability: NAME,
                    target: who,
                }),
            }),
            `📜 ${NAME}: text`,
        ],
    } as unknown as BattleAction;

    const read = (rules: Ruleset, isDM = false) =>
        sanitizeLogEntry(
            entry,
            { ...PLAYER, isDM },
            { participants: [hero], rules }
        );

    it('names nothing to a player', () => {
        const shown = read(rulesWith('dm'));

        expect(JSON.stringify(shown)).not.toContain(NAME);
        expect(shown.log?.[0]).toMatchObject({
            message: 'abilityText.log.immune',
            params: {
                ability: { message: 'abilityText.log.hiddenAbility' },
                target: who,
            },
        });
    });

    it('keeps an open mechanic and the DM view', () => {
        expect(JSON.stringify(read(rulesWith('all')).log)).toContain(NAME);
        expect(read(rulesWith('dm'), true)).toBe(entry);
    });
});
