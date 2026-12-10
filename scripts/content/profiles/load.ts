// Skips non-template campaigns created from the template (e.g. linked origin campaigns: DM profiles would be
// overwritten, they get lore via source-sync) unless `--force` is passed.
import { contentFiles, type Kind, parseKind, readBatch } from './content';

import { prisma } from '@/lib/db';
import type { ProfileText } from '@/lib/utils/templates/i18n/profile';

const force = process.argv.includes('--force');

async function targetsOf(template: string): Promise<{ en?: string; uk: string[] }> {
    const en = await prisma.campaign.findFirst({
        where: { kind: 'template', templateKey: template },
        select: { id: true },
    });

    if (!en) return { uk: [] };

    const uk = await prisma.campaign.findMany({
        where: { createdFromId: en.id, locale: 'uk' },
        select: { id: true, kind: true },
    });

    const skipped = uk.filter((c) => c.kind !== 'template' && !force);

    if (skipped.length)
        console.warn(
            `skipping non-template campaigns created from ${template} (use --force): ${skipped.map((c) => c.id).join(', ')}`
        );

    return {
        en: en.id,
        uk: uk.filter((c) => !skipped.includes(c)).map((c) => c.id),
    };
}

/** Public id of the entity in `campaignId` that mirrors the EN source row `sourceId`. */
const findEntity = (kind: Kind, campaignId: string, where: { name: string } | { sourceId: string }) =>
    kind === 'units'
        ? prisma.unit.findFirst({ where: { campaignId, ...where }, select: { id: true } })
        : prisma.spell.findFirst({ where: { campaignId, ...where }, select: { id: true } });

async function upsert(kind: Kind, campaignId: string, entityId: string, p: ProfileText) {
    const values = { lore: p.lore as object, facts: p.facts as object, gallery: [] };

    if (kind === 'units')
        await prisma.unitProfile.upsert({
            where: { campaignId_unitId: { campaignId, unitId: entityId } },
            create: { campaignId, unitId: entityId, version: 1, ...values },
            update: values,
        });
    else
        await prisma.spellProfile.upsert({
            where: { campaignId_spellId: { campaignId, spellId: entityId } },
            create: { campaignId, spellId: entityId, version: 1, ...values },
            update: values,
        });
}

async function main(kind: Kind, template: string) {
    if (!process.env.DATABASE_URL?.includes('localhost')) {
        throw new Error('Refusing to run against a non-local database');
    }

    const files = contentFiles(kind, template);

    if (files.length === 0) {
        console.info(`no ${kind} content for ${template}; nothing to load`);

        return;
    }

    const { en: enCampaign, uk: ukCampaigns } = await targetsOf(template);

    if (!enCampaign) {
        console.info(
            `no local template campaign with templateKey "${template}"; nothing loaded (content files stay the source of truth)`
        );

        return;
    }

    if (ukCampaigns.length === 0)
        console.info(`no local uk campaign created from ${template}; loading EN only`);

    let done = 0;

    const missing: string[] = [];

    for (const file of files) {
        for (const [name, data] of Object.entries(readBatch(file))) {
            const en = await findEntity(kind, enCampaign, { name });

            if (!en) {
                missing.push(`${file}: ${name}`);
                continue;
            }

            await upsert(kind, enCampaign, en.id, data.en);

            for (const campaignId of ukCampaigns) {
                const uk = await findEntity(kind, campaignId, { sourceId: en.id });

                if (uk) await upsert(kind, campaignId, uk.id, data.uk);
                else missing.push(`${file}: ${name} (uk ${campaignId})`);
            }

            done += 1;
        }
    }

    console.log(`loaded ${done} ${kind} (${template})`, missing.length ? { missing } : '');
}

const [, , kindArg, templateArg] = process.argv.filter((a) => a !== '--force');

if (!templateArg) throw new Error('Usage: load.ts <units|spells> <template> [--force]');

main(parseKind(kindArg), templateArg).finally(() => prisma.$disconnect());
