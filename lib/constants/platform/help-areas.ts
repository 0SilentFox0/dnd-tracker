import type { HelpArea } from '@/lib/onboarding/types';

/** Not under /help: the auth proxy would redirect the image optimizer's cookie-less fetch. `art` means `public/help-art/<id>.webp` exists (checked by a test) */
export const HELP_AREA_LOOK: Record<
    HelpArea,
    { accent: string; art: boolean }
> = {
    start: { accent: '#ca8a04', art: true },
    campaign: { accent: '#c2410c', art: true },
    hero: { accent: '#0284c7', art: true },
    battle: { accent: '#b91c1c', art: true },
    maps: { accent: '#65a30d', art: true },
    world: { accent: '#15803d', art: true },
    libraries: { accent: '#92400e', art: true },
    scenario: { accent: '#7c3aed', art: true },
    media: { accent: '#db2777', art: true },
    rules: { accent: '#1d4ed8', art: true },
    ai: { accent: '#0d9488', art: false },
    account: { accent: '#475569', art: false },
};
