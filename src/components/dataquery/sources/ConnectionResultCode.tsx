import { useLocalize } from '@/hooks';

const codes = new Set([
  'connection_ok', 'connection_failed', 'network_unreachable', 'authentication_failed',
  'database_not_found', 'permission_denied', 'tls_failed', 'ssh_host_key_mismatch',
  'ssh_authentication_failed', 'ssh_private_key_invalid', 'ssh_key_passphrase_required',
  'ssh_network_unreachable', 'ssh_connection_timeout', 'ssh_connection_failed',
  'ssh_forwarding_denied', 'ssh_target_unreachable', 'ssh_tunnel_closed', 'ssh_probe_busy',
]);

export function ConnectionResultCode({ code }: { code: string }) {
  const localize = useLocalize();
  return <><span>{localize(codes.has(code) ? `com_data_query_connection_${code}` : 'com_data_query_connection_unknown')}-</span><code>{code}</code></>;
}
