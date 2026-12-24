import { BiographyEditor } from '../story/BiographyEditor';
import { GoalList } from '../story/GoalList';
import type { EditorState } from './types';

export function StoryEditTab({ state }: { state: EditorState }) {
    const { basicInfo } = state.editor.form;

    return (
        <div className="space-y-6">
            <GoalList editor={state.goals} />
            <BiographyEditor
                value={basicInfo.data.background ?? ''}
                onChange={(v) => basicInfo.set('background', v)}
            />
        </div>
    );
}
