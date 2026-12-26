import { conditionKeySegment } from '@/lib/utils/abilities/registry/labels';
import type { Effect } from '@/lib/utils/abilities/schema';
import { durationOf, seg, type Segment } from '@/lib/utils/abilities/segments';

export function describeApplyCondition(
    e: Extract<Effect, { kind: 'applyCondition' }>
): Segment[] {
    return [
        seg('summary.effects.applyCondition', {
            condition: conditionKeySegment(e.condition),
            hasPercent:
                e.condition === 'skip_action' && e.percent ? 'yes' : 'no',
            ...(e.condition === 'skip_action' &&
                e.percent && { percent: e.percent }),
            hasLevels: e.levels ? 'yes' : 'no',
            ...(e.levels && { levels: e.levels }),
            rounds: durationOf(e.duration),
            breakOnDamage: e.breakOnDamage ? 'yes' : 'no',
            breakFrom: e.breakOnDamageFrom ?? 'any',
            hasSave: e.saveEnds ? 'yes' : 'no',
            escape:
                e.escapeDc === undefined
                    ? 'none'
                    : e.escapeDc === true
                      ? 'caster'
                      : 'fixed',
            ...(typeof e.escapeDc === 'number' && { escapeDc: e.escapeDc }),
            ...(e.saveEnds && {
                ability: seg(`options.abilities.${e.saveEnds.ability}`),
            }),
            hasTally: e.saveEnds?.tally ? 'yes' : 'no',
            ...(e.saveEnds?.tally && {
                successes: e.saveEnds.tally.successes,
                failures: e.saveEnds.tally.failures,
                hasOnFail: e.saveEnds.tally.onFail?.length ? 'yes' : 'no',
                onFail: {
                    join: ', ',
                    items: (e.saveEnds.tally.onFail ?? []).map((f) =>
                        'leaveMap' in f
                            ? seg('summary.effects.tallyBanish')
                            : conditionKeySegment(f.condition)
                    ),
                },
            }),
            allyHelp: e.endsOn?.includes('allyHelp') ? 'yes' : 'no',
            ownAction: e.endsOn?.includes('ownAction') ? 'yes' : 'no',
            outOfSight: e.endsOn?.includes('outOfSight') ? 'yes' : 'no',
            sourceDown: e.endsOn?.includes('sourceDown') ? 'yes' : 'no',
            hasBreakable: e.breakable ? 'yes' : 'no',
            ...(e.breakable && {
                breakAc: e.breakable.ac,
                breakHp: e.breakable.hp,
            }),
            hasMinFeet: e.endsMinFeet ? 'yes' : 'no',
            minFeet: e.endsMinFeet ?? 0,
            sightSave: e.saveEnds?.when === 'noSightOfSource' ? 'yes' : 'no',
            triggerSave: e.saveEnds?.when === 'trigger' ? 'yes' : 'no',
            actionSave: e.saveEnds?.by ? 'yes' : 'no',
            hasCure: e.cureSave ? 'yes' : 'no',
            ...(e.cureSave && { cure: seg(`options.abilities.${e.cureSave}`) }),
        }),
    ];
}
