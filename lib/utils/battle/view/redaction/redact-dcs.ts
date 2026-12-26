import type { ActiveEffect } from '@/types/battle';

const DC_KEY = /^dc$|Dc$/;

/** Every number under a DC key becomes 0, at any depth; the same value when there is none */
export function zeroDcs<T>(value: T): T {
    if (Array.isArray(value)) {
        const next = value.map(zeroDcs);

        return next.some((v, i) => v !== value[i]) ? (next as T) : value;
    }

    if (typeof value !== 'object' || value === null) return value;

    let same = true;

    const out = Object.fromEntries(
        Object.entries(value).map(([key, v]) => {
            const next = DC_KEY.test(key) && v ? 0 : zeroDcs(v);

            if (next !== v) same = false;

            return [key, next];
        })
    );

    return same ? value : (out as T);
}

// no screen of a player shows these, and the log hides who set them
export function withoutDcs({
    dotDamage,
    saveEnds,
    cureSave,
    hitRider,
    offMap,
    anchoredZone,
    effects,
    abilityEffects,
}: ActiveEffect): Partial<ActiveEffect> {
    return {
        effects: zeroDcs(effects),
        abilityEffects: zeroDcs(abilityEffects),
        anchoredZone: anchoredZone && { ...anchoredZone, dc: undefined },
        dotDamage: dotDamage && {
            ...dotDamage,
            studyDc: undefined,
            endCheck: dotDamage.endCheck && { ...dotDamage.endCheck, dc: 0 },
        },
        saveEnds: saveEnds && { ...saveEnds, dc: 0 },
        cureSave: cureSave && { ...cureSave, dc: 0 },
        hitRider: hitRider && {
            ...hitRider,
            ...(hitRider.save && {
                save: { ...hitRider.save, dc: undefined },
            }),
        },
        offMap: offMap && {
            ...offMap,
            ...(offMap.escape && { escape: { ...offMap.escape, dc: 0 } }),
            ...(offMap.regurgitate && {
                regurgitate: { ...offMap.regurgitate, dc: 0 },
            }),
        },
    };
}

const hasDcs = (e: ActiveEffect): boolean =>
    !!(
        e.dotDamage?.studyDc ||
        e.dotDamage?.endCheck?.dc ||
        e.saveEnds?.dc ||
        e.cureSave?.dc ||
        e.escapeDc ||
        e.hitRider?.save?.dc ||
        e.offMap?.escape?.dc ||
        e.offMap?.regurgitate?.dc ||
        e.anchoredZone?.dc ||
        zeroDcs(e.effects) !== e.effects ||
        zeroDcs(e.abilityEffects) !== e.abilityEffects
    );

/** Actions are offered by the presence of a DC: the player's own keep it as 0 */
export function withoutDcsButOffers(e: ActiveEffect): ActiveEffect {
    const hidden = Object.fromEntries(
        Object.entries(withoutDcs(e)).filter(([, v]) => v)
    ) as Partial<ActiveEffect>;

    return {
        ...e,
        ...hidden,
        ...(e.escapeDc !== undefined && { escapeDc: 0 }),
        ...(e.dotDamage?.studyDc !== undefined && {
            dotDamage: { ...e.dotDamage, ...hidden.dotDamage, studyDc: 0 },
        }),
    };
}

/** An own or ally participant is told whole but for the DCs: what an enemy rolled them from is a secret */
export function hideDcs(effects: ActiveEffect[]): ActiveEffect[] {
    if (!effects.some(hasDcs)) return effects;

    return effects.map((e) => (hasDcs(e) ? withoutDcsButOffers(e) : e));
}
