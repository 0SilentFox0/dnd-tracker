import type { Prisma } from '@prisma/client';
import type { ZodType } from 'zod';

import type { SystemContentServer } from './content-types';
import type { SystemDrafts } from './types-drafts';
import type { SystemHeroServer } from './types-hero';

import type { SpellRequestData } from '@/lib/schemas/battle/battles';
import type { AttackBody } from '@/lib/server/battles/mutations/attack/attack-input';
import type { CharacterRow } from '@/lib/server/characters/access';
import type { CharacterOperation } from '@/lib/server/characters/operation-runner';
import type { CompendiumServer } from '@/lib/server/compendium-import/types';
import type { AnyContentResource } from '@/lib/server/content/define-resource';
import type { DemoIds } from '@/lib/server/demo/seed/ids';
import type { SyncDb } from '@/lib/server/templates/sync/context';
import type { ArtifactSetRowLike } from '@/lib/utils/abilities/build/collect';
import type { CampaignAccessResult } from '@/lib/utils/api/api-auth';
import type { BattleRateLimitScope } from '@/lib/utils/api/request/rate-limit';
import type { getCharacterStats, UnitStats } from '@/lib/utils/battle/balance';
import type { CritResume } from '@/lib/utils/battle/crit-choice/types';
import type { SkillRowEntry } from '@/lib/utils/battle/participant/sources/extract-skills';
import type {
    BattleMutationContext,
    MutationResult,
    RunBattleMutationOptions,
} from '@/lib/utils/battle/pipeline/run-battle-mutation';
import type {
    CampaignSpellContext,
    CharacterFromPrisma,
} from '@/lib/utils/battle/types/participant';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { SystemSlot } from '@/lib/utils/rules/systems/slot';
import type {
    BattleParticipant,
    EquippedArtifact,
    MasteryTier,
} from '@/types/battle';
import type { HeroRole } from '@/types/characters/roster';
import type { SetProgress } from '@/types/characters/sheet';

export interface SystemSchemas {
    characteristics?: ZodType;
    unitCharacteristics?: ZodType;
    systemStats?: ZodType;
    /** Whole attack body in, the system's own slot out (or undefined); the legacy request shape is mapped here */
    attackInput?: ZodType<SystemSlot | undefined>;
    castInput?: ZodType<SystemSlot | undefined>;
}

export interface SystemOperation {
    operation: CharacterOperation;
    input: ZodType;
    /** Assistant: a read action (scope `characters:read`) that needs no confirmation */
    read?: true;
    /** Assistant: a write that is never auto-applied */
    confirm?: 'always';
}

export type SystemHttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export interface SystemHandlerCtx {
    campaignId: string;
    /** Set for the `character` route scope; already gated to this campaign and the actor */
    character?: CharacterRow;
    access: CampaignAccessResult;
    input: unknown;
    searchParams: URLSearchParams;
}

export interface SystemHandler {
    access: 'member' | 'dm';
    schema?: ZodType;
    /** `input` is the parsed body, the query result, or `{ query, body }` when both are set */
    query?: (searchParams: URLSearchParams) => unknown;
    handle(ctx: SystemHandlerCtx): Promise<Response>;
}

/** `{ operation }` is a key of the same module's `operations`; the character operation gates its own access */
export type SystemRouteTarget = { operation: string } | SystemHandler;

export type SystemRoute = Partial<Record<SystemHttpMethod, SystemRouteTarget>>;

export type SystemToolNote =
    | 'get_party'
    | 'read_character'
    | 'get_battle_state';

export interface SystemAi {
    promptLine?: string;
    toolNotes?: Partial<Record<SystemToolNote, string>>;
    heroSelect?: Record<string, true>;
    party?(
        campaignId: string,
        query: Record<string, unknown>,
        rules: Pick<Ruleset, 'system'>
    ): Promise<Record<string, unknown>[]>;
    hero?(
        campaignId: string,
        row: Record<string, unknown>,
        rules: Pick<Ruleset, 'system'>
    ): Promise<Record<string, unknown>>;
    /** What the assistant's instructions say of a row of `party`; without it the core's own fields */
    promptMember?(row: Record<string, unknown>): Record<string, unknown>;
    participantView?(p: BattleParticipant): Record<string, unknown>;
    unitView?(row: { characteristics?: unknown }): Record<string, unknown>;
}

