import { useState } from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type * as t from '@/types';
import i18n from '@/locales/i18n';
import { updateDataQueryDomainDraftFn } from '@/server';
import { DomainVersionEditor } from './DomainVersionEditor';

vi.mock('../useNavigationState', () => ({ useNavigationState: () => useState(2) }));
vi.mock('@tanstack/react-router', () => ({
  Link: ({ children }: { children: React.ReactNode }) => <a>{children}</a>,
}));
vi.mock('@/utils', () => ({ notifySuccess: vi.fn(), notifyError: vi.fn() }));
vi.mock('@clickhouse/click-ui', () => ({
  Button: ({
    label,
    disabled,
    onClick,
  }: {
    label: string;
    disabled?: boolean;
    onClick?: () => void;
  }) => (
    <button type="button" disabled={disabled} onClick={onClick}>
      {label}
    </button>
  ),
}));
vi.mock('@/server', () => ({
  getLatestDataQueryQualityRunFn: vi.fn(),
  listDataQueryDomainsFn: vi.fn(),
  listDataQueryGrantsFn: vi.fn(),
  publishDataQueryVersionFn: vi.fn(),
  rollbackDataQueryVersionFn: vi.fn(),
  runDataQueryQualityFn: vi.fn(),
  updateDataQueryDomainDraftFn: vi.fn(),
}));

const table: t.DataQueryObjectRef = {
  object_id: `dbo_${'a'.repeat(40)}`,
  kind: 'table',
  catalog_name: 'sample',
  schema_name: 'sample',
  table_name: 'records',
  column_name: null,
};
const column: t.DataQueryObjectRef = {
  ...table,
  object_id: `dbo_${'b'.repeat(40)}`,
  kind: 'column',
  column_name: 'id',
};
const version: t.DataQueryDomainVersionDetail = {
  domain_key: 'sample_domain',
  version_key: 'v1',
  status: 'draft',
  revision: 1,
  table_count: 1,
  metric_count: 0,
  sql_rule_count: 0,
  access_policy_count: 0,
  published_at: null,
  quality_status: 'not_run',
  quality_blocking_codes: [],
  quality_checked_at: null,
  created_at: null,
  draft: {
    domain_key: 'sample_domain',
    display_name: '合成领域',
    description: null,
    source_key: 'sample_source',
    source_type: 'mysql',
    version_key: 'v1',
    default_limit: 100,
    max_limit: 1000,
    routing_keywords: [],
    tables: [
      {
        object_ref: table,
        display_name: null,
        description: null,
        primary_key: [column],
        time_column: null,
        organization_column: null,
        columns: [
          {
            object_ref: column,
            data_type: 'int',
            nullable: false,
            sensitive: false,
            display_name: null,
            description: null,
            synonyms: [],
          },
        ],
      },
    ],
    terminology: { 商城会员: ['会员'], 经销商: ['dealer'] },
    tool_contracts: { sample: { version: 1 } },
    metrics: [],
    sql_rules: [],
    relationships: [],
    query_patterns: [],
    source_traces: [],
    access_policies: [],
    quality_cases: [],
  },
};

function setup() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <DomainVersionEditor version={version} refresh={vi.fn().mockResolvedValue(undefined)} />
    </QueryClientProvider>,
  );
}
const names = () => screen.getAllByRole('textbox', { name: '标准术语' });
const aliases = () => screen.getAllByRole('textbox', { name: '别名（逗号分隔）' });
const save = () => screen.getByRole('button', { name: '保存草稿' });
const reason = () =>
  fireEvent.change(screen.getByRole('textbox', { name: '变更原因' }), {
    target: { value: '合成界面验证' },
  });

beforeEach(async () => {
  vi.clearAllMocks();
  await i18n.changeLanguage('zh');
});

describe('业务术语编辑防丢失', () => {
  it('同名输入保留两行及各自别名，阻止保存；改为唯一名称后提交完整配置', async () => {
    setup();
    reason();
    fireEvent.change(names()[1], { target: { value: '商城会员' } });
    expect(names()).toHaveLength(2);
    expect(aliases().map((x) => (x as HTMLInputElement).value)).toEqual(['会员', 'dealer']);
    expect(screen.getAllByText(/标准术语.*商城会员.*已存在/).length).toBeGreaterThan(0);
    expect(save()).toBeDisabled();
    fireEvent.click(save());
    expect(updateDataQueryDomainDraftFn).not.toHaveBeenCalled();
    fireEvent.change(names()[1], { target: { value: '渠道商' } });
    expect(save()).toBeEnabled();
    vi.mocked(updateDataQueryDomainDraftFn).mockRejectedValueOnce(
      new Error('synthetic_save_failure'),
    );
    fireEvent.click(save());
    await waitFor(() => expect(updateDataQueryDomainDraftFn).toHaveBeenCalledTimes(1));
    const payload = vi.mocked(updateDataQueryDomainDraftFn).mock.calls[0][0].data;
    expect(payload.draft.terminology).toEqual({ 商城会员: ['会员'], 渠道商: ['dealer'] });
    expect(payload.draft.tool_contracts).toEqual(version.draft.tool_contracts);
    await waitFor(() => expect(save()).toBeEnabled());
    expect(names()).toHaveLength(2);
    expect(aliases().map((x) => (x as HTMLInputElement).value)).toEqual(['会员', 'dealer']);
  });

  it('添加、清空和连续改名保持输入框身份及焦点，允许完整输入逗号分隔别名', () => {
    setup();
    fireEvent.click(screen.getByRole('button', { name: '添加术语' }));
    const input = names()[2];
    input.focus();
    for (const text of ['', '商', '商城', '商城订', '商城订单']) {
      fireEvent.change(input, { target: { value: text } });
      expect(names()[2]).toBe(input);
      expect(input).toHaveFocus();
    }
    const alias = aliases()[2];
    for (const text of ['订单', '订单,', '订单, order']) {
      fireEvent.change(alias, { target: { value: text } });
      expect(alias).toHaveValue(text);
    }
    reason();
    expect(save()).toBeEnabled();
  });

  it('空白及带空格的重复名称均保留；切换步骤后继续修正或删除', () => {
    setup();
    reason();
    fireEvent.change(names()[1], { target: { value: ' 商城会员 ' } });
    expect(save()).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: '1. 基本信息' }));
    expect(save()).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: /^3\. 业务术语/ }));
    expect(names()).toHaveLength(2);
    expect(names()[1]).toHaveValue(' 商城会员 ');
    fireEvent.change(names()[1], { target: { value: ' ' } });
    expect(save()).toBeDisabled();
    const row = names()[1].closest('label')!.parentElement!;
    fireEvent.click(within(row).getByRole('button', { name: '删除' }));
    expect(names()).toHaveLength(1);
    expect(aliases()[0]).toHaveValue('会员');
    expect(save()).toBeEnabled();
  });

  it('放弃修改恢复原术语和别名，不保留重复编辑状态', () => {
    setup();
    fireEvent.change(names()[1], { target: { value: '商城会员' } });
    fireEvent.click(screen.getByRole('button', { name: '放弃修改' }));
    expect(names().map((x) => (x as HTMLInputElement).value)).toEqual(['商城会员', '经销商']);
    expect(aliases().map((x) => (x as HTMLInputElement).value)).toEqual(['会员', 'dealer']);
    expect(screen.queryAllByText(/标准术语.*已存在/)).toHaveLength(0);
    expect(save()).toBeDisabled();
  });
});
