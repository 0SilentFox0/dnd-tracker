export type DiceFaceKey = '4' | '6' | '8' | '10' | '12' | '20';

export type DiceMaterial = 'plastic' | 'metal' | 'glass' | 'stone';

export type DicePresetId =
    | 'classic'
    | 'dragon-gold'
    | 'ice-crystal'
    | 'obsidian'
    | 'bone';

export interface DiceStyle {
    preset: DicePresetId | null;
    faces: Record<DiceFaceKey, string>;
    ink: string;
    material: DiceMaterial;
    imageUrl: string | null;
    imageOpacity: number;
}

export interface CampaignDiceStyles {
    dmUserId: string;
    styles: Record<string, DiceStyle>;
}
