import fs from 'node:fs';
import path from 'node:path';

import { ROOT } from '../static-graph';
import { battleLevel, stronger } from './levels';
import type { Value } from './values';
import type { Guarded, Walker } from './walk';

export type Rows = Record<string, Record<string, Guarded>>;

const CAMPAIGN = '/api/campaigns/[id]';

const HERO = `${CAMPAIGN}/characters/[characterId]`;

const text = (v: Value) => (v.k === 'lit' ? String(v.v) : '?');

/** What the modules of `systems/` serve through the shared dispatchers, one row for every action. */
export class ModuleRoutes {
    readonly rows: Rows = {};

    constructor(private readonly walker: Walker) {
        const { ev } = walker;

        const servers = this.servers();

        ev.answers.set('lib/server/systems/lookup.ts#systemContentKinds', {
            k: 'merged',
            of: servers.map(([, server]) => ev.prop(server, 'contentKinds')),
        });

        for (const [id, server] of servers) this.read(id, server);
    }

    private servers(): [string, Value][] {
        const { ev, modules } = this.walker;

        return fs.readdirSync(path.join(ROOT, 'systems')).flatMap((id) => {
            const mod = modules.get(`systems/${id}/server/index.ts`);

            const name =
                mod &&
                [...mod.exports.keys()].find((e) =>
                    e.endsWith('_MODULE_SERVER')
                );

            if (!mod || !name) return [];

            const built = ev.prop({ k: 'module', mod }, name);

            return [[id, built.k === 'fn' ? ev.result(built, []) : built]];
        });
    }

    private add(id: string, route: string, method: string, guarded: Guarded) {
        (this.rows[`${route} (${id})`] ??= {})[method] = guarded;
    }

    private read(id: string, server: Value) {
        const { ev } = this.walker;

        const routes = ev.prop(server, 'routes');

        for (const [scope, base] of [
            ['campaign', CAMPAIGN],
            ['character', HERO],
        ]) {
            const actions = ev.prop(routes, scope);

            for (const action of ev.keys(actions)) {
                const methods = ev.prop(actions, action);

                for (const method of ev.keys(methods))
                    this.add(
                        id,
                        `${base}/system/${action}`,
                        method,
                        this.action(server, scope, ev.prop(methods, method))
                    );
            }
        }

        this.drafts(id, ev.prop(server, 'drafts'));
        this.battle(id, ev.prop(server, 'battle'));
        this.content(id, server);
    }

    private shared(file: string, name: string, given: Value): Value {
        const { ev, modules } = this.walker;

        const mod = modules.get(file);

        const factory: Value = mod
            ? ev.prop({ k: 'module', mod }, name)
            : { k: '?' };

        return factory.k === 'fn'
            ? ev.result(factory, [() => given])
            : { k: '?' };
    }

    private action(server: Value, scope: string, target: Value): Guarded {
        const { ev } = this.walker;

        const operation = ev.prop(target, 'operation');

        if (operation.k === 'lit' && operation.v !== undefined) {
            const op = ev.prop(
                ev.prop(ev.prop(server, 'operations'), String(operation.v)),
                'operation'
            );

            return this.walker.handler(
                this.shared(
                    'lib/server/characters/operation-runner.ts',
                    'characterRoute',
                    op
                ),
                ['id', 'characterId']
            );
        }

        const inside = this.walker.handler(ev.prop(target, 'handle'));

        const open = scope === 'character' ? 'owner or dm' : 'member';

        return {
            ...inside,
            level: text(ev.prop(target, 'access')) === 'dm' ? 'dm' : open,
        };
    }

    /** The routes check the membership and hand it on; whose draft it is, the module checks. */
    private drafts(id: string, drafts: Value) {
        const { ev } = this.walker;

        for (const [name, route, method] of [
            ['create', `${CAMPAIGN}/characters/draft`, 'POST'],
            ['update', `${HERO}/draft`, 'PATCH'],
        ]) {
            const handler = ev.prop(drafts, name);

            if (handler.k !== 'fn') continue;

            const inside = this.walker.handler(handler);

            this.add(id, route, method, {
                ...inside,
                level: stronger('member', inside.level),
            });
        }
    }

    private battle(id: string, actions: Value) {
        const { ev } = this.walker;

        for (const action of ev.keys(actions)) {
            const operation = ev.prop(actions, action);

            const settings = ev.prop(operation, 'settings');

            const load = ev.prop(operation, 'load');

            const checks =
                load.k === 'fn' &&
                this.walker.checksActor(
                    ev.prop(
                        ev.result(load, [() => ({ k: '?' })]),
                        'mutate'
                    )
                );

            this.add(
                id,
                `${CAMPAIGN}/battles/[battleId]/system/${action}`,
                'POST',
                {
                    level: battleLevel(ev.prop(settings, 'access')),
                    plan: new Set(checks ? ['checks actor'] : []),
                    creates: new Set(),
                }
            );
        }
    }

    private content(id: string, server: Value) {
        const { ev } = this.walker;

        const file = 'lib/server/content/content-routes.ts';

        const kinds = ev.prop(server, 'contentKinds');

        for (const kind of ev.keys(kinds)) {
            const resource = ev.prop(ev.prop(kinds, kind), 'resource');

            const route = `${CAMPAIGN}${text(ev.prop(resource, 'path'))}`;

            for (const [factory, at] of [
                ['collectionRoutes', route],
                [
                    'itemRoutes',
                    `${route}/[${text(ev.prop(resource, 'idParam'))}]`,
                ],
            ]) {
                const handlers = this.shared(file, factory, resource);

                for (const method of ev.keys(handlers))
                    this.add(
                        id,
                        at,
                        method,
                        this.walker.handler(ev.prop(handlers, method), ['id'])
                    );
            }
        }

        const operations = ev.prop(ev.prop(server, 'content'), 'operations');

        for (const name of ev.keys(operations)) {
            const row = ev.prop(ev.prop(operations, name), 'row');

            this.add(
                id,
                `${CAMPAIGN}${text(ev.prop(row, 'path'))}`,
                text(ev.prop(row, 'method')),
                this.walker.handler(this.shared(file, 'operationRoute', row), [
                    'id',
                ])
            );
        }
    }
}
