/** 部品の説明を Markdown にする。`letforge show`、公開ページの llms.txt、MCP が使う。 */
import type { ComponentName } from '../../kit/src/core/components.ts';
import { iconCatalog } from '../../glyphlet/src/assets/catalog.ts';
import { renderGuide } from '../../trellislet/src/guidelines/index.ts';
import { LATEST } from './command.ts';
import { COMPONENT_NAMES, pascal } from './names.ts';
import type { Sources } from './plan.ts';
import { componentSpec, type ComponentSpec, type PropSpec } from './spec.ts';

export type View = 'react' | 'wc' | 'both';

const cell = (text: string) => text.replace(/\n/g, ' ').replace(/\|/g, '\\|');
const code = (text: string) => `\`${cell(text)}\``;

function table(props: ReadonlyArray<PropSpec & { attribute?: string }>): string[] {
  return [
    '| 名前 | 型 | 既定 | 説明 |',
    '| --- | --- | --- | --- |',
    ...props.map(({ name, attribute, type, required, default: value, description = '' }) => `| ${code(attribute ?? name)}${required ? '（必須）' : ''} | ${code(type)} | ${value ? code(value) : ''} | ${cell(description)} |`),
  ];
}

/** 見本に出てくるアイコンの入れ方。 */
function iconNote(example: string): string[] {
  const names = iconCatalog.filter(({ name }) => new RegExp(`<${pascal(name)}Icon\\b`).test(example)).map(({ name }) => name);
  return names.length > 0 ? ['', `見本のアイコンは \`--icons ${names.join(',')}\` で入り、部品と同じ場所から読み込む。`] : [];
}

export function renderSpec(spec: ComponentSpec, view: View = 'both'): string {
  const { react, elements } = spec;
  return [
    `# ${pascal(spec.name)}（${spec.label}）`,
    '',
    `${spec.summary}${spec.status === '安定' ? '' : `（${spec.status}）`}`,
    '',
    ...(spec.use ? [`- 使う場面：${spec.use}`] : []),
    ...(spec.avoid ? [`- 使わない場面 → 代わり：${spec.avoid}`] : []),
    `- 入れ方：\`npx ${LATEST} add ${spec.name}\``,
    ...(spec.sounds.length > 0 ? [`- 鳴る音（\`--with-sound\`）：${spec.sounds.join('、')}`] : []),
    ...(spec.icons.length > 0 ? [`- 入るアイコン（\`--with-icons\`）：${spec.icons.join('、')}`] : []),
    '',
    ...(view === 'wc'
      ? []
      : [
          '## React',
          '',
          '```tsx',
          react.example,
          '```',
          ...iconNote(react.example),
          '',
          `### ${react.name} の props`,
          '',
          ...table(react.props),
          ...(react.inherits ? ['', `ほかに、${react.inherits}を受け取る。`] : []),
          ...(react.types ? ['', '```ts', react.types, '```'] : []),
          '',
        ]),
    ...(view === 'react'
      ? []
      : [
          '## Web Components',
          '',
          '```html',
          spec.elementExample ?? '',
          '```',
          '',
          ...elements.flatMap(({ tag, description, props, events }) => [
            `### \`<${tag}>\``,
            '',
            ...table(props),
            '',
            ...(events.length > 0 ? [`イベント：${events.map(({ name, detail }) => `\`${name}\`${detail ? `（\`detail\` は \`${detail}\`）` : ''}`).join('、')}`, ''] : []),
            // 見本はすでに載せたので、補足だけを足す
            ...(description ? [description.replace(/```html[\s\S]*?```\n*/g, '').trim(), ''] : []),
          ]),
        ]),
    ...(spec.keys ? ['## キーボード操作', '', ...spec.keys.map(([key, action]) => `- ${key}：${action}`), ''] : []),
  ]
    .join('\n')
    .replace(/\n{3,}/g, '\n\n');
}

export const PAGES = 'https://nagatani.github.io/Letforge';

/** 公開ページに置く、AI 向けの文書。パス → 内容。 */
export function llmsFiles(sources: Sources): Map<string, string> {
  const specs = COMPONENT_NAMES.map((name) => componentSpec(sources, name));
  const link = (spec: ComponentSpec) => `- [${pascal(spec.name)}](${PAGES}/llms/${spec.name}.md)：${spec.use ?? spec.summary}`;
  const guide = renderGuide({ installed: COMPONENT_NAMES.map(pascal), elements: false, dir: 'src/letforge', theme: 'minimal', checkCommand: `npx ${LATEST} check`, addCommand: `npx ${LATEST} add` });
  return new Map([
    [
      'llms.txt',
      [
        '# Letforge',
        '',
        '> UI の部品・アイコン・効果音がそろったデザインシステム。CLI で、必要な部品のソースを自分のプロジェクトにコピーして使う。React（CSS Modules / @layer）と Web Components の 3 つの形式がある。',
        '',
        '画面を作る前に「規則と使い分け」を読み、使う部品のページだけを開く。書いたあとは `check` を実行し、「必須」の指摘をなくす。',
        '',
        '```sh',
        `npx ${LATEST} init`,
        `npx ${LATEST} add button text-input`,
        `npx ${LATEST} show button`,
        `npx ${LATEST} check`,
        '```',
        '',
        '## はじめに',
        '',
        `- [規則と使い分け](${PAGES}/llms/guide.md)：必ず守る規則、画面の言葉、トークン、部品の選び方`,
        '- [CLI の使い方](https://raw.githubusercontent.com/Nagatani/Letforge/main/packages/cli/README.md)：コマンドと設定',
        '',
        '## 部品',
        '',
        ...specs.map(link),
        '',
      ].join('\n'),
    ],
    ['llms/guide.md', guide],
    ...specs.map((spec) => [`llms/${spec.name}.md`, renderSpec(spec)] as const),
  ]);
}

export const specsOf = (sources: Sources, names: readonly ComponentName[]) => names.map((name) => componentSpec(sources, name));
