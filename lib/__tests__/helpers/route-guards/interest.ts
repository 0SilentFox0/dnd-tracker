import ts from 'typescript';

import type { Found, Module, Modules } from './modules';

const keyOf = (f: { mod: Module; name: string }) => `${f.mod.file}#${f.name}`;

/**
 * Which declarations can reach something the walk looks for. The walk follows only these, or it would go through the
 * whole battle engine for every route. Strongly connected parts are settled together (Tarjan).
 */
export class Interest {
    private readonly settled = new Map<string, boolean>();

    private readonly index = new Map<string, number>();

    private readonly low = new Map<string, number>();

    private readonly stack: string[] = [];

    constructor(
        private readonly modules: Modules,
        private readonly wanted: (key: string) => boolean,
        private readonly marks: (node: ts.Node) => boolean
    ) {}

    has(mod: Module, name: string): boolean {
        const found = this.modules.declared(mod, name);

        return !!found && this.visit(found);
    }

    private visit(found: Found): boolean {
        const key = keyOf(found);

        const known = this.settled.get(key);

        if (known !== undefined) return known;

        if (this.wanted(key)) {
            this.settled.set(key, true);

            return true;
        }

        const order = this.index.size;

        this.index.set(key, order);
        this.low.set(key, order);
        this.stack.push(key);

        const { hit, next } = this.read(found);

        let interesting = hit;

        for (const child of next) {
            const childKey = keyOf(child);

            if (this.settled.has(childKey) || !this.index.has(childKey)) {
                if (this.visit(child)) interesting = true;

                if (this.settled.has(childKey)) continue;
            }

            this.low.set(
                key,
                Math.min(
                    this.low.get(key) as number,
                    this.low.get(childKey) as number
                )
            );
        }

        if (interesting) this.open.add(key);

        if (this.low.get(key) === order) this.close(key);

        return interesting;
    }

    private readonly open = new Set<string>();

    private close(root: string) {
        const part = this.stack.splice(this.stack.indexOf(root));

        const interesting = part.some((key) => this.open.has(key));

        for (const key of part) this.settled.set(key, interesting);
    }

    private read(found: Found): { hit: boolean; next: Found[] } {
        const { mod, decl } = found;

        const next = new Map<string, Found>();

        let hit = false;

        const add = (f: Found | null) => {
            if (f) next.set(keyOf(f), f);
        };

        const visit = (node: ts.Node): void => {
            if (ts.isTypeNode(node)) return;

            if (this.marks(node)) hit = true;

            if (ts.isIdentifier(node))
                add(this.modules.declared(mod, node.text));

            if (
                ts.isCallExpression(node) &&
                node.expression.kind === ts.SyntaxKind.ImportKeyword &&
                ts.isStringLiteralLike(node.arguments[0])
            )
                this.exportsOf(mod, node.arguments[0].text).forEach(add);

            ts.forEachChild(node, visit);
        };

        if (decl.kind === 'node') visit(decl.node);
        else if (decl.kind === 'binding') visit(decl.init);
        else if (decl.kind === 'namespace')
            this.exportsOf(mod, decl.from).forEach(add);

        next.delete(keyOf(found));

        return { hit, next: [...next.values()] };
    }

    private exportsOf(from: Module, spec: string): Found[] {
        const mod = this.modules.resolve(from, spec);

        return mod
            ? [...mod.exports.keys()].flatMap(
                  (name) => this.modules.exported(mod, name) ?? []
              )
            : [];
    }
}
