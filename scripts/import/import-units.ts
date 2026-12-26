import * as fs from 'fs';
import * as path from 'path';

import '@/lib/utils/rules/systems/registry';
import { prisma } from '@/lib/db';
import { importUnitsSchema } from '@/lib/schemas/content/units';
import { loadRules } from '@/lib/server/campaigns/rules/rules';
import { parseTable } from '@/lib/utils/content/import/table';
import { importUnitsIntoCampaign } from '@/lib/utils/units/import/import-units';
import { convertCSVRowToUnit } from '@/lib/utils/units/import/unit-parsing';
import { assertSeedTarget } from '@/scripts/shared/db-target/seed-target';
import { DEFAULT_CAMPAIGN_ID } from '@/scripts/shared/default-campaign';
import type { CSVUnitRow } from '@/types/import';

async function main() {
    const args = process.argv.slice(2);

    const [csvFilePath, campaignArg] = args.filter((a) => !a.startsWith('--'));

    if (!csvFilePath) {
        console.error(
            'Використання: pnpm import-units <шлях до CSV> [campaignId] [--allow-remote]. Юніти шаблону імпортує pnpm template import <пакет>.'
        );
        process.exit(1);
    }

    const host = assertSeedTarget(
        process.env.DATABASE_URL,
        args.includes('--allow-remote')
    );

    const campaignId = campaignArg || DEFAULT_CAMPAIGN_ID;

    console.log(`БД: ${host}`);
    console.log(`Використання файлу: ${csvFilePath}`);
    console.log(`Використання кампанії: ${campaignId}`);

    const campaign = await prisma.campaign.findUnique({
        where: { id: campaignId },
    });

    if (!campaign) {
        console.error(`Кампанія з ID ${campaignId} не знайдена`);
        process.exit(1);
    }

    console.log(`Імпорт юнітів для кампанії: ${campaign.name}`);

    const filePath = path.resolve(process.cwd(), csvFilePath);

    if (!fs.existsSync(filePath)) {
        console.error(`Файл ${filePath} не знайдено`);
        process.exit(1);
    }

    const fileContent = fs.readFileSync(filePath, 'utf-8');

    const table = parseTable(fileContent, filePath);

    const csvRows = table.rows as CSVUnitRow[];

    console.log(`Знайдено ${csvRows.length} рядків у CSV файлі`);

    const { units } = importUnitsSchema.parse({
        units: csvRows.map(convertCSVRowToUnit),
    });

    const report = await importUnitsIntoCampaign(
        prisma,
        campaignId,
        units,
        await loadRules(campaignId)
    );

    console.log(`✅ Імпортовано: ${report.imported}`);
    console.log(`   - Пропущено (така назва вже є): ${report.skipped}`);
    console.log(`   - Всього: ${report.total}`);

    if (report.unknownRaces.length > 0) {
        console.warn(
            `⚠️  Раси не знайдено (юніти без раси): ${report.unknownRaces.join(', ')}`
        );
    }
}

main()
    .catch((e) => {
        console.error('Помилка при імпорті:', e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
