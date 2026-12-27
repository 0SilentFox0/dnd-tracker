import { attackSheet } from './lines';
import { type MagicSheetInput, sheetMagic } from './magic-layer';

import type { AbilityKey } from '@/lib/constants/abilities';
import { CharacterStatus } from '@/lib/constants/characters';
import { ARTIFACT_GRID_9 } from '@/lib/constants/content/artifacts';
import { parseGoals } from '@/lib/schemas/characters/goals';
import { sheetInitiative } from '@/lib/utils/battle/turn/initiative/initiative';
import { visibleScales } from '@/lib/utils/battle/view/redaction/scales';
import { characterBaseHp } from '@/lib/utils/characters/hero-hp';
import { readResources } from '@/lib/utils/characters/resources/schema';
import { sheetLineKey } from '@/lib/utils/characters/sheet/line-key';
import { buildRestBlock } from '@/lib/utils/characters/sheet/rest-block';
import { targetsOf } from '@/lib/utils/characters/sheet/targets';
import { signed } from '@/lib/utils/common/format/format';
import type { Ruleset } from '@/lib/utils/rules';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import { statColumnsOf } from '@/lib/utils/rules/systems/stats';
import type {
    RuleSystemDefinition,
    SheetBlockCtx,
    SheetBlockPart,
} from '@/lib/utils/rules/systems/types';
import type { BattleParticipant } from '@/types/battle';
import type { StoryChapter } from '@/types/campaign/scenario';
import type { HeroClassEntry } from '@/types/characters/hero-classes';
import type { HeroSelections } from '@/types/characters/hero-picks';
import type { Picks } from '@/types/characters/picks';
import type { HeroRole } from '@/types/characters/roster';
import type {
    CharacterSheet,
    SheetArtifact,
    SheetEffectEntry,
} from '@/types/characters/sheet';
import type { TokenColor } from '@/types/characters/tokens';
import type { FeatEntry } from '@/types/content/feats';
import type { BookSpell } from '@/types/content/spells';
import type { TextRef } from '@/types/text';

export interface SheetInput {
    participant: BattleParticipant;
    viewer: CharacterSheet['viewer'];
    maxLevel: number;
    rules: Ruleset;
    classes?: HeroClassEntry[];
    chapters?: StoryChapter[];
    attunement?: { used: number; limit: number } | null;
    choices?: {
        selections: HeroSelections;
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
    progression?: CharacterSheet['progression'];
    sheetEffects?: SheetEffectEntry[];
    /** Only for a hero marked with a payment of spells */
    magic?: MagicSheetInput;
}

const strings = (raw: unknown) => (Array.isArray(raw) ? raw.map(String) : []);

const pickLines = (
    system: RuleSystemDefinition,
    feat: Pick<FeatEntry, 'choices'>,
    picks: Picks
): TextRef[] => system.heroBuild?.describePicks(feat, picks) ?? [];

function sheetIdentity(
    { character: c, ...input }: SheetInput,
    system: RuleSystemDefinition
): CharacterSheet['identity'] {
    const { levels } = system.progression;

    const hasClass = statColumnsOf(system).has('class');

    const showSubrace =
        !!input.choices &&
        (!!input.classes?.some((e) => e.class) ||
            input.choices.selections.lineage !== null);

    return {
        id: c.id,
        name: c.name,
        avatar: c.avatar,
        ...(levels && { level: c.level }),
        ...(hasClass && { className: c.class, subclass: c.subclass }),
        race: c.race,
        ...(showSubrace && c.subrace && { subrace: c.subrace }),
        raceIcon: input.raceIcon,
        raceColor: input.raceColor,
        ...(hasClass && { classIcon: input.classIcon ?? null }),
        ...(input.role && { role: input.role }),
        ...(system.identity?.alignments && { alignment: c.alignment }),
    };
}

const artifactGrid = (artifacts: SheetInput['artifacts']) =>
    Object.fromEntries(
        ARTIFACT_GRID_9.map((cell) => [
            cell.key,
            artifacts.find((a) => a.slot === cell.key) ?? null,
        ])
    );

function sheetScales(
    { battleData }: BattleParticipant,
    rules: Ruleset,
    viewer: SheetInput['viewer']
): Pick<CharacterSheet, 'scales'> {
    const { scales } = battleData;

    return scales
        ? {
              scales: viewer.isDM
                  ? scales
                  : visibleScales(scales, rules, true),
          }
        : {};
}

export function buildCharacterSheet(input: SheetInput): CharacterSheet {
    const { participant: p, character: c } = input;

    const attacks = p.battleData.attacks.map((a) =>
        attackSheet(p, a, input.rules)
    );

    const classEntries = input.classes?.some((e) => e.class)
        ? input.classes
        : null;

    const { rules } = input;

    const hp = characterBaseHp(c, {
        entries: input.classes,
        rules,
        characteristics: c.characteristics,
    });

    const hpBonus = p.combatStats.maxHp - hp.total;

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
        attacks,
        classes: classEntries,
        choices: {
            skills: new Set(input.choices?.selections.skills),
            expertise: new Set(input.choices?.selections.expertise),
            tools: input.choices?.selections.tools,
        },
    };

    const blocks: SheetBlockPart = Object.assign(
        {},
        ...(system.sheet?.blocks ?? []).map((block) => block(blockCtx))
    );

    const grid = artifactGrid(input.artifacts);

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
        ...(system.progression.levels && { maxLevel: input.maxLevel }),
        identity: sheetIdentity(input, system),
        ...blocks,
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
        ...sheetInitiative(p, rules),
        speed: p.combatStats.speed,
        ...sheetScales(p, rules, input.viewer),
        targets: targetsOf(p),
        immunities: input.immunities,
        languages: strings(c.languages),
        attacks,
        rest: buildRestBlock({
            participant: p,
            character: c,
            classes: input.classes,
            rules,
            maxLevel: input.maxLevel,
        }),
        ...sheetMagic(p, input.rules, input.magic),
        spells: input.spells,
        items: {
            grid,
            artifacts: input.artifacts,
            sets: p.battleData.artifactSets ?? [],
            ...(input.attunement && { attunement: input.attunement }),
        },
        ...(statColumnsOf(system).has('personalSkillId') && {
            personalSkill: input.personalSkill,
        }),
        ...(input.progression && { progression: input.progression }),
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
                    picks: pickLines(system, f.feat, f.picks),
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
