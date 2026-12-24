export type Priority = 'high' | 'normal' | 'low';

export interface Task {
  id: string;
  title: string;
  priority: Priority;
  done: boolean;
}

export type Filter = 'all' | 'open' | 'done';

export const PRIORITY_LABEL: Record<Priority, string> = { high: '高', normal: '中', low: '低' };
const PRIORITIES = Object.keys(PRIORITY_LABEL);

export const SAMPLE: Task[] = [
  { id: 's1', title: '操作音の音量を確かめる', priority: 'high', done: false },
  { id: 's2', title: 'Brutal テーマで画面を見直す', priority: 'normal', done: false },
  { id: 's3', title: '削除してから「元に戻す」を押してみる', priority: 'low', done: false },
  { id: 's4', title: 'Letforge を開く', priority: 'normal', done: true },
];

export const isTasks = (value: unknown): value is Task[] =>
  Array.isArray(value) &&
  value.every(
    (task) =>
      typeof task === 'object' &&
      task !== null &&
      typeof task.id === 'string' &&
      typeof task.title === 'string' &&
      typeof task.done === 'boolean' &&
      PRIORITIES.includes(task.priority),
  );

export const toggle = (tasks: readonly Task[], id: string, done: boolean): Task[] =>
  tasks.map((task) => (task.id === id ? { ...task, done } : task));

export const remove = (tasks: readonly Task[], id: string): Task[] => tasks.filter((task) => task.id !== id);

/** 元の位置へ戻す。その間に件数が変わっていても、はみ出さない。 */
export const restore = (tasks: readonly Task[], task: Task, index: number): Task[] =>
  tasks.some(({ id }) => id === task.id) ? [...tasks] : tasks.toSpliced(index, 0, task);

export function select(tasks: readonly Task[], filter: Filter, query: string): Task[] {
  const word = query.trim().toLowerCase();
  return tasks.filter(
    (task) => (filter === 'all' || task.done === (filter === 'done')) && task.title.toLowerCase().includes(word),
  );
}
