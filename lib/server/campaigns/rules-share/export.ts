import 'server-only';
import { getRequestLocale } from '@/lib/i18n/locale/request-locale';
import { formatText } from '@/lib/i18n/translate/text-ref';
import { getTranslator } from '@/lib/i18n/translate/translator';
import { assertNotDemoCopy } from '@/lib/server/campaigns/demo-guard';
import { loadRules } from '@/lib/server/campaigns/rules/rules';
import { namesOfIds } from '@/lib/server/campaigns/rules-share/names';
import type { Actor } from '@/lib/utils/api/access/actor';
import { buildPack, type PackPick } from '@/lib/utils/rules/share/export';
import { contentIdsOf, contentRefsOf } from '@/lib/utils/rules/share/refs';
import type { PackExport } from '@/lib/utils/rules/share/wire';

/** `pick` of `null` takes every mechanic and scale */
export async function exportRulesPack(
    actor: Actor,
    pick: PackPick | null
): Promise<PackExport> {
    await assertNotDemoCopy(actor.campaignId);

    const rules = await loadRules(actor.campaignId);

    const { customMechanics, scales, conditions } = rules;

    const content = [customMechanics.list, scales.list, conditions.custom];

    const { units, spells } = contentRefsOf(content);

    const [names, t] = await Promise.all([
        namesOfIds(actor.campaignId, [
            ...new Set([...contentIdsOf(content), ...units, ...spells]),
        ]),
        getRequestLocale().then(getTranslator),
    ]);

    return buildPack(
        rules,
        pick ?? {
            mechanics: customMechanics.list.map((m) => m.id),
            scales: scales.list.map((s) => s.id),
        },
        names,
        (line) => formatText(t, line)
    );
}
