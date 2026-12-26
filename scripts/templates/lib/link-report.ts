import type { LinkPlan } from './link-campaign';
import { LINK_METHODS } from './link-match';

export function formatPlan(plan: LinkPlan): string {
    const lines = [
        `campaign ${plan.campaignId} -> template ${plan.templateId} (v${plan.templateVersion}, locale ${plan.locale}${plan.setLocale ? ', will be set' : ''})`,
    ];

    for (const { table, match } of plan.kinds) {
        const by = Object.fromEntries(LINK_METHODS.map((m) => [m, 0]));

        for (const p of match.pairs) by[p.method] += 1;

        lines.push(
            `${table}: new ${match.pairs.length} (${LINK_METHODS.map((m) => `${m} ${by[m]}`).join(', ')}), already ${match.already}, ambiguous ${match.ambiguous.length}, unmatched local ${match.unmatchedLocal.length}, unmatched source ${match.unmatchedSource.length}`
        );

        for (const a of match.ambiguous.slice(0, 10))
            lines.push(
                `  ambiguous "${a.name}": local ${a.localIds.length}, source ${a.sourceIds.length}`
            );
    }

    lines.push(`requiresUnlinked: ${plan.requiresUnlinked.length}`);

    for (const r of plan.requiresUnlinked.slice(0, 20))
        lines.push(`  ${r.from} needs ${r.table}/${r.key}`);

    for (const e of plan.errors) lines.push(`ERROR: ${e}`);

    lines.push(`cycle break: ${plan.breakCycle ? 'yes' : 'no'}`);

    return lines.join('\n');
}

export function blockers(plan: LinkPlan, acceptRequires = false): string[] {
    return [
        ...plan.errors,
        ...(plan.requiresUnlinked.length && !acceptRequires
            ? [
                  `requiresUnlinked is not empty (${plan.requiresUnlinked.length})`,
              ]
            : []),
    ];
}
