import { currentLogKey } from '@/lib/i18n/translate/legacy-log-keys';
import { dynamicTextRef, textRef } from '@/lib/i18n/translate/text-ref';
import { withoutExactNumbers } from '@/lib/utils/battle/log/legacy';
import { moduleVocab, type VocabEntry } from '@/lib/utils/rules/systems/vocab';
import type { BattleParticipant } from '@/types/battle';
import type { BattleAction } from '@/types/battle/actions';
import type { LogLine, TextArg, TextRef } from '@/types/text';

type LogSecret = VocabEntry<'logSecrets'>;

type Params = Record<string, TextArg>;

/** What the UI shows for an unknown armour class as well */
const UNKNOWN = '?';

const own = (id: string, name: string, ...hide: string[]): LogSecret => ({
    id,
    hide,
    whose: { named: name },
});

const dcAgainst = (id: string, roller: string): LogSecret => ({
    id,
    hide: ['dc'],
    whose: { against: roller },
});

const CORE_SECRETS: readonly LogSecret[] = [
    {
        ...own('battleLog.dm.hpChanged', 'name', 'old', 'new'),
        as: 'battleLog.dm.hpChangedHidden',
    },
    {
        ...own('battleLog.dm.scaleChanged', 'name', 'old', 'new'),
        as: 'battleLog.dm.scaleChangedHidden',
    },
    {
        ...own('abilityText.log.changeScale', 'target', 'from', 'to'),
        as: 'abilityText.log.changeScaleHidden',
    },
    {
        ...own(
            'abilityText.log.changeScaleBy',
            'target',
            'ability',
            'from',
            'to'
        ),
        as: 'abilityText.log.changeScaleByHidden',
    },
    ...(['struckBy', 'freeStruckBy'] as const).map((key) => ({
        ...own(`abilityText.log.${key}`, 'name', 'ability'),
        as: `abilityText.log.${key}Hidden`,
    })),
    ...(['thresholdOn', 'thresholdOff'] as const).map((key) => ({
        ...own(`abilityText.log.${key}`, 'target', 'threshold'),
        as: `abilityText.log.${key}Hidden`,
    })),
    own('battleLog.magic.paidMana', 'name', 'cost', 'current', 'max'),
    own('battleLog.magic.paidCopy', 'name', 'left'),
    own('battleLog.magic.paidCharge', 'name', 'left', 'uses'),
    {
        ...own('battleLog.magic.paidScale', 'name', 'from', 'to', 'scale'),
        as: 'battleLog.magic.paidScaleHidden',
    },
    own('battleLog.magic.regen', 'name', 'current', 'max'),
    own('battleLog.magic.rollPassed', 'name', 'total'),
    own('battleLog.magic.rollFailed', 'name', 'total'),
    own('abilityText.log.changeMana', 'target', 'from', 'to'),
    own('battleLog.dm.revived', 'name', 'hp'),
    own('battleLog.summon.banish', 'name', 'hp', 'max'),
    own('battleLog.turn.hotTemp', 'name', 'heal'),
    {
        ...own('battleLog.spellFx.riderCharges', 'holder', 'charges', 'dice'),
        as: 'battleLog.spellFx.riderChargesHidden',
    },
    own('battleLog.transform.applied', 'name', 'hp', 'ac'),
    // the DC of the swallower's own trait
    own('battleLog.turn.regurgitated', 'name', 'dc'),
    own('battleLog.turn.keptDown', 'name', 'dc'),
    own('battleLog.reaction.turnedMiss', 'target', 'defense'),
    own('battleLog.spellFx.zoneAttack', 'target', 'ac'),
    own('battleActions.spell.attack', 'name', 'ac'),
    ...(['checkSuccess', 'checkFail'] as const).flatMap((key) =>
        [
            ['', 'bonus'],
            ['Minus', 'penalty'],
        ].map(([suffix, term]) => ({
            ...own(
                `abilityText.log.${key}${suffix}`,
                'name',
                'roll',
                term!,
                'total',
                'atLeast'
            ),
            as: `abilityText.log.${key}Hidden`,
        }))
    ),
    own('abilityText.log.revive', 'target', 'hp'),
    own('abilityText.log.tempHp', 'target', 'amount'),
    own('abilityText.log.hotTemp', 'target', 'amount'),
    dcAgainst('battleLog.maneuver.fireNote', 'target'),
    dcAgainst('battleLog.spellFx.riderSave', 'target'),
    dcAgainst('battleLog.spellFx.zoneSave', 'target'),
    dcAgainst('battleActions.spell.save', 'target'),
    dcAgainst('battleActions.spell.saveAutoFail', 'target'),
    dcAgainst('abilityText.log.initialSave', 'target'),
    dcAgainst('abilityText.log.cureSaveFailed', 'target'),
];

/** Texts with a number a player may not know. A new number in a text of the log goes here (a module's into its `vocab.logSecrets`) or into the list of the open ones of the guard test. */
export const LOG_SECRETS: ReadonlyMap<string, LogSecret> = new Map(
    [...CORE_SECRETS, ...moduleVocab('logSecrets')].map((s) => [s.id, s])
);

/** Lines that are only about the number of a scale: without a `veil` nobody but the DM reads it */
const SCALE_LINES: ReadonlySet<string> = new Set([
    'battleLog.dm.scaleChanged',
    'abilityText.log.changeScale',
    'abilityText.log.changeScaleBy',
    'abilityText.log.thresholdOn',
    'abilityText.log.thresholdOff',
    'battleLog.magic.paidScale',
]);

