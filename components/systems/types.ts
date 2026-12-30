import type { ComponentType, ReactNode } from 'react';

import type { SystemBattleUi } from './types-battle';
import type { SystemHeroUi } from './types-hero';

import type { SpellFormFieldsProps } from '@/components/spells/form/fields/SpellFormBasicFields';
import type { CharacterTypeValue } from '@/lib/constants/characters';
import { type TurnGateControls } from '@/lib/hooks/battle';
import type { RulesFormState } from '@/lib/hooks/campaigns';
import type { Degree } from '@/lib/utils/battle/common/degree';
import type { SystemFx } from '@/lib/utils/battle/fx';
import type { CharacterFormBindings } from '@/lib/utils/characters/form/bindings';
import type { MechanicKey } from '@/lib/utils/rules/registry';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { SystemConditionInfo } from '@/lib/utils/rules/systems';
import type { SystemSelection } from '@/lib/utils/rules/systems/catalog';
import type { SystemData, SystemSlot } from '@/lib/utils/rules/systems/slot';
import type { UnitPageModel } from '@/lib/utils/units/view/page-model';
import type { CharacterListItem } from '@/types/characters';
import type {
    CharacterSheet,
    SheetRest,
    SheetTotal,
} from '@/types/characters/sheet';
import type { SheetRollBody, SheetRollResult } from '@/types/characters/sheet-rolls';
import type {
    ArtifactCardData,
    ItemGroupCardData,
    ItemGroupsView,
} from '@/types/content/artifacts';
import type { Race } from '@/types/content/races';
import type { Unit } from '@/types/content/units';

export interface SheetRollRequest {
    label: string;
    subject: SheetRollBody;
}

export interface StatsTabProps {
    section: 'top' | 'bottom';
    onRoll: (request: SheetRollRequest) => void;
    canRoll: boolean;
}

export interface RollDialogBodyProps {
    request: SheetRollRequest;
    result: SheetRollResult | null;
    difficulty: string;
    setDifficulty: (difficulty: string) => void;
    /** Module-owned extra roll input (e.g. a Fortune spend), merged into a test body */
    extra: SystemData;
    setExtra: (extra: SystemData) => void;
}

export interface StatsFieldsProps {
    bindings: CharacterFormBindings;
    campaignId: string;
    mode: 'create' | 'edit';
    /** 'first' = scores/characteristics, 'second' = combat/rest; omitted = both */
    part?: 'first' | 'second';
    classArmor?: SheetTotal | null;
    /** Rendered after the combat fields (module-provided `forms.fields`); built by the caller to keep the registry out of this subtree */
    extraFields?: ReactNode;
}

export interface AdvancementEditorProps {
    bindings: CharacterFormBindings;
    campaignId: string;
}

export interface UnitFieldProps {
    formData: Partial<Unit>;
    onChange: (patch: Partial<Unit>) => void;
}

export interface UnitStatsFieldsProps {
    formData: Partial<Unit>;
    onChange: (patch: Partial<Unit>) => void;
    monsterStats?: boolean;
}

export interface DraftFormProps {
    campaignId: string;
    system: SystemSelection;
    /** The pending draft being edited */
    characterId?: string;
    /** Name, story and portrait of that draft: all a `creation` system edits */
    initialIdentity?: unknown;
    /** `drafts.editInitial` of the server half, or `'generate'` when the player asked for a ready hero */
    initial?: unknown;
    dm?: { characterType: CharacterTypeValue };
}

export type DmPageView =
    | { type: 'list' }
    | { type: 'new' }
    | { type: 'edit'; id: string }
    | { type: 'print' };

export interface DmPageProps {
    campaignId: string;
    view?: DmPageView;
    /** Server-read payload of the view (the page narrows it itself) */
    data?: unknown;
    side?: ReactNode;
}

export interface ItemGroupsLinkProps {
    campaignId: string;
}

export interface ItemGroupsPanelProps {
    campaignId: string;
    groups: { group: ItemGroupCardData; artifacts: ArtifactCardData[] }[];
}

export interface RerollTokenDmProps {
    campaignId: string;
    characterId: string;
    value: boolean;
}

export interface RerollTokenControlProps {
    checked: boolean;
    onChange: (checked: boolean) => void;
}

