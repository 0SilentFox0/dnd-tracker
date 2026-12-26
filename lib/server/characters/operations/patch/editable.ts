import { errorStatusMessage } from '../../operation-runner';
import type { Gate, Parsed } from './types';

import { resolveCharacterOwner } from '@/lib/server/characters/core/input/resolve-character-owner';
import {
    assertHeroInitiative,
    normalizeCharacterInput,
} from '@/lib/server/characters/core/input/system-fields';
import { systemServerOf } from '@/lib/server/systems/lookup';
import { keepOwnScales } from '@/lib/utils/characters/resources/scales';
import { ruleSystemOf } from '@/lib/utils/rules/systems';

/** The body as this actor may write it: foreign columns dropped, fields a player does not own kept as stored */
export async function editableData({ access, character }: Gate, input: Parsed) {
    const { userId, campaign, isDM } = access;

    const system = ruleSystemOf(campaign.rules);

    const parsed = normalizeCharacterInput(
        system,
        input,
        campaign.rules,
        'update'
    );

    assertHeroInitiative(system, campaign.rules, parsed.initiative);

    const data = isDM
        ? parsed
        : ({
              ...parsed,
              level: undefined,
              classes: undefined,
              archetype: undefined,
              avatar: undefined,
              controlledBy: character.controlledBy,
              type: character.type,
              morale: undefined,
          } as typeof parsed);

    if (!isDM && data.knownSpells !== undefined)
        await systemServerOf(campaign.rules).guardKnownSpells?.({
            campaignId: character.campaignId,
            characteristics: character.characteristics,
            current: Array.isArray(character.knownSpells)
                ? character.knownSpells.map(String)
                : [],
            next: data.knownSpells,
        });

    if (!isDM && data.characteristics)
        data.characteristics = keepOwnScales(
            (system.characteristics.reconcile?.(
                character.characteristics,
                data.characteristics,
                { isDM: false }
            ) ?? data.characteristics) as typeof data.characteristics,
            character.characteristics
        );

    if (isDM && data.controlledBy !== undefined) {
        const owner = await resolveCharacterOwner(
            character.campaignId,
            userId,
            {
                type: character.type as 'player' | 'npc_hero',
                controlledBy: data.controlledBy ?? character.controlledBy ?? '',
            }
        );

        if ('error' in owner) return { early: errorStatusMessage(owner.error) };

        data.controlledBy = owner.controlledBy;
    }

    return { data };
}
