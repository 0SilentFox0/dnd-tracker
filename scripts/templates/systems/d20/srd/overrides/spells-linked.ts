import { MINUTE, rounds } from './durations';
import { repeatSaveOnDamage } from './grants';
import { cond } from './monster-action-helpers';
import { FIGHTING_ADVANTAGE_SAVE } from './spell-helpers';
import type { SpellOverride } from './spells';
import { DIVINATION_TARGETED } from './spells-utility';

/** Effects of one cast that hang on one of them: saved against once, ended together */
export const LINKED_SPELL_OVERRIDES: Record<string, SpellOverride> = {
    'srd-2024_hideous-laughter': {
        resolution: { kind: 'save', ability: 'wisdom', onSuccess: 'none' },
        spellEffects: [
            {
                kind: 'applyCondition',
                condition: 'incapacitated',
                duration: rounds(10),
                saveEnds: { ability: 'wisdom' },
            },
            {
                kind: 'applyCondition',
                condition: 'prone',
                duration: rounds(10),
                linkedToCondition: 'incapacitated',
            },
            repeatSaveOnDamage(),
        ],
    },
    'srd-2024_hypnotic-pattern': {
        spellEffects: [
            {
                kind: 'applyCondition',
                condition: 'charmed',
                duration: rounds(10),
                breakOnDamage: true,
                endsOn: ['allyHelp'],
            },
            {
                kind: 'applyCondition',
                condition: 'incapacitated',
                duration: rounds(10),
                linkedToCondition: 'charmed',
            },
            {
                kind: 'modifyStat',
                stat: 'speed',
                percent: -100,
                duration: rounds(10),
                linkedToCondition: 'charmed',
            },
        ],
    },
    'srd-2024_modify-memory': {
        resolution: FIGHTING_ADVANTAGE_SAVE,
        spellEffects: [
            {
                kind: 'applyCondition',
                condition: 'charmed',
                duration: rounds(MINUTE),
                breakOnDamage: true,
            },
            {
                kind: 'applyCondition',
                condition: 'incapacitated',
                duration: rounds(MINUTE),
                linkedToCondition: 'charmed',
            },
            {
                kind: 'grantAbility',
                target: 'targets',
                duration: rounds(MINUTE),
                ability: {
                    id: 'ends-when-targeted',
                    name: 'Ends when targeted by a spell',
                    trigger: {
                        event: 'spellCast',
                        phase: 'after',
                        role: 'target',
                    },
                    effects: [
                        { kind: 'endEffect', target: 'self', match: 'grant' },
                    ],
                },
            },
            {
                kind: 'note',
                text: 'The caster rewrites one memory; the DM adjudicates the change.',
            },
        ],
    },
    'srd-2024_sequester': {
        spellEffects: [
            cond('unconscious', 14400, { breakOnDamage: true }),
            {
                kind: 'flag',
                flag: 'spellImmunity',
                spellIds: DIVINATION_TARGETED,
                duration: rounds(14400),
                linkedToCondition: 'unconscious',
            },
            {
                kind: 'applyCondition',
                condition: 'invisible',
                duration: rounds(14400),
                linkedToCondition: 'unconscious',
            },
        ],
    },
};
