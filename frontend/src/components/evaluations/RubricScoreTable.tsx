import type { CriterionScore } from '@/lib/types/evaluation.types';

export function RubricScoreTable({ criteria }: { criteria: CriterionScore[] }) {
  if (!criteria.length) {
    return (
      <div className="rounded-md border border-slate-200 bg-white p-4 text-sm text-slate-500">
        No rubric breakdown available.
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-md border border-slate-200 bg-white">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="border-b border-slate-200 bg-slate-50">
            <tr>
              <th className="px-4 py-3 text-left font-medium text-slate-600">Criterion</th>
              <th className="w-24 px-4 py-3 text-center font-medium text-slate-600">Weight</th>
              <th className="w-24 px-4 py-3 text-center font-medium text-slate-600">Score</th>
              <th className="px-4 py-3 text-left font-medium text-slate-600">Feedback</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {criteria.map((criterion) => (
              <tr key={criterion.criterionId}>
                <td className="px-4 py-3 font-medium text-slate-900">{criterion.name}</td>
                <td className="px-4 py-3 text-center text-slate-600">{criterion.weight}%</td>
                <td className="px-4 py-3 text-center">
                  <span
                    className={
                      criterion.score >= 70
                        ? 'font-semibold text-emerald-700'
                        : criterion.score >= 50
                          ? 'font-semibold text-amber-700'
                          : 'font-semibold text-red-700'
                    }
                  >
                    {criterion.score}
                  </span>
                </td>
                <td className="px-4 py-3 text-xs leading-relaxed text-slate-600">{criterion.feedback}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
