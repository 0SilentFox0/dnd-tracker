import {
    describeArmorWorn,
    describeCreatureType,
    describeHasCondition,
} from './condition-target';
import { scaleSegment } from './labels';

import type { Condition, ConditionSubject } from '@/lib/utils/abilities/schema';
import { seg, type Segment } from '@/lib/utils/abilities/segments';

const listParam = (items: readonly string[]) => items.join(', ');

export function describeCondition(c: Condition): Segment[] {
    const who = (w: ConditionSubject) => seg(`summary.conditions.who.${w}`);

    switch (c.type) {
        case 'hpBelow':
        case 'hpAbove':
            return [
                seg(`summary.conditions.${c.type}`, {
                    who: who(c.who),
                    percent: c.percent,
                }),
            ];
        case 'hpAtMost':
            return [
                seg('summary.conditions.hpAtMost', {
                    who: who(c.who),
                    amount: c.amount,
                }),
            ];
        case 'scaleAtLeast':
            return [
                seg('summary.conditions.scaleAtLeast', {
                    who: who(c.who),
                    scale: scaleSegment(c.scale),
                    value: c.value,
                }),
            ];
        case 'attackKind':
            return [
                seg('summary.conditions.attackKind', {
                    kind: seg(`summary.conditions.attackKinds.${c.kind}`),
                }),
            ];
        case 'targetHasCondition':
            return describeHasCondition(c);
        case 'targetCreatureType':
            return describeCreatureType(c);
        case 'weaponTrait':
            return [
                seg('summary.conditions.weaponTrait', {
                    traits: listParam(c.traits),
                }),
            ];
        case 'targetRace':
            return [
                seg('summary.conditions.targetRace', {
                    races: listParam(c.races),
                }),
            ];
        case 'targetSize':
            return [
                seg('summary.conditions.targetSize', {
                    who: who(c.who),
                    min: c.min ? seg(`summary.conditions.sizes.${c.min}`) : '',
                    max: c.max ? seg(`summary.conditions.sizes.${c.max}`) : '',
                    bounds: c.min && c.max ? 'both' : c.min ? 'min' : 'max',
                }),
            ];
        case 'targetHasTag':
            return [
                seg('summary.conditions.targetHasTag', {
                    who: who(c.who),
                    tags: listParam(c.tags),
                }),
            ];
        case 'saveResult': {
            const base = seg('summary.conditions.saveResult', {
                result: c.result,
                byAtLeast: c.byAtLeast ?? 0,
            });

            return [
                c.degree === undefined
                    ? base
                    : seg('summary.conditions.saveResultDegree', {
                          base,
                          degree: seg(`summary.conditions.degrees.${c.degree}`),
                      }),
            ];
        }
        case 'onTerrain':
            return [
                seg('summary.conditions.onTerrain', {
                    who: who(c.who),
                    kind: seg(`summary.conditions.terrainKinds.${c.kind}`),
                }),
            ];
        case 'inLight':
            return [
                seg('summary.conditions.inLight', {
                    who: who(c.who),
                    level: seg(`summary.conditions.lightLevels.${c.level}`),
                }),
            ];
        case 'hasMark':
            return [
                seg('summary.conditions.hasMark', {
                    who: who(c.who),
                    markId: c.markId,
                    bySelf: c.bySelf ? 'yes' : 'no',
                }),
            ];
        case 'armorWorn':
            return describeArmorWorn(c);
        case 'attackRollMode':
            return [
                seg('summary.conditions.attackRollMode', {
                    mode: seg(`summary.conditions.rollModes.${c.mode}`),
                }),
            ];
        case 'not':
            return [
                seg('summary.conditions.not', {
                    condition: describeCondition(c.condition),
                }),
            ];
        case 'all':
        case 'any':
            return [
                seg(`summary.conditions.${c.type}`, {
                    items: c.conditions.flatMap(describeCondition),
                }),
            ];
        default:
            return [seg(`summary.conditions.${c.type}`)];
    }
}
