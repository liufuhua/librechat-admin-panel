import { useRef, useState } from 'react';
import type { DataQuerySshCredentialInput } from '@/types';
import { useLocalize } from '@/hooks';

const fieldClass = 'flex min-w-0 flex-col gap-1.5 text-sm font-medium';
const inputClass = 'min-h-11 min-w-0 rounded-md border border-(--cui-color-stroke-default) bg-(--cui-color-background-default) px-3 py-2 text-sm font-normal';

export function SshCredentialFields({ credential, onChange, disabled }: {
  credential: DataQuerySshCredentialInput;
  onChange: (value: DataQuerySshCredentialInput) => void;
  disabled?: boolean;
}) {
  const localize = useLocalize();
  const [error, setError] = useState('');
  const fileInput = useRef<HTMLInputElement>(null);
  const latest = useRef(credential);
  latest.current = credential;
  const update = (key: keyof DataQuerySshCredentialInput, value: string | number) =>
    onChange({ ...credential, [key]: value,
      ...((key === 'host' || key === 'port') && value !== credential[key] ? { hostKeySha256: '' } : {}),
    });

  return <fieldset disabled={disabled} className="grid min-w-0 grid-cols-1 gap-4 rounded-lg border border-(--cui-color-stroke-default) p-4 md:col-span-2 md:grid-cols-2">
    <legend className="px-2 text-sm font-medium">{localize('com_data_query_connection_ssh')}</legend>
    <label className={fieldClass}>{localize('com_data_query_ssh_host')}
      <input className={inputClass} value={credential.host} autoComplete="off" onChange={e => update('host', e.target.value.trim())} />
    </label>
    <label className={fieldClass}>{localize('com_data_query_ssh_port')}
      <input className={inputClass} type="number" min={1} max={65535} value={credential.port} onChange={e => update('port', Number(e.target.value))} />
    </label>
    <label className={fieldClass}>{localize('com_data_query_ssh_username')}
      <input className={inputClass} value={credential.username} autoComplete="off" onChange={e => update('username', e.target.value)} />
    </label>
    <div className={fieldClass}>
      <span>{localize('com_data_query_ssh_private_key')}</span>
      <input ref={fileInput} type="file" className="hidden" tabIndex={-1} aria-label={localize('com_data_query_ssh_private_key')}
        onChange={async e => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (!file) return;
          if (file.size > 65536 || file.size < 32) { setError(localize('com_data_query_ssh_key_file_invalid')); return; }
          try {
            const text = await file.text();
            if (!/^-----BEGIN (?:OPENSSH |RSA |EC |ENCRYPTED )?PRIVATE KEY-----/.test(text.trim())) {
              setError(localize('com_data_query_ssh_key_file_invalid')); return;
            }
            onChange({ ...latest.current, privateKey: text }); setError('');
          } catch { setError(localize('com_data_query_ssh_key_file_invalid')); }
        }} />
      <button type="button" className="min-h-11 rounded-md border border-indigo-500 px-4 py-2 text-sm font-medium text-indigo-600 hover:bg-indigo-50 disabled:opacity-50"
        onClick={() => fileInput.current?.click()}>
        {localize(credential.privateKey ? 'com_data_query_ssh_replace_key' : 'com_data_query_ssh_upload_key')}
      </button>
      <span className="text-xs font-normal text-(--cui-color-text-muted)">{localize(credential.privateKey ? 'com_data_query_ssh_key_loaded' : 'com_data_query_ssh_key_hint')}</span>
    </div>
    <label className={fieldClass}>{localize('com_data_query_ssh_passphrase')}
      <input className={inputClass} type="password" autoComplete="new-password" value={credential.passphrase} onChange={e => update('passphrase', e.target.value)} />
    </label>
    <p className="self-center text-sm font-normal leading-6 text-(--cui-color-text-muted)">{localize('com_data_query_ssh_auto_trust_hint')}</p>
    <details className="md:col-span-2">
      <summary className="w-fit cursor-pointer py-2 text-sm font-medium text-indigo-600">{localize('com_data_query_ssh_advanced')}</summary>
      <label className={`${fieldClass} mt-2`}>{localize('com_data_query_ssh_host_fingerprint')}
        <input className={inputClass} value={credential.hostKeySha256} placeholder="SHA256:…" autoComplete="off" onChange={e => update('hostKeySha256', e.target.value.trim())} />
        <span className="text-xs font-normal text-(--cui-color-text-muted)">{localize('com_data_query_ssh_fingerprint_hint')}</span>
      </label>
    </details>
    {error && <p role="alert" className="text-sm text-red-600 md:col-span-2">{error}</p>}
  </fieldset>;
}
