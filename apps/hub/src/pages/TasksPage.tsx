import {
  Badge,
  Button,
  Checkbox,
  Icon,
  IconButton,
  ProgressBar,
  Select,
  Tabs,
  TextInput,
  useSound,
  useToast,
} from '@letforge/kit/react';
import { EmptyStateIllustration, NoResultsIllustration, UploadCompleteIllustration } from 'glyphlet/react';
import { PlusIcon, TrashIcon } from 'glyphlet/react/switchable';
import { useRef, useState, type SubmitEvent } from 'react';
import {
  isTasks,
  PRIORITY_LABEL,
  remove,
  restore,
  SAMPLE,
  select,
  toggle,
  type Filter,
  type Priority,
  type Task,
} from '../lib/tasks';
import { useStored } from '../lib/useStored';

const BADGE = { high: 'danger', normal: 'info', low: 'neutral' } as const;

export function TasksPage() {
  const [tasks, setTasks] = useStored('letforge-tasks', SAMPLE, isTasks);
  const [title, setTitle] = useState('');
  const [error, setError] = useState('');
  const [priority, setPriority] = useState<Priority>('normal');
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const { play } = useSound();
  const { toast } = useToast();

  const done = tasks.filter((task) => task.done).length;
  const visible = select(tasks, filter, query);

  const add = (event: SubmitEvent) => {
    event.preventDefault();
    const text = title.trim();
    if (!text) {
      setError('タスクの内容を入力してください');
      play('error');
      inputRef.current?.focus();
      return;
    }
    setTasks((prev) => [{ id: crypto.randomUUID(), title: text, priority, done: false }, ...prev]);
    setTitle('');
    setFilter('all');
    setQuery('');
    play('drop');
    inputRef.current?.focus();
  };

  const complete = (task: Task, checked: boolean) => {
    const next = toggle(tasks, task.id, checked);
    setTasks(next);
    if (checked && next.every((other) => other.done)) {
      play('complete');
      toast({ title: 'すべて完了しました', variant: 'success', sound: false });
    }
  };

  const discard = (task: Task) => {
    const index = tasks.indexOf(task);
    setTasks(remove(tasks, task.id));
    toast({
      id: `removed-${task.id}`,
      title: `「${task.title}」を削除しました`,
      icon: <Icon of={TrashIcon} size="1em" />,
      sound: false,
      action: {
        label: '元に戻す',
        onClick: () => {
          setTasks((prev) => restore(prev, task, index));
          play('undo');
        },
      },
    });
  };

  return (
    <div className="narrow">
      <h1 className="title">タスク</h1>
      <ProgressBar label="進み具合" value={done} max={Math.max(1, tasks.length)} showValue formatValue={() => `${done} / ${tasks.length} 件`} />

      <form className="task-form" onSubmit={add}>
        <TextInput
          ref={inputRef}
          aria-label="新しいタスク"
          placeholder="新しいタスク"
          value={title}
          error={error}
          onValueChange={(value) => {
            setTitle(value);
            setError('');
          }}
        />
        <Select
          aria-label="優先度"
          value={priority}
          options={Object.entries(PRIORITY_LABEL).map(([value, label]) => ({ value, label: `優先度：${label}` }))}
          onValueChange={(value) => setPriority(value as Priority)}
        />
        <Button type="submit" leadingIcon={<Icon of={PlusIcon} />}>
          追加
        </Button>
      </form>

      <div className="task-tools">
        <Tabs
          label="表示するタスク"
          variant="pill"
          size="sm"
          showPanel={false}
          value={filter}
          onValueChange={(value) => setFilter(value as Filter)}
          items={[
            { value: 'all', label: `すべて ${tasks.length}` },
            { value: 'open', label: `未完了 ${tasks.length - done}` },
            { value: 'done', label: `完了 ${done}` },
          ]}
        />
        <TextInput type="search" size="sm" aria-label="タスクを検索" placeholder="検索" clearable value={query} onValueChange={setQuery} />
      </div>

      {visible.length > 0 ? (
        <ul className="tasks">
          {visible.map((task) => (
            <li key={task.id} data-done={task.done || undefined}>
              <Checkbox label={task.title} checked={task.done} onCheckedChange={(checked) => complete(task, checked)} />
              <Badge variant={BADGE[task.priority]} size="sm" aria-label={`優先度：${PRIORITY_LABEL[task.priority]}`}>
                {PRIORITY_LABEL[task.priority]}
              </Badge>
              <IconButton
                size="sm"
                label={`「${task.title}」を削除`}
                icon={<Icon of={TrashIcon} />}
                sound="trash"
                onClick={() => discard(task)}
              />
            </li>
          ))}
        </ul>
      ) : (
        <Empty tasks={tasks} query={query} filter={filter} />
      )}
    </div>
  );
}

function Empty({ tasks, query, filter }: { tasks: Task[]; query: string; filter: Filter }) {
  const [Illustration, text] = query.trim()
    ? [NoResultsIllustration, `「${query.trim()}」に一致するタスクはありません`]
    : tasks.length > 0 && filter === 'open'
      ? [UploadCompleteIllustration, '未完了のタスクはありません']
      : [EmptyStateIllustration, tasks.length > 0 ? '完了したタスクはまだありません' : '最初のタスクを追加してください'];
  return (
    <div className="empty">
      <Illustration width={200} height={150} />
      <p>{text}</p>
    </div>
  );
}
