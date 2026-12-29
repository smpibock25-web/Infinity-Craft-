import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileArchive,
  Hammer,
  Loader2,
  PackageCheck,
  Save,
  ShieldCheck,
  Sparkles,
  Terminal,
} from 'lucide-react';
import type { FlityProject, ToolchainStatus } from '../../shared/types.ts';
import { BUILD_STATUS_META, formatBytes, formatDateTime } from '../lib/format.ts';

interface BuilderTabProps {
  project: FlityProject;
  toolchain: ToolchainStatus | null;
  generating: boolean;
  building: boolean;
  onSaveConfig: (config: FlityProject['pluginConfig']) => Promise<void>;
  onGenerate: () => Promise<void>;
  onBuild: () => Promise<void>;
  onSavePluginFile: (path: string, content: string) => Promise<void>;
  onGoToGitHub: () => void;
}

export function BuilderTab({
  project,
  toolchain,
  generating,
  building,
  onSaveConfig,
  onGenerate,
  onBuild,
  onSavePluginFile,
  onGoToGitHub,
}: BuilderTabProps) {
  const [config, setConfig] = useState(project.pluginConfig);
  const [configDirty, setConfigDirty] = useState(false);
  const [savingConfig, setSavingConfig] = useState(false);

  const [selectedFile, setSelectedFile] = useState<string | null>(
    project.pluginFiles[0]?.path ?? null
  );
  const [draftContent, setDraftContent] = useState<string>(
    project.pluginFiles[0]?.content ?? ''
  );
  const [fileDirty, setFileDirty] = useState(false);
  const [savingFile, setSavingFile] = useState(false);
  const [showClasses, setShowClasses] = useState(false);

  useEffect(() => {
    setConfig(project.pluginConfig);
    setConfigDirty(false);
  }, [project.id, project.pluginConfig]);

  useEffect(() => {
    if (project.pluginFiles.length === 0) {
      setSelectedFile(null);
      setDraftContent('');
      setFileDirty(false);
      return;
    }
    const current = project.pluginFiles.find((f) => f.path === selectedFile) ?? project.pluginFiles[0];
    if (current.path !== selectedFile) {
      setSelectedFile(current.path);
      setDraftContent(current.content);
      setFileDirty(false);
    } else if (!fileDirty && draftContent !== current.content) {
      setDraftContent(current.content);
    }
  }, [project.id, project.pluginFiles, selectedFile, fileDirty, draftContent]);

  const handleSelectFile = (path: string) => {
    const found = project.pluginFiles.find((f) => f.path === path);
    if (!found) return;
    setSelectedFile(found.path);
    setDraftContent(found.content);
    setFileDirty(false);
  };

  const handleSaveCfg = async () => {
    setSavingConfig(true);
    try {
      await onSaveConfig(config);
      setConfigDirty(false);
    } finally {
      setSavingConfig(false);
    }
  };

  const handleSaveCode = async () => {
    if (!selectedFile) return;
    setSavingFile(true);
    try {
      await onSavePluginFile(selectedFile, draftContent);
      setFileDirty(false);
    } finally {
      setSavingFile(false);
    }
  };

  const statusMeta = BUILD_STATUS_META[project.buildStatus];
  const isBuildVerifiedReady =
    project.buildStatus === 'succeeded' &&
    Boolean(project.artifact) &&
    Boolean(project.artifact?.bytecodeVerified);

  return (
    <div className="space-y-6">
      {/* STRICT: Download section ONLY appears after real verified build succeeds */}
      {isBuildVerifiedReady && project.artifact ? (
        <section className="rounded-xl border border-emerald-500/40 bg-emerald-500/5 p-5 md:p-6 space-y-4">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-700 dark:text-emerald-400">
                <PackageCheck className="h-5 w-5" />
                <span>نجح البناء الفعلي — ملف الإضافة جاهز للتنزيل</span>
              </div>
              <p className="text-xs text-slate-700 dark:text-slate-300 tabular-nums">
                <span className="font-mono" dir="ltr">{project.artifact.fileName}</span>
                <span className="mx-1.5">·</span>
                <span>{formatBytes(project.artifact.size)}</span>
                <span className="mx-1.5">·</span>
                <span>{project.artifact.serverPlatform} {project.artifact.targetMcVersion}</span>
                <span className="mx-1.5">·</span>
                <span>{project.artifact.classCount} ملف .class مُصرّف</span>
              </p>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-600 dark:text-slate-400">
                <span className="inline-flex items-center gap-1">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
                  <span>MANIFEST.MF</span>
                </span>
                <span className="inline-flex items-center gap-1">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
                  <span>plugin.yml</span>
                </span>
                <span className="inline-flex items-center gap-1">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
                  <span>Bytecode 0xCAFEBABE</span>
                </span>
                <span className="font-mono" dir="ltr">SHA-256: {project.artifact.sha256.slice(0, 16)}…</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <a
                href={project.artifact.downloadUrl}
                className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-500 transition-colors whitespace-nowrap shrink-0"
              >
                <Download className="h-4 w-4" />
                <span>تنزيل ملف الإضافة (.JAR)</span>
              </a>
              <a
                href={project.artifact.sourceZipUrl}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121820] px-4 py-2.5 text-sm font-medium text-slate-900 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
              >
                <FileArchive className="h-4 w-4" />
                <span>كود المشروع (ZIP)</span>
              </a>
              {project.artifact.resourcePackUrl && (
                <a
                  href={project.artifact.resourcePackUrl}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121820] px-4 py-2.5 text-sm font-medium text-slate-900 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
                >
                  <Download className="h-4 w-4" />
                  <span>حزمة الموارد</span>
                </a>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-emerald-500/20 pt-3 text-xs text-slate-600 dark:text-slate-400">
            <button
              type="button"
              onClick={() => setShowClasses((v) => !v)}
              className="font-medium text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
            >
              {showClasses ? 'إخفاء' : 'عرض'} الملفات المُصرّفة داخل JAR ({project.artifact.classCount})
            </button>
            <button
              type="button"
              onClick={onGoToGitHub}
              className="font-medium text-slate-700 dark:text-slate-300 hover:underline cursor-pointer"
            >
              حفظ المشروع وتحديثاته في GitHub ←
            </button>
          </div>

          {showClasses && (
            <div className="max-h-40 overflow-y-auto rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B0F14] p-3 font-mono text-[11px] text-slate-700 dark:text-slate-300 space-y-0.5" dir="ltr">
              {project.artifact.classFiles.map((cls) => (
                <div key={cls}>{cls}</div>
              ))}
            </div>
          )}
        </section>
      ) : (
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121820] p-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            {project.buildStatus === 'failed' ? (
              <AlertTriangle className="h-5 w-5 shrink-0 text-rose-500 mt-0.5" />
            ) : building || generating ? (
              <Loader2 className="h-5 w-5 shrink-0 text-amber-500 animate-spin mt-0.5" />
            ) : (
              <Hammer className="h-5 w-5 shrink-0 text-slate-400 mt-0.5" />
            )}
            <div className="space-y-0.5">
              <p className={`text-sm font-semibold ${statusMeta.tone}`}>{statusMeta.label}</p>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                لا يظهر رابط تنزيل ملف JAR إلا بعد نجاح التصريف الفعلي بـ Maven/Java 21 والتحقق من الـ Bytecode.
              </p>
            </div>
          </div>
          {toolchain && (
            <span className="text-xs text-slate-500 dark:text-slate-400 shrink-0 tabular-nums">
              {toolchain.hasJavac && toolchain.hasMaven
                ? 'Java 21 وMaven جاهزان'
                : 'سيتم تثبيت Java 21 وMaven عند أول بناء'}
            </span>
          )}
        </section>
      )}

      {/* Configuration & Build Controls */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121820] p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            إعدادات الإضافة المتوافقة مع Paper وPurpur (Server-Side)
          </h3>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={generating || building}
              onClick={() => void onGenerate()}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 px-4 py-2 text-sm font-medium text-slate-900 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4 text-emerald-500" />}
              <span>{project.pluginFiles.length > 0 ? 'إعادة توليد الكود' : 'توليد كود الإضافة'}</span>
            </button>
            <button
              type="button"
              disabled={building || generating || project.pluginFiles.length === 0}
              onClick={() => void onBuild()}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-500 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {building ? <Loader2 className="h-4 w-4 animate-spin" /> : <Hammer className="h-4 w-4" />}
              <span>{building ? 'جارٍ البناء والإصلاح...' : 'بناء ملف JAR فعلي'}</span>
            </button>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
              منصة السيرفر
            </label>
            <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 dark:bg-slate-800/80 p-1">
              {(['Paper', 'Purpur'] as const).map((plat) => (
                <button
                  key={plat}
                  type="button"
                  onClick={() => {
                    setConfig((c) => ({ ...c, serverPlatform: plat }));
                    setConfigDirty(true);
                  }}
                  className={`rounded-md py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    config.serverPlatform === plat
                      ? 'bg-white dark:bg-[#121820] text-slate-900 dark:text-slate-100 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {plat}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
              إصدار Minecraft المستهدف
            </label>
            <select
              value={config.targetMcVersion}
              onChange={(e) => {
                setConfig((c) => ({ ...c, targetMcVersion: e.target.value }));
                setConfigDirty(true);
              }}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B0F14] px-3 py-2 text-xs text-slate-900 dark:text-slate-100 font-mono"
            >
              <option value="1.21.4">1.21.4</option>
              <option value="1.21.1">1.21.1</option>
              <option value="1.20.6">1.20.6</option>
              <option value="1.20.4">1.20.4</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
              اسم الإضافة (Plugin Name)
            </label>
            <input
              type="text"
              dir="ltr"
              value={config.pluginName}
              onChange={(e) => {
                setConfig((c) => ({ ...c, pluginName: e.target.value }));
                setConfigDirty(true);
              }}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B0F14] px-3 py-2 text-xs font-mono text-slate-900 dark:text-slate-100"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
              الحزمة (Java Package)
            </label>
            <input
              type="text"
              dir="ltr"
              value={config.packageName}
              onChange={(e) => {
                setConfig((c) => ({ ...c, packageName: e.target.value }));
                setConfigDirty(true);
              }}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B0F14] px-3 py-2 text-xs font-mono text-slate-900 dark:text-slate-100"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
              الصنف الرئيسي (Main Class)
            </label>
            <input
              type="text"
              dir="ltr"
              value={config.mainClass}
              onChange={(e) => {
                setConfig((c) => ({ ...c, mainClass: e.target.value }));
                setConfigDirty(true);
              }}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B0F14] px-3 py-2 text-xs font-mono text-slate-900 dark:text-slate-100"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
              الإصدار (Version)
            </label>
            <input
              type="text"
              dir="ltr"
              value={config.version}
              onChange={(e) => {
                setConfig((c) => ({ ...c, version: e.target.value }));
                setConfigDirty(true);
              }}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B0F14] px-3 py-2 text-xs font-mono text-slate-900 dark:text-slate-100"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
            تعليمات إضافية لتحويل المود (اختياري)
          </label>
          <textarea
            rows={2}
            value={config.customInstructions}
            onChange={(e) => {
              setConfig((c) => ({ ...c, customInstructions: e.target.value }));
              setConfigDirty(true);
            }}
            placeholder="مثال: أضف أمراً إدارياً لمنح العناصر المخصصة مع صلاحيات، واجعل الرسائل باللغة العربية..."
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B0F14] px-3 py-2 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400"
          />
        </div>

        {configDirty && (
          <div className="flex justify-end">
            <button
              type="button"
              disabled={savingConfig}
              onClick={() => void handleSaveCfg()}
              className="inline-flex items-center gap-2 rounded-lg border border-emerald-500/50 bg-emerald-500/10 px-4 py-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/20 cursor-pointer"
            >
              {savingConfig ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
              <span>حفظ الإعدادات</span>
            </button>
          </div>
        )}
      </section>

      {/* Source Code Editor */}
      {project.pluginFiles.length > 0 && (
        <section className="grid gap-5 lg:grid-cols-12">
          <div className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121820] overflow-hidden flex flex-col">
            <div className="border-b border-slate-200 dark:border-slate-800 px-4 py-3 flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                ملفات الإضافة ({project.pluginFiles.length})
              </span>
              <a
                href={`/api/projects/${encodeURIComponent(project.id)}/download/source-zip`}
                className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400 hover:underline"
              >
                تصدير ZIP
              </a>
            </div>
            <div className="max-h-[460px] overflow-y-auto divide-y divide-slate-200 dark:divide-slate-800">
              {project.pluginFiles.map((f) => {
                const active = selectedFile === f.path;
                return (
                  <button
                    key={f.path}
                    type="button"
                    onClick={() => handleSelectFile(f.path)}
                    className={`w-full px-3.5 py-2.5 text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                    }`}
                    dir="ltr"
                  >
                    <p className="truncate font-mono text-xs">{f.path}</p>
                    {f.description && (
                      <p className="truncate text-[11px] text-slate-500 dark:text-slate-400 mt-0.5" dir="rtl">
                        {f.description}
                      </p>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121820] overflow-hidden flex flex-col">
            <div className="border-b border-slate-200 dark:border-slate-800 px-4 py-2.5 flex items-center justify-between gap-3">
              <span className="truncate font-mono text-xs text-slate-600 dark:text-slate-400" dir="ltr">
                {selectedFile}
              </span>
              <button
                type="button"
                disabled={!fileDirty || savingFile}
                onClick={() => void handleSaveCode()}
                className="inline-flex items-center gap-1.5 rounded-md bg-emerald-600 px-3 py-1 text-xs font-medium text-white hover:bg-emerald-500 disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {savingFile ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                <span>حفظ التعديل</span>
              </button>
            </div>
            <textarea
              dir="ltr"
              spellCheck={false}
              value={draftContent}
              onChange={(e) => {
                setDraftContent(e.target.value);
                setFileDirty(true);
              }}
              className="flex-1 min-h-[420px] w-full resize-y bg-slate-50 dark:bg-[#0B0F14] p-4 font-mono text-xs leading-relaxed text-slate-900 dark:text-slate-200 focus:outline-none"
            />
          </div>
        </section>
      )}

      {/* Real Build Logs */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121820] overflow-hidden">
        <div className="border-b border-slate-200 dark:border-slate-800 px-4 py-3 flex items-center justify-between">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-slate-100">
            <Terminal className="h-4 w-4 text-slate-500" />
            <span>سجل الفحص والبناء الفعلي</span>
          </div>
          <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
            محاولات البناء: {project.buildAttempts}
          </span>
        </div>
        <div className="max-h-72 overflow-y-auto bg-slate-50 dark:bg-[#0B0F14] p-4 space-y-1.5 font-mono text-xs">
          {project.buildLogs.length === 0 ? (
            <p className="text-slate-500">لا توجد سجلات بعد.</p>
          ) : (
            project.buildLogs.map((entry, idx) => (
              <div key={idx} className="flex items-start gap-2.5 leading-relaxed">
                <span className="shrink-0 text-[10px] text-slate-500 tabular-nums pt-0.5">
                  {formatDateTime(entry.timestamp)}
                </span>
                <span
                  className={
                    entry.level === 'error'
                      ? 'text-rose-600 dark:text-rose-400'
                      : entry.level === 'warn'
                        ? 'text-amber-600 dark:text-amber-400'
                        : entry.level === 'success'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-slate-700 dark:text-slate-300'
                  }
                >
                  {entry.level === 'success' && <CheckCircle2 className="inline h-3.5 w-3.5 ml-1" />}
                  {entry.message}
                </span>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
