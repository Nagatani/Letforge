import { exportTokens, tokenFileName, type TokenFormat } from '@letforge/cli/tokens';
import { Button, useLetforge, useToast } from '@letforge/kit/react';
import { tokensCss } from 'virtual:letforge-catalog';

/** 今のテーマの色と寸法を、ほかの道具で読める JSON で保存する。 */
export function TokenDownload() {
  const { ui: theme, mode } = useLetforge();
  const { toast } = useToast();
  const save = (format: TokenFormat) => {
    const url = URL.createObjectURL(new Blob([`${JSON.stringify(exportTokens(tokensCss, { theme, mode, format }), null, 2)}\n`], { type: 'application/json' }));
    const link = Object.assign(document.createElement('a'), { href: url, download: tokenFileName(theme, mode) });
    link.click();
    setTimeout(() => URL.revokeObjectURL(url));
    toast({ title: `${link.download} を保存しました`, variant: 'success' });
  };
  return (
    <div className="row token-download">
      <p className="hint">今の色と寸法を、デザインの道具で使えます。</p>
      <Button variant="outline" size="sm" onClick={() => save('dtcg')}>
        標準形式の JSON を保存
      </Button>
      <Button variant="outline" size="sm" onClick={() => save('figma')}>
        Figma 用の JSON を保存
      </Button>
    </div>
  );
}
