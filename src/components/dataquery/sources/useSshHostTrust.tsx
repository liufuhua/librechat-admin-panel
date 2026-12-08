import { useEffect, useRef, useState } from 'react';
import { useLocalize } from '@/hooks';
import { discoverDataQuerySshHostKeyFn } from '@/server';
import type { DataQueryCredentialInput } from '@/types';
import { ConnectionResultCode } from './ConnectionResultCode';

type PendingTrust = {
  credential: DataQueryCredentialInput;
  fingerprint: string;
  keyType: string;
  onTrusted: (credential: DataQueryCredentialInput) => void;
};

/** Keep candidates in memory only. Discovery never receives credentials. */
export function useSshHostTrust() {
  const localize = useLocalize();
  const [checking, setChecking] = useState(false);
  const [pending, setPending] = useState<PendingTrust | null>(null);
  const [error, setError] = useState('');
  const active = useRef(true);
  const inFlight = useRef(false);
  const generation = useRef(0);
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    active.current = true;
    return () => { active.current = false; generation.current += 1; };
  }, []);
  useEffect(() => {
    if (pending) {
      panel.current?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
      panel.current?.focus();
    }
  }, [pending]);

  const reset = () => {
    generation.current += 1;
    inFlight.current = false;
    setPending(null);
    setChecking(false);
    setError('');
  };
  const verify = async (credential: DataQueryCredentialInput, onTrusted: PendingTrust['onTrusted']) => {
    if (inFlight.current) return;
    setError('');
    if (!credential.ssh || credential.ssh.hostKeySha256) {
      onTrusted(credential);
      return;
    }
    inFlight.current = true;
    const request = ++generation.current;
    setChecking(true);
    try {
      const result = await discoverDataQuerySshHostKeyFn({ data: {
        host: credential.ssh.host, port: credential.ssh.port,
        timeoutSeconds: Math.min(credential.connectTimeoutSeconds, 15),
      } });
      if (!active.current || request !== generation.current) return;
      setPending({ credential, onTrusted, fingerprint: result.host_key_sha256, keyType: result.key_type });
    } catch (failure) {
      if (!active.current || request !== generation.current) return;
      // Do not echo arbitrary upstream messages or credential objects.
      const code = failure instanceof Error ? failure.message.match(/\bssh_[a-z_]+\b/)?.[0] : null;
      setError(code || 'ssh_connection_failed');
      inFlight.current = false;
    } finally {
      if (active.current && request === generation.current) setChecking(false);
    }
  };

  const confirmation = <>
    {checking && <p role="status" className="text-sm text-(--cui-color-text-muted)">{localize('com_data_query_ssh_checking_identity')}</p>}
    {error && <p role="alert" className="text-sm text-(--cui-color-text-danger)"><ConnectionResultCode code={error} /></p>}
    {pending && <div ref={panel} tabIndex={-1} role="region" aria-label={localize('com_data_query_ssh_trust_title')}
      className="flex flex-col gap-3 rounded-lg border border-indigo-200 bg-(--cui-color-background-panel) p-4 text-sm">
      <h3 className="font-semibold">{localize('com_data_query_ssh_trust_title')}</h3>
      <p className="break-all font-medium">{pending.credential.ssh?.host}:{pending.credential.ssh?.port}</p>
      <p className="leading-6 text-(--cui-color-text-muted)">{localize('com_data_query_ssh_trust_hint')}</p>
      <details>
        <summary className="w-fit cursor-pointer py-2 font-medium text-indigo-600">{localize('com_data_query_ssh_identity_details')}</summary>
        <p className="mt-2 break-all font-mono text-xs">{pending.keyType} · {pending.fingerprint}</p>
      </details>
      <div className="flex flex-wrap gap-3 pt-1">
        <button type="button" className="min-h-11 rounded-md bg-indigo-500 px-4 py-2 font-medium text-white hover:bg-indigo-600"
          onClick={() => {
            if (!inFlight.current) return;
            const accepted = pending;
            reset();
            accepted.onTrusted({ ...accepted.credential, ssh: { ...accepted.credential.ssh!, hostKeySha256: accepted.fingerprint } });
          }}>{localize('com_data_query_ssh_trust_continue')}</button>
        <button type="button" className="min-h-11 rounded-md border border-(--cui-color-stroke-default) px-4 py-2 font-medium"
          onClick={reset}>{localize('com_ui_cancel')}</button>
      </div>
    </div>}
  </>;
  return { verify, reset, confirmation, busy: checking || !!pending };
}
