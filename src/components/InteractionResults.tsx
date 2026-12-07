import React, { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Clock, Info, ShieldAlert } from 'lucide-react';
import type {
  DrugInteractionItem,
  InteractionAnalysisResponse,
  SeverityLevel,
} from '../types/interaction';
import { DEFAULT_MEDICAL_DISCLAIMER } from '../data/sampleCases';

interface InteractionResultsProps {
  result: InteractionAnalysisResponse;
}

type FilterOption = 'Tất cả' | SeverityLevel;

const SEVERITY_META: Record<
  SeverityLevel,
  {
    glyph: string;
    label: string;
    textClass: string;
    surfaceClass: string;
    description: string;
  }
> = {
  'Nghiêm trọng': {
    glyph: '✖',
    label: 'Nghiêm trọng',
    textClass: 'text-rose-700',
    surfaceClass: 'bg-rose-50/60',
    description: 'Nguy cơ cao / Chống chỉ định',
  },
  'Trung bình': {
    glyph: '▲',
    label: 'Trung bình',
    textClass: 'text-amber-700',
    surfaceClass: 'bg-amber-50/50',
    description: 'Cần theo dõi / Hiệu chỉnh liều',
  },
  'Nhẹ': {
    glyph: '●',
    label: 'Nhẹ',
    textClass: 'text-sky-700',
    surfaceClass: 'bg-sky-50/40',
    description: 'Ít ảnh hưởng lâm sàng',
  },
};

