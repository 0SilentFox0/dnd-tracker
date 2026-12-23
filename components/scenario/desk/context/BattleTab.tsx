import type { SceneTabProps } from './types';

export function BattleTab({ page }: SceneTabProps) {
    return <div className="sd-pane" data-pane="battle" data-scene={page.id} />;
}
