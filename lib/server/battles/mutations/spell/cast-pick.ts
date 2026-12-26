import { API_ERRORS } from '@/lib/constants/api-errors';
import type { SpellRequestData } from '@/lib/schemas/battle/battles';
import type {
    Resolution,
    SpellDefinition,
    SpellMutationDeps,
} from '@/lib/server/battles/mutations/spell/cast-types';
import { findParticipant } from '@/lib/utils/abilities/engine/core/participants';
import type { BattleMutationContext } from '@/lib/utils/battle/pipeline/run-battle-mutation';
import { chosenSpellOnly } from '@/lib/utils/battle/spell/cast/effect-queries';
import { BattleRuleError } from '@/lib/utils/battle/store';
import { formsRequest } from '@/lib/utils/battle/transform/apply-transforms';
import { formAllowed, formFor } from '@/lib/utils/battle/transform/form-rules';
import type { CastSpellParams } from '@/lib/utils/battle/types/spell-process';

const reject = (message: string) =>
    new BattleRuleError('action_rejected', message);

export async function resolvePicks(
    ctx: BattleMutationContext,
    deps: SpellMutationDeps,
    data: SpellRequestData,
    definition: SpellDefinition,
    resolution: Resolution
): Promise<Pick<CastSpellParams, 'pickedSpell'>> {
    const transform = chosenSpellOnly(
        definition.effects,
        data.optionIndex
    ).find((e) => e.kind === 'transform' && !e.unitId && (e.options || e.pick));

    if (transform?.kind === 'transform') {
        const pool = await deps.loadPool(
            ctx.scene.campaignId,
            formsRequest(
                resolution.targetIds.flatMap(
                    (id) => formFor(transform, id, data) ?? []
                )
            )
        );

        const caster = findParticipant(ctx.participants, data.casterId);

        for (const id of resolution.targetIds) {
            const formId = formFor(transform, id, data);

            if (!formId) throw reject(API_ERRORS.BATTLE_SPELL_PICK_REQUIRED);

            const unit = pool.units.find((u) => u.id === formId);

            const target = findParticipant(ctx.participants, id);

            const statblock = unit?.statblock as {
                creatureType?: string;
            } | null;

            if (
                !unit ||
                !target ||
                !formAllowed(
                    transform,
                    {
                        id: unit.id,
                        cr: unit.cr,
                        creatureType: statblock?.creatureType,
                    },
                    caster ?? target,
                    target
                )
            )
                throw reject(API_ERRORS.BATTLE_SPELL_PICK_INVALID);
        }
    }

    const grant = definition.effects.find(
        (e) =>
            e.kind === 'grantSpell' &&
            (e.onOption === undefined || e.onOption === data.optionIndex)
    );

    if (grant?.kind !== 'grantSpell') return {};

    if (!data.pickedId) throw reject(API_ERRORS.BATTLE_SPELL_PICK_REQUIRED);

    const row = await deps.loadSpell(data.pickedId, ctx.scene.campaignId);

    if (!row || row.id === data.spellId || row.level > grant.maxLevel)
        throw reject(API_ERRORS.BATTLE_SPELL_PICK_INVALID);

    return { pickedSpell: { id: row.id, name: row.name, level: row.level } };
}
