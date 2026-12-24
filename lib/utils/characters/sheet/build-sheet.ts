import { attackSheet } from './lines';

import type { AbilityKey } from '@/lib/constants/abilities';
import { ARTIFACT_GRID_9 } from '@/lib/constants/artifacts';
import { CharacterStatus } from '@/lib/constants/characters';
import { heroArchetype } from '@/lib/constants/hero-archetypes';
import { parseGoals } from '@/lib/schemas/character-goals';
import { staticInitiative } from '@/lib/utils/battle/turn/initiative';
import { pactSlot, slotLevels } from '@/lib/utils/battle/view';
import { describeFeatPicks } from '@/lib/utils/characters/choices/describe';
import type { ChoiceSelections } from '@/lib/utils/characters/choices/selections';
import { buildClassProgression } from '@/lib/utils/characters/classes';
import { classTableLines } from '@/lib/utils/characters/classes/columns';
import { characterBaseHp } from '@/lib/utils/characters/hero-hp';
import { readResources } from '@/lib/utils/characters/resources/schema';
import { sheetLineKey } from '@/lib/utils/characters/sheet/line-key';
import { buildRestBlock } from '@/lib/utils/characters/sheet/rest-block';
import { targetsOf } from '@/lib/utils/characters/sheet/targets';
import { signed } from '@/lib/utils/common/format';
import type { Ruleset } from '@/lib/utils/rules';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import { columnValueOf } from '@/lib/utils/rules/systems/participant-columns';
import { statColumnsOf } from '@/lib/utils/rules/systems/stats';
import { STORED_COLUMN } from '@/lib/utils/rules/systems/stored-columns';
import type {
    SheetBlockCtx,
    SheetBlockPart,
} from '@/lib/utils/rules/systems/types';
import type { BattleParticipant } from '@/types/battle';
import type {
    CharacterSheet,
    HeroRole,
    SheetArtifact,
    SheetEffectEntry,
    TokenColor,
} from '@/types/characters';
import type { ResolvedClassEntry } from '@/types/classes';
import type { StoryChapter } from '@/types/scenario';
import type { BookSpell } from '@/types/spells';

export interface SheetInput {
    participant: BattleParticipant;
    viewer: CharacterSheet['viewer'];
    maxLevel: number;
    rules: Ruleset;
    classes?: ResolvedClassEntry[];
    chapters?: StoryChapter[];
    attunement?: { used: number; limit: number } | null;
    choices?: {
        selections: ChoiceSelections;
        pending: number;
        canEdit?: boolean;
        backgroundOpen?: { count: number; key: string | null };
    };
    character: Record<AbilityKey, number> & {
        id: string;
        name: string;
        avatar: string | null;
        level: number;
        class: string;
        subclass: string | null;
        race: string;
        subrace?: string | null;
        alignment: string | null;
        armorClass: number;
        savingThrows: unknown;
        skills: unknown;
        languages: unknown;
        proficiencies: unknown;
        spellcastingAbility: string | null;
        archetype: string | null;
        characteristics?: unknown;
        primaryAbility: string | null;
        background: string | null;
        goals: unknown;
        notes?: string | null;
        resources?: unknown;
        inspiration?: boolean;
        experience?: number;
        status?: string;
        reviewNote?: string | null;
        tokens?: {
            id: string;
            color: string;
            label: string;
            createdAt: Date;
        }[];
    };
    raceIcon: string | null;
    raceColor: string | null;
    classIcon?: string | null;
    role?: HeroRole;
    immunities: string[];
    artifacts: SheetArtifact[];
    spells: BookSpell[];
    personalSkill: CharacterSheet['personalSkill'];
    progression: CharacterSheet['progression'];
    sheetEffects?: SheetEffectEntry[];
}

const NEUTRAL_BLOCK: Required<SheetBlockPart> = {
    abilities: [],
    proficiency: 0,
    armorClass: { total: 0, lines: [] },
    saves: [],
    skills: [],
    passives: { perception: 0, investigation: 0, insight: 0 },
    hitDice: null,
};

const strings = (raw: unknown) => (Array.isArray(raw) ? raw.map(String) : []);

const proficiencyList = (raw: unknown) =>
    raw && typeof raw === 'object'
        ? Object.values(raw as Record<string, unknown>).flatMap((v) =>
              Array.isArray(v) ? v.map(String) : []
          )
        : [];