interface Reader {
    /** Whether the reader knows the exact stats of the one so named; undefined for a name nobody has */
    knows(name: TextArg | undefined): boolean | undefined;
    knowsId(id: string): boolean;
    /** Reads every number but those of a `dm` scale */
    all: boolean;
    actor?: { name: string; known: boolean };
    knowsTargets: boolean;
}

function readerOf(
    e: BattleAction,
    participants: BattleParticipant[],
    exact: (p: BattleParticipant) => boolean,
    all: boolean
): Reader {
    const byId = (id: string) =>
        participants.find((p) => p.basicInfo.id === id);

    const actor = byId(e.actorId);

    const targets = (e.targets ?? []).map((t) => byId(t.participantId));

    return {
        all,
        knows(name) {
            if (typeof name !== 'string') return undefined;

            const named = participants.filter((p) => p.basicInfo.name === name);

            // renamed since: the entry still has the id
            const found = named.length
                ? named
                : [...(e.targets ?? []), ...(e.hpChanges ?? [])]
                      .filter((t) => t.participantName === name)
                      .flatMap((t) => byId(t.participantId) ?? []);

            return found.length ? found.every(exact) : undefined;
        },
        knowsId(id) {
            const p = byId(id);

            return !!p && exact(p);
        },
        actor: actor && { name: actor.basicInfo.name, known: exact(actor) },
        knowsTargets: targets.length > 0 && targets.every((p) => p && exact(p)),
    };
}

function isHidden(
    { whose }: LogSecret,
    params: Params,
    { knows, knowsId, actor, knowsTargets }: Reader
): boolean {
    if (whose === 'targets') return !knowsTargets;

    if ('named' in whose) return knows(params[whose.named]) !== true;

    const roller = whose.against ? params[whose.against] : actor?.name;

    if (typeof params.dcOf === 'string')
        return !!params.dcOf && !knowsId(params.dcOf);

    // a line that does not say who set the DC: told only to a roller of the other side, never for an enemy's entry
    return (
        knows(roller) !== false ||
        (!!actor && actor.name !== roller && !actor.known)
    );
}

/** `veil`: the visibility of the scale the numbers come from */
function isVeiled(secret: LogSecret, params: Params, reader: Reader): boolean {
    const { veil } = params;

    if (veil === 'all') return false;

    if (veil === 'dm' || (veil !== 'allies' && SCALE_LINES.has(secret.id)))
        return true;

    return !reader.all && isHidden(secret, params, reader);
}

function masked(params: Params, hide: readonly string[]): Params {
    const out = { ...params };

    for (const key of hide) {
        const value = out[key];

        if (value === undefined || value === UNKNOWN) continue;

        if (typeof value === 'object') delete out[key];
        else if (/\d/.test(String(value))) out[key] = UNKNOWN;
    }

    return out;
}

const sameParams = (a: Params, b: Params) => {
    const keys = Object.keys(a);

    return (
        keys.length === Object.keys(b).length &&
        keys.every((k) => a[k] === b[k])
    );
};

// the id may be of an enemy nobody has seen; '' says the DC was found open, so a second pass keeps it
function withoutSetter(params: Params, open: boolean): Params {
    if (typeof params.dcOf !== 'string') return params;

    const { dcOf: _id, ...rest } = params;

    return open ? { ...rest, dcOf: '' } : rest;
}

/**
 * A scale of the DM is not even named, and a mechanic has a veil of its own (`byVeil`):
 * a line may lose the mechanic and keep the numbers of an open scale
 */
function settled(line: TextRef, reader: Reader): TextRef {
    const given = line.params;

    if (line.message !== 'abilityText.log.changeScaleBy' || !given) return line;

    const { byVeil, ability: _ability, ...plain } = given;

    if (given.veil === 'dm')
        return textRef('abilityText.log.changeScaleSecret', {
            target: given.target!,
        });

    const hidesMechanic = isVeiled(
        LOG_SECRETS.get(line.message)!,
        { ...given, veil: byVeil! },
        reader
    );

    return hidesMechanic ? textRef('abilityText.log.changeScale', plain) : line;
}

function redactRef(stored: TextRef, reader: Reader, around: Params): TextRef {
    const line = settled(stored, reader);

    const given = line.params;

    if (!given) return line;

    const scope = { ...around, ...given };

    const secret = LOG_SECRETS.get(currentLogKey(line.message));

    const hidden = !!secret && isVeiled(secret, scope, reader);

    const open = hidden ? masked(given, secret.hide) : given;

    const params = Object.fromEntries(
        Object.entries(withoutSetter(open, !hidden)).map(([key, value]) => [
            key,
            typeof value === 'object' ? redactRef(value, reader, scope) : value,
        ])
    );

    if (hidden && secret.as) {
        for (const key of secret.hide) delete params[key];

        return dynamicTextRef(secret.as, params);
    }

    return sameParams(params, given) ? line : { ...line, params };
}

/** The text of an entry for somebody who knows the exact stats only of `exact` */
export function withoutSecretNumbers(
    e: BattleAction,
    participants: BattleParticipant[],
    exact: (p: BattleParticipant) => boolean,
    all = false
): { line(line: LogLine): LogLine; text: string } {
    const reader = readerOf(e, participants, exact, all);

    const known =
        all ||
        (reader.actor?.known !== false &&
            (reader.knowsTargets || (!e.targets?.length && !!reader.actor)));

    return {
        line: (line) =>
            typeof line === 'string' ? line : redactRef(line, reader, {}),
        text:
            e.log || !e.resultText || known
                ? e.resultText
                : withoutExactNumbers(e.resultText),
    };
}
