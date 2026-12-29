import {
  Alert,
  Button,
  Card,
  Icon,
  Modal,
  RadioGroup,
  Switch,
  Tabs,
  Textarea,
  TextInput,
  useSound,
  useToast,
} from '@letforge/kit/react';
import { BellIcon, SaveIcon, SlidersIcon, TrashIcon, UserIcon } from 'glyphlet/react/switchable';
import { useState, type SubmitEvent } from 'react';
import { useStored } from '../lib/useStored';
import { PresetCards } from '../parts/PresetCards';
import { ThemeControls } from '../parts/ThemeControls';

interface Profile {
  name: string;
  email: string;
  bio: string;
  notifyMention: boolean;
  notifyDigest: boolean;
  frequency: string;
}

const INITIAL: Profile = {
  name: '山田 花子',
  email: 'hanako@example.com',
  bio: '',
  notifyMention: true,
  notifyDigest: false,
  frequency: 'instant',
};

const isProfile = (value: unknown): value is Profile =>
  typeof value === 'object' &&
  value !== null &&
  Object.entries(INITIAL).every(([key, initial]) => typeof (value as Record<string, unknown>)[key] === typeof initial);

type Errors = Partial<Record<'name' | 'email', string>>;

function validate({ name, email }: Profile): Errors {
  return {
    ...(!name.trim() && { name: '表示名を入力してください' }),
    ...(!/^\S+@\S+\.\S+$/.test(email) && { email: 'name@example.com の形で入力してください' }),
  };
}

export function SettingsPage() {
  const [saved, setSaved] = useStored('letforge-profile', INITIAL, isProfile);
  const [draft, setDraft] = useState(saved);
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);
  const [tab, setTab] = useState('profile');
  const [confirming, setConfirming] = useState(false);
  const { toast } = useToast();
  const { play } = useSound();

  const dirty = JSON.stringify(draft) !== JSON.stringify(saved);
  const patch = (values: Partial<Profile>) => {
    setDraft((prev) => ({ ...prev, ...values }));
    setErrors({});
  };

  const save = (event: SubmitEvent) => {
    event.preventDefault();
    const found = validate(draft);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      setTab('profile');
      play('error');
      return;
    }
    setSaving(true);
    toast({ id: 'save', title: '保存しています', loading: true });
    // 実際の通信に見立てた待ち時間
    setTimeout(() => {
      setSaved(draft);
      setSaving(false);
      toast({ id: 'save', title: '設定を保存しました', variant: 'success' });
    }, 700);
  };

  const reset = () => {
    setConfirming(false);
    setSaved(INITIAL);
    setDraft(INITIAL);
    setErrors({});
    toast({ title: '設定を初期値に戻しました', icon: <Icon of={TrashIcon} size="1em" />, sound: 'trash' });
  };

  return (
    <div className="narrow">
      <h1 className="title">設定</h1>
      <form className="stack-lg" onSubmit={save} noValidate>
        <Tabs
          label="設定の分類"
          value={tab}
          onValueChange={setTab}
          items={[
            {
              value: 'profile',
              label: 'プロフィール',
              icon: <Icon of={UserIcon} />,
              content: (
                <div className="stack">
                  <TextInput label="表示名" value={draft.name} error={errors.name} onValueChange={(name) => patch({ name })} required />
                  <TextInput
                    label="メールアドレス"
                    type="email"
                    value={draft.email}
                    error={errors.email}
                    onValueChange={(email) => patch({ email })}
                    required
                  />
                  <Textarea label="自己紹介" value={draft.bio} maxLength={160} showCount onValueChange={(bio) => patch({ bio })} />
                </div>
              ),
            },
            {
              value: 'notifications',
              label: '通知',
              icon: <Icon of={BellIcon} />,
              content: (
                <div className="stack">
                  <Switch
                    variant="card"
                    label="メンション"
                    description="自分の名前が呼ばれたときに知らせます"
                    checked={draft.notifyMention}
                    onCheckedChange={(notifyMention) => patch({ notifyMention })}
                  />
                  <Switch
                    variant="card"
                    label="週のまとめ"
                    description="月曜の朝に 1 通だけ送ります"
                    checked={draft.notifyDigest}
                    onCheckedChange={(notifyDigest) => patch({ notifyDigest })}
                  />
                  <RadioGroup
                    label="知らせる頻度"
                    value={draft.frequency}
                    onValueChange={(frequency) => patch({ frequency })}
                    options={[
                      { value: 'instant', label: 'すぐに' },
                      { value: 'hourly', label: '1 時間ごとにまとめて' },
                      { value: 'daily', label: '1 日 1 回' },
                    ]}
                  />
                </div>
              ),
            },
            {
              value: 'appearance',
              label: '表示と音',
              icon: <Icon of={SlidersIcon} />,
              content: (
                <div className="stack-lg">
                  <PresetCards />
                  <ThemeControls />
                  <p className="hint">表示と音の変更は、すぐに反映されて保存されます。</p>
                </div>
              ),
            },
          ]}
        />
        {dirty && !saving && <Alert variant="warning">保存していない変更があります。</Alert>}
        <div className="row">
          <Button type="submit" loading={saving} disabled={!dirty && !saving} leadingIcon={<Icon of={SaveIcon} />}>
            保存する
          </Button>
          <Button variant="ghost" sound="undo" disabled={!dirty || saving} onClick={() => patch(saved)}>
            変更を取り消す
          </Button>
        </div>
      </form>

      <Card headingLevel={2}
        className="danger-zone"
        title="設定を初期値に戻す"
        description="プロフィールと通知の設定が消えます。元に戻せません。"
        action={
          <Button variant="danger" disabled={saving} leadingIcon={<Icon of={TrashIcon} />} onClick={() => setConfirming(true)}>
            初期値に戻す
          </Button>
        }
      />
      <Modal
        open={confirming}
        onClose={() => setConfirming(false)}
        variant="alert"
        size="sm"
        title="設定を初期値に戻しますか？"
        description="プロフィールと通知の設定が消えます。元に戻せません。"
        footer={
          <>
            <Button variant="outline" onClick={() => setConfirming(false)}>
              キャンセル
            </Button>
            <Button variant="danger" onClick={reset}>
              初期値に戻す
            </Button>
          </>
        }
      />
    </div>
  );
}
