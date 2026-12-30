import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, expectTypeOf, it } from 'vitest';

import { CONTENT_KINDS } from '@/lib/constants/content/kinds';
import {
    SYSTEM_META,
    type SystemMeta,
    type VocabKind,
} from '@/lib/utils/rules/systems/meta';
import {
    moduleVocab,
    type ModuleVocabId,
    vocabIds,
} from '@/lib/utils/rules/systems/vocab';

const ROOT = path.resolve(__dirname, '../../../../..');

const FROZEN: Record<VocabKind, string[]> = {
    abilitySources: ['artifactSet'],
    featTypes: ['origin', 'general', 'fightingStyle', 'epicBoon'],
    abilityStats: [
        ...['Ws', 'Bs', 'S', 'T', 'I', 'Ag', 'Dex', 'Int', 'Wp', 'Fel'].map(
            (k) => `wfrp${k}`
        ),
    ],
    ruleNeeds: [
        'save',
        'saveEnds',
        'cureSave',
        'repeatSave',
        'saveAdvantage',
        'saveDisadvantage',
        'autoFailSave',
        'evasion',
        'savingThrow',
        'saveResult',
        'saveResolved',
        'failedSave',
        'escape',
        'fireBurst',
        'restoreSpellSlot',
        'restoreSpellSlotLevels',
        'drainSpellSlot',
        'spellSlots',
    ],
    abilityLimits: ['legendaryCost'],
    abilityLimitFlags: ['lair'],
    actionTypes: ['morale_skip'],
    legendaryKinds: ['lair'],
    rollKinds: ['morale'],
    combatStats: ['morale'],
    battleDataFields: ['artifactSets', 'lairResistances'],
    logFields: ['morale'],
    logSecrets: [
        ...['skip', 'noSkip', 'detail'].map((k) => `moraleLog.check.${k}`),
        'lairLog.run',
        'battleLog.saves.legendaryResist',
        'battleLog.saves.head',
        'battleLog.cunning.saved',
        'battleLog.cunning.failed',
        'battleD20.legendary.log.action',
        'battleD20.legendary.log.run',
        'battleD20.rollMods.missToHit',
        'battleD20.mastery.toppleSave',
        ...['contestSave', 'contestSaveNote', 'contestDc'].map(
            (k) => `battleActions.grapple.${k}`
        ),
        ...[
            'hideSpotted',
            'hideHidden',
            'studySeen',
            'studyFooled',
            'stanchStopped',
            'stanchFailed',
        ].map((k) => `battleActions.core.${k}`),
        ...[
            'channelSuccess',
            'channelCritical',
            'channelLost',
            'channelKept',
        ].map((k) => `wfrpMagic.log.${k}`),
    ],
    equipSlots: ['offHand'],
    attackFields: ['offHand', 'useInspiration', 'cunningStrike'],
    characterLogTypes: [
        'inspiration',
        'career_set',
        'career_advance',
        'downtime',
        'corruption',
    ],
    unitImportFields: ['morale'],
    compendiumKinds: [
        ...['condition', 'spell', 'class', 'classFeature', 'subclass'],
        ...['subclassFeature', 'optionalfeature', 'background', 'race'],
        ...['subrace', 'feat', 'reward', 'skill', 'language', 'item'],
        ...['baseitem', 'itemProperty', 'itemType', 'monster', 'table'],
        ...['book', 'bookData', 'adventure', 'adventureData', 'spellSchool'],
    ],
    skills: [
        'acrobatics',
        'animalHandling',
        'arcana',
        'athletics',
        'deception',
        'history',
        'insight',
        'intimidation',
        'investigation',
        'medicine',
        'nature',
        'perception',
        'performance',
        'persuasion',
        'religion',
        'sleightOfHand',
        'stealth',
        'survival',
    ],
    unitRatings: [
        ...['0', '1/8', '1/4', '1/2'],
        ...Array.from({ length: 30 }, (_, i) => String(i + 1)),
    ],
    damageTypes: [
        ...['fire', 'cold', 'lightning', 'acid', 'poison', 'necrotic'],
        ...['radiant', 'thunder', 'psychic', 'force', 'bludgeoning'],
        ...['piercing', 'slashing', 'bleed'],
    ],
    skillPatterns: [],
};

const ids = (kind: VocabKind) => moduleVocab(kind).map((e) => e.id);

describe('module vocab', () => {
    it.each(Object.entries(FROZEN))(
        '%s equals the hardcoded set',
        (kind, expected) =>
            expect(ids(kind as VocabKind).sort()).toEqual([...expected].sort())
    );

    it('keeps modules outside any composition in the vocabulary', () => {
        const owners = (SYSTEM_META as readonly SystemMeta[])
            .filter((m) => m.vocab?.equipSlots)
            .map((m) => m.module);

        expect(owners).toEqual(['offhand']);
        expect(vocabIds('equipSlots').has('offHand')).toBe(true);
        expect(vocabIds('abilitySources').has('artifactSet')).toBe(true);
    });

    it('derives literal ids from the meta', () => {
        expectTypeOf<
            ModuleVocabId<'actionTypes'>
        >().toEqualTypeOf<'morale_skip'>();
        expectTypeOf<ModuleVocabId<'equipSlots'>>().toEqualTypeOf<'offHand'>();
    });

    it('log field codes do not clash with core codec keys', () => {
        const src = readFileSync(
            path.join(ROOT, 'lib/utils/battle/log/codec.ts'),
            'utf8'
        );

        const block = /const PARAM_KEYS[\s\S]*?\];/.exec(src)?.[0] ?? '';

        const core = [...block.matchAll(/\['(\w)', '(\w+)'\]/g)].map(
            (m) => [m[1], m[2]] as const
        );

        const fields = moduleVocab('logFields');

        expect(new Set(fields.map((f) => f.code)).size).toBe(fields.length);

        for (const { id, code } of fields) {
            expect(code).toHaveLength(1);

            for (const [c, k] of core) {
                if (c === code) expect(k).toBe(id);

                if (k === id) expect(c).toBe(code);
            }
        }
    });

    it('importLinks reference known content kinds', () => {
        const known = new Set<string>(CONTENT_KINDS);

        for (const m of SYSTEM_META as readonly SystemMeta[])
            for (const [k, links] of Object.entries(m.importLinks ?? {})) {
                expect(known.has(k)).toBe(true);

                for (const l of links) expect(known.has(l)).toBe(true);
            }
    });
});
