import { byId, CAMPAIGN, FEATS_BY_ID, grimRules, PACK } from './grim-pack';
import type { MemoryDb } from './memory-db';

import { ParticipantSide } from '@/lib/constants/battle';
import { createBattleParticipantFromCharacter } from '@/lib/server/battles/participant/from-character';
import { runCharacterOperation } from '@/lib/server/characters/operation-runner';
import { systemServerOf } from '@/lib/server/systems/lookup';
import type { CampaignSpellContext } from '@/lib/utils/battle/types/participant';
import { unsafeCast } from '@/lib/utils/common/cast';
import { isRecord } from '@/lib/utils/common/is-record';
import type { Ruleset } from '@/lib/utils/rules/schema';

export type Edition = Parameters<typeof grimRules>[0];

export const PLAYER = 'player-1';

const DM = 'dm';

const accessOf = (rules: Ruleset, userId: string) => ({
    userId,
    isDM: userId === DM,
    campaign: {
        id: CAMPAIGN,
        maxLevel: 20,
        rules,
        members: [{ userId, role: userId === DM ? 'dm' : 'player' }],
    },
});

/** `drafts.create` of the campaign's system, the way the draft route calls it */
export async function draftHero(rules: Ruleset, body: object) {
    const access = accessOf(rules, PLAYER);

    const response = await systemServerOf(rules).drafts!.create(
        new Request('http://x', { method: 'POST', body: JSON.stringify(body) }),
        unsafeCast(access.campaign),
        unsafeCast(access)
    );

    return { status: response.status, body: await response.json() };
}

/** A character operation by its registry name; a refusal is part of the golden */
export async function operate(
    rules: Ruleset,
    name: string,
    characterId: string,
    body: object,
    userId = DM
): Promise<unknown> {
    const operation = systemServerOf(rules).operations?.[name]?.operation;

    if (!operation) return { missing: name };

    try {
        return await runCharacterOperation(
            operation,
            {
                campaignId: CAMPAIGN,
                characterId,
                access: unsafeCast(accessOf(rules, userId)),
            },
            operation.schema.parse(body)
        );
    } catch (error) {
        if (isRecord(error) && typeof error.status === 'number')
            return { status: error.status, refused: error.message };

        throw error;
    }
}

const COLUMNS = {
    campaignId: CAMPAIGN,
    class: '',
    level: 1,
    strength: 10,
    dexterity: 10,
    constitution: 10,
    intelligence: 10,
    wisdom: 10,
    charisma: 10,
    armorClass: 10,
    speed: 30,
    initiative: 10,
    morale: 0,
    immunities: [],
    knownSpells: [],
    skillTreeProgress: {},
    personalSkillId: null,
    archetype: null,
    classes: [],
    raceChoices: {},
    feats: [],
    skills: {},
    resources: {},
    sheetEffects: [],
};

const contextOf = (rules: Ruleset): CampaignSpellContext => ({
    ext: {},
    spells: PACK.spells,
    allSkills: [],
    skillsById: {},
    classesById: {},
    racesByName: Object.fromEntries(PACK.races.map((r) => [r.name, r])),
    artifactsById: byId(PACK.artifacts),
    featsById: FEATS_BY_ID,
    campaign: { maxLevel: 20 },
    rules,
});

export interface HeroRow {
    id: string;
    name: string;
    race: string;
    characteristics?: unknown;
    resources?: unknown;
    knownSpells?: unknown;
    inventory?: object | null;
}

export const heroParticipant = (
    rules: Ruleset,
    row: HeroRow,
    side: ParticipantSide = ParticipantSide.ALLY
) =>
    createBattleParticipantFromCharacter(
        unsafeCast({ ...COLUMNS, controlledBy: PLAYER, ...row }),
        'b1',
        side,
        undefined,
        contextOf(rules)
    );

export const storedHero = (db: MemoryDb, id: string) =>
    unsafeCast<Promise<HeroRow>>(db.character.findUnique({ where: { id } }));
