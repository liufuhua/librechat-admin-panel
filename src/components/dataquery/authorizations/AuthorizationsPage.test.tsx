import { useState, type ReactNode } from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '@/locales/i18n';
import { createDataQueryGrantFn } from '@/server';
import { notifyError } from '@/utils';
import { AuthorizationsPage } from './AuthorizationsPage';

vi.mock('../useNavigationState', () => ({
  useNavigationState: (key: string, fallback: string | boolean) => useState(key === 'domain' ? 'sample_a' : fallback),
}));
vi.mock('@/utils', () => ({ notifySuccess: vi.fn(), notifyError: vi.fn() }));
vi.mock('@clickhouse/click-ui', () => ({
  Button: ({ label, disabled, onClick }: { label: string; disabled?: boolean; onClick?: React.MouseEventHandler<HTMLButtonElement> }) =>
    <button type="button" disabled={disabled} onClick={onClick}>{label}</button>,
}));
vi.mock('@/components/shared', () => ({
  LoadingState: () => <p>Loading</p>,
  EmptyState: ({ message }: { message: string }) => <p>{message}</p>,
  FormDialog: ({ open, title, children, submitLabel, submitDisabled, saving, onSubmit, onClose }: {
    open: boolean; title: string; children: ReactNode; submitLabel: string;
    submitDisabled?: boolean; saving?: boolean; onSubmit: () => void; onClose: () => void;
  }) => open ? <div role="dialog" aria-label={title}>
    <form onSubmit={event => { event.preventDefault(); if (!submitDisabled && !saving) onSubmit(); }}>
      {children}
      <button type="button" onClick={onClose} disabled={saving}>取消</button>
      <button type="submit" disabled={submitDisabled || saving}>{submitLabel}</button>
    </form>
  </div> : null,
}));
vi.mock('@/server', () => ({
  allRolesQueryOptions: { queryKey: ['roles'], queryFn: async () => [] },
  dataQueryDomainsOptions: { queryKey: ['domains'], queryFn: async () => [
    { domain_key: 'sample_a', name: '合成领域 A' },
    { domain_key: 'sample_b', name: '合成领域 B' },
  ] },
  getDataQueryCurrentOrganizationFn: async () => ({ organizationKey: 'synthetic-org' }),
  listDataQueryGrantsFn: async () => [],
  searchUsersFn: async () => ({ users: [{ id: 'synthetic-a', name: '合成用户甲', email: 'a@example.invalid' }] }),
  createDataQueryGrantFn: vi.fn(),
  setDataQueryGrantEnabledFn: vi.fn(),
  updateDataQueryGrantActionsFn: vi.fn(),
}));

async function openForm() {
  fireEvent.click(await screen.findByRole('button', { name: '创建授权' }));
  return within(screen.getByRole('dialog'));
}

async function fillForm() {
  const form = within(screen.getByRole('dialog'));
  fireEvent.change(form.getByLabelText('授权对象类型'), { target: { value: 'user' } });
  fireEvent.change(form.getByLabelText('搜索用户'), { target: { value: '合成用户甲' } });
  fireEvent.click(form.getByRole('button', { name: '搜索' }));
  fireEvent.click(await form.findByRole('button', { name: /合成用户甲/ }));
  fireEvent.change(form.getByLabelText('授权效果'), { target: { value: 'deny' } });
  fireEvent.click(form.getByRole('checkbox', { name: '查看表结构' }));
  fireEvent.change(form.getByLabelText('生效时间（选填）'), { target: { value: '2026-01-01T09:00' } });
  fireEvent.change(form.getByLabelText('失效时间（选填）'), { target: { value: '2027-01-01T09:00' } });
  fireEvent.change(form.getByLabelText('授权原因（必填）'), { target: { value: '合成授权说明' } });
  return form;
}

function expectFreshForm() {
  const form = within(screen.getByRole('dialog'));
  expect(form.getByLabelText('授权对象类型')).toHaveValue('role');
  expect(form.getByLabelText('角色')).toHaveValue('');
  expect(form.getByLabelText('授权效果')).toHaveValue('allow');
  expect(form.getByLabelText('生效时间（选填）')).toHaveValue('');
  expect(form.getByLabelText('失效时间（选填）')).toHaveValue('');
  expect(form.getByLabelText('授权原因（必填）')).toHaveValue('');
  expect(form.getAllByRole('checkbox').filter(e => (e as HTMLInputElement).checked)).toEqual([
    form.getByRole('checkbox', { name: '查看领域' }),
  ]);
  expect(form.getByRole('button', { name: '创建授权' })).toBeDisabled();
  fireEvent.change(form.getByLabelText('授权对象类型'), { target: { value: 'user' } });
  expect(form.getByLabelText('搜索用户')).toHaveValue('');
  expect(form.queryByRole('status')).not.toBeInTheDocument();
  expect(form.queryByRole('button', { name: /合成用户甲/ })).not.toBeInTheDocument();
}

describe('创建授权表单生命周期', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    vi.mocked(createDataQueryGrantFn).mockResolvedValue({} as never);
    await i18n.changeLanguage('zh');
    const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
    render(<QueryClientProvider client={client}><AuthorizationsPage /></QueryClientProvider>);
    await openForm();
  });

  it('成功创建后再次打开，清空人员、搜索、权限、有效期和原因', async () => {
    const form = await fillForm();
    fireEvent.click(form.getByRole('button', { name: '创建授权' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(createDataQueryGrantFn).toHaveBeenCalledTimes(1);
    expect(createDataQueryGrantFn).toHaveBeenCalledWith({ data: expect.objectContaining({
      domainKey: 'sample_a', subjectKey: 'synthetic-a', effect: 'deny', actions: ['domain.read', 'schema.read'],
    }) });
    await openForm();
    expectFreshForm();
    expect(createDataQueryGrantFn).toHaveBeenCalledTimes(1);
  });

  it('取消后再次打开也从默认值开始，保持所选领域', async () => {
    const form = await fillForm();
    fireEvent.click(form.getByRole('button', { name: '取消' }));
    await openForm();
    expectFreshForm();
    expect(screen.getByLabelText('领域')).toHaveValue('sample_a');
    expect(createDataQueryGrantFn).not.toHaveBeenCalled();
  });

  it('同一次提交失败保留输入，不自动重试', async () => {
    vi.mocked(createDataQueryGrantFn).mockRejectedValueOnce(new Error('synthetic_denied'));
    const form = await fillForm();
    fireEvent.click(form.getByRole('button', { name: '创建授权' }));
    await waitFor(() => expect(notifyError).toHaveBeenCalledWith('synthetic_denied'));
    expect(form.getByRole('status')).toHaveTextContent('合成用户甲');
    expect(form.getByLabelText('授权原因（必填）')).toHaveValue('合成授权说明');
    expect(form.getByRole('checkbox', { name: '查看表结构' })).toBeChecked();
    expect(form.getByLabelText('授权效果')).toHaveValue('deny');
    expect(form.getByRole('button', { name: '创建授权' })).toBeEnabled();
    expect(createDataQueryGrantFn).toHaveBeenCalledTimes(1);
  });

  it('切换领域时不将旧领域的未提交授权带入新领域', async () => {
    await fillForm();
    fireEvent.change(screen.getByLabelText('领域'), { target: { value: 'sample_b' } });
    expectFreshForm();
    expect(createDataQueryGrantFn).not.toHaveBeenCalled();
  });
});
