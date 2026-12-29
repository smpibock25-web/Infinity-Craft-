import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileCode2,
  FolderSearch,
  Image as ImageIcon,
  Layers,
  Loader2,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import type { ExtractedImageEntry, FlityProject } from '../../shared/types.ts';
import {
  FEATURE_CATEGORY_LABELS,
  FILE_CATEGORY_LABELS,
  formatBytes,
  IMAGE_CATEGORY_LABELS,
  LOADER_LABELS,
  SUPPORT_LABELS,
} from '../lib/format.ts';

interface InspectorTabProps {
  project: FlityProject;
  analyzing: boolean;
  onAnalyze: () => Promise<void>;
  onGoToBuilder: () => void;
}

export function InspectorTab({ project, analyzing, onAnalyze, onGoToBuilder }: InspectorTabProps) {
  const [subTab, setSubTab] = useState<'features' | 'images' | 'files'>('features');
  const [imageFilter, setImageFilter] = useState<string>('all');
  const [imageQuery, setImageQuery] = useState('');
  const [pixelated, setPixelated] = useState(true);
  const [lightboxImage, setLightboxImage] = useState<ExtractedImageEntry | null>(null);

  const [fileQuery, setFileQuery] = useState('');
  const [fileCategoryFilter, setFileCategoryFilter] = useState<string>('all');
  const [selectedFilePath, setSelectedFilePath] = useState<string | null>(null);
  const [fileContent, setFileContent] = useState<string>('');
  const [fileLoading, setFileLoading] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);

  const filteredImages = useMemo(() => {
    const q = imageQuery.trim().toLowerCase();
    return project.images.filter((img) => {
      if (imageFilter !== 'all' && img.category !== imageFilter) return false;
      if (q && !img.path.toLowerCase().includes(q) && !img.fileName.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [project.images, imageFilter, imageQuery]);

  const fileCategories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const f of project.files) {
      counts.set(f.category, (counts.get(f.category) ?? 0) + 1);
    }
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
  }, [project.files]);

  const filteredFiles = useMemo(() => {
    const q = fileQuery.trim().toLowerCase();
    return project.files.filter((f) => {
      if (fileCategoryFilter !== 'all' && f.category !== fileCategoryFilter) return false;
      if (q && !f.path.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [project.files, fileCategoryFilter, fileQuery]);

  const openArchiveFile = async (relPath: string, isTextReadable: boolean) => {
    setSelectedFilePath(relPath);
    setFileError(null);
    if (!isTextReadable) {
      setFileContent('');
      setFileError('هذا الملف ثنائي (صورة أو ملف مصنّف .class) ولا يمكن عرضه كنص.');
      return;
    }
    setFileLoading(true);
    try {
      const res = await fetch(
        `/api/projects/${encodeURIComponent(project.id)}/file?path=${encodeURIComponent(relPath)}`
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'تعذر قراءة الملف');
      setFileContent(data.content);
    } catch (err) {
      setFileContent('');
      setFileError(err instanceof Error ? err.message : 'تعذر قراءة الملف');
    } finally {
      setFileLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Project Header Info */}
      <div className="flex flex-col gap-5 border-b border-slate-200 dark:border-slate-800 pb-6 md:flex-row md:items-start md:justify-between">
        <div className="flex items-start gap-4 min-w-0">
          {project.previewImageUrl ? (
            <div className="h-16 w-16 shrink-0 overflow-hidden rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900">
              <img
                src={project.previewImageUrl}
                alt={project.name}
                referrerPolicy="no-referrer"
                className="h-full w-full object-contain pixelated"
              />
            </div>
          ) : (
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 text-slate-400">
              <Layers className="h-7 w-7" />
            </div>
          )}
          <div className="min-w-0 space-y-1.5">
            <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100 truncate">
              {project.name}
            </h2>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600 dark:text-slate-400 tabular-nums">
              <span>{LOADER_LABELS[project.loader]}</span>
              <span aria-hidden="true">·</span>
              <span>الإصدار {project.modVersion}</span>
              <span aria-hidden="true">·</span>
              <span>Minecraft {project.minecraftVersion}</span>
              <span aria-hidden="true">·</span>
              <span>{project.totalFiles} ملف</span>
              <span aria-hidden="true">·</span>
              <span>{project.totalImages} صورة</span>
              <span aria-hidden="true">·</span>
              <span>{formatBytes(project.archiveSize)}</span>
            </div>
            {project.metadata.description && (
              <p className="max-w-2xl text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                {project.metadata.description}
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={analyzing}
            onClick={() => void onAnalyze()}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121820] px-4 py-2 text-sm font-medium text-slate-900 dark:text-slate-100 transition-colors hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {analyzing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4 text-emerald-500" />}
            <span>{project.analysis ? 'إعادة فحص الوظائف' : 'فحص وظائف المود'}</span>
          </button>
          <button
            type="button"
            onClick={onGoToBuilder}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-emerald-500 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FileCode2 className="h-4 w-4" />
            <span>الانتقال للبناء</span>
          </button>
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="inline-flex items-center gap-1 rounded-lg bg-slate-200/70 dark:bg-slate-800/70 p-1">
          <button
            type="button"
            onClick={() => setSubTab('features')}
            className={`inline-flex items-center gap-2 rounded-md px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              subTab === 'features'
                ? 'bg-white dark:bg-[#121820] text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            <span>الوظائف والتحويل ({project.analysis?.features.length ?? 0})</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('images')}
            className={`inline-flex items-center gap-2 rounded-md px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              subTab === 'images'
                ? 'bg-white dark:bg-[#121820] text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <ImageIcon className="h-3.5 w-3.5" />
            <span>الصور المستخرجة ({project.images.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('files')}
            className={`inline-flex items-center gap-2 rounded-md px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              subTab === 'files'
                ? 'bg-white dark:bg-[#121820] text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <FolderSearch className="h-3.5 w-3.5" />
            <span>ملفات الأرشيف ({project.files.length})</span>
          </button>
        </div>

        {subTab === 'images' && project.resourcePackReady && (
          <a
            href={`/api/projects/${encodeURIComponent(project.id)}/download/resource-pack`}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" />
            <span>تنزيل حزمة الموارد (Resource Pack ZIP)</span>
          </a>
        )}
      </div>

      {/* Sub-tab 1: Mod Features & Analysis */}
      {subTab === 'features' && (
        <div className="space-y-6">
          {!project.analysis ? (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121820] p-8 text-center space-y-4">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                <FolderSearch className="h-6 w-6" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  تم استخراج جميع الملفات والصور بنجاح
                </h3>
                <p className="mx-auto max-w-lg text-sm text-slate-600 dark:text-slate-400">
                  اضغط «فحص وظائف المود» لتحليل ملفات التعريف والكود والوصفات وتحديد كيفية تحويل كل خاصية إلى إضافة Paper وPurpur من جهة السيرفر دون الحاجة لمودات لدى اللاعبين.
                </p>
              </div>
              <button
                type="button"
                disabled={analyzing}
                onClick={() => void onAnalyze()}
                className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-emerald-500 disabled:opacity-60 cursor-pointer"
              >
                {analyzing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                <span>{analyzing ? 'جارٍ فحص وتحليل جميع ملفات المود...' : 'ابدأ فحص وظائف المود'}</span>
              </button>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="grid gap-6 lg:grid-cols-3">
                <div className="lg:col-span-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121820] p-5 space-y-3">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    ملخص المود وخطة التحويل إلى Server-Side
                  </h3>
                  <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                    {project.analysis.summary}
                  </p>
                  <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed border-t border-slate-200 dark:border-slate-800 pt-3">
                    {project.analysis.serverSideFeasibility}
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121820] p-5 space-y-3 text-sm">
                  <h3 className="font-semibold text-slate-900 dark:text-slate-100">توصيات التوافق</h3>
                  <div className="space-y-2 text-slate-600 dark:text-slate-400">
                    <div className="flex items-center justify-between gap-2">
                      <span>إصدار Paper المقترح</span>
                      <span className="font-mono text-slate-900 dark:text-slate-100 tabular-nums">
                        {project.analysis.recommendedPaperVersion}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span>حزمة موارد اختيارية</span>
                      <span className="text-slate-900 dark:text-slate-100">
                        {project.analysis.resourcePackRecommended ? 'موصى بها' : 'غير ضرورية'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span>عدد الوظائف المكتشفة</span>
                      <span className="font-mono text-slate-900 dark:text-slate-100 tabular-nums">
                        {project.analysis.features.length}
                      </span>
                    </div>
                  </div>
                  {project.analysis.limitations.length > 0 && (
                    <div className="border-t border-slate-200 dark:border-slate-800 pt-3 space-y-1.5">
                      <p className="text-xs font-medium text-amber-600 dark:text-amber-400">
                        ملاحظات التوافق من جهة السيرفر
                      </p>
                      <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-400 list-disc list-inside">
                        {project.analysis.limitations.map((lim, i) => (
                          <li key={i}>{lim}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </div>

              {/* Features Table */}
              <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121820]">
                <div className="border-b border-slate-200 dark:border-slate-800 px-5 py-3.5">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    خريطة تحويل الوظائف إلى إضافة Paper وPurpur
                  </h3>
                </div>
                <div className="divide-y divide-slate-200 dark:divide-slate-800">
                  {project.analysis.features.map((feat) => {
                    const support = SUPPORT_LABELS[feat.serverSideSupport] ?? SUPPORT_LABELS.adapted;
                    return (
                      <div key={feat.id} className="p-5 space-y-2 hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-colors">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                              {feat.name}
                            </span>
                            <span className="text-xs text-slate-500 dark:text-slate-400">
                              · {FEATURE_CATEGORY_LABELS[feat.category] ?? feat.category}
                            </span>
                          </div>
                          <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${support.tone}`}>
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>{support.label}</span>
                          </span>
                        </div>
                        <p className="text-sm text-slate-600 dark:text-slate-400">{feat.description}</p>
                        <div className="grid gap-3 pt-1 md:grid-cols-2 text-xs">
                          <div className="text-slate-700 dark:text-slate-300">
                            <span className="font-medium text-slate-900 dark:text-slate-100">استراتيجية التحويل: </span>
                            {feat.conversionStrategy}
                          </div>
                          <div className="text-slate-700 dark:text-slate-300">
                            <span className="font-medium text-slate-900 dark:text-slate-100">الخصائص المحفوظة: </span>
                            {feat.preservedBehavior}
                          </div>
                        </div>
                        {feat.sourceHints.length > 0 && (
                          <p className="text-[11px] font-mono text-slate-500 dark:text-slate-500 pt-1 break-all" dir="ltr">
                            {feat.sourceHints.slice(0, 4).join(' · ')}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Sub-tab 2: Extracted Images Gallery */}
      {subTab === 'images' && (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-200/70 dark:bg-slate-800/70 p-1">
              {Object.entries(IMAGE_CATEGORY_LABELS).map(([key, label]) => {
                const count =
                  key === 'all'
                    ? project.images.length
                    : project.images.filter((i) => i.category === key).length;
                if (key !== 'all' && count === 0) return null;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setImageFilter(key)}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      imageFilter === key
                        ? 'bg-white dark:bg-[#121820] text-slate-900 dark:text-slate-100 shadow-sm'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    {label} ({count})
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-3">
              <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 cursor-pointer whitespace-nowrap shrink-0">
                <input
                  type="checkbox"
                  checked={pixelated}
                  onChange={(e) => setPixelated(e.target.checked)}
                  className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                />
                <span>عرض حاد (Pixelated)</span>
              </label>
              <div className="relative flex-1 md:w-56">
                <Search className="pointer-events-none absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={imageQuery}
                  onChange={(e) => setImageQuery(e.target.value)}
                  placeholder="بحث في أسماء الصور..."
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121820] py-1.5 pr-9 pl-3 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400"
                />
              </div>
            </div>
          </div>

          {filteredImages.length === 0 ? (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121820] p-10 text-center text-sm text-slate-500 dark:text-slate-400">
              {project.images.length === 0
                ? 'لا يحتوي ملف المود المرفوع على أي صور أو خامات (PNG/JPG/WEBP).'
                : 'لا توجد صور مطابقة للبحث أو التصنيف المحدد.'}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
              {filteredImages.map((img) => (
                <button
                  key={img.id}
                  type="button"
                  onClick={() => setLightboxImage(img)}
                  className="group overflow-hidden rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121820] text-right transition-colors hover:border-emerald-500/60 cursor-pointer"
                >
                  <div className="aspect-square w-full overflow-hidden bg-[radial-gradient(#cbd5e1_1px,transparent_1px)] dark:bg-[radial-gradient(#263241_1px,transparent_1px)] [background-size:12px_12px] p-3 flex items-center justify-center">
                    <img
                      src={img.url}
                      alt={img.fileName}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className={`max-h-full max-w-full object-contain transition-transform duration-150 group-hover:scale-105 ${pixelated ? 'pixelated' : ''}`}
                    />
                  </div>
                  <div className="border-t border-slate-200 dark:border-slate-800 p-2.5 space-y-0.5">
                    <p className="truncate text-xs font-medium text-slate-900 dark:text-slate-100" dir="ltr">
                      {img.fileName}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                      {img.width && img.height ? `${img.width}×${img.height}` : formatBytes(img.size)}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Sub-tab 3: Archive File Browser */}
      {subTab === 'files' && (
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="lg:col-span-5 space-y-3">
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={fileQuery}
                  onChange={(e) => setFileQuery(e.target.value)}
                  placeholder="ابحث داخل جميع ملفات الأرشيف..."
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121820] py-2 pr-9 pl-3 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400"
                />
              </div>
              <select
                value={fileCategoryFilter}
                onChange={(e) => setFileCategoryFilter(e.target.value)}
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121820] px-2.5 py-2 text-xs text-slate-900 dark:text-slate-100"
              >
                <option value="all">كل الأنواع ({project.files.length})</option>
                {fileCategories.map(([cat, count]) => (
                  <option key={cat} value={cat}>
                    {FILE_CATEGORY_LABELS[cat] ?? cat} ({count})
                  </option>
                ))}
              </select>
            </div>

            <div className="max-h-[540px] overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121820] divide-y divide-slate-200 dark:divide-slate-800">
              {filteredFiles.map((file) => {
                const active = selectedFilePath === file.path;
                return (
                  <button
                    key={file.path}
                    type="button"
                    onClick={() => void openArchiveFile(file.path, file.isTextReadable)}
                    className={`flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/40 text-slate-800 dark:text-slate-200'
                    }`}
                    dir="ltr"
                  >
                    <span className="truncate font-mono text-xs">{file.path}</span>
                    <span className="shrink-0 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                      {formatBytes(file.size)}
                    </span>
                  </button>
                );
              })}
              {filteredFiles.length === 0 && (
                <div className="p-8 text-center text-xs text-slate-500">لا توجد ملفات مطابقة.</div>
              )}
            </div>
          </div>

          <div className="lg:col-span-7 overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121820] flex flex-col min-h-[380px]">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-4 py-2.5">
              <span className="truncate font-mono text-xs text-slate-600 dark:text-slate-400" dir="ltr">
                {selectedFilePath ?? 'اختر ملفاً لعرض محتواه'}
              </span>
            </div>
            <div className="flex-1 overflow-auto p-4" dir="ltr">
              {fileLoading ? (
                <div className="flex h-full items-center justify-center py-12 text-slate-500">
                  <Loader2 className="h-5 w-5 animate-spin" />
                </div>
              ) : fileError ? (
                <p className="text-sm text-slate-500 dark:text-slate-400" dir="rtl">
                  {fileError}
                </p>
              ) : selectedFilePath ? (
                <pre className="font-mono text-xs leading-relaxed text-slate-800 dark:text-slate-200 whitespace-pre-wrap break-words">
                  {fileContent}
                </pre>
              ) : (
                <div className="flex h-full items-center justify-center py-16 text-sm text-slate-500 dark:text-slate-400" dir="rtl">
                  اضغط على أي ملف نصي من القائمة لعرض محتواه الكامل.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Image Lightbox Modal */}
      {lightboxImage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          onClick={() => setLightboxImage(null)}
        >
          <div
            className="relative w-full max-w-lg rounded-xl border border-slate-700 bg-[#121820] p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3">
              <span className="truncate font-mono text-xs text-slate-200" dir="ltr">
                {lightboxImage.path}
              </span>
              <button
                type="button"
                onClick={() => setLightboxImage(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
                aria-label="إغلاق"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex h-72 items-center justify-center rounded-lg bg-[radial-gradient(#263241_1px,transparent_1px)] [background-size:16px_16px] p-6">
              <img
                src={lightboxImage.url}
                alt={lightboxImage.fileName}
                referrerPolicy="no-referrer"
                className={`max-h-full max-w-full object-contain ${pixelated ? 'pixelated' : ''}`}
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400 tabular-nums">
              <span>
                {lightboxImage.width && lightboxImage.height
                  ? `${lightboxImage.width} × ${lightboxImage.height} px`
                  : 'أبعاد تلقائية'}{' '}
                · {formatBytes(lightboxImage.size)}
              </span>
              <a
                href={lightboxImage.url}
                download={lightboxImage.fileName}
                className="inline-flex items-center gap-1.5 text-emerald-400 hover:text-emerald-300"
              >
                <Download className="h-3.5 w-3.5" />
                <span>تنزيل الصورة</span>
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
