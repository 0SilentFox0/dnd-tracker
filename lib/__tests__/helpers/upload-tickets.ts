import ts from 'typescript';

export type SourceText = { file: string; text: string };

export type TicketFunction = { file: string; name: string; limited: boolean };

const SIGNER = 'createSignedUploadUrl';

const LIMITER = 'limitUploadTicket';

function functionName(n: ts.Node): string | undefined {
    if (ts.isFunctionDeclaration(n)) return n.name?.text;

    if (!ts.isArrowFunction(n) && !ts.isFunctionExpression(n)) return undefined;

    return ts.isVariableDeclaration(n.parent) && ts.isIdentifier(n.parent.name)
        ? n.parent.name.text
        : undefined;
}

const isImportOrExport = (id: ts.Identifier) =>
    ts.isImportSpecifier(id.parent) || ts.isExportSpecifier(id.parent);

// `return { createTicket }` hands the function on under the same name, so its callers are found by that name
const isReturnedAsIs = (id: ts.Identifier) =>
    ts.isShorthandPropertyAssignment(id.parent) &&
    ts.isReturnStatement(id.parent.parent.parent);

function enclosing(n: ts.Node): { name: string; node: ts.Node } | undefined {
    for (let p = n.parent; p; p = p.parent) {
        const name = functionName(p);

        if (name) return { name, node: p };
    }

    return undefined;
}

function mentions(node: ts.Node, name: string): boolean {
    let found = false;

    const visit = (n: ts.Node) => {
        if (ts.isIdentifier(n) && n.text === name) found = true;
        else if (!found) ts.forEachChild(n, visit);
    };

    visit(node);

    return found;
}

type Parsed = SourceText & { tree?: ts.SourceFile };

function usersOf(name: string, parsed: Parsed): TicketFunction[] {
    const { file, text } = parsed;

    if (!text.includes(name)) return [];

    parsed.tree ??= ts.createSourceFile(
        file,
        text,
        ts.ScriptTarget.Latest,
        true
    );

    const users: TicketFunction[] = [];

    const visit = (n: ts.Node) => {
        if (
            ts.isIdentifier(n) &&
            n.text === name &&
            !isImportOrExport(n) &&
            !isReturnedAsIs(n)
        ) {
            const owner = enclosing(n);

            if (owner && owner.name !== name)
                users.push({
                    file,
                    name: owner.name,
                    limited: mentions(owner.node, LIMITER),
                });
        }

        ts.forEachChild(n, visit);
    };

    visit(parsed.tree);

    return users;
}

const isRouteFile = (file: string) => /(^|\/)route\.ts$/.test(file);

/** Follows a signed upload URL up its callers; a chain ends at the first function that limits, at a route handler, or at a function nobody calls. */
export function ticketEntries(files: SourceText[]): TicketFunction[] {
    const parsed: Parsed[] = files.map((f) => ({ ...f }));

    const entries = new Map<string, TicketFunction>();

    const seen = new Set([SIGNER]);

    const queue: { name: string; from?: TicketFunction }[] = [{ name: SIGNER }];

    for (const { name, from } of queue) {
        const users = parsed.flatMap((f) => usersOf(name, f));

        if (users.length === 0 && from)
            entries.set(`${from.file}:${from.name}`, from);

        for (const user of users) {
            if (user.limited || isRouteFile(user.file))
                entries.set(`${user.file}:${user.name}`, user);
            else if (!seen.has(user.name)) {
                seen.add(user.name);
                queue.push({ name: user.name, from: user });
            }
        }
    }

    return [...entries.values()];
}
