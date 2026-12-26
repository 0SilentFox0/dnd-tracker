import fs from 'node:fs';
import path from 'node:path';

import { routeFiles } from '../ai-routes';
import { ROOT } from '../static-graph';
import { listSourceFiles } from '../type-escapes';
import {
    GUARDS,
    LIMITS_OF,
    OWNER_CHECKS,
    PLAN_CHECKS,
    rankOf,
    SESSION_SOURCES,
} from './levels';
import { ModuleRoutes } from './module-routes';
import type { Module } from './modules';
import { type Guarded, Walker } from './walk';

import type { PlanLimitKey } from '@/lib/constants/platform/plans';

export type Table = Record<string, string>;

export const ROUTE_GUARDS_FILE = 'lib/__tests__/route-guards.json';

/** The tables whose rows each limit of a plan counts. */
export const LIMITED_ROWS: Record<PlanLimitKey, string> = {
    campaigns: 'campaign',
    players: 'campaignMember',
    worldMaps: 'worldMap',
    battleMaps: 'battleMap',
    tracks: 'campaignTrack',
    decks: 'slideDeck',
    sounds: 'soundLibraryItem',
};

const METHODS = ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'];

const pathOf = (file: string) =>
    file
        .replace(/^app/, '')
        .replace(/\/route\.ts$/, '')
        .replace(/\/\([^)]+\)/g, '');

const segmentsOf = (file: string) =>
    [...file.matchAll(/\[(?:\[?\.{3})?(\w+)\]/g)].map(([, name]) => name);

/** `dm; limit decks`: the level, then the plan checks; a feature that is asserted is not listed as asked too */
export function describeGuards({ level, plan }: Guarded): string {
    const checks = [...plan].filter(
        (c) => !c.startsWith('asks ') || !plan.has(c.replace('asks', 'feature'))
    );

    return [level, ...checks.sort()].join('; ');
}

export class RouteGuards {
    readonly walker = new Walker(new Set(Object.values(LIMITED_ROWS)));

    /** By `METHOD /path`; an action of a module has the module in brackets */
    readonly routes: Record<string, Guarded> = {};

    constructor() {
        // first: the dispatchers of the routes on disk ask it what the modules bring
        const modules = new ModuleRoutes(this.walker);

        for (const file of routeFiles('app')) {
            const mod = this.walker.modules.get(file);

            if (mod) Object.assign(this.routes, this.of(mod));
        }

        for (const [route, methods] of Object.entries(modules.rows))
            for (const [method, guarded] of Object.entries(methods))
                this.routes[`${method} ${route}`] = guarded;
    }

    private of(mod: Module): Record<string, Guarded> {
        const { ev, modules } = this.walker;

        return Object.fromEntries(
            METHODS.filter((m) => mod.exports.has(m)).map((method) => [
                `${method} ${pathOf(mod.file)}`,
                this.walker.handler(
                    modules.exported(mod, method)
                        ? ev.prop({ k: 'module', mod }, method)
                        : { k: '?' },
                    segmentsOf(mod.file)
                ),
            ])
        );
    }

    /** What the guards of a route file would be, were it on disk. */
    imagine(file: string, source: string): Record<string, Guarded> {
        return this.of(this.walker.modules.define(file, source));
    }

    /** The files that create a row a plan limits and in which nothing on the way to it checks the limit. */
    unlimitedCreators(): string[] {
        const rows = Object.values(LIMITED_ROWS).join('|');

        const creates = new RegExp(`\\.(${rows})\\s*\\.(create|upsert)`);

        return listSourceFiles().filter((file) => {
            if (!/^(app|lib|systems)\//.test(file)) return false;

            const source = fs.readFileSync(path.join(ROOT, file), 'utf8');

            return creates.test(source) && this.missing(file).length > 0;
        });
    }

    private missing(file: string): string[] {
        const { ev, modules } = this.walker;

        const mod = modules.get(file);

        if (!mod) return [];

        const parts = [...mod.decls.values()].flatMap((decl) => {
            const value = ev.decl(mod, decl);

            return value.k === 'obj'
                ? ev.keys(value).map((key) => ev.prop(value, key))
                : [value];
        });

        const ways = parts
            .map((part) => this.walker.handler(part))
            .filter(({ creates }) => creates.size);

        return missingLimits({
            level: '',
            creates: new Set(ways.flatMap((w) => [...w.creates])),
            plan: new Set(ways.flatMap((w) => [...w.plan])),
        });
    }

    /** Guards renamed or moved since: the walk would go past them. */
    unknownGuards(): string[] {
        return [
            ...Object.keys(GUARDS),
            ...Object.keys(PLAN_CHECKS),
            ...OWNER_CHECKS,
            ...SESSION_SOURCES,
            LIMITS_OF,
        ].filter((key) => {
            const [file, name] = key.split('#');

            return !this.walker.modules.get(file)?.decls.has(name);
        });
    }

    table(routes = this.routes): Table {
        return Object.fromEntries(
            Object.entries(routes).map(([key, guarded]) => [
                key,
                describeGuards(guarded),
            ])
        );
    }
}

export const missingLimits = ({ creates, plan }: Guarded) =>
    (Object.entries(LIMITED_ROWS) as [PlanLimitKey, string][])
        .filter(([key, row]) => creates.has(row) && !plan.has(`limit ${key}`))
        .map(([key]) => key);

const levelOf = (row: string) => row.split('; ')[0];

function difference(route: string, was: string, now: string): string | null {
    if (was === now) return null;

    const lost = was
        .split('; ')
        .slice(1)
        .filter((check) => !now.split('; ').includes(check));

    const before = rankOf(levelOf(was));

    const after = rankOf(levelOf(now));

    const opened = levelOf(now).includes('|token') && !was.includes('|token');

    const verdict =
        after < before
            ? 'WEAKER'
            : opened
              ? 'NOW OPEN TO API TOKENS'
              : lost.length
                ? `LOST ${lost.join(', ')}`
                : 'changed';

    return `${verdict}: ${route} asked for "${was}", now "${now}"`;
}

/** Every difference between the code and the checked-in table, worst news first. */
export function guardProblems(code: Table, table: Table): string[] {
    const changed = Object.keys(code).flatMap((route) =>
        route in table
            ? (difference(route, table[route], code[route]) ?? [])
            : [
                  `NEW: ${route} asks for "${code[route]}"; if that is right, add the line to ${ROUTE_GUARDS_FILE}`,
              ]
    );

    const gone = Object.keys(table)
        .filter((route) => !(route in code))
        .map((route) => `gone: ${route}, remove it from ${ROUTE_GUARDS_FILE}`);

    const order = ['WEAKER', 'NOW OPEN', 'LOST', 'NEW', 'changed', 'gone'];

    const place = (line: string) => order.findIndex((o) => line.startsWith(o));

    return [...changed, ...gone].sort((a, b) => place(a) - place(b));
}
