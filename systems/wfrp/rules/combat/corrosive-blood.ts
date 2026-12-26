import { hasCreatureTrait } from '../traits/creature';
import { participantStats } from './participant';

import {
    applyAnsweredDamage,
    applyRawDamage,
    replaceParticipant,
    textRef,
} from '@/lib/utils/battle/kit';
import { rollDie } from '@/lib/utils/common/dice';
import type { DamagedHook } from '@/lib/utils/rules/systems/types';
import {
    engagedFoes,
    engagementJournal,
} from '@/systems/wfrp/rules/combat/movement/engagement';

const CORROSIVE_TYPE = 'corrosive-blood';

/** Corrosive Blood (p357): each time the bearer is wounded, everyone Engaged with it takes one shared 1d10 Damage, soaked by its Toughness Bonus */
export const wfrpCorrosiveBlood: DamagedHook = (ctx, result) => {
    const bearer = result.participant;

    if (
        ctx.amount <= 0 ||
        ctx.damageType === CORROSIVE_TYPE ||
        !hasCreatureTrait(bearer, 'corrosiveBlood')
    )
        return result;

    const victims = engagedFoes(
        bearer,
        result.participants,
        ctx.map,
        engagementJournal(ctx.rules)
    );

    if (victims.length === 0) return result;

    const rolled = rollDie(10, ctx.rng);

    let { participants } = result;

    const messages = [...result.messages];

    for (const victim of victims) {
        const amount = rolled - (participantStats(victim)?.tb ?? 0);

        if (amount <= 0) continue;

        const hurt = applyRawDamage(victim, amount);

        const c = applyAnsweredDamage({
            actorId: bearer.basicInfo.id,
            before: victim,
            after: hurt,
            amount,
            damageType: CORROSIVE_TYPE,
            rules: ctx.rules,
            rng: ctx.rng,
            crit: undefined,
            participants: replaceParticipant(participants, hurt),
            map: ctx.map,
            round: ctx.round,
        });

        participants = replaceParticipant(c.participants, c.participant);
        messages.push(
            textRef('battleWfrp.log.corrosiveBlood', {
                source: bearer.basicInfo.name,
                target: victim.basicInfo.name,
                amount,
            }),
            ...c.messages
        );
    }

    return { ...result, participants, messages };
};
