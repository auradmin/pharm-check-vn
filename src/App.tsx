import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  Clock,
  Loader2,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { TopBar } from './components/TopBar';
import { InteractionResults } from './components/InteractionResults';
import { DEFAULT_MEDICAL_DISCLAIMER, SAMPLE_CLINICAL_CASES } from './data/sampleCases';
import type {
  InteractionAnalysisResponse,
  LookupHistoryEntry,
  SampleClinicalCase,
} from './types/interaction';

const HISTORY_STORAGE_KEY = 'pharmcheck_vn_history_v1';

export default function App() {
  const [medicationsText, setMedicationsText] = useState<string>(
    'Warfarin, Aspirin, Omeprazole'
  );
  const [singleDrugInput, setSingleDrugInput] = useState<string>('');
  const [patientContext, setPatientContext] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<InteractionAnalysisResponse | null>(null);
  const [history, setHistory] = useState<LookupHistoryEntry[]>(() => {
    try {
      const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as LookupHistoryEntry[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(history.slice(0, 5)));
    } catch {
      // Ignore storage quota errors
    }
  }, [history]);

  const parsedMedicationList = useMemo(() => {
    return medicationsText
      .split(/[\n,;]+/)
      .map((item) => item.trim())
      .filter(Boolean);
  }, [medicationsText]);

  const runAnalysis = async (medsToAnalyze: string, contextToAnalyze: string) => {
    const trimmed = medsToAnalyze.trim();
    if (!trimmed) {
      setErrorMsg('Vui lòng nhập danh sách các loại thuốc bệnh nhân đang dùng.');
      return;
    }

    setIsLoading(true);
    setErrorMsg(null);

    try {
      const response = await fetch('/api/analyze-interactions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          medications: trimmed,
          patientContext: contextToAnalyze.trim(),
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.error || 'Không thể phân tích đơn thuốc lúc này.');
      }

      const typedResult = data as InteractionAnalysisResponse;
      setResult(typedResult);

      const severe = typedResult.interactions.filter((i) => i.severity === 'Nghiêm trọng').length;
      const moderate = typedResult.interactions.filter((i) => i.severity === 'Trung bình').length;
      const mild = typedResult.interactions.filter((i) => i.severity === 'Nhẹ').length;

      const entry: LookupHistoryEntry = {
        id: `${Date.now()}`,
        medicationsText: trimmed,
        patientContext: contextToAnalyze.trim(),
        timestamp: typedResult.analyzedAt || new Date().toISOString(),
        counts: { severe, moderate, mild },
        result: typedResult,
      };

      setHistory((prev) => [entry, ...prev.filter((item) => item.medicationsText !== trimmed)].slice(0, 5));
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Đã xảy ra lỗi kết nối máy chủ. Vui lòng thử lại.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runAnalysis(medicationsText, patientContext);
  };

  const handleAddSingleDrug = () => {
    const clean = singleDrugInput.trim();
    if (!clean) return;
    setMedicationsText((prev) => {
      const existing = prev.trim();
      if (!existing) return clean;
      return existing.endsWith(',') || existing.endsWith('\n')
        ? `${existing} ${clean}`
        : `${existing}, ${clean}`;
    });
    setSingleDrugInput('');
  };

  const handleReset = () => {
    setMedicationsText('');
    setSingleDrugInput('');
    setPatientContext('');
    setResult(null);
    setErrorMsg(null);
  };

  const handleLoadSample = (sample: SampleClinicalCase) => {
    setMedicationsText(sample.medicationsText);
    setPatientContext(sample.patientContext);
    setErrorMsg(null);
    const el = document.getElementById('workspace');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    void runAnalysis(sample.medicationsText, sample.patientContext);
  };

  const handleRestoreHistory = (entry: LookupHistoryEntry) => {
    setMedicationsText(entry.medicationsText);
    setPatientContext(entry.patientContext);
    setResult(entry.result);
    setErrorMsg(null);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[radial-gradient(ellipse_at_top_left,_var(--tw-gradient-stops))] from-cyan-100/75 via-sky-50 to-indigo-100/70 text-slate-900">
      <TopBar
        onReset={handleReset}
        hasContent={Boolean(medicationsText.trim() || patientContext.trim() || result)}
      />

      <main className="flex-1">
        {/* Workspace Hero & Asymmetric Split Console */}
        <section id="workspace" className="mx-auto max-w-[1360px] px-4 py-8 sm:px-6 lg:px-8">
          <div className="mb-8 max-w-3xl">
            <div className="mb-2 flex flex-wrap items-center gap-2 text-xs font-medium text-slate-600">
              <span>Họ tên: <strong className="font-semibold text-slate-900">Nguyễn Văn A</strong></span>
              <span className="text-slate-300" aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">MSSV: <strong className="font-semibold text-slate-900">12345678</strong></span>
            </div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-[#234fbd] sm:text-3xl text-balance">
              Trợ lý Tra cứu &amp; Cảnh báo Tương tác Thuốc
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-600 sm:text-base">
              Công cụ thực hành dược lâm sàng dành cho sinh viên Dược: rà soát tương tác tiềm ẩn,
              phân loại mức độ nghiêm trọng và giải thích cơ chế dược động học / dược lực học.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
            {/* Left Control Column */}
            <div className="space-y-6 lg:col-span-5 xl:col-span-4">
              <form
                onSubmit={handleSubmit}
                className="rounded-lg border border-sky-200/80 bg-white/95 p-5 space-y-5 shadow-xs"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="medications-input"
                      className="block font-display text-sm font-semibold text-slate-900"
                    >
                      Danh sách thuốc bệnh nhân đang dùng
                    </label>
                    {medicationsText.trim() && (
                      <button
                        type="button"
                        onClick={() => setMedicationsText('')}
                        className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
                      >
                        <Trash2 className="h-3 w-3" aria-hidden="true" />
                        <span>Xóa</span>
                      </button>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    Nhập tên hoạt chất hoặc biệt dược, ngăn cách bằng dấu phẩy hoặc xuống dòng.
                  </p>

                  <textarea
                    id="medications-input"
                    rows={4}
                    value={medicationsText}
                    onChange={(e) => setMedicationsText(e.target.value)}
                    placeholder="Ví dụ: Warfarin, Aspirin, Omeprazole, Amiodarone..."
                    className="mt-2.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                  />

                  {/* Quick single-drug adder */}
                  <div className="mt-2.5 flex gap-2">
                    <input
                      type="text"
                      value={singleDrugInput}
                      onChange={(e) => setSingleDrugInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddSingleDrug();
                        }
                      }}
                      placeholder="Thêm nhanh 1 thuốc (VD: Clopidogrel)"
                      aria-label="Thêm nhanh một thuốc vào danh sách"
                      className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                    />
                    <button
                      type="button"
                      onClick={handleAddSingleDrug}
                      disabled={!singleDrugInput.trim()}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 whitespace-nowrap shrink-0"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Thêm</span>
                    </button>
                  </div>

                  {parsedMedicationList.length > 0 && (
                    <div className="mt-2.5 text-xs text-slate-500">
                      Đã nhập{' '}
                      <span className="font-mono font-medium tabular-nums text-slate-800">
                        {parsedMedicationList.length}
                      </span>{' '}
                      mục: {parsedMedicationList.join(' · ')}
                    </div>
                  )}
                </div>

                <div className="border-t border-slate-100 pt-4">
                  <label
                    htmlFor="patient-context"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Bối cảnh lâm sàng (tùy chọn)
                  </label>
                  <input
                    id="patient-context"
                    type="text"
                    value={patientContext}
                    onChange={(e) => setPatientContext(e.target.value)}
                    placeholder="VD: Bệnh nhân 68 tuổi, eGFR 45 mL/phút, tiền sử loét dạ dày"
                    className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isLoading || parsedMedicationList.length === 0}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      <span>Đang phân tích tương tác...</span>
                    </>
                  ) : (
                    <>
                      <Search className="h-4 w-4" aria-hidden="true" />
                      <span>Phân tích</span>
                    </>
                  )}
                </button>
              </form>

              {/* Recent Lookup History */}
              {history.length > 0 && (
                <section
                  aria-label="Lịch sử tra cứu gần đây"
                  className="rounded-lg border border-slate-200 bg-white p-5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="flex items-center gap-2 font-display text-sm font-semibold text-slate-900">
                      <Clock className="h-4 w-4 text-slate-500" aria-hidden="true" />
                      <span>Tra cứu gần đây</span>
                    </h2>
                    <button
                      type="button"
                      onClick={() => setHistory([])}
                      className="text-xs text-slate-500 hover:text-slate-900 whitespace-nowrap shrink-0"
                    >
                      Xóa lịch sử
                    </button>
                  </div>

                  <div className="mt-3 divide-y divide-slate-100">
                    {history.map((entry) => (
                      <button
                        key={entry.id}
                        type="button"
                        onClick={() => handleRestoreHistory(entry)}
                        className="w-full py-2.5 text-left transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-sm"
                      >
                        <div className="truncate text-xs font-medium text-slate-800">
                          {entry.medicationsText}
                        </div>
                        <div className="mt-1 flex items-center gap-2 font-mono text-[11px] tabular-nums text-slate-500">
                          <span className="text-rose-700">✖ {entry.counts.severe}</span>
                          <span aria-hidden="true">·</span>
                          <span className="text-amber-700">▲ {entry.counts.moderate}</span>
                          <span aria-hidden="true">·</span>
                          <span className="text-sky-700">● {entry.counts.mild}</span>
                        </div>
                      </button>
                    ))}
                  </div>
                </section>
              )}
            </div>

            {/* Right Clinical Viewport */}
            <div className="lg:col-span-7 xl:col-span-8">
              {errorMsg && (
                <div
                  role="alert"
                  className="mb-6 flex items-start gap-3 rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
                  <div>
                    <p className="font-semibold">Không thể thực hiện phân tích</p>
                    <p className="mt-0.5 text-rose-700">{errorMsg}</p>
                  </div>
                </div>
              )}

              {isLoading ? (
                <div className="rounded-lg border border-slate-200 bg-white p-10 text-center">
                  <Loader2
                    className="mx-auto h-7 w-7 animate-spin text-blue-700"
                    aria-hidden="true"
                  />
                  <h2 className="mt-4 font-display text-base font-semibold text-slate-900">
                    Dược sĩ lâm sàng đang rà soát đơn thuốc
                  </h2>
                  <p className="mt-1.5 text-sm text-slate-500">
                    Đang đối chiếu chuyển hóa CYP450, chất vận chuyển và tương tác dược lực học...
                  </p>
                </div>
              ) : result ? (
                <InteractionResults result={result} />
              ) : (
                <div className="rounded-lg border border-sky-200/80 bg-white/95 p-6 sm:p-8 space-y-6 shadow-xs">
                  <div>
                    <h2 className="font-display text-lg font-semibold text-slate-900">
                      Sẵn sàng phân tích tương tác thuốc
                    </h2>
                    <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                      Nhập danh sách từ 2 loại thuốc trở lên ở cột bên trái và nhấn{' '}
                      <strong className="font-semibold text-slate-900">Phân tích</strong>, hoặc chọn
                      một ca lâm sàng mẫu bên dưới để thực hành ngay.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 gap-4 border-t border-slate-200 pt-6 sm:grid-cols-2">
                    <div>
                      <div className="text-xs font-semibold text-slate-900">
                        01. Rà soát Dược động học (ADME)
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-slate-600">
                        Phát hiện ức chế hoặc cảm ứng enzyme CYP450 (CYP3A4, CYP2C9, CYP2C19,
                        CYP2D6), P-glycoprotein, thay đổi hấp thu qua pH/chelat hóa và cạnh tranh
                        thải trừ thận.
                      </p>
                    </div>
                    <div>
                      <div className="text-xs font-semibold text-slate-900">
                        02. Rà soát Dược lực học
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-slate-600">
                        Đánh giá hiệp đồng tăng độc tính (xuất huyết tiêu hóa, kéo dài khoảng QTc,
                        tăng kali máu, hạ đường huyết quá mức) hoặc đối kháng làm giảm hiệu lực điều
                        trị.
                      </p>
                    </div>
                  </div>

                  <div className="border-t border-slate-200 pt-4 text-xs leading-relaxed text-slate-500">
                    {DEFAULT_MEDICAL_DISCLAIMER}
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Sample Clinical Cases Section */}
        <section
          id="sample-cases"
          className="border-t border-sky-200/80 bg-teal-50/55 py-10"
        >
          <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
              <div>
                <h2 className="font-display text-lg font-semibold text-slate-900">
                  Ca lâm sàng mẫu cho sinh viên Dược
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  Chọn một tình huống thực tế để nạp đơn thuốc và xem phân tích tương tác chi tiết.
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                <span>4 kịch bản đa thuốc phổ biến</span>
              </span>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
              {SAMPLE_CLINICAL_CASES.map((sample) => (
                <button
                  key={sample.id}
                  type="button"
                  onClick={() => handleLoadSample(sample)}
                  className="group flex flex-col justify-between rounded-lg border border-sky-200/80 bg-white/95 p-5 text-left transition-colors hover:border-blue-400 hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                      <span>{sample.specialty}</span>
                      <span className="inline-flex items-center gap-1 font-medium text-blue-700 group-hover:underline">
                        <span>Phân tích ca này</span>
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </span>
                    </div>
                    <h3 className="mt-1.5 font-display text-base font-semibold text-slate-900">
                      {sample.title}
                    </h3>
                    <p className="mt-1.5 font-mono text-xs text-slate-700">
                      {sample.medicationsText}
                    </p>
                  </div>
                  <p className="mt-3 border-t border-slate-200/80 pt-3 text-xs leading-relaxed text-slate-600">
                    Trọng tâm: {sample.learningFocus}
                  </p>
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Severity Classification Guide */}
        <section
          id="severity-guide"
          className="border-t border-sky-200/80 bg-gradient-to-b from-sky-50/90 to-indigo-50/75 py-10"
        >
          <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-8">
            <h2 className="font-display text-lg font-semibold text-slate-900">
              Quy chuẩn phân loại mức độ nghiêm trọng
            </h2>
            <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="rounded-lg border border-rose-200 bg-rose-50/85 p-5">
                <div className="text-sm font-semibold text-rose-700">✖ Nghiêm trọng</div>
                <p className="mt-2 text-sm leading-relaxed text-slate-700">
                  Nguy cơ gây biến cố bất lợi nặng, đe dọa tính mạng hoặc tổn thương cơ quan không
                  hồi phục. Thường chống chỉ định phối hợp hoặc bắt buộc đổi thuốc thay thế.
                </p>
              </div>
              <div className="rounded-lg border border-amber-200 bg-amber-50/85 p-5">
                <div className="text-sm font-semibold text-amber-700">▲ Trung bình</div>
                <p className="mt-2 text-sm leading-relaxed text-slate-700">
                  Làm thay đổi đáng kể nồng độ hoặc hiệu lực thuốc, có thể làm nặng thêm tình trạng
                  lâm sàng. Cần hiệu chỉnh liều, giãn cách giờ uống hoặc theo dõi xét nghiệm định kỳ.
                </p>
              </div>
              <div className="rounded-lg border border-sky-200 bg-sky-50/90 p-5">
                <div className="text-sm font-semibold text-sky-700">● Nhẹ</div>
                <p className="mt-2 text-sm leading-relaxed text-slate-700">
                  Mức độ ảnh hưởng lâm sàng hạn chế và thường không đòi hỏi thay đổi phác đồ. Sinh
                  viên cần nhận biết cơ chế để tư vấn bệnh nhân theo dõi triệu chứng nhẹ.
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-sky-200/80 bg-white/90 py-6">
        <div className="mx-auto flex max-w-[1360px] flex-col gap-2 px-4 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <span>PharmCheck VN · Trợ lý học tập Dược lâm sàng cho sinh viên Dược</span>
          <span>Luôn đối chiếu Dược thư Quốc gia Việt Nam và hướng dẫn điều trị hiện hành</span>
        </div>
      </footer>
    </div>
  );
}