export interface RestBadgesProps {
    sheet: CharacterSheet;
}

export interface ResourceFieldsProps {
    sheet: CharacterSheet;
    values: Record<string, string>;
    onChange: (key: string, value: string) => void;
}

export interface UnitPanelProps {
    model: UnitPageModel;
}

export interface FormFieldProps {
    combatStats: CharacterFormBindings['combatStats'];
    rules: Ruleset;
}

export interface AbilityFieldProps {
    campaignId: string;
    abilities: CharacterFormBindings['abilities'];
}

export interface CombatRowProps {
    sheet: CharacterSheet;
    rules: Ruleset;
}

export interface SheetStateRowProps {
    rest: SheetRest;
}

export interface PathPanelProps {
    manage: boolean;
}

export interface SheetOverlayProps {
    campaignId: string;
    characterId: string;
    name: string;
}

export interface ItemSectionProps {
    sheet: CharacterSheet;
    variant: 'editor' | 'inventory';
}

export interface RaceProfileEditorProps {
    campaignId: string;
    raceId: string;
}

export interface ArtifactStatsEditorProps {
    value: unknown;
    onChange: (value: unknown) => void;
    slot: string;
    onValidityChange?: (valid: boolean) => void;
}

export interface EquippedSummaryProps {
    campaignId: string;
    characterId: string;
}

export interface DowntimePeriodPanelProps {
    campaignId: string;
    characters: CharacterListItem[];
}

export interface ActionResultProps {
    details: SystemSlot;
    hit: boolean;
    /** The viewer may see the target's exact defense */
    exact: boolean;
    /** Saves of a spell, when the system judged them by degrees */
    saves?: { targetId: string; success: boolean; degree?: Degree }[];
}

export interface RulesSectionProps {
    form: RulesFormState;
}

export interface SpellMagicFieldsProps extends SpellFormFieldsProps {
    conditions: readonly SystemConditionInfo[];
    /** Rewrites the form without counting as an edit of the DM */
    normalise: (
        fit: (form: SpellFormFieldsProps['formData']) => SpellFormFieldsProps['formData']
    ) => void;
}

/** A pool of slots a system keeps beside the numbered ones; all its slots share one level */
export interface OwnSlotPool {
    key: string;
    level: number;
    max: number;
    current: number;
    title: string;
    /** What a reader who cannot spend the slots hears */
    left: string;
}

/** A row of the facts of the unit page */
export type UnitFact = [label: string, value: string];

export type { TurnGateControls };

export type SystemUiIcon = ComponentType<{ className?: string }>;

/** UI half of `SystemExtensions` */
export interface SystemUiExtensions {}

/** Fields of the core forms that only a composition which reads them shows */
export interface SystemFormParts {
    artifactWeapon?: true;
    artifactArmor?: true;
    /** An item property composes onto a weapon or armour of the two above */
    artifactProperty?: true;
    /** Attack bonus and weapon traits of a creature's attack */
    unitAttackModifiers?: true;
    raceAbilityModifiers?: true;
}

