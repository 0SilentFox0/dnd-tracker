import type { systemUiOf } from '@/components/systems';
import type { useProfileEditor } from '@/lib/hooks/characters';

export type EditorState = ReturnType<typeof useProfileEditor>;

export type SystemUi = ReturnType<typeof systemUiOf>;