/** What a module reads about a hero's progress for its balance; a base adds its fields through module augmentation */
export interface HeroProgress {}

export type HeroProgressReader = (input: {
    character: { race: string; row: unknown };
    campaignContext: CampaignSpellContext | undefined;
}) => HeroProgress | undefined;

/** Names the roles of the given heroes by id; a hero without one is left out */
export type HeroRoleReader = (input: {
    campaignId: string;
    heroes: readonly { id: string; characteristics?: unknown }[];
}) => Promise<ReadonlyMap<string, HeroRole>>;

export interface SystemBalance {
    /** Hero numbers for the setup UI and the fair-scaling pass, from the participant built out of the character */
    heroPower(input: {
        built: BattleParticipant;
        rules: Ruleset;
        /** `row` is the character row; the module reads its own columns */
        character: { race: string; row: unknown };
        campaignContext: CampaignSpellContext | undefined;
        /** First progress a module reported, composed in by `composeServer` */
        progress?: HeroProgress;
    }): { stats: ReturnType<typeof getCharacterStats> };
    /** Library unit numbers; `base` is the d20 reading of the row, `built` the participant the unit would become */
    unitStats(base: UnitStats, built: BattleParticipant): UnitStats;
}

type Resumable<T> = (
    ctx: BattleMutationContext,
    request: T,
    resume?: CritResume,
    replay?: { serverRolls?: boolean }
) => Promise<MutationResult>;

/** Core mutations a system operation replays; injected by the route layer so system code never imports the mutations back */
export interface BattleOperationDeps {
    attack: Resumable<AttackBody>;
    spell: Resumable<SpellRequestData>;
}

/** Route settings of a battle operation; `missing` is the API_ERRORS key answered when the battle's composition lacks it */
export type SystemBattleSettings = Omit<
    RunBattleMutationOptions<unknown>,
    'params' | 'schema' | 'mutate' | 'operation' | 'rateLimitScope'
> & { missing: string; rateLimitScope: BattleRateLimitScope | null };

/** Server-side dice: `placeholder` satisfies the schema, `roll` supplies the real values before the mutation runs */
export interface SystemBattleServerDice {
    placeholder: Record<string, unknown>;
    roll(ctx: BattleMutationContext): Record<string, unknown>;
}

export interface SystemBattleOperation {
    settings: SystemBattleSettings;
    serverDice?: SystemBattleServerDice;
    load(deps: BattleOperationDeps): Promise<{
        schema: ZodType;
        mutate(
            ctx: BattleMutationContext,
            body: unknown
        ): MutationResult | Promise<MutationResult>;
    }>;
}

/** Loaders run in composition order; the last one that returns `completed` wins */
export type CharacterRefLoader = (input: {
    equipped: EquippedArtifact[];
    campaignId: string;
    context?: CampaignSpellContext;
}) => Promise<
    Partial<{
        completed: { sets: ArtifactSetRowLike[]; progress: SetProgress[] };
    }>
>;

/** Batch path: fills the module's `ext` slice for the given characters; must filter its reads by their races and ids */
export type ContextPreparer = (
    campaignId: string,
    context: CampaignSpellContext,
    scope: { characters: CharacterFromPrisma[] }
) => Promise<void>;

export interface CharacterContribution {
    ext?: Record<string, unknown>;
    skills?: Prisma.SkillGetPayload<object>[];
    spells?: CampaignSpellContext['spells'];
    /** Unspent progression points, shown on the character sheet */
    freePoints?: number;
}

