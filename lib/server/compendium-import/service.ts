import { buildMediaQueue } from './media/queue';
import {
    classesModeOf,
    customConditionsToOffer,
    type PlannedImport,
    reportOf,
} from './service/report';
import { requireActor, signingKey, tokenData, tokenFor } from './service/token';
import {
    CompendiumReport,
    ImportInput,
    ImportRepository,
    validatedInput,
} from './service/types';
import { type AdaptedEntry, type CompendiumServer, issue } from './types';

import type { Locale } from '@/lib/i18n/config';
import { digest } from '@/lib/server/compendium-import/plan/identity';
import {
    buildImportPlan,
    type PlannedWrite,
} from '@/lib/server/compendium-import/plan/plan';
import { keepStoredKeys } from '@/lib/server/compendium-import/plan/stored-keys';
import { remapIds } from '@/lib/server/templates/import/remap-ids';
import type { Actor } from '@/lib/utils/api/access/actor';
import {
    byteLength,
    type Compendium,
    COMPENDIUM_LIMITS,
    CompendiumError,
    parseCompendium,
} from '@/lib/utils/compendium-import/parse';

interface ImportSource {
    root: Compendium;
    compendium: CompendiumServer;
    fingerprint: string;
}

async function readInput(
    actor: Actor,
    input: ImportInput,
    repository: ImportRepository
): Promise<ImportSource> {
    // Account for JSON escaping in the actual transport, not just source-file bytes.
    if (byteLength(JSON.stringify(input)) > COMPENDIUM_LIMITS.requestBytes)
        throw new CompendiumError('REQUEST_SIZE');

    const root = parseCompendium(input.json);

    const compendium = await repository.compendium(actor);

    return {
        root,
        compendium,
        fingerprint: digest({
            ...input,
            json: root,
            version: compendium.version,
        }),
    };
}

async function planFor(
    actor: Actor,
    input: ImportInput,
    { root, compendium }: ImportSource,
    repository: ImportRepository,
    locale?: Locale
): Promise<PlannedImport & { storedKeys: ReadonlyMap<string, string> }> {
    const started = Date.now();

    const adapted = compendium.adapt(root, { ...input, locale });

    const ctx = await repository.loadContext(actor, input, adapted.entries);

    if (ctx.campaignId !== actor.campaignId)
        throw new CompendiumError('FORBIDDEN');

    const kindActive = (entry: AdaptedEntry) =>
        !ctx.activeKinds ||
        entry.kind === 'scenarioPages' ||
        ctx.activeKinds.has(entry.kind);

    const kept = keepStoredKeys(adapted.entries, ctx.existing);

    const entries = [...kept.entries, ...(ctx.extraEntries ?? [])];

    const plan = buildImportPlan(
        { ...adapted, entries: entries.filter(kindActive) },
        {
            ...ctx,
            adapterVersion: compendium.version,
            complete: compendium.complete,
            overwriteKeys: input.overwriteKeys,
            excludedKeys: input.excludedKeys,
            allowMixedEdition: input.allowMixedEdition,
        }
    );

    for (const kind of new Set(
        entries.filter((e) => !kindActive(e)).map((e) => e.kind)
    ))
        plan.warnings.push(issue('KIND_INACTIVE', kind, 'warning'));

    if (Date.now() - started > 15_000)
        throw new CompendiumError('PLANNING_TIMEOUT');

    return {
        plan,
        storedKeys: kept.storedKeys,
        adapterVersion: compendium.version,
        sources: adapted.sources,
        embedded: adapted.embedded,
        hasCharacters: ctx.hasCharacters,
        classesMode: classesModeOf(plan, input, ctx),
        customRules: customConditionsToOffer(
            compendium.customConditions(root),
            input,
            ctx
        ),
    };
}

export async function previewImport(
    actor: Actor,
    input: ImportInput,
    secret: string,
    repository: ImportRepository,
    locale?: Locale
) {
    requireActor(actor);
    signingKey(secret);
    input = validatedInput(input);
    await repository.authorize(actor);

    const source = await readInput(actor, input, repository);

    const planned = await planFor(actor, input, source, repository, locale);

    return {
        token: tokenFor(actor, source.fingerprint, planned.plan.hash, secret),
        report: reportOf(source.root, planned),
        /** Key of the adapter -> key the row is stored under, where they differ */
        storedKeys: planned.storedKeys,
    };
}

export async function confirmImport(
    actor: Actor,
    input: ImportInput,
    token: string,
    idempotencyKey: string,
    secret: string,
    repository: ImportRepository,
    locale?: Locale
): Promise<CompendiumReport> {
    requireActor(actor);
    signingKey(secret);
    input = validatedInput(input);

    if (!/^[a-zA-Z0-9_-]{1,100}$/.test(idempotencyKey))
        throw new CompendiumError('IDEMPOTENCY_KEY');

    const source = await readInput(actor, input, repository);

    const { fingerprint } = source;

    const requestHash = digest({ fingerprint, token });

    return repository.transaction(actor, async (tx) => {
        await tx.authorize(actor);

        const prior = await tx.findRun(actor, idempotencyKey);

        if (prior) {
            if (prior.requestHash !== requestHash)
                throw new CompendiumError('IDEMPOTENCY_CONFLICT');

            return prior.report;
        }

        const signed = tokenData(actor, token, fingerprint, secret);

        const planned = await planFor(actor, input, source, tx, locale);

        const { plan, sources, adapterVersion } = planned;

        if (signed.planHash !== plan.hash)
            throw new CompendiumError('PREVIEW_STALE');

        if (plan.errors.length) throw new CompendiumError('PLAN_ERRORS');

        const idMap = new Map<string, string>();

        const applied: PlannedWrite[] = [];

        for (const row of plan.writes) {
            const next = {
                ...row,
                body: remapIds(row.body, idMap),
                localId: idMap.get(row.localId) ?? row.localId,
            };

            if (!row.nested && row.operation !== 'unchanged') {
                const actual = await tx.write(actor, next);

                idMap.set(row.localId, actual);
                next.localId = actual;
            }

            applied.push(next);
        }
        for (const row of applied.filter((r) => r.provenance !== false))
            await tx.saveEntry(actor, {
                ...row,
                adapterVersion,
                body: remapIds(row.body, idMap),
                baseline: remapIds(row.baseline, idMap),
                resolvedBindings: remapIds(row.resolvedBindings, idMap),
                localId: idMap.get(row.localId) ?? row.localId,
            });
        await tx.saveSources(actor, sources);

        if (input.rulesPatch) {
            if (!tx.applyRules) throw new CompendiumError('RULES_UNSUPPORTED');

            await tx.applyRules(actor, input.rulesPatch);
        }

        const report = remapIds(reportOf(source.root, planned), idMap);

        const queue = buildMediaQueue(
            applied.map((r) => ({
                ...r,
                localId: idMap.get(r.localId) ?? r.localId,
            }))
        );

        report.media = { ...queue, queued: queue.items.length };

        await tx.saveRun(actor, idempotencyKey, requestHash, report);

        return report;
    });
}

export {
    type CompendiumReport,
    type DependencyChoice,
    type ImportInput,
    ImportInputSchema,
    type ImportRepository,
    type RepositoryContext,
} from './service/types';
