import { TextInput as BaseTextInput, type TextInputProps } from 'trellislet/react/TextInput';
import { inputRole } from '../core/icons';
import { roleIcon } from './role-icon';

export type { TextInputProps };

/** `leadingIcon` を省くと、`type`（search、email、password、tel、url）に合うアイコンが入る。`null` で消せる。 */
export function TextInput({ leadingIcon, ...rest }: TextInputProps) {
  const icon = leadingIcon === undefined ? roleIcon(inputRole(rest.type)) : leadingIcon;
  return <BaseTextInput {...rest} leadingIcon={icon} />;
}
