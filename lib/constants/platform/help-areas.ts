import type { HelpArea } from '@/lib/onboarding/types';

/** Not under /help: the auth proxy would redirect the image optimizer's cookie-less fetch. Each area has `public/help-art/<id>.webp` (checked by a test) */
export const HELP_AREA_LOOK: Record<
    HelpArea,
    { accent: string }
> = {
    start: { accent: '#ca8a04' },
    campaign: { accent: '#c2410c' },
    hero: { accent: '#0284c7' },
    battle: { accent: '#b91c1c' },
    maps: { accent: '#65a30d' },
    world: { accent: '#15803d' },
    libraries: { accent: '#92400e' },
    scenario: { accent: '#7c3aed' },
    media: { accent: '#db2777' },
    rules: { accent: '#1d4ed8' },
    ai: { accent: '#0d9488' },
    account: { accent: '#475569' },
};