export function buildCharacterSheet(input: SheetInput): CharacterSheet {
    const { participant: p, character: c } = input;

    const primary = p.abilities.primaryAbility ?? null;

    const attacks = p.battleData.attacks.map((a) =>
        attackSheet(p, a, input.rules)
    );

    const classEntries = input.classes?.some((e) => e.class)
        ? input.classes
        : null;

    const showSubrace =
        !!input.choices &&
        (!!classEntries || input.choices.selections.lineage !== null);

    const { rules } = input;

    const hp = characterBaseHp(c, {
        entries: input.classes,
        rules,
        characteristics: c.characteristics,
    });

    const hpBonus = p.combatStats.maxHp - hp.total;

    const { spellSaveDC, spellAttackBonus } = p.spellcasting;

    const system = ruleSystemOf(rules);

    const systemSlot = system.characteristics.sheetBlock({
        characteristics: c.characteristics,
        resources: readResources(c.resources),
        participant: p,
        rules,
    });

    const blockCtx: SheetBlockCtx = {
        participant: p,
        character: c,
        rules,
        classes: classEntries,
        choices: {
            skills: new Set(input.choices?.selections.skills),
            expertise: new Set(input.choices?.selections.expertise),
        },
    };

    const blocks = Object.assign(
        {},
        NEUTRAL_BLOCK,
        ...(system.sheet?.blocks ?? []).map((block) => block(blockCtx))
    ) as Required<SheetBlockPart>;

    const grid = Object.fromEntries(
        ARTIFACT_GRID_9.map((cell) => [
            cell.key,
            input.artifacts.find((a) => a.slot === cell.key) ?? null,
        ])
    );

    return {
        system: system.key,
        ...(input.sheetEffects?.length && {
            sheetEffects: input.sheetEffects,
        }),
        ...(systemSlot && { systemSlot }),
        viewer: input.viewer,
        review: {
            pending: c.status === CharacterStatus.PENDING,
            note:
                c.status === CharacterStatus.PENDING
                    ? (c.reviewNote ?? null)
                    : null,
        },
        maxLevel: input.maxLevel,
        identity: {
            id: c.id,
            name: c.name,
            avatar: c.avatar,
            level: c.level,
            className: c.class,
            archetype:
                heroArchetype(
                    statColumnsOf(system).has('archetype') ? c.archetype : null
                ).key ?? 'universal',
            subclass: c.subclass,
            race: c.race,
            ...(showSubrace && c.subrace && { subrace: c.subrace }),
            raceIcon: input.raceIcon,
            raceColor: input.raceColor,
            classIcon: input.classIcon ?? null,
            ...(input.role && { role: input.role }),
            alignment: c.alignment,
        },
        abilities: blocks.abilities,
        primaryAbility: primary,
        proficiency: blocks.proficiency,
        hp: {
            total: p.combatStats.maxHp,
            lines: [
                ...hp.breakdown.map((b) => ({
                    ...b,
                    value: '',
                    source: 'level' as const,
                })),
                ...(hpBonus
                    ? [
                          {
                              label: sheetLineKey('bonuses'),
                              value: signed(hpBonus),
                          },
                      ]
                    : []),
            ],
        },
        armorClass: blocks.armorClass,
        initiative: staticInitiative(p, [p], rules),
        speed: p.combatStats.speed,
        morale: columnValueOf(p, STORED_COLUMN.morale),
        targets: targetsOf(p),
        immunities: input.immunities,
        languages: strings(c.languages),
        proficiencies: [
            ...new Set([
                ...proficiencyList(c.proficiencies),
                ...(input.choices?.selections.tools ?? []),
            ]),
        ],
        attacks,
        bestToHit: attacks.length
            ? Math.max(...attacks.map((a) => a.toHit.total))
            : null,
        saves: blocks.saves,
        skills: blocks.skills,
        passives: blocks.passives,
        magic:
            c.spellcastingAbility &&
            spellSaveDC != null &&
            spellAttackBonus != null
                ? {
                      ability: c.spellcastingAbility as AbilityKey,
                      saveDC: spellSaveDC,
                      attackBonus: spellAttackBonus,
                  }
                : null,
        hitDice: blocks.hitDice,
        ...(classEntries && {
            classTable: classTableLines(classEntries),
            classProgression: classEntries.flatMap((e) =>
                e.class ? [buildClassProgression(e.class, e)] : []
            ),
        }),
        pact: pactSlot(p),
        slots: slotLevels(p)
            .filter((s) => s.max > 0)
            .map((s) => ({ level: s.level, count: s.max, current: s.current })),
        rest: buildRestBlock({
            participant: p,
            character: c,
            classes: input.classes,
            rules,
            maxLevel: input.maxLevel,
        }),
        spells: input.spells,
        items: {
            grid,
            artifacts: input.artifacts,
            sets: p.battleData.artifactSets ?? [],
            ...(input.attunement && { attunement: input.attunement }),
        },
        personalSkill: input.personalSkill,
        progression: input.progression,
        story: {
            biography: c.background?.trim() ? c.background : null,
            goals: parseGoals(c.goals),
            notes: input.viewer.isOwner ? (c.notes ?? null) : null,
            chapters: input.chapters ?? [],
            tokens: (c.tokens ?? []).map((t) => ({
                id: t.id,
                color: t.color as TokenColor,
                label: t.label,
                createdAt: t.createdAt.toISOString(),
            })),
        },
        ...(input.choices && {
            choices: {
                pending: input.choices.pending,
                ...(input.choices.canEdit !== undefined && {
                    canEdit: input.choices.canEdit,
                }),
                ...(input.choices.selections.background && {
                    background: {
                        ...input.choices.selections.background,
                        open: input.choices.backgroundOpen?.count ?? 0,
                        openKey: input.choices.backgroundOpen?.key ?? null,
                    },
                }),
                lineage: input.choices.selections.lineage,
                feats: input.choices.selections.feats.map((f) => ({
                    key: f.key,
                    id: f.feat.id,
                    name: f.feat.name,
                    type: f.feat.type,
                    from: f.from,
                    picks: describeFeatPicks(f.feat, f.picks),
                })),
                options: input.choices.selections.options,
                spellSources: Object.fromEntries(
                    input.choices.selections.spells.map((sp) => [
                        sp.spellId,
                        sp.source,
                    ])
                ),
                expertise: input.choices.selections.expertise,
            },
        }),
    };
}
