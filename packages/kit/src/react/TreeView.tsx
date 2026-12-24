import { useRef } from 'react';
import { TreeView as BaseTreeView, type TreeViewProps as BaseTreeViewProps } from 'trellislet/react/TreeView';
import type { SoundSetting } from '../core/events';
import { useSound } from './context';

export type { TreeNode } from 'trellislet/react/TreeView';

export interface TreeViewProps extends BaseTreeViewProps {
  /** 選んだときと開閉したときの音。`false` で無音。 */
  sound?: SoundSetting;
}

export function TreeView({ sound, onValueChange, expanded, defaultExpanded, onExpandedChange, ...rest }: TreeViewProps) {
  const { emit } = useSound();
  const inner = useRef(defaultExpanded ?? []);
  return (
    <BaseTreeView
      {...rest}
      onValueChange={(id) => {
        emit('choice.change', sound);
        onValueChange?.(id);
      }}
      expanded={expanded}
      defaultExpanded={defaultExpanded}
      onExpandedChange={(next) => {
        const before = expanded ?? inner.current;
        inner.current = next;
        emit(next.length < before.length ? 'disclosure.close' : 'disclosure.open', sound);
        onExpandedChange?.(next);
      }}
    />
  );
}
