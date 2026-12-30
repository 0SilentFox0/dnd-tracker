import { describe, expect, it } from 'vitest';

import '@/lib/test/install-systems';
import { AttackType, ParticipantSide } from '@/lib/constants/battle';
import { joinLines, lineKey, textRef } from '@/lib/i18n/translate/text-ref';
import type { Translator } from '@/lib/i18n/translate/translator';
import { resolved } from '@/lib/utils/abilities/__tests__/fixtures';
import { everyParticipant } from '@/lib/utils/battle/__tests__/fixtures/every-field';
import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import { redactDeltaForPlayers } from '@/lib/utils/battle/pipeline/battle-response';
import { buildScenePreview } from '@/lib/utils/battle/pipeline/run-battle-mutation/preview';
import type { LoadedBattle } from '@/lib/utils/battle/store';
import { PLAYER_VIEWER, sanitizeLogEntry } from '@/lib/utils/battle/view';
import {
    effectSourceText,
    effectSummary,
} from '@/lib/utils/battle/view/effect-summary';
import { summarizeKnowledge } from '@/lib/utils/battle/view/redaction/knowledge';
import {
    redactParticipantsForViewer,
    redactPatchesForViewer,
} from '@/lib/utils/battle/view/redaction/redact-participants';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { SCALE_COLORS, ScaleSchema } from '@/lib/utils/rules/scales/schema';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { ClientBattleDelta } from '@/types/api';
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
                concealed: undefined,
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

describe('log lines of an unnamed ready mechanic', () => {
    const label = textRef('rules.readyMechanics.counterBlow.name');

    const rules = (visibleTo: 'all' | 'dm'): Ruleset => {
        const open = rulesWith(visibleTo);

        return {
            ...open,
            customMechanics: {
                ...open.customMechanics,
                list: [
                    {
                        ...open.customMechanics.list[0]!,
                        name: '',
                        ready: 'counterBlow',
                    },
                ],
            },
        };
    };

    const entry = logged({
        log: [
            textRef('abilityText.log.immune', {
                ability: label,
                target: 'Hero',
            }),
        ],
    });

    it('hides the catalog name of a hidden one', () => {
        expect(sent(entry, rules('dm')).log?.[0]).toMatchObject({
            params: {
                ability: { message: 'abilityText.log.hiddenAbility' },
                target: 'Hero',
            },
        });
    });

    it('keeps an open one readable', () => {
        expect(sent(entry, rules('all')).log).toEqual(entry.log);
    });
});

const hidingThreshold = (name: string): Ruleset => {
    const rules = rulesWith('dm');

    return {
        ...rules,
        scales: {
            list: [
                {
                    ...rules.scales.list[0]!,
                    thresholds: [
                        { id: 't', name, when: 'atLeast', value: 1, effects: [] },
                    ],
                },
            ],
        },
    };
};

const unit = (id: string, name: string, side: ParticipantSide) => {
    const p = createMockParticipant();

    return {
        ...p,
        basicInfo: {
            ...p.basicInfo,
            id,
            name,
            side,
            controlledBy: side === ParticipantSide.ALLY ? 'me' : 'dm',
        },
    };
};

const logged = (patch: object) =>
    ({
        id: 'e',
        actorId: 'hero',
        actorName: 'Hero',
        targets: [],
        hpChanges: [],
        actionDetails: {},
        resultText: '',
        ...patch,
    }) as unknown as BattleAction;

const sent = (entry: BattleAction, rules: Ruleset, p = [hero()]) =>
    redactDeltaForPlayers(
        { log: [entry], upserted: [], removed: [] } as unknown as
            ClientBattleDelta,
        p,
        rules
    ).delta.log[0]!;

const hero = () => unit('hero', 'Hero', ParticipantSide.ALLY);

describe('lines under other keys', () => {
    const rules = rulesWith('dm');

    it('masks the end of an effect of a hidden mechanic', () => {
        const shown = sent(
            logged({
                actionDetails: {
                    appliedEffects: [
                        { id: lineKey(NAME), name: NAME, duration: 0 },
                    ],
                },
                log: [
                    textRef('battleLog.turn.effectsEndedCap', {
                        names: joinLines([NAME, 'Bless'], ', '),
                    }),
                    textRef('battleLog.turn.effectsEnded', {
                        names: joinLines(
                            [NAME, textRef('abilityText.derived.exhaustion')],
                            ', '
                        ),
                    }),
                ],
            }),
            rules
        );

        expect(JSON.stringify(shown)).not.toContain(NAME);
        expect(JSON.stringify(shown.log)).toContain('Bless');
    });

    it('masks damage rows, joined labels and freed effects', () => {
        const shown = sent(
            logged({
                actionDetails: {
                    damageSteps: {
                        hero: [{ label: `Armour, ${NAME}`, side: 'target' }],
                    },
                },
                log: [
                    textRef('battleLog.resistance.targetResist', {
                        target: 'Hero',
                        source: NAME,
                        percent: 50,
                    }),
                    textRef('battleLog.resistance.reduction', {
                        label: `Armour, ${NAME}`,
                        value: 1,
                    }),
                    textRef('battleActions.core.freeAlly', {
                        name: 'Hero',
                        action: 'a',
                        target: 'Hero',
                        effects: `Prone, ${NAME}`,
                    }),
                ],
            }),
            rules
        );

        expect(JSON.stringify(shown)).not.toContain(NAME);
        expect(JSON.stringify(shown)).toContain('Armour, ?');
        expect(JSON.stringify(shown)).toContain('Prone, ?');
    });
});

