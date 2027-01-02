/**
 * shadcn の CLI で入れられる形（registry）の、部品の一覧。公開ページの `r/` に置く。
 * 中身は `letforge add --use-client` が置くファイルと同じ。だから、あとから `letforge add` に移れる。
 */
import type { ComponentName } from '../../kit/src/core/components.ts';
import { componentSpec } from './spec.ts';
import { COMPONENT_NAMES, pascal } from './names.ts';
import { plan, type Sources } from './plan.ts';
import { DEFAULT_DIR } from './project.ts';
import { LATEST } from './command.ts';
import { PAGES } from './render.ts';

const docs = (name: ComponentName) => `入口のファイル（main.tsx や app/layout.tsx）で、トークンを 1 度だけ読み込んでください。

  import './letforge/theme/tokens.css';

部品は、置いたファイルから読み込みます。

  import { ${name === 'toast' ? 'ToastProvider, useToast' : pascal(name)} } from './letforge/components/${pascal(name)}';

効果音・アイコンの連動と、変更を残した更新は、letforge の CLI で使えます。

  npx ${LATEST} add ${name}`;

export function shadcnFiles(sources: Sources): Map<string, string> {
  const items = COMPONENT_NAMES.map((name) => {
    const { label, summary } = componentSpec(sources, name);
    return { name, type: 'registry:item', title: `${pascal(name)}（${label}）`, description: summary };
  });
  const json = (value: object) => `${JSON.stringify(value, null, 2)}\n`;
  return new Map([
    ['r/registry.json', json({ $schema: 'https://ui.shadcn.com/schema/registry.json', name: 'letforge', homepage: `${PAGES}/`, items })],
    ...items.map((item) => {
      const files = plan(sources, {
        format: 'react-modules', preset: 'minimal', singlePreset: false, useClient: true, components: { [item.name]: { wired: false } },
        sound: false, icons: [], animations: [], motion: false, inspector: false, iconSets: false,
      });
      // 入れた部品の一覧なので、1 つずつ入れるこの方法では作れない
      files.delete('index.ts');
      return [
        `r/${item.name}.json`,
        json({
          $schema: 'https://ui.shadcn.com/schema/registry-item.json',
          ...item,
          docs: docs(item.name),
          // target を省くと、shadcn の決まった場所に置かれて、部品どうしの参照が切れる
          files: [...files].map(([name, content]) => ({ path: `${DEFAULT_DIR}/${name}`, type: 'registry:file', target: `${DEFAULT_DIR}/${name}`, content })),
        }),
      ] as const;
    }),
  ]);
}