/** Single-character path: `select` joins the one campaign read, `load` may add its own reads */
export interface CharacterContextLoader {
    select?(character: CharacterFromPrisma): Prisma.CampaignSelect;
    load(input: {
        character: CharacterFromPrisma;
        campaignId: string;
        campaign: Record<string, unknown> | null;
        artifacts: Record<string, unknown>[];
    }): Promise<CharacterContribution>;
}

export type LearnedSpellsLoader = (input: {
    character: CharacterFromPrisma;
    knownSpells: string[];
    context?: CampaignSpellContext;
}) => Promise<{
    knownSpells: string[];
    schoolMastery: Record<string, MasteryTier>;
}>;

/** Skill rows a character brings into battle; the participant builder concatenates all loaders */
export type SkillEntriesLoader = (input: {
    character: CharacterFromPrisma;
    context?: CampaignSpellContext;
}) => Promise<SkillRowEntry[]>;

/** Returns an API_ERRORS key when the character may not join a battle */
export type CharacterJoinGuard = (character: {
    characteristics: unknown;
}) => string | undefined;

export interface SystemParticipantServer {
    joinGuards?: readonly CharacterJoinGuard[];
    skillEntries?: readonly SkillEntriesLoader[];
    learnedSpells?: readonly LearnedSpellsLoader[];
    characterRefs?: readonly CharacterRefLoader[];
    prepareContext?: readonly ContextPreparer[];
    characterContext?: readonly CharacterContextLoader[];
}

/** A content kind a module owns: its CRUD resource, an export mapper and the schemas it adds to the OpenAPI components */
/** The rows an export of a kind reads */
export interface ExportQuery {
    where: { campaignId: string };
    orderBy: ({ createdAt: 'asc' } | { id: 'asc' })[];
}

export interface ContentKindServer {
    resource: AnyContentResource;
    count?(campaignId: string): Promise<number>;
    /** Records of the CSV export of this kind, in the shape of its import fields */
    exportRows?(query: ExportQuery): Promise<object[]>;
    /** A name under which core content refers to rows of this kind, and how foreign ids are counted */
    ref?: {
        name: string;
        message: string;
        count(campaignId: string, ids: string[]): Promise<number>;
    };
    sharedSchemas?: readonly (readonly [ZodType, string])[];
}

/** How a module's data points at core rows by id (JSON, no FK): blocks deletes of `kind` rows and sync deletes */
export interface ContentRefSource {
    kind: string;
    /** Tail of the sync warning: "<kind> <name>: not deleted, <reason>" */
    reason: string;
    /** API_ERRORS key answered when a content delete hits a referenced row; absent = sync-only source */
    error?: string;
    referenced(db: SyncDb, campaignId: string): Promise<Set<string>>;
    dangling?(db: SyncDb, campaignId: string): Promise<string[]>;
    /** Deleting a row of `kind` makes the reference sets of these kinds stale */
    invalidatesOnDelete?: readonly string[];
}

/** What a DM section page renders for the path segments after the section; `null` is a 404 */
export type SystemDmPageView = {
    view:
        | { type: 'list' }
        | { type: 'new' }
        | { type: 'edit'; id: string }
        /** Shown at `dm/print/<section>`; the resolver answers `['print']` */
        | { type: 'print' };
    data?: unknown;
} | null;

export type SystemDmPageResolver = (input: {
    campaignId: string;
    rest: string[];
}) => Promise<SystemDmPageView>;

/** Server side of a module's `levelResets`: resets what the pure column reset cannot reach (module tables) */
export type LevelResetWriter = (
    tx: Prisma.TransactionClient,
    characterId: string
) => Promise<void>;

/** Rewrites rows of a module that name a race, inside the rename transaction; runs for every installed module, so the rows of a switched-off one follow too */
export type RaceRenameWriter = (
    tx: Prisma.TransactionClient,
    rename: { campaignId: string; from: string; to: string }
) => Promise<void>;

export interface DemoSeedCtx {
    campaignId: string;
    ids: DemoIds;
}

