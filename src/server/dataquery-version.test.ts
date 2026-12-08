import { describe, expect, it } from 'vitest';
import { cloneDraft } from '@/components/dataquery/editor/editorUtils';
import { parseDataQueryVersionResponse } from './dataquery';

const table = {
  object_id: `dbo_${'a'.repeat(40)}`, kind: 'table', catalog_name: 'sample',
  schema_name: 'sample', table_name: 'records', column_name: null,
};
const column = {
  ...table, object_id: `dbo_${'b'.repeat(40)}`, kind: 'column', column_name: 'id',
};
const version = {
  domain_key: 'sample_domain', version_key: 'v1', status: 'draft', revision: 1,
  table_count: 1, metric_count: 0, sql_rule_count: 0, access_policy_count: 0,
  published_at: null, quality_status: 'not_run', quality_blocking_codes: [],
  quality_checked_at: null, created_at: '2026-11-20T00:00:00Z',
  draft: {
    domain_key: 'sample_domain', display_name: '合成领域', description: null,
    source_key: 'sample_source', source_type: 'mysql', version_key: 'v1',
    default_limit: 100, max_limit: 1000, routing_keywords: [],
    tables: [{
      object_ref: table, display_name: null, description: null, primary_key: [column],
      time_column: null, organization_column: null,
      columns: [{ object_ref: column, data_type: 'int', nullable: false, sensitive: false,
        display_name: null, description: null, synonyms: [] }],
    }],
    terminology: {}, metrics: [], sql_rules: [], relationships: [], query_patterns: [],
    source_traces: [], access_policies: [], quality_cases: [],
  },
};

describe('领域详情工具配置兼容', () => {
  it('读取新建草稿返回的空工具配置', () => {
    const input = { ...version, draft: { ...version.draft, tool_contracts: {} } };
    expect(parseDataQueryVersionResponse(input)).toEqual(input);
  });

  it('兼容旧响应未携带工具配置', () => {
    expect(parseDataQueryVersionResponse(version).draft.display_name).toBe('合成领域');
  });

  it('编辑及序列化后完整保留提供方配置，不改写业务规则', () => {
    const contracts = { sample_provider: {
      version: 2, options: { enabled: false, fallback: null },
      fields: ['id'], scope: { allowed: [], maximum: 10 },
    } };
    const loaded = parseDataQueryVersionResponse({
      ...version, draft: { ...version.draft, tool_contracts: contracts },
    });
    const edited = cloneDraft(loaded.draft);
    edited.description = '修改说明';
    const reread = parseDataQueryVersionResponse(JSON.parse(JSON.stringify({ ...loaded, draft: edited })));
    expect(reread.draft.tool_contracts).toEqual(contracts);
    expect(reread.draft.access_policies).toEqual([]);
  });

  it.each([null, [], 'invalid', { provider: [] }, { provider: 'invalid' }])(
    '拒绝非法工具配置结构 %j', (tool_contracts) => {
      expect(() => parseDataQueryVersionResponse({
        ...version, draft: { ...version.draft, tool_contracts },
      })).toThrow();
    },
  );

  it('继续拒绝合同以外的顶层字段', () => {
    expect(() => parseDataQueryVersionResponse({
      ...version, draft: { ...version.draft, tool_contracts: {}, unexpected_field: true },
    })).toThrow();
  });
});
