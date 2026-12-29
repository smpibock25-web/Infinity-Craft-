import { useRef, useState } from 'react';
import { FileSpreadsheet, FileText, Loader2, Presentation, Upload } from 'lucide-react';
import type { DocumentAnalysisResult } from '../../shared/types.ts';
import { formatBytes, formatDateTime } from '../lib/format.ts';

export function DocumentsTab() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [mode, setMode] = useState<'summary' | 'extract' | 'qa'>('summary');
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<DocumentAnalysisResult | null>(null);

  const handleAnalyze = async () => {
    if (!selectedFile) {
      setError('يرجى اختيار ملف PDF أو Word أو Excel أو PowerPoint أولاً.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const formData = new FormData();
      formData.append('document', selectedFile);
      formData.append('mode', mode);
      if (mode === 'qa' && question.trim()) {
        formData.append('question', question.trim());
      }
      const res = await fetch('/api/documents/analyze', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'تعذر تحليل المستند.');
      setResult(data.result as DocumentAnalysisResult);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تحليل المستند.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-200 dark:border-slate-800 pb-5 space-y-1.5">
        <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
          تحليل المستندات وملفات التخطيط
        </h2>
        <p className="max-w-2xl text-sm text-slate-600 dark:text-slate-400">
          ارفع ملفات التوثيق أو جداول توازن العناصر أو العروض التقديمية بصيغ PDF وDOCX وXLSX وPPTX لتلخيص النقاط الرئيسية، واستخراج البيانات المنظمة، والإجابة عن الأسئلة المستندة مباشرة إلى الملف.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-5 space-y-4">
          <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121820] p-6 space-y-4">
            <input
              ref={inputRef}
              type="file"
              accept=".pdf,.docx,.xlsx,.pptx"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0] ?? null;
                setSelectedFile(file);
                setError(null);
              }}
            />

            <div className="flex flex-col items-center text-center gap-3">
              <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
                <FileText className="h-5 w-5" />
                <FileSpreadsheet className="h-5 w-5" />
                <Presentation className="h-5 w-5" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {selectedFile ? selectedFile.name : 'اختر مستنداً للتحليل'}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  {selectedFile
                    ? `${formatBytes(selectedFile.size)} · جاهز للتحليل`
                    : 'يدعم PDF وWord (.docx) وExcel (.xlsx) وPowerPoint (.pptx)'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 px-4 py-2 text-xs font-medium text-slate-900 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>{selectedFile ? 'تغيير الملف' : 'رفع ملف'}</span>
              </button>
            </div>

            <div className="border-t border-slate-200 dark:border-slate-800 pt-4 space-y-3">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                نوع التحليل
              </label>
              <div className="grid grid-cols-3 gap-1 rounded-lg bg-slate-100 dark:bg-slate-800/80 p-1">
                {[
                  { id: 'summary', label: 'تلخيص' },
                  { id: 'extract', label: 'استخراج بيانات' },
                  { id: 'qa', label: 'سؤال مباشر' },
                ].map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setMode(item.id as 'summary' | 'extract' | 'qa')}
                    className={`rounded-md py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                      mode === item.id
                        ? 'bg-white dark:bg-[#121820] text-slate-900 dark:text-slate-100 shadow-sm'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              {mode === 'qa' && (
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                    سؤالك حول محتوى الملف
                  </label>
                  <textarea
                    rows={3}
                    value={question}
                    onChange={(e) => setQuestion(e.target.value)}
                    placeholder="مثال: ما هي الصلاحيات أو الأوامر أو المواصفات المطلوبة لإضافة السيرفر؟"
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B0F14] px-3 py-2 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400"
                  />
                </div>
              )}

              {error && (
                <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>
              )}

              <button
                type="button"
                disabled={loading || !selectedFile}
                onClick={() => void handleAnalyze()}
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-emerald-500 disabled:opacity-50 transition-colors cursor-pointer"
              >
                {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{loading ? 'جارٍ تحليل المستند...' : 'تحليل الملف الآن'}</span>
              </button>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7">
          {!result ? (
            <div className="flex h-full min-h-[320px] flex-col items-center justify-center rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121820] p-8 text-center space-y-2">
              <FileText className="h-8 w-8 text-slate-400" />
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                ستظهر نتائج التحليل والبيانات المستخرجة هنا
              </p>
              <p className="max-w-sm text-xs text-slate-500 dark:text-slate-400">
                يتم تحليل الملف مباشرة على السيرفر مع الحفاظ على دقة المعلومات الواردة داخل المستند فقط.
              </p>
            </div>
          ) : (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121820] p-5 md:p-6 space-y-5">
              <div className="border-b border-slate-200 dark:border-slate-800 pb-4 space-y-1">
                <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  {result.fileName}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  {formatBytes(result.fileSize)} · {formatDateTime(result.analyzedAt)}
                </p>
                {result.processingNote && (
                  <p className="text-xs text-emerald-600 dark:text-emerald-400 pt-1">
                    {result.processingNote}
                  </p>
                )}
              </div>

              {result.answer && (
                <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-4 space-y-1.5">
                  <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                    الإجابة المباشرة من المستند
                  </p>
                  <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed whitespace-pre-wrap">
                    {result.answer}
                  </p>
                </div>
              )}

              <div className="space-y-2">
                <h4 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  الملخص
                </h4>
                <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
                  {result.summary}
                </p>
              </div>

              {result.keyPoints.length > 0 && (
                <div className="space-y-2 border-t border-slate-200 dark:border-slate-800 pt-4">
                  <h4 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    النقاط الرئيسية
                  </h4>
                  <ul className="space-y-1.5 text-sm text-slate-700 dark:text-slate-300 list-disc list-inside">
                    {result.keyPoints.map((pt, i) => (
                      <li key={i}>{pt}</li>
                    ))}
                  </ul>
                </div>
              )}

              {result.structuredData.length > 0 && (
                <div className="space-y-4 border-t border-slate-200 dark:border-slate-800 pt-4">
                  <h4 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    البيانات المنظمة المستخرجة
                  </h4>
                  {result.structuredData.map((section, idx) => (
                    <div key={idx} className="overflow-hidden rounded-lg border border-slate-200 dark:border-slate-800">
                      <div className="bg-slate-50 dark:bg-slate-800/60 px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200">
                        {section.section}
                      </div>
                      <div className="divide-y divide-slate-200 dark:divide-slate-800">
                        {section.items.map((item, j) => (
                          <div key={j} className="grid gap-2 px-3.5 py-2 text-xs sm:grid-cols-3">
                            <span className="font-medium text-slate-700 dark:text-slate-300">{item.key}</span>
                            <span className="sm:col-span-2 text-slate-600 dark:text-slate-400">{item.value}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
