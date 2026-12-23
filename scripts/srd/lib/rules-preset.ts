import * as fs from 'fs';
import * as path from 'path';

import '@/lib/utils/rules/systems/registry';

import { type Ruleset, RulesetSchema } from '@/lib/utils/rules/schema';
import { ruleSystemOf } from '@/lib/utils/rules/systems';

export const SRD_RULES: Ruleset = RulesetSchema.parse(
    JSON.parse(
        fs.readFileSync(
            path.join(process.cwd(), 'data/templates/srd-5.2/rules.json'),
            'utf8'
        )
    )
);

export const ratingBonus = (rating: string | number): number =>
    ruleSystemOf(SRD_RULES).progression.unitRating!.bonus(Number(rating));
