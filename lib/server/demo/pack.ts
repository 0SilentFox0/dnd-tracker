import battles from '@/data/templates/demo-5e/battles.json';
import campaign from '@/data/templates/demo-5e/campaign.json';
import heroes from '@/data/templates/demo-5e/heroes.json';
import lore from '@/data/templates/demo-5e/lore.json';
import manifest from '@/data/templates/demo-5e/manifest.json';
import quests from '@/data/templates/demo-5e/quests.json';
import rules from '@/data/templates/demo-5e/rules.json';
import scenario from '@/data/templates/demo-5e/scenario.json';
import tracks from '@/data/templates/demo-5e/tracks.json';
import world from '@/data/templates/demo-5e/world.json';
import { type DemoPack, DemoPackSchema } from '@/lib/schemas/content/demo-pack';
import { RulesetSchema } from '@/lib/utils/rules/schema';

export const DEMO_RULES = RulesetSchema.parse(rules);

/** Rows of the official template that the copy is made of */
export const [DEMO_SOURCE] = manifest.include;

let parsed: DemoPack | undefined;

/** The pack as written: ids are tokens, see `resolveTokens` */
export const demoPack = (): DemoPack =>
    (parsed ??= DemoPackSchema.parse({
        campaign,
        heroes,
        scenario,
        world,
        battles,
        quests,
        tracks,
        lore,
    }));