/** A module's share of the demo campaign: `reset` runs before the core seed, `seed` after the core world is written */
export interface DemoSeedHook {
    /** Bundle tables the module seeds itself, left out of the imported SRD copy */
    ownedTables: readonly string[];
    reset(tx: Prisma.TransactionClient, ctx: DemoSeedCtx): Promise<void>;
    seed(tx: Prisma.TransactionClient, ctx: DemoSeedCtx): Promise<void>;
}

/** Server half of `SystemExtensions` */
export interface SystemServerExtensions {}

export interface SystemServer {
    schemas: SystemSchemas;
    levelResets?: readonly LevelResetWriter[];
    raceRenames?: readonly RaceRenameWriter[];
    /** Module readers of hero progress; `composeServer` feeds the first defined result to the base `balance.heroPower` */
    heroProgress?: readonly HeroProgressReader[];
    /** What a hero is when the class columns do not say it; captioned by `identity.role` of the rules side, a later module wins */
    heroRoles?: readonly HeroRoleReader[];
    contentKinds?: Record<string, ContentKindServer>;
    contentRefs?: readonly ContentRefSource[];
    /** Operations, ability owners, template hooks and assistant surface of the module's content */
    content?: SystemContentServer;
    /** One module of a composition owns it */
    drafts?: SystemDrafts;
    /** Goes together with `heroBuild` of the rules side */
    hero?: SystemHeroServer;
    /** Adapters of the JSON compendium import, a loader because only its routes need them; goes together with `compendium` of the rules side */
    compendium?: () => Promise<CompendiumServer>;
    participant?: SystemParticipantServer;
    /** Last server-side step before the `characteristics` blob of a hero is written (PATCH and create); recomputes server-owned caches */
    characteristics?: {
        beforeWrite?(
            value: unknown,
            ctx: {
                db: Pick<Prisma.TransactionClient, 'feat'>;
                campaignId: string;
            }
        ): Promise<unknown>;
    };
    /** Throws when a player's `knownSpells` change leaves the system's allowance; the DM is never checked */
    guardKnownSpells?(input: {
        campaignId: string;
        characteristics: unknown;
        current: string[];
        next: string[];
    }): Promise<void>;
    /** Absent: enemies are fielded as built and the setup has no hero numbers */
    balance?: SystemBalance;
    operations?: Record<string, SystemOperation>;
    /** Keys are core assistant operations: rewrites an input body from before fields moved into pools/extra, so stored proposals still apply */
    legacyInput?: Record<
        string,
        (raw: Record<string, unknown>) => Record<string, unknown>
    >;
    /** Battle operations the route layer resolves by name; the core settings (access, gates) stay with the route */
    battle?: Record<string, SystemBattleOperation>;
    /** Sections of `dm/system/<section>/...` that have sub-pages; a section without a resolver is a single list page */
    dmPages?: Record<string, SystemDmPageResolver>;
    /** Keys are old paths with `/` as `.`; the method picks the target */
    routes?: {
        campaign?: Record<string, SystemRoute>;
        character?: Record<string, SystemRoute>;
    };
    ai?: SystemAi;
    /** Effect kinds that make an out-of-combat cast resolve its targets for `utilityCast` */
    utilityCastKinds?: readonly string[];
    /** Out-of-combat cast: returns a resources patch for the caster, or `{ [characterId]: patch }` when targets are touched too (merged over the stored resources) */
    utilityCast?: (input: {
        participant: BattleParticipant;
        effects: readonly { kind: string }[];
        sl: number;
        resources: Record<string, unknown>;
        rules: Ruleset;
        targets?: {
            participant: BattleParticipant;
            resources: Record<string, unknown>;
        }[];
        mishap?: boolean;
    }) => Record<string, unknown> | undefined;
    demoSeeds?: readonly DemoSeedHook[];
    ext?: SystemServerExtensions;
}

export type * from './types-drafts';
export type * from './types-hero';