export const InteractionResults: React.FC<InteractionResultsProps> = ({ result }) => {
  const [severityFilter, setSeverityFilter] = useState<FilterOption>('Tất cả');

  const counts = useMemo(() => {
    const severe = result.interactions.filter((i) => i.severity === 'Nghiêm trọng').length;
    const moderate = result.interactions.filter((i) => i.severity === 'Trung bình').length;
    const mild = result.interactions.filter((i) => i.severity === 'Nhẹ').length;
    return {
      total: result.interactions.length,
      severe,
      moderate,
      mild,
    };
  }, [result.interactions]);

  const filteredInteractions = useMemo(() => {
    if (severityFilter === 'Tất cả') return result.interactions;
    return result.interactions.filter((item) => item.severity === severityFilter);
  }, [result.interactions, severityFilter]);

  const formattedTime = useMemo(() => {
    try {
      return new Intl.DateTimeFormat('vi-VN', {
        hour: '2-digit',
        minute: '2-digit',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      }).format(new Date(result.analyzedAt));
    } catch {
      return '';
    }
  }, [result.analyzedAt]);

  const isOutOfScope = result.isMedicalQuery === false;

  return (
    <div className="space-y-6">
      {isOutOfScope ? (
        <section
          aria-label="Thông báo phạm vi chuyên môn"
          className="rounded-lg border border-amber-200 bg-amber-50/70 p-6"
        >
          <div className="flex items-start gap-3">
            <Info className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" aria-hidden="true" />
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900">
                Nội dung ngoài phạm vi tư vấn y dược
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-800">{result.overallSummary}</p>
            </div>
          </div>
        </section>
      ) : (
        <>
          {/* Top Quantitative Summary Strip */}
          <section
            aria-label="Tổng quan kết quả phân tích"
            className="rounded-lg border border-slate-200 bg-white"
          >
            <div className="grid grid-cols-2 divide-y divide-slate-200 sm:grid-cols-4 sm:divide-x sm:divide-y-0">
              <div className="p-4">
                <div className="text-xs font-medium text-slate-500">Tổng cặp tương tác</div>
                <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-900">
                  {counts.total}
                </div>
              </div>
              <div className="bg-rose-50/75 p-4">
                <div className="text-xs font-medium text-rose-700">✖ Nghiêm trọng</div>
                <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-rose-700">
                  {counts.severe}
                </div>
              </div>
              <div className="bg-amber-50/75 p-4">
                <div className="text-xs font-medium text-amber-700">▲ Trung bình</div>
                <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-amber-700">
                  {counts.moderate}
                </div>
              </div>
              <div className="bg-sky-50/75 p-4">
                <div className="text-xs font-medium text-sky-700">● Nhẹ</div>
                <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-sky-700">
                  {counts.mild}
                </div>
              </div>
            </div>

            {/* Pharmacist Summary */}
            <div className="border-t border-sky-100 bg-sky-50/60 px-5 py-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                <span className="font-medium text-slate-700">Nhận định của Dược sĩ lâm sàng</span>
                {formattedTime && (
                  <span className="font-mono tabular-nums">Phân tích lúc {formattedTime}</span>
                )}
              </div>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-800">{result.overallSummary}</p>
            </div>
          </section>

          {/* Recognized Medications */}
          {result.recognizedMedications.length > 0 && (
            <section
              aria-label="Hoạt chất đã nhận diện"
              className="rounded-lg border border-slate-200 bg-white p-5"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="font-display text-sm font-semibold text-slate-900">
                  Hoạt chất được chuẩn hóa ({result.recognizedMedications.length})
                </h3>
                <span className="text-xs text-slate-500">Tên nhập vào → Hoạt chất chuẩn (INN)</span>
              </div>

              <div className="mt-3 divide-y divide-slate-100 border-t border-slate-100">
                {result.recognizedMedications.map((med, idx) => (
                  <div
                    key={`${med.inputName}-${idx}`}
                    className="flex flex-col gap-1 py-2.5 text-sm sm:flex-row sm:items-center sm:justify-between sm:gap-4"
                  >
                    <div className="flex items-baseline gap-2">
                      <span className="font-medium text-slate-900">{med.genericName}</span>
                      {med.inputName.toLowerCase() !== med.genericName.toLowerCase() && (
                        <span className="text-xs text-slate-500">(nhập: {med.inputName})</span>
                      )}
                    </div>
                    <span className="text-xs text-slate-600">{med.drugClass}</span>
                  </div>
                ))}
              </div>

              {result.unrecognizedEntries.length > 0 && (
                <div className="mt-3 flex items-start gap-2 border-t border-slate-200 pt-3 text-xs text-amber-800">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    Mục chưa nhận diện rõ hoạt chất: {result.unrecognizedEntries.join(' · ')}. Hãy
                    kiểm tra lại chính tả hoặc nhập tên hoạt chất chuẩn.
                  </span>
                </div>
              )}
            </section>
          )}

          {/* Summary Table & Detailed Interactions */}
          <section aria-label="Bảng tóm tắt và chi tiết tương tác thuốc" className="space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <h3 className="font-display text-base font-semibold text-slate-900">
                Bảng tóm tắt tương tác tiềm ẩn
              </h3>

              {result.interactions.length > 0 && (
                <div
                  role="group"
                  aria-label="Lọc theo mức độ nghiêm trọng"
                  className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1"
                >
                  {(
                    [
                      { key: 'Tất cả', count: counts.total },
                      { key: 'Nghiêm trọng', count: counts.severe },
                      { key: 'Trung bình', count: counts.moderate },
                      { key: 'Nhẹ', count: counts.mild },
                    ] as const
                  ).map((tab) => {
                    const active = severityFilter === tab.key;
                    return (
                      <button
                        key={tab.key}
                        type="button"
                        onClick={() => setSeverityFilter(tab.key)}
                        className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                          active
                            ? 'bg-white text-slate-900 shadow-sm'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {tab.key}{' '}
                        <span className="font-mono tabular-nums text-slate-400">({tab.count})</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {result.interactions.length === 0 ? (
              <div className="rounded-lg border border-slate-200 bg-white p-6">
                <div className="flex items-start gap-3">
                  <CheckCircle2
                    className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600"
                    aria-hidden="true"
                  />
                  <div>
                    <h4 className="font-display text-sm font-semibold text-slate-900">
                      Không phát hiện tương tác thuốc có ý nghĩa lâm sàng
                    </h4>
                    <p className="mt-1 text-sm leading-relaxed text-slate-600">
                      Trong phạm vi các hoạt chất đã nhận diện, hiện chưa ghi nhận cặp tương tác dược
                      động học hoặc dược lực học đáng kể. Vẫn cần theo dõi đáp ứng cá thể, chức năng
                      gan thận và thời điểm dùng thuốc theo bữa ăn.
                    </p>
                  </div>
                </div>
              </div>
            ) : filteredInteractions.length === 0 ? (
              <div className="rounded-lg border border-slate-200 bg-white p-6 text-sm text-slate-600">
                Không có cặp tương tác nào ở mức độ{' '}
                <strong className="text-slate-900">{severityFilter}</strong>.
              </div>
            ) : (
              <>
                <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
                  <table className="w-full border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50/90 text-xs font-semibold text-slate-600">
                        <th className="px-4 py-3">Cặp thuốc</th>
                        <th className="px-4 py-3 whitespace-nowrap">Mức độ</th>
                        <th className="px-4 py-3">Cơ chế ngắn gọn</th>
                        <th className="px-4 py-3">Xử trí &amp; Thời điểm uống</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {filteredInteractions.map((item, idx) => {
                        const meta = SEVERITY_META[item.severity] ?? SEVERITY_META['Trung bình'];
                        return (
                          <tr
                            key={`row-${item.id || `${item.drugA}-${item.drugB}-${idx}`}`}
                            className={meta.surfaceClass}
                          >
                            <td className="px-4 py-3 align-top font-display font-semibold text-slate-900 whitespace-nowrap">
                              {item.drugA} ↔ {item.drugB}
                            </td>
                            <td className={`px-4 py-3 align-top text-xs font-semibold whitespace-nowrap ${meta.textClass}`}>
                              {meta.glyph} {meta.label}
                            </td>
                            <td className="px-4 py-3 align-top text-slate-700 leading-relaxed">
                              {item.mechanismSummary}
                            </td>
                            <td className="px-4 py-3 align-top text-slate-700 leading-relaxed">
                              {item.managementAdvice}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">
                  {filteredInteractions.map((item, idx) => (
                    <InteractionRow
                      key={item.id || `${item.drugA}-${item.drugB}-${idx}`}
                      item={item}
                    />
                  ))}
                </div>
              </>
            )}
          </section>

          {/* Administration Timing Bullet Points (if absorption interaction exists) */}
          {result.administrationSchedule && result.administrationSchedule.length > 0 && (
            <section
              aria-label="Đề xuất thời điểm uống thuốc hợp lý"
              className="rounded-lg border border-sky-200 bg-sky-50/70 p-5"
            >
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <Clock className="h-4 w-4 text-blue-700" aria-hidden="true" />
                <h3 className="font-display">Đề xuất thời điểm uống thuốc hợp lý</h3>
              </div>
              <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-slate-700">
                {result.administrationSchedule.map((tip, idx) => (
                  <li key={idx}>{tip}</li>
                ))}
              </ul>
            </section>
          )}

          {/* Clinical Pearls Bullet Points */}
          {result.clinicalPearls.length > 0 && (
            <section
              aria-label="Điểm nhấn thực hành cho sinh viên Dược"
              className="rounded-lg border border-slate-200 bg-white p-5"
            >
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <Info className="h-4 w-4 text-blue-700" aria-hidden="true" />
                <h3 className="font-display">Lưu ý thực hành cho sinh viên Dược</h3>
              </div>
              <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-slate-700">
                {result.clinicalPearls.map((pearl, idx) => (
                  <li key={idx}>{pearl}</li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}

      {/* Mandatory Medical Disclaimer at the end of every result */}
      <aside
        aria-label="Cảnh báo miễn trừ trách nhiệm y khoa"
        className="rounded-lg border border-slate-200 bg-slate-100/80 p-4 text-xs leading-relaxed text-slate-600"
      >
        <div className="flex items-start gap-2.5">
          <ShieldAlert
            className="mt-0.5 h-4 w-4 shrink-0 text-slate-700"
            aria-hidden="true"
          />
          <div>
            <p className="font-semibold text-slate-800">Miễn trừ trách nhiệm y khoa</p>
            <p className="mt-1">{result.medicalDisclaimer || DEFAULT_MEDICAL_DISCLAIMER}</p>
          </div>
        </div>
      </aside>
    </div>
  );
};

const InteractionRow: React.FC<{ item: DrugInteractionItem }> = ({ item }) => {
  const meta = SEVERITY_META[item.severity] ?? SEVERITY_META['Trung bình'];

  return (
    <article className={`p-5 sm:p-6 ${meta.surfaceClass}`}>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-baseline sm:justify-between">
        <h4 className="font-display text-base font-semibold text-slate-900">
          {item.drugA} <span className="mx-1.5 text-slate-400 font-normal">↔</span> {item.drugB}
        </h4>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className={`font-semibold ${meta.textClass}`}>
            {meta.glyph} {meta.label}
          </span>
          <span className="text-slate-300" aria-hidden="true">
            ·
          </span>
          <span className="text-slate-600">{item.mechanismType}</span>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
        <div>
          <div className="text-xs font-medium text-slate-500">Cơ chế tương tác</div>
          <p className="mt-1 text-sm leading-relaxed text-slate-800">{item.mechanismSummary}</p>
        </div>

        <div>
          <div className="text-xs font-medium text-slate-500">Hậu quả lâm sàng</div>
          <p className="mt-1 text-sm leading-relaxed text-slate-800">{item.clinicalEffect}</p>
        </div>

        <div>
          <div className="text-xs font-medium text-slate-500">Xử trí &amp; Theo dõi</div>
          <p className="mt-1 text-sm leading-relaxed text-slate-800">{item.managementAdvice}</p>
          {item.monitoringParameters && item.monitoringParameters.length > 0 && (
            <p className="mt-2 font-mono text-xs text-slate-600">
              Theo dõi: {item.monitoringParameters.join(' · ')}
            </p>
          )}
        </div>
      </div>
    </article>
  );
};
