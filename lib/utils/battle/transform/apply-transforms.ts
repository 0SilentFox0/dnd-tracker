import { textRef } from '@/lib/i18n/translate/text-ref';
import {
    findParticipant,
    replaceParticipant,
} from '@/lib/utils/abilities/engine/core/participants';
import { upsertTimedEffect } from '@/lib/utils/abilities/engine/effects/timed-effects';
import { createBattleParticipantFromUnit } from '@/lib/utils/battle/participant';
import type {
    PoolRequest,
    SummonDeps,
} from '@/lib/utils/battle/summon/ability-summons';
import { formAllowed } from '@/lib/utils/battle/transform/form-rules';
import { restoreSaved, transformKey } from '@/lib/utils/battle/transform/revert';
import type { TransformRequest } from '@/lib/utils/battle/transform/types';
import type { UnitFromPrisma } from '@/lib/utils/battle/types/participant';
import type { Ruleset } from '@/lib/utils/rules';
import type { BattleParticipant } from '@/types/battle';
import type { TransformState } from '@/types/battle/participant-state';
import type { LogLine } from '@/types/text';

function savedForm(p: BattleParticipant): TransformState['saved'] {
    const { combatStats: c, abilities: a, battleData: b } = p;

    return {
        maxHp: c.maxHp,
        currentHp: c.currentHp,
        tempHp: c.tempHp,
        armorClass: c.armorClass,
        speed: c.speed,
        ...(c.gridSize !== undefined && { gridSize: c.gridSize }),
        status: c.status,
        strength: a.strength,
        dexterity: a.dexterity,
        constitution: a.constitution,
        modifiers: {
            strength: a.modifiers?.strength,
            dexterity: a.modifiers?.dexterity,
            constitution: a.modifiers?.constitution,
        },
        attacks: b.attacks,
        ...(b.movement && { movement: b.movement }),
        ...(a.creatureType && { creatureType: a.creatureType }),
        ...(a.size && { size: a.size }),
    };
}

function intoForm(
    current: BattleParticipant,
    form: BattleParticipant,
    req: TransformRequest,
    round: number
): BattleParticipant {
    const { transform: old } = current.battleData;

    const p = old ? restoreSaved(current, old) : current;

    const saved = savedForm(p);

    const { strength, dexterity, constitution } = form.abilities;

    const transform: TransformState = {
        unitId: req.unitId,
        ...(req.hpMode === 'tempHp' && { hpMode: req.hpMode }),
        castId: req.castId,
        expiresRound: req.expiresRound,
        ...(req.concentrationOf && { concentrationOf: req.concentrationOf }),
        saved,
    };

    const shaped: BattleParticipant = {
        ...p,
        abilities: {
            ...p.abilities,
            ...(form.abilities.creatureType && {
                creatureType: form.abilities.creatureType,
            }),
            ...(form.abilities.size && { size: form.abilities.size }),
            strength,
            dexterity,
            constitution,
            modifiers: {
                ...p.abilities.modifiers,
                strength: form.abilities.modifiers.strength,
                dexterity: form.abilities.modifiers.dexterity,
                constitution: form.abilities.modifiers.constitution,
            },
        },
        combatStats: {
            ...p.combatStats,
            ...(req.hpMode === 'tempHp'
                ? {
                      tempHp: Math.max(
                          p.combatStats.tempHp,
                          form.combatStats.maxHp
                      ),
                  }
                : {
                      maxHp: form.combatStats.maxHp,
                      currentHp: form.combatStats.maxHp,
                      tempHp: 0,
                  }),
            armorClass: form.combatStats.armorClass,
            speed: form.combatStats.speed,
            ...(form.combatStats.gridSize !== undefined && {
                gridSize: form.combatStats.gridSize,
            }),
        },
        battleData: {
            ...p.battleData,
            attacks: form.battleData.attacks,
            movement: form.battleData.movement,
            transform,
        },
    };

    return upsertTimedEffect(
        shaped,
        {
            timedKey: transformKey(req.castId),
            name: `${req.spellName}: ${form.basicInfo.name}`,
            type: 'debuff',
            rounds: Math.max(1, req.expiresRound - round),
            stackable: false,
            source: {
                participantId: req.casterId,
                name: req.spellName,
                abilityName: req.spellName,
            },
            ...(req.concentrationOf && {
                concentrationOf: req.concentrationOf,
            }),
        },
        round
    );
}

/** A form takes nothing from the race of the unit */
export const formsRequest = (unitIds: string[]): PoolRequest => ({
    unitIds: [...new Set(unitIds)],
    groups: [],
    withRaces: false,
});

export async function applyTransforms(
    order: BattleParticipant[],
    requests: TransformRequest[],
    opts: {
        campaignId: string;
        battleId: string;
        rules: Ruleset;
        deps: SummonDeps;
        round: number;
    }
): Promise<{ order: BattleParticipant[]; messages: LogLine[] }> {
    if (requests.length === 0) return { order, messages: [] };

    const pool = await opts.deps.loadPool(
        opts.campaignId,
        formsRequest(requests.map((r) => r.unitId))
    );

    const messages: LogLine[] = [];

    let next = order;

    for (const req of requests) {
        const target = findParticipant(next, req.targetId);

        const unit = pool.units.find((u) => u.id === req.unitId);

        if (!target || !unit) {
            messages.push(
                textRef(
                    unit
                        ? 'battleLog.transform.targetMissing'
                        : 'battleLog.transform.formMissing'
                )
            );
            continue;
        }

        const form = await createBattleParticipantFromUnit(
            unit as UnitFromPrisma,
            opts.battleId,
            target.basicInfo.side,
            1,
            {},
            opts.rules
        );

        const caster = findParticipant(next, req.casterId) ?? target;

        const candidate = {
            id: unit.id,
            cr: form.abilities.cr,
            creatureType: form.abilities.creatureType,
        };

        if (!formAllowed(req.effect, candidate, caster, target)) {
            messages.push(
                textRef('battleLog.transform.formInvalid', {
                    name: target.basicInfo.name,
                    unit: unit.name,
                })
            );
            continue;
        }

        next = replaceParticipant(
            next,
            intoForm(target, form, req, opts.round)
        );
        messages.push(
            textRef('battleLog.transform.applied', {
                name: target.basicInfo.name,
                unit: unit.name,
                hp: form.combatStats.maxHp,
                ac: form.combatStats.armorClass,
            })
        );
    }

    return { order: next, messages };
}
