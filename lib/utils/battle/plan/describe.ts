import { dynamicTextRef, textRef } from '@/lib/i18n/translate/text-ref';
import type { PlanAction, PlanEvent, PlanTrigger, Who } from '@/types/battle/plan';
import type { TextRef } from '@/types/text';

type Names = (ref: string) => string;

function describeWho(who: Who, names: Names): TextRef {
    if (who === 'any') return textRef('battlePlan.who.any');

    if ('side' in who) return dynamicTextRef(`battlePlan.who.${who.side}`);

    return textRef('battlePlan.who.participant', {
        name: names(who.participantId),
    });
}

function describeEvent(event: PlanEvent, names: Names): TextRef {
    switch (event.type) {
        case 'roundStart':
            return textRef('battlePlan.when.roundStart', { round: event.round });
        case 'roundEnd':
            return textRef('battlePlan.when.roundEnd', { round: event.round });
        case 'turnStart':
            return textRef('battlePlan.when.turnStart', {
                name: names(event.participantId),
            });
        case 'hpCrossBelow':
            return textRef('battlePlan.when.hpCrossBelow', {
                who: describeWho(event.who, names),
                percent: event.percent,
            });
        case 'down':
            return textRef('battlePlan.when.down', {
                who: describeWho(event.who, names),
            });
        case 'dead':
            return textRef('battlePlan.when.dead', {
                who: describeWho(event.who, names),
            });
        case 'aliveAtMost':
            return textRef('battlePlan.when.aliveAtMost', {
                side: dynamicTextRef(`battlePlan.side.${event.side}`),
                count: event.count,
            });
    }
}

function describeAction(action: PlanAction, names: Names): TextRef {
    switch (action.type) {
        case 'revealReserve':
            return textRef('battlePlan.action.revealReserve', {
                names: action.participantIds.map(names).join(', '),
            });
        case 'background':
            return textRef('battlePlan.action.background');
        case 'motion':
            return action.motion
                ? textRef('battlePlan.action.motion')
                : textRef('battlePlan.action.motionOff');
        case 'weather':
            return action.weather
                ? textRef('battlePlan.action.weather', {
                      weather: dynamicTextRef(
                          `battleCommon.weather.${action.weather}`
                      ),
                  })
                : textRef('battlePlan.action.weatherOff');
        case 'terrain':
            return textRef('battlePlan.action.terrain', {
                kind: dynamicTextRef(`battlePlan.terrainKind.${action.kind}`),
                count: action.cells.length,
            });
        case 'audio':
            return action.trackId
                ? textRef('battlePlan.action.audio')
                : textRef('battlePlan.action.audioOff');
        case 'message':
            return textRef('battlePlan.action.message', {
                audience: dynamicTextRef(`battlePlan.audience.${action.audience}`),
                text: action.text,
            });
    }
}

export function describeTrigger(
    trigger: PlanTrigger,
    names: Names
): { when: TextRef; actions: TextRef[]; mode: TextRef } {
    return {
        when: describeEvent(trigger.when, names),
        actions: trigger.actions.map((action) => describeAction(action, names)),
        mode: dynamicTextRef(`battlePlan.mode.${trigger.mode}`),
    };
}
