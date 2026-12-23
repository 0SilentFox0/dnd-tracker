import type { Context, ProfilerOnRenderCallback } from 'react';

interface Fiber {
    type: unknown;
    flags: number;
    child: Fiber | null;
    sibling: Fiber | null;
    alternate: Fiber | null;
    stateNode: { current?: Fiber } | null;
    dependencies: { firstContext: ContextDependency | null } | null;
}

interface ContextDependency {
    context: unknown;
    next: ContextDependency | null;
}

const PERFORMED_WORK = 1;

function nameOf(type: unknown): string | null {
    // esbuild renames the inner function of `const X = memo(function X …)` to `X2`
    if (typeof type === 'function')
        return (
            (type as { displayName?: string }).displayName ??
            (type.name.replace(/\d$/, '') || null)
        );

    if (!type || typeof type !== 'object') return null;

    const wrapped = type as {
        displayName?: string;
        type?: unknown;
        render?: unknown;
    };

    return wrapped.displayName ?? nameOf(wrapped.type ?? wrapped.render);
}

export interface RenderReport {
    commits: number;
    actualMs: number;
    /** component name -> renders */
    renders: Map<string, number>;
    /** context name -> renders of components that read it */
    consumers: Record<string, number>;
}

/** Counts, commit by commit, the components React really rendered (not the ones it bailed out of). */
export function createRenderProfile(contexts: Record<string, Context<never>>) {
    let report: RenderReport;

    const reset = () => {
        report = {
            commits: 0,
            actualMs: 0,
            renders: new Map(),
            consumers: Object.fromEntries(
                Object.keys(contexts).map((name) => [name, 0])
            ),
        };
    };

    reset();

    let root: { current?: Fiber } | null = null;

    const record = (fiber: Fiber) => {
        const name = nameOf(fiber.type);

        if (!name || !(fiber.flags & PERFORMED_WORK)) return;

        report.renders.set(name, (report.renders.get(name) ?? 0) + 1);

        const seen = new Set<unknown>();

        for (
            let dep = fiber.dependencies?.firstContext ?? null;
            dep;
            dep = dep.next
        )
            seen.add(dep.context);

        for (const [key, context] of Object.entries(contexts))
            if (seen.has(context)) report.consumers[key]++;
    };

    const walk = (fiber: Fiber) => {
        record(fiber);

        // an untouched subtree keeps the child pointer of the previous tree
        if (fiber.alternate && fiber.child === fiber.alternate.child) return;

        for (let child = fiber.child; child; child = child.sibling) walk(child);
    };

    const onRender: ProfilerOnRenderCallback = (_id, _phase, actualMs) => {
        report.commits++;
        report.actualMs += actualMs;

        if (root?.current) walk(root.current);
    };

    return {
        onRender,
        attach(container: Element) {
            const key = Object.keys(container).find((k) =>
                k.startsWith('__reactContainer$')
            );

            const host = key
                ? (container as unknown as Record<string, Fiber>)[key]
                : null;

            if (!host?.stateNode)
                throw new Error('React root not found in the container');

            root = host.stateNode;
        },
        async measure(run: () => Promise<void>): Promise<RenderReport> {
            reset();
            await run();

            return report;
        },
    };
}
