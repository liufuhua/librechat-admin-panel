import { useState } from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { CredentialFields } from './CredentialFields';
import { emptyCredential } from './sourceForm';

vi.mock('@/hooks', () => ({ useLocalize: () => (key: string) => key }));
function Form() {
  const [credential, setCredential] = useState(emptyCredential('mysql'));
  return <CredentialFields credential={credential} onChange={setCredential} />;
}

describe('SSH connection form', () => {
  it('keeps direct connections unchanged and exposes explicit SSH fields', () => {
    render(<Form />);
    expect(screen.queryByLabelText('com_data_query_ssh_host')).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('com_data_query_connection_method'), { target: { value: 'ssh' } });
    expect(screen.getByLabelText('com_data_query_ssh_port')).toHaveValue(22);
    expect(screen.getByLabelText('com_data_query_port')).toHaveValue(3306);
    expect(screen.getByLabelText('com_data_query_ssh_passphrase')).toHaveAttribute('type', 'password');
    fireEvent.change(screen.getByLabelText('com_data_query_connection_method'), { target: { value: 'direct' } });
    expect(screen.queryByLabelText('com_data_query_ssh_host')).not.toBeInTheDocument();
  });

  it('loads a private key without rendering its contents and rejects public keys', async () => {
    render(<Form />);
    fireEvent.change(screen.getByLabelText('com_data_query_connection_method'), { target: { value: 'ssh' } });
    const input = screen.getByLabelText('com_data_query_ssh_private_key');
    const bad = new File(['ssh-rsa ' + 'a'.repeat(60)], 'id_rsa.pub');
    Object.defineProperty(bad, 'text', { value: async () => 'ssh-rsa ' + 'a'.repeat(60) });
    fireEvent.change(input, { target: { files: [bad] } });
    await screen.findByRole('alert');
    const secret = '-----BEGIN OPENSSH PRIVATE KEY-----\nsynthetic-secret\n-----END OPENSSH PRIVATE KEY-----';
    const good = new File([secret], 'id_rsa');
    Object.defineProperty(good, 'text', { value: async () => secret });
    fireEvent.change(input, { target: { files: [good] } });
    await screen.findByText('com_data_query_ssh_key_loaded');
    expect(screen.queryByText(/synthetic-secret/)).not.toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
  });
});
