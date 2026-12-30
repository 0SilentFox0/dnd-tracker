import { Prisma } from '@prisma/client';

import {
    type CampaignScope,
    characterHandler,
    defineCharacterOperation,
    dmScope,
    errorStatusMessage,
} from '../operation-runner';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { BODY_LIMITS } from '@/lib/constants/platform/body-limits';
import { CHARACTER_SYSTEM_COLUMNS } from '@/lib/constants/stat-columns';
import { prisma } from '@/lib/db';
import {
    type CreateCharacterInput,
    createCharacterSchema,
} from '@/lib/server/characters/core/input/create-character-schema';
import { resolveCharacterOwner } from '@/lib/server/characters/core/input/resolve-character-owner';
import {
    assertHeroInitiative,
    normalizeCharacterInput,
} from '@/lib/server/characters/core/input/system-fields';
import { mergeDraftGoals } from '@/lib/server/characters/draft-goals';
import { grantStartingKit } from '@/lib/server/characters/kit/grant-kit';
import { ContentError } from '@/lib/server/content/errors';
import { systemServerOf } from '@/lib/server/systems/lookup';
import type { HeroColumns } from '@/lib/server/systems/types';
import { PUBLIC_USER_SELECT } from '@/lib/server/users/db-user';
import { resolveAvatarForPersistence } from '@/lib/supabase/storage/avatar-storage';
import type { Actor } from '@/lib/utils/api/access/actor';
import { pickKeys } from '@/lib/utils/common/records/pick-keys';
import {
    settleOwnStarts,
    withSentStarts,
} from '@/lib/utils/rules/scales/own-start';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { SystemSelection } from '@/lib/utils/rules/systems/catalog';
import {
    columnViewDto,
    splitColumnView,
} from '@/lib/utils/rules/systems/columns/column-view';
import { storedColumnsCreate } from '@/lib/utils/rules/systems/columns/stored-columns';

/** Body fields stored as they came; the columns of the hero build are written over them */
const BODY_COLUMNS = [
    ...CHARACTER_SYSTEM_COLUMNS,
    'subrace',
    'alignment',
    'background',
    'savingThrows',
    'skills',
    'knownSpells',
    'languages',
    'immunities',
    'proficiencies',
    'primaryAbility',
] as const satisfies readonly (keyof CreateCharacterInput)[];

const bodyColumns = (data: CreateCharacterInput): HeroColumns =>
    pickKeys(data, BODY_COLUMNS);

function characterCreateData({
    campaignId,
    system,
    rules,
    data,
    initiative,
    owner,
    avatar,
    hero,
}: {
    campaignId: string;
    rules: { system: SystemSelection };
    system: ReturnType<typeof ruleSystemOf>;
    data: CreateCharacterInput;
    initiative: number | undefined;
    owner: { controlledBy: string };
    avatar: { avatar?: string | null };
    hero: HeroColumns | undefined;
}): Prisma.CharacterUncheckedCreateInput {
    const values = { ...data, initiative, ...hero };

    const split = splitColumnView(values, system);

    const { persisted, defaults } = system.characteristics;

    const built = (split.characteristics ??
        (persisted ? data.characteristics : undefined) ??
        defaults()) as Prisma.InputJsonObject;

    // without persisted characteristics the body holds the own starts only
    const characteristics = ((!persisted &&
        withSentStarts(built, data.characteristics)) ||
        built) as Prisma.InputJsonObject;

    const stored = storedColumnsCreate(rules, { characteristics }, values);

    return {
        campaignId,
        type: data.type,
        controlledBy: owner.controlledBy,
        name: data.name,
        race: data.race,
        ...bodyColumns(data),
        ...(data.goals?.length && {
            goals: mergeDraftGoals(undefined, data.goals),
        }),
        class: data.class ?? '',
        avatar: avatar.avatar ?? undefined,
        initiative,
        characteristics: settleOwnStarts(
            (stored?.characteristics ??
                characteristics) as Prisma.InputJsonObject
        ),
        ...(system.resources?.seed &&
            persisted &&
            data.characteristics && {
                resources: system.resources.seed(
                    data.characteristics
                ) as Prisma.InputJsonObject,
            }),
        ...hero,
    };
}

async function createCharacterCore(
    { access, campaignId }: CampaignScope,
    input: CreateCharacterInput
) {
    const { campaign } = access;

    const system = ruleSystemOf(campaign.rules);

    const server = systemServerOf(campaign.rules);

    const data = normalizeCharacterInput(
        system,
        input,
        campaign.rules,
        'create'
    );

    const beforeWrite = server.characteristics?.beforeWrite;

    if (data.characteristics && beforeWrite)
        data.characteristics = (await beforeWrite(data.characteristics, {
            db: prisma,
            campaignId,
        })) as typeof data.characteristics;

    const initiative =
        data.initiative ??
        system.progression.initiativeRange?.(campaign.rules).min;

    assertHeroInitiative(system, campaign.rules, initiative);

    const hero = await server.hero?.onCreate({ campaign, data, isDM: true });

    const owner = await resolveCharacterOwner(campaignId, access.userId, data);

    if ('error' in owner) return errorStatusMessage(owner.error);

    const avatar = await resolveAvatarForPersistence(data.avatar, {
        campaignId,
    });

    if (!avatar.ok)
        throw new ContentError(avatar.message, 400, undefined, avatar.params);

    try {
        const { character, skipped } = await prisma.$transaction(async (tx) => {
            const created = await tx.character.create({
                data: characterCreateData({
                    campaignId,
                    rules: campaign.rules,
                    system,
                    data,
                    initiative,
                    owner,
                    avatar,
                    hero: hero?.columns,
                }),
                include: { user: { select: PUBLIC_USER_SELECT } },
            });

            await tx.characterInventory.create({
                data: {
                    characterId: created.id,
                    equipped: {},
                    backpack: [],
                    gold: 0,
                    silver: 0,
                    copper: 0,
                    items: [],
                },
            });

            const granted = hero?.kit
                ? await grantStartingKit(
                      tx,
                      {
                          campaignId,
                          characterId: created.id,
                          actorUserId: access.userId,
                      },
                      hero.kit
                  )
                : { skipped: [] };

            return { character: created, skipped: granted.skipped };
        });

        return {
            ...columnViewDto(character, system),
            ...(skipped.length > 0 && { kitSkipped: skipped }),
        };
    } catch (error) {
        if (
            error instanceof Prisma.PrismaClientKnownRequestError &&
            error.code === 'P2003'
        ) {
            throw new ContentError(
                API_ERRORS.CHARACTER_CONTROLLER_INVALID,
                400
            );
        }

        throw error;
    }
}

export const createOperation = defineCharacterOperation({
    name: 'create',
    action: 'create character',
    schema: createCharacterSchema,
    maxBodyBytes: BODY_LIMITS.inlineImage,
    gate: dmScope,
    prepare: async ({ campaignId }, data) => {
        if (data.avatar === undefined) return data;

        const avatar = await resolveAvatarForPersistence(data.avatar, {
            campaignId,
        });

        if (!avatar.ok)
            throw new ContentError(
                avatar.message,
                400,
                undefined,
                avatar.params
            );

        return { ...data, avatar: avatar.avatar ?? undefined };
    },
    run: createCharacterCore,
});

const create = characterHandler(createOperation);

export const createCharacter = (
    request: Request,
    campaignId: string,
    actor?: Actor
) => create(request, campaignId, undefined, actor);
