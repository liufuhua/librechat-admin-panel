// 编辑行独立于 API 的名称字典，避免重命名时覆盖同名条目或重建输入框。
export interface TerminologyRow {
  id: number;
  term: string;
  aliases: string;
}

interface TerminologyIssue {
  id: number;
  term: string;
  key: 'com_data_query_editor_term_required' | 'com_data_query_editor_term_duplicate';
}

export function terminologyRows(value: Record<string, string[]>): TerminologyRow[] {
  return Object.entries(value).map(([term, aliases], index) => ({
    id: index + 1,
    term,
    aliases: aliases.join(', '),
  }));
}

export function terminologyIssues(rows: TerminologyRow[]): TerminologyIssue[] {
  const counts = new Map<string, number>();
  for (const row of rows) {
    const term = row.term.trim();
    counts.set(term, (counts.get(term) ?? 0) + 1);
  }
  return rows.flatMap<TerminologyIssue>((row) => {
    const term = row.term.trim();
    if (!term) return [{ id: row.id, term, key: 'com_data_query_editor_term_required' as const }];
    if (counts.get(term)! > 1)
      return [{ id: row.id, term, key: 'com_data_query_editor_term_duplicate' as const }];
    return [];
  });
}

export function terminologyRecord(rows: TerminologyRow[]): Record<string, string[]> | null {
  if (terminologyIssues(rows).length) return null;
  return Object.fromEntries(
    rows.map((row) => [
      row.term.trim(),
      row.aliases
        .split(',')
        .map((alias) => alias.trim())
        .filter(Boolean),
    ]),
  );
}
