import type { TOKEN_COLORS } from '@/lib/constants/characters';

export type TokenColor = (typeof TOKEN_COLORS)[number];

export interface CharacterToken {
    id: string;
    color: TokenColor;
    label: string;
    createdAt: string;
}