describe('names that only look like a hidden one', () => {
    const rules = hidingThreshold('Страх');

    const effect = (abilityKey: string, name: string) => ({
        ...base.battleData.activeEffects[0]!,
        id: abilityKey,
        abilityKey,
        name,
        label: undefined,
        concealed: undefined,
        source: { participantId: 'hero', name: 'Страх', abilityName: name },
    });

    it('keeps own spells, attacks and names, and translates the masked effect', () => {
        const own = hero();

        const p: BattleParticipant = {
            ...own,
            basicInfo: { ...own.basicInfo, name: 'Страх' },
            spellcasting: { ...own.spellcasting, knownSpells: ['Страх'] },
            battleData: {
                ...own.battleData,
                attacks: [{ ...base.battleData.attacks[0]!, name: 'Страх' }],
                activeEffects: [
                    effect('spell:fear:a#0@hero', 'Страх'),
                    effect('scale:hidden:t#0@hero', 'Страх'),
                ],
            },
        };

        const [data] = [
            redactParticipantsForViewer(PLAYER, [p], rules)[0]!,
        ];

        expect(data.basicInfo.name).toBe('Страх');
        expect(data.battleData.attacks[0]!.name).toBe('Страх');
        expect(data.battleData.activeEffects[0]).toMatchObject({
            name: 'Страх',
            source: { name: 'Страх', abilityName: 'Страх' },
        });
        expect(data.battleData.activeEffects[0]!.label).toBeUndefined();
        expect(data.battleData.activeEffects[1]).toMatchObject({
            name: '?',
            label: { message: 'abilityText.log.hiddenAbility' },
            source: { name: 'Страх', abilityName: '?' },
        });
        expect(data.battleData.activeEffects.map(effectSourceText)).toEqual([
            'Страх (Страх)',
            null,
        ]);
        expect(
            JSON.stringify(
                effectSummary(
                    data.battleData.activeEffects[1]!,
                    ((key: string) => key) as Translator
                )
            )
        ).not.toContain('battle.view.effects.from');
    });

    it('matches whole words and leaves participants and own spells in the log', () => {
        const knight = unit('k', 'Страх Ночі', ParticipantSide.ALLY);

        const shown = sent(
            logged({
                actionDetails: { spellName: 'Страх' },
                resultText: 'Страх Ночі: Страхолюд, Страх',
                log: [
                    textRef('battleLog.spellFx.noMapRange', {
                        spell: 'Страх',
                    }),
                    'Страх Ночі чує Страхолюда',
                    textRef('battleLog.turn.skipLost', {
                        name: 'Страх Ночі',
                        source: 'Безстрашність',
                    }),
                ],
            }),
            rules,
            [knight]
        );

        expect(shown.resultText).toBe('Страх Ночі: Страхолюд, Страх');
        expect(shown.log).toEqual([
            textRef('battleLog.spellFx.noMapRange', { spell: 'Страх' }),
            'Страх Ночі чує Страхолюда',
            textRef('battleLog.turn.skipLost', {
                name: 'Страх Ночі',
                source: 'Безстрашність',
            }),
        ]);
        expect(
            sent(logged({ resultText: 'Настав Страх.' }), rules).resultText
        ).toBe('Настав ?.');
    });
});

describe('observed traits of a hidden mechanic', () => {
    const rules = rulesWith('dm');

    const foe = unit('foe', 'Foe', ParticipantSide.ENEMY);

    const hit = logged({
        actionType: 'attack',
        targets: [{ participantId: 'foe', participantName: 'Foe' }],
        actionDetails: {
            damageSteps: {
                foe: [
                    {
                        label: NAME,
                        side: 'target',
                        kind: 'percent',
                        value: -50,
                        after: 1,
                    },
                ],
            },
        },
    });

    const knowledge = summarizeKnowledge([hit]);

    const stepLabel = () =>
        sent(hit, rules, [foe]).actionDetails.damageSteps!.foe![0]!.label;

    it('is masked like the log in a delta', () => {
        const { delta } = redactDeltaForPlayers(
            {
                log: [],
                upserted: [],
                removed: [],
                knowledge,
            } as unknown as ClientBattleDelta,
            [foe],
            rules
        );

        expect(JSON.stringify(delta)).not.toContain(NAME);
        expect(delta.knowledge?.foe?.traits[0]?.label).toEqual(stepLabel());
    });

    it('is masked in the answer of a GET', async () => {
        const loaded = {
            isDM: false,
            scene: { id: 's', status: 'active', round: 1, turnIndex: 0 },
            participants: [hero(), foe],
            pending: [],
            meta: {
                rules,
                setup: [],
                map: null,
                createdAt: new Date(),
                friendlyFire: true,
            },
        } as unknown as LoadedBattle;

        const preview = await buildScenePreview(
            'me',
            loaded,
            {
                participants: loaded.participants,
                pending: [],
                events: [],
            },
            { includeKnowledge: true },
            {
                loadRecentEvents: async () => [],
                loadKnowledge: async () => knowledge,
            }
        );

        expect(JSON.stringify(preview)).not.toContain(NAME);
        expect(preview.knowledge?.foe?.traits[0]?.label).toEqual(stepLabel());
    });
});
