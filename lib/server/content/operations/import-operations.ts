import { bodyOf, invalidate, kindOf, type OperationContext } from './context';

import { ReferenceKind } from '@/lib/cache/tags';
import { prisma } from '@/lib/db';
import { getTranslator } from '@/lib/i18n/translate/translator';
import { assertCampaignRefs } from '@/lib/server/campaigns/campaign-refs';
import { loadRules } from '@/lib/server/campaigns/rules/rules';
import { importContent } from '@/lib/server/content/import/import-content';
import { translateImportReport } from '@/lib/server/content/import/translate-report';
import {
    assertValuesWithinLimits,
    unitLimitValues,
} from '@/lib/server/content/system-limits';
import {
    assertEffectsInComposition,
    dropForeignConditions,
    foreignPartsOf,
} from '@/lib/server/content/traits-guard';
import { newUnitCharacteristics } from '@/lib/server/content/unit-characteristics';
import { abilitySpellIds } from '@/lib/utils/abilities/read';
import { localeOrRequest } from '@/lib/utils/api/response/translate-error';
import { importUnitsIntoCampaign } from '@/lib/utils/units/import/import-units';

export async function importOperation(ctx: OperationContext) {
    const { actor, input, body, locale } = ctx;

    const report = await importContent(
        actor,
        kindOf(input.kind),
        bodyOf('content.import', body)
    );

    if (locale === null) return report;

    return translateImportReport(
        await getTranslator(await localeOrRequest(locale)),
        report
    );
}

export async function importUnits(ctx: OperationContext) {
    const { actor, body } = ctx;

    const { units: incoming } = bodyOf('units.import', body);

    const rules = await loadRules(actor.campaignId);

    let droppedConditions = 0;

    const units = incoming.map((unit) => {
        const cleaned = dropForeignConditions(rules.system, unit.abilities);

        droppedConditions += cleaned.dropped;

        return cleaned.dropped
            ? { ...unit, abilities: cleaned.abilities }
            : unit;
    });

    assertEffectsInComposition(
        rules.system,
        units.flatMap((unit) => unit.abilities ?? [])
    );

    assertValuesWithinLimits(rules.system, units.flatMap(unitLimitValues));

    await assertCampaignRefs(actor.campaignId, {
        spell: [
            ...units.flatMap((unit) => unit.knownSpells),
            ...units.flatMap((unit) => abilitySpellIds(unit.abilities)),
        ],
    });

    const narrowed = units.map((unit) => ({
        ...unit,
        characteristics: newUnitCharacteristics(rules, unit.characteristics),
    }));

    const result = await importUnitsIntoCampaign(
        prisma,
        actor.campaignId,
        narrowed,
        rules
    );

    invalidate(actor, ReferenceKind.UNITS);

    const foreignParts = foreignPartsOf(rules.system, units);

    return {
        ...result,
        ...(droppedConditions ? { droppedConditions } : {}),
        ...(foreignParts.length ? { foreignParts } : {}),
    };
}
