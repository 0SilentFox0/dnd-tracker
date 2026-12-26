import { replaceTerrain } from './terrain';

import { textRef } from '@/lib/i18n/translate/text-ref';
import { calculateAttackBonus } from '@/lib/utils/battle/attack/bonus';
import { rollAttackDamage } from '@/lib/utils/battle/damage/roll-attack';
import { rollDie } from '@/lib/utils/common/dice';
import type { Ruleset } from '@/lib/utils/rules';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { BattleAttack, BattleParticipant } from '@/types/battle';
import type { BattleMapConfig, WallSegment } from '@/types/battle/grid';
import type { LogLine } from '@/types/text';

export function sliceSegments(
    cells: string[],
    perSegment: number,
    base: Omit<WallSegment, 'cells'>,
    idPrefix: string
): Record<string, WallSegment> {
    const size = Math.max(1, perSegment);

    const out: Record<string, WallSegment> = {};

    for (let i = 0; i * size < cells.length; i++)
        out[`${idPrefix}:s${i}`] = {
            ...base,
            cells: cells.slice(i * size, (i + 1) * size),
        };

    return out;
}

export function applySegmentDamage(
    seg: WallSegment,
    amount: number,
    type: string
): WallSegment | null {
    const t = type.toLowerCase();

    const has = (list?: string[]) => !!list?.some((x) => x.toLowerCase() === t);

    const dealt = has(seg.mods.immune)
        ? 0
        : has(seg.mods.vulnerable)
          ? amount * 2
          : has(seg.mods.resistant)
            ? Math.floor(amount / 2)
            : amount;

    const hp = seg.hp - dealt;

    return hp > 0 ? { ...seg, hp } : null;
}

function withoutSegment(map: BattleMapConfig, id: string): BattleMapConfig {
    const terrain = { ...map.terrain };

    const seg = map.wallSegments?.[id];

    for (const k of seg?.cells ?? [])
        if (seg?.remnant && seg.zoneId)
            terrain[k] = {
                kind: 'hazard',
                label: terrain[k]?.label,
                zoneId: seg.zoneId,
                ...(seg.untilRound !== undefined && {
                    untilRound: seg.untilRound,
                }),
            };
        else delete terrain[k];

    return replaceTerrain(map, terrain);
}

interface AttackSegmentInput {
    map: BattleMapConfig;
    attacker: BattleParticipant;
    attack: BattleAttack;
    segmentId: string;
    rng: () => number;
    rules: Ruleset;
    d20?: number;
}

export interface AttackSegmentResult {
    map: BattleMapConfig;
    log: LogLine[];
    hit: boolean;
    damage: number;
}

export function attackSegment({
    map,
    attacker,
    attack,
    segmentId,
    rng,
    rules,
    d20,
}: AttackSegmentInput): AttackSegmentResult {
    const seg = map.wallSegments?.[segmentId];

    if (!seg) return { map, log: [], hit: false, damage: 0 };

    const sides = ruleSystemOf(rules).combat.dice;

    const roll = d20 ?? rollDie(sides, rng);

    const bonus = calculateAttackBonus(attacker, attack, rules);

    const total = roll + bonus;

    const hit = roll !== 1 && (roll === sides || total >= seg.ac);

    const name = attacker.basicInfo.name;

    if (!hit)
        return {
            map,
            hit,
            damage: 0,
            log: [
                textRef('battleLog.spellFx.segmentMiss', {
                    name,
                    roll,
                    bonus,
                    total,
                    ac: seg.ac,
                }),
            ],
        };

    const rolled = rollAttackDamage(attacker, attack, rules, {
        rng,
        crit: false,
    }).total;

    const left = applySegmentDamage(seg, rolled, attack.damageType ?? '');

    const damage = seg.hp - (left?.hp ?? 0);

    const hitLine = textRef('battleLog.spellFx.segmentHit', {
        name,
        roll,
        bonus,
        total,
        ac: seg.ac,
        damage,
    });

    if (left)
        return {
            hit,
            damage,
            map: {
                ...map,
                wallSegments: { ...map.wallSegments, [segmentId]: left },
            },
            log: [hitLine],
        };

    return {
        hit,
        damage,
        map: withoutSegment(map, segmentId),
        log: [hitLine, textRef('battleLog.spellFx.segmentDestroyed', { name })],
    };
}

export function paintSegments(
    map: BattleMapConfig,
    segments: Record<string, WallSegment>
): BattleMapConfig {
    let next = map;

    for (const [id, seg] of Object.entries(segments)) {
        const terrain = { ...next.terrain };

        for (const k of seg.cells)
            if (terrain[k]) terrain[k] = { ...terrain[k], segmentId: id };

        next = {
            ...replaceTerrain(next, terrain),
            wallSegments: { ...next.wallSegments, [id]: seg },
        };
    }

    return next;
}
