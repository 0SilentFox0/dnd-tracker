import type { Evaluator, Thunk, Value } from './values';

/** Who gets through, weakest first; what is not in this list ranks as `public`. */
export const LEVELS = [
    'public',
    'signed-in',
    'member',
    'member, on their turn',
    'owner or dm',
    'owner',
    'dm',
    'campaign owner',
    'dm, not in a demo',
    'dm, not in a demo, live session',
    'platform admin',
    'api token',
] as const;

const OTHER = /^(secret |stripe signature)/;

/** A dispatcher: what it asks for depends on the module that owns the action or the path. */
export const BY_MODULE = 'as its module says';

/** The guard is there, but what it was asked for is not a value the walk can follow. */
export const UNDECIDED = 'cannot tell';

const API_TOKEN = /\|token .*$/;

export const rankOf = (level: string): number => {
    if (OTHER.test(level)) return LEVELS.length;

    if (level === BY_MODULE) return rankOf('member');

    if (level === UNDECIDED) return 0.5;

    return LEVELS.indexOf(level.replace(API_TOKEN, '') as never);
};

export const stronger = (a: string, b: string) =>
    rankOf(b) > rankOf(a) ? b : a;

export const weaker = (a: string, b: string) => (rankOf(b) < rankOf(a) ? b : a);

type Guard = (args: Thunk[], ev: Evaluator) => string;

const dmWhen =
    (index: number, otherwise: string): Guard =>
    (args) => {
        const flag = args[index]?.();

        if (!flag) return otherwise;

        if (flag.k !== 'lit') return UNDECIDED;

        return flag.v ? 'dm' : otherwise;
    };

const needed: Guard = (args, ev) => {
    const need = args[2]();

    const access = ev.prop(need, 'access');

    const scope = ev.prop(need, 'scope');

    if (access.k !== 'lit' || scope.k !== 'lit') return UNDECIDED;

    const sessionOnly = ev.prop(need, 'sessionOnly');

    return sessionOnly.k === 'lit' && sessionOnly.v
        ? String(access.v)
        : `${access.v}|token ${scope.v}`;
};

const OPERATIONS_FILE = 'lib/server/battles/operations/operations.ts';

const BATTLE_LEVELS: Record<string, string> = {
    dm: 'dm',
    member: 'member',
    currentController: 'member, on their turn',
};

export const battleLevel = (access: Value) =>
    (access.k === 'lit' && BATTLE_LEVELS[String(access.v)]) || UNDECIDED;

/** The options of `runBattleMutation` as the named operation completes them */
function operationOf(args: Thunk[], ev: Evaluator) {
    const options: Value = args[1]?.() ?? { k: '?' };

    const name = ev.prop(options, 'operation');

    if (name.k === '?') return { options, loaded: null };

    const mod = ev.modules.get(OPERATIONS_FILE);

    const table = mod && ev.modules.declared(mod, 'OPERATIONS');

    const loader =
        table && name.k === 'lit' && name.v !== undefined
            ? ev.prop(ev.decl(table.mod, table.decl), String(name.v))
            : null;

    return {
        options,
        loaded: loader?.k === 'fn' ? ev.result(loader, []) : options,
    };
}

const battleOperation: Guard = (args, ev) => {
    const { loaded } = operationOf(args, ev);

    return loaded ? battleLevel(ev.prop(loaded, 'access')) : BY_MODULE;
};

export function mutationOf(args: Thunk[], ev: Evaluator): Value | null {
    const { loaded } = operationOf(args, ev);

    return loaded && ev.prop(loaded, 'mutate');
}

export const BATTLE_GUARD =
    'lib/server/battles/run-mutation.ts#runBattleMutation';

const secret: Guard = (args) => {
    const env = args
        .map((arg) => arg())
        .flatMap((v) =>
            v.k === 'lit' && String(v.v).startsWith('env:')
                ? [String(v.v).slice(4)]
                : []
        );

    return env.length ? `secret ${env[0]}` : UNDECIDED;
};

const always =
    (level: string): Guard =>
    () =>
        level;

/** The functions that let a caller in or refuse; everything else is followed to one of them. */
export const GUARDS: Record<string, Guard> = {
    'lib/auth.ts#getAuthUser': always('signed-in'),
    'lib/utils/api/api-auth.ts#requireAuth': always('signed-in'),
    'lib/utils/api/api-auth.ts#requireAuthUser': always('signed-in'),
    'lib/utils/api/api-auth.ts#requireCampaignAccess': dmWhen(1, 'member'),
    'lib/utils/api/api-auth.ts#requireDM': always('dm'),
    'lib/utils/api/access/require-non-demo-dm.ts#requireNonDemoDM':
        always('dm, not in a demo'),
    'lib/utils/api/access/require-live-dm.ts#requireLiveNonDemoDM': always(
        'dm, not in a demo, live session'
    ),
    'lib/utils/api/access/require-platform-admin.ts#requirePlatformAdmin':
        always('platform admin'),
    'lib/utils/api/access/actor.ts#verifyBearer': always('api token'),
    'lib/utils/api/access/actor.ts#authenticateToken': always('api token'),
    'lib/utils/api/access/actor.ts#resolveActor': needed,
    'lib/server/characters/campaign-access.ts#operationAccess': dmWhen(
        1,
        'member'
    ),
    'lib/server/characters/campaign-access.ts#operationDM': always('dm'),
    'lib/server/characters/access.ts#gateCharacter': dmWhen(2, 'owner or dm'),
    [BATTLE_GUARD]: battleOperation,
    // `requireDM` whose answer is remembered for half a minute: the walk would see only the session check
    'lib/server/show/ephemeral-access.ts#requireDMForRelay': always('dm'),
    // each module route is a row of its own
    'lib/server/content/operations/module-dispatch.ts#handlersFor':
        always(BY_MODULE),
    'lib/server/billing/webhook.ts#verifyWebhook': always('stripe signature'),
    'lib/utils/api/access/safe-equal.ts#safeEqual': secret,
};

/** They answer, not refuse: a caller that ignores the answer is not guarded. */
export const THROWS = new Set([
    'lib/auth.ts#getAuthUser',
    'lib/server/billing/webhook.ts#verifyWebhook',
]);

/** They say who is signed in, or nobody: the guard is the check of the answer. */
export const SESSION_SOURCES = new Set([
    'lib/auth.ts#getSessionUserId',
    'lib/auth.ts#getAuthUserOptional',
]);

const keyed =
    (kind: string, index: number) =>
    (args: Thunk[]): string => {
        const key = args[index]?.();

        return `${kind} ${key?.k === 'lit' ? key.v : '?'}`;
    };

/** Checks of the plan: they come on top of the level. */
export const PLAN_CHECKS: Record<string, (args: Thunk[]) => string> = {
    'lib/server/billing/entitlements.ts#assertLimit': keyed('limit', 1),
    'lib/server/billing/entitlements.ts#assertFeature': keyed('feature', 1),
    'lib/utils/billing/plan.ts#hasFeature': keyed('asks', 1),
};

/** Checks inside a battle operation of whose creature the caller acts for; an operation that loses them changes its row */
export const OWNER_CHECKS: ReadonlySet<string> = new Set([
    'lib/utils/battle/common/control.ts#requireActor',
    'lib/utils/battle/common/control.ts#canActNow',
    'lib/utils/battle/common/control.ts#controls',
    'systems/wfrp/server/battle/preamble.ts#requireOwnTurnActor',
]);

export const LIMITS_OF = 'lib/utils/billing/plan.ts#limitsOf';
