import { useState } from 'react';
import { useLocalize } from '@/hooks/useLocalize';
import { Empty, Field, RemoveButton, Section, fieldClass } from './EditorFields';
import { terminologyMatches } from './editorUtils';
import { terminologyIssues, terminologyRecord, type TerminologyRow } from './terminologyEditor';

export function TerminologyStep({
  rows,
  readOnly,
  onChange,
}: {
  rows: TerminologyRow[];
  readOnly: boolean;
  onChange: (rows: TerminologyRow[]) => void;
}) {
  const localize = useLocalize();
  const [question, setQuestion] = useState('');
  const issues = terminologyIssues(rows);
  const matches = terminologyMatches(terminologyRecord(rows) ?? {}, question);
  const edit = (id: number, patch: Partial<Pick<TerminologyRow, 'term' | 'aliases'>>) =>
    onChange(rows.map((row) => (row.id === id ? { ...row, ...patch } : row)));
  return (
    <Section
      title={localize('com_data_query_editor_terminology_9615bd')}
      description={localize(
        'com_data_query_editor_map_canonical_business_terms_to_aliases_and_test_0e36eb',
      )}
      action={
        <button
          type="button"
          disabled={readOnly}
          className="text-sm underline disabled:opacity-50"
          onClick={() =>
            onChange([
              ...rows,
              {
                id: rows.reduce((max, row) => Math.max(max, row.id), 0) + 1,
                term: '',
                aliases: '',
              },
            ])
          }
        >
          {localize('com_data_query_editor_add_term_6cf5c9')}
        </button>
      }
    >
      <div className="flex flex-col gap-3">
        {rows.map((row) => {
          const issue = issues.find((item) => item.id === row.id);
          const errorId = `terminology-error-${row.id}`;
          return (
            <div
              key={row.id}
              className="grid gap-3 rounded-md border p-3 md:grid-cols-[1fr_2fr_auto]"
            >
              <Field label={localize('com_data_query_editor_canonical_term_0569e4')}>
                <input
                  aria-label={localize('com_data_query_editor_canonical_term_0569e4')}
                  aria-invalid={Boolean(issue)}
                  aria-describedby={issue ? errorId : undefined}
                  disabled={readOnly}
                  className={fieldClass}
                  value={row.term}
                  onChange={(e) => edit(row.id, { term: e.target.value })}
                />
                {issue && (
                  <span
                    id={errorId}
                    role="alert"
                    className="text-xs font-normal text-(--cui-color-text-danger)"
                  >
                    {localize(issue.key, { term: issue.term })}
                  </span>
                )}
              </Field>
              <Field label={localize('com_data_query_editor_aliases_comma_separated_732ccf')}>
                <input
                  disabled={readOnly}
                  className={fieldClass}
                  value={row.aliases}
                  onChange={(e) => edit(row.id, { aliases: e.target.value })}
                />
              </Field>
              <RemoveButton
                disabled={readOnly}
                onClick={() => onChange(rows.filter((item) => item.id !== row.id))}
              />
            </div>
          );
        })}
        {!rows.length && (
          <Empty>{localize('com_data_query_editor_no_terminology_configured_ab6c93')}</Empty>
        )}
      </div>
      <div className="mt-5 border-t pt-4">
        <Field label={localize('com_data_query_editor_test_matching_e676ad')}>
          <input
            className={fieldClass}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder={localize('com_data_query_editor_enter_a_natural_language_question_bd9984')}
          />
        </Field>
        {question && (
          <p className="mt-2 text-sm">
            {localize('com_data_query_editor_evidence_e56d51')}{' '}
            {matches.length
              ? matches.map((m) => `${m.evidence} → ${m.term}`).join(', ')
              : 'No match'}
          </p>
        )}
      </div>
    </Section>
  );
}