export interface SystemUi {
    ext?: SystemUiExtensions;
    formParts?: SystemFormParts;
    /** Fields a module adds to the combat part of a creature's stat block; lists concatenate across modules */
    unitCombatFields?: readonly ComponentType<UnitFieldProps>[];
    battle: SystemBattleUi;
    fx?: SystemFx;
    /** Glyphs a module draws itself; an effect points at one with `icon: "ui:<key>"` */
    uiIcons?: Record<string, SystemUiIcon>;
    SpellMagicFields?: ComponentType<SpellMagicFieldsProps>;
    hero?: SystemHeroUi;
    /** `children` are tiles of a module that claims the slot and wraps it */
    HeroStats: ComponentType<{ children?: ReactNode }>;
    StatsTab: ComponentType<StatsTabProps>;
    QuickChecks?: ComponentType<Pick<StatsTabProps, 'onRoll' | 'canRoll'>>;
    RollDialogBody: ComponentType<RollDialogBodyProps>;
    StatsFields: ComponentType<StatsFieldsProps>;
    UnitStatsFields: ComponentType<UnitStatsFieldsProps>;
    MagicTab?: ComponentType;
    AdvancementTab?: ComponentType;
    AdvancementEditor?: ComponentType<AdvancementEditorProps>;
    dmPages?: Record<string, ComponentType<DmPageProps>>;
    /** Creation of a hero by a player and the DM; without it the DM gets the default quiz and players cannot create */
    DraftForm?: ComponentType<DraftFormProps>;
    RaceProfileEditor?: ComponentType<RaceProfileEditorProps>;
    ArtifactStatsEditor?: ComponentType<ArtifactStatsEditorProps>;
    /** Said on the artifact form for an item holding gear numbers of another system and none of this one */
    ArtifactUnreadGear?: ComponentType;
    /** Link and panel of the DM artifacts page for item sets */
    itemGroups?: {
        Link: ComponentType<ItemGroupsLinkProps>;
        Panel: ComponentType<ItemGroupsPanelProps>;
        useGroups(campaignId: string): ItemGroupsView;
    };
    /** One-shot reroll token a hero holds: DM toggle, list-card mark and the options of the attack and sheet rolls */
    rerollToken?: {
        DmToggle: ComponentType<RerollTokenDmProps>;
        CardMark: ComponentType;
        AttackOption: ComponentType<RerollTokenControlProps>;
        SheetOption: ComponentType<RerollTokenControlProps>;
    };
    /** How many skills a race card counts; the core calls it unconditionally (null object when absent) */
    races?: { useSkillCount(campaignId: string, race: Race): number };
    EquippedSummary?: ComponentType<EquippedSummaryProps>;
    DowntimeTab?: ComponentType;
    DowntimePeriodPanel?: ComponentType<DowntimePeriodPanelProps>;
    RestBadges?: ComponentType<RestBadgesProps>;
    ResourceFields?: ComponentType<ResourceFieldsProps>;
    /** Parts of the rest controls a system with rests draws */
    rest?: {
        /** Panels under the hero's card */
        panels: readonly ComponentType[];
        /** What the two rests give back, in the party dialog */
        DialogNote: ComponentType<{ campaignId: string }>;
    };
    resourceDefaults?(sheet: CharacterSheet): Record<string, string>;
    /** Keys of `resourceDefaults` that are resource pools and travel in `pools` of the edit body */
    resourcePoolKeys?: readonly string[];
    /** Lists concatenate across modules */
    forms?: {
        /** Extra fields of the character form's combat block */
        fields?: readonly ComponentType<FormFieldProps>[];
        /** Fields next to the hero's abilities, in the editor and in the creation quiz */
        abilityFields?: readonly ComponentType<AbilityFieldProps>[];
    };
    sheet?: {
        /** Slot pools drawn before the numbered ones; one module claims it */
        useOwnPools?(sheet: CharacterSheet): OwnSlotPool[];
        /** Extra rows of the defense section */
        combatRows?: readonly ComponentType<CombatRowProps>[];
        /** Rows of the state section: what the hero carries between battles */
        stateRows?: readonly ComponentType<SheetStateRowProps>[];
        /** Panels of the «Path» tab a module adds; data comes from `useProfile()` */
        pathPanels?: readonly ComponentType<PathPanelProps>[];
        /** Overlays rendered above the character sheet (e.g. level-up celebration) */
        overlays?: readonly ComponentType<SheetOverlayProps>[];
        /** Extra sections of the editor and the inventory tab */
        itemSections?: readonly ComponentType<ItemSectionProps>[];
    };
    /** Panels of the unit page between its actions and its magic; lists concatenate across modules */
    unitPanels?: readonly ComponentType<UnitPanelProps>[];
    /** Rows a system adds at the end of the facts of the unit page; `model` is absent while loading */
    useUnitFacts?(model?: UnitPageModel): UnitFact[];
    ActionResult?: ComponentType<ActionResultProps>;
    rulesSections?: Partial<
        Record<MechanicKey, ComponentType<RulesSectionProps>>
    >;
    /** Drawn at the end of a core section, after `rulesItems` */
    rulesTails?: Partial<
        Record<MechanicKey, ComponentType<RulesSectionProps>>
    >;
    /** Editors of items a module adds to another module's section, keyed `section.item` */
    rulesItems?: Record<string, ComponentType<RulesSectionProps>>;
}

export type * from './types-battle';
export type * from './types-hero';
