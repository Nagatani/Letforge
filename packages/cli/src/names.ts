import { COMPONENTS, type ComponentName } from '../../kit/src/core/components.ts';

export const FORMATS = ['react-modules', 'react-layer', 'wc'] as const;
export type Format = (typeof FORMATS)[number];

export const FORMAT_LABEL: Record<Format, string> = {
  'react-modules': 'React + CSS Modules',
  'react-layer': 'React + @layer CSS',
  wc: 'Web Components',
};

export const COMPONENT_NAMES = Object.keys(COMPONENTS) as ComponentName[];

/** Web Components 版で名前が違うもの。 */
const ELEMENT_NAMES: Partial<Record<ComponentName, string>> = {
  'text-input': 'input',
  'progress-bar': 'progress',
  'icon-button': 'button',
};
const ALIASES: Record<string, ComponentName> = { input: 'text-input', progress: 'progress-bar' };

export const elementName = (name: ComponentName): string => `tl-${ELEMENT_NAMES[name] ?? name}`;

export const pascal = (name: string): string =>
  name.replace(/(?:^|-)(\w)/g, (_, char: string) => char.toUpperCase());

const kebab = (text: string) => text.replace(/([a-z\d])([A-Z])/g, '$1-$2').toLowerCase();

/** `Button`、`text-input`、`tl-input` などの書き方を、ひとつの名前に揃える。 */
export function componentName(input: string): ComponentName | undefined {
  const name = kebab(input).replace(/^tl-/, '');
  if (Object.hasOwn(COMPONENTS, name)) return name as ComponentName;
  return Object.hasOwn(ALIASES, name) ? ALIASES[name] : undefined;
}
