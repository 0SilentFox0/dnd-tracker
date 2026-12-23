import ts from 'typescript';

import {
    type Binding,
    DB_MODULE,
    isCallee,
    moduleKey,
    PACKAGE,
} from './script-db-names';
import {
    CLIENT_PACKAGES,
    isValueUse,
    type IsWriter,
    Script,
} from './script-db-script';

export { GUARD } from './script-db-script';

/**
 * Follows a script in the order it runs, roughly: branches count as taken, a function runs where its
 * name is first used, scopes are ignored. A guard inside a function covers what follows only when that
 * function is called, not when it is named or passed on. Collects what can write before the guard was called.
 */
class Walk {
    guarded = false;

    readonly writes = new Set<string>();

    /** Functions entered after the guard */
    private readonly covered = new Set<ts.Node>();

    /** Functions entered before the guard, and whether they had called it at their end */
    private readonly open = new Map<ts.Node, boolean>();

    constructor(
        private readonly script: Script,
        private readonly isWriter: IsWriter,
        private readonly reached: Set<ts.Node>
    ) {}

    readonly visit = (node: ts.Node): void => {
        if (this.script.later.has(node) || ts.isExportAssignment(node)) return;

        const before = this.guarded;

        this.enter(node);

        if (ts.isFunctionLike(node) && !isCallee(node)) this.guarded = before;
    };

    private enter(node: ts.Node) {
        const write = this.script.writeAt(node, this.isWriter);

        if (write) {
            this.reached.add(node);

            if (!this.guarded) this.writes.add(write);
        }

        ts.forEachChild(node, this.visit);

        if (ts.isIdentifier(node) && isValueUse(node)) {
            const before = this.guarded;

            this.run(node.text);

            if (!isCallee(node)) this.guarded = before;
        }

        if (this.script.isGuardCall(node)) this.guarded = true;
    }

    run(name: string) {
        const functions = this.script.declared.get(name) ?? [];

        if (this.guarded) functions.forEach((fn) => this.cover(fn));
        else if (functions.length)
            this.guarded = functions
                .map((fn) => this.guardsItself(fn))
                .every(Boolean);
    }

    private cover(fn: ts.Node) {
        if (this.covered.has(fn) || this.open.has(fn)) return;

        this.covered.add(fn);
        this.enter(fn);
    }

    private guardsItself(fn: ts.Node): boolean {
        const known = this.open.get(fn);

        if (known !== undefined) return known;

        this.open.set(fn, false);
        this.guarded = false;
        this.enter(fn);
        this.open.set(fn, this.guarded);

        return this.guarded;
    }
}

function writeNodes(script: Script, isWriter: IsWriter): ts.Node[] {
    const found: ts.Node[] = [];

    const visit = (node: ts.Node): void => {
        if (script.writeAt(node, isWriter)) found.push(node);

        ts.forEachChild(node, visit);
    };

    visit(script.source);

    return found;
}

export interface ScriptDbUse {
    ownClient: boolean;
    /** What the file can write with: names, client commands */
    writes: string[];
}

export function scriptDbUse(
    file: string,
    text: string,
    isWriter: IsWriter = ({ module }) => CLIENT_PACKAGES.has(module)
): ScriptDbUse {
    const script = new Script(file, text);

    const nodes = writeNodes(script, isWriter);

    return {
        ownClient: nodes.some(
            (n) => ts.isNewExpression(n) && script.isOwnClient(n)
        ),
        writes: [
            ...new Set(nodes.map((n) => script.writeAt(n, isWriter) ?? '')),
        ].sort(),
    };
}

interface Report {
    /** The file itself can write before the guard */
    unguarded: boolean;
    /** Exported names that can write and do not call the guard first; `*` for a whole module */
    exposed: Set<string>;
    guarded: boolean;
}

function reportOf(script: Script, isWriter: IsWriter): Report {
    const reached = new Set<ts.Node>();

    const entry = new Walk(script, isWriter, reached);

    entry.visit(script.source);

    const exposed = new Set<string>();

    const canWrite = (binding: Binding) =>
        binding.module === DB_MODULE || isWriter(binding);

    for (const [name, what] of script.exports()) {
        const walk = new Walk(script, isWriter, reached);

        if (typeof what === 'string') walk.run(what);
        else if ('kind' in what) walk.visit(what);

        const binding =
            typeof what === 'string' ? script.names.bound.get(what) : what;

        if (
            walk.writes.size > 0 ||
            (binding && 'module' in binding && canWrite(binding))
        )
            exposed.add(name);
    }

    const unseen = writeNodes(script, isWriter).some((n) => !reached.has(n));

    return {
        unguarded: entry.writes.size > 0 || (unseen && !entry.guarded),
        exposed,
        guarded: entry.guarded,
    };
}

const parsed = new WeakMap<object, Map<string, Script>>();

function scriptsOf(sources: Record<string, string>): Map<string, Script> {
    const known = parsed.get(sources);

    if (known) return known;

    const scripts = new Map(
        Object.entries(sources).map(([file, text]) => [
            moduleKey(file),
            new Script(file, text),
        ])
    );

    parsed.set(sources, scripts);

    return scripts;
}

/** Scripts that can write to the database before the guard ran, those in `trusted` left out. `holdsClient` answers for modules outside `scripts/`. */
export function unguardedScripts(
    sources: Record<string, string>,
    holdsClient: (module: string) => boolean,
    trusted: ReadonlySet<string> = new Set()
): string[] {
    const scripts = scriptsOf(sources);

    const reports = new Map<string, Report>();

    const reportFor = (module: string, script: Script): Report => {
        const known = reports.get(module);

        if (known) return known;

        // stands in while a cycle of imports is resolved
        reports.set(module, {
            unguarded: false,
            exposed: new Set(),
            guarded: false,
        });

        const report = reportOf(script, isWriter);

        reports.set(module, report);

        return report;
    };

    const isWriter: IsWriter = ({ module, name }) => {
        if (module.startsWith(PACKAGE)) return CLIENT_PACKAGES.has(module);

        const script = scripts.get(module);

        if (!script) return holdsClient(module);

        if (trusted.has(script.file)) return false;

        const { exposed } = reportFor(module, script);

        return (
            exposed.has(name) ||
            exposed.has('*') ||
            (name === '*' && exposed.size > 0)
        );
    };

    const imported = new Set(
        [...scripts.values()].flatMap((s) => [...s.names.modules])
    );

    return [...scripts]
        .filter(([module, script]) => {
            if (trusted.has(script.file)) return false;

            const { unguarded, exposed, guarded } = reportFor(module, script);

            return (
                unguarded ||
                (exposed.size > 0 && !guarded && !imported.has(module))
            );
        })
        .map(([, { file }]) => file)
        .sort();
}
