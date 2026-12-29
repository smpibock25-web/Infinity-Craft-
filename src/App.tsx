/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  FolderOpen,
  Hammer,
  Loader2,
  Moon,
  Sun,
  Trash2,
  Upload,
} from 'lucide-react';
import type { FlityProject, ProjectSummary, ToolchainStatus } from '../shared/types.ts';
import { BuilderTab } from './components/BuilderTab.tsx';
import { DocumentsTab } from './components/DocumentsTab.tsx';
import { GitHubTab } from './components/GitHubTab.tsx';
import { InspectorTab } from './components/InspectorTab.tsx';
import { UploadZone } from './components/UploadZone.tsx';
import { BUILD_STATUS_META, formatBytes, formatDateTime, LOADER_LABELS } from './lib/format.ts';

type MainTab = 'projects' | 'inspector' | 'builder' | 'documents' | 'github';

const HERO_IMAGE = '/src/assets/images/flity_craft_hero_1798585506757.jpg';
const EMBLEM_IMAGE = '/src/assets/images/flity_craft_emblem_1798585507294.jpg';

export default function App() {
  const [activeTab, setActiveTab] = useState<MainTab>('projects');
  const [darkMode, setDarkMode] = useState(true);
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [selectedProject, setSelectedProject] = useState<FlityProject | null>(null);
  const [toolchain, setToolchain] = useState<ToolchainStatus | null>(null);

  const [loadingList, setLoadingList] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [building, setBuilding] = useState(false);
  const [bannerMessage, setBannerMessage] = useState<{ type: 'error' | 'info' | 'success'; text: string } | null>(null);

  const headerFileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const html = document.documentElement;
    if (darkMode) html.classList.add('dark');
    else html.classList.remove('dark');
  }, [darkMode]);

  const fetchProjects = useCallback(async () => {
    try {
      const res = await fetch('/api/projects');
      const data = await res.json();
      if (res.ok && Array.isArray(data.projects)) {
        setProjects(data.projects as ProjectSummary[]);
      }
    } finally {
      setLoadingList(false);
    }
  }, []);

  const fetchToolchain = useCallback(async () => {
    try {
      const res = await fetch('/api/toolchain/status');
      if (res.ok) {
        const data = (await res.json()) as ToolchainStatus;
        setToolchain(data);
      }
    } catch {
      // Ignore network hiccup
    }
  }, []);

  const openProject = useCallback(async (id: string, switchTo?: MainTab) => {
    try {
      const res = await fetch(`/api/projects/${encodeURIComponent(id)}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'تعذر فتح المشروع');
      setSelectedProject(data.project as FlityProject);
      if (switchTo) setActiveTab(switchTo);
    } catch (err) {
      setBannerMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'تعذر تحميل المشروع.',
      });
    }
  }, []);

  useEffect(() => {
    void fetchProjects();
    void fetchToolchain();
  }, [fetchProjects, fetchToolchain]);

  // Poll project logs during active real Maven build
  useEffect(() => {
    if (!building || !selectedProject) return;
    const id = selectedProject.id;
    const timer = window.setInterval(() => {
      void fetch(`/api/projects/${encodeURIComponent(id)}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data?.project) {
            setSelectedProject(data.project as FlityProject);
          }
        })
        .catch(() => {});
    }, 2200);
    return () => window.clearInterval(timer);
  }, [building, selectedProject?.id]);

  const handleUpload = async (file: File) => {
    setUploading(true);
    setBannerMessage(null);
    try {
      const formData = new FormData();
      formData.append('modFile', file);
      const res = await fetch('/api/projects/upload', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'تعذر رفع ملف المود.');
      const proj = data.project as FlityProject;
      setSelectedProject(proj);
      await fetchProjects();
      setActiveTab('inspector');
      setBannerMessage({
        type: 'success',
        text: `تم فك ضغط ${proj.originalFileName} وفحص ${proj.totalFiles} ملف واستخراج ${proj.totalImages} صورة.`,
      });
    } catch (err) {
      setBannerMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'تعذر رفع ملف المود.',
      });
    } finally {
      setUploading(false);
    }
  };

  const handleAnalyze = async () => {
    if (!selectedProject) return;
    setAnalyzing(true);
    setBannerMessage(null);
    try {
      const res = await fetch(`/api/projects/${encodeURIComponent(selectedProject.id)}/analyze`, {
        method: 'POST',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'تعذر فحص وظائف المود.');
      setSelectedProject(data.project as FlityProject);
      await fetchProjects();
      setBannerMessage({
        type: 'success',
        text: 'اكتمل تحليل وظائف المود وخطة التحويل إلى Paper وPurpur.',
      });
    } catch (err) {
      setBannerMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'تعذر فحص وظائف المود.',
      });
    } finally {
      setAnalyzing(false);
    }
  };

  const handleSaveConfig = async (config: FlityProject['pluginConfig']) => {
    if (!selectedProject) return;
    setBannerMessage(null);
    const res = await fetch(`/api/projects/${encodeURIComponent(selectedProject.id)}/config`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(config),
    });
    const data = await res.json();
    if (!res.ok) {
      setBannerMessage({ type: 'error', text: data.error || 'تعذر حفظ الإعدادات.' });
      return;
    }
    setSelectedProject(data.project as FlityProject);
    setBannerMessage({ type: 'success', text: 'تم حفظ إعدادات الإضافة.' });
  };

  const handleGenerate = async () => {
    if (!selectedProject) return;
    setGenerating(true);
    setBannerMessage(null);
    try {
      const res = await fetch(`/api/projects/${encodeURIComponent(selectedProject.id)}/generate`, {
        method: 'POST',
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.project) setSelectedProject(data.project as FlityProject);
        throw new Error(data.error || 'تعذر توليد كود الإضافة.');
      }
      setSelectedProject(data.project as FlityProject);
      await fetchProjects();
      setBannerMessage({
        type: 'success',
        text: 'تم توليد ملفات الإضافة بنجاح. يمكنك الآن مراجعة الكود وبدء البناء الفعلي.',
      });
    } catch (err) {
      setBannerMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'تعذر توليد كود الإضافة.',
      });
    } finally {
      setGenerating(false);
    }
  };

  const handleSavePluginFile = async (path: string, content: string) => {
    if (!selectedProject) return;
    const res = await fetch(`/api/projects/${encodeURIComponent(selectedProject.id)}/plugin-file`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path, content }),
    });
    const data = await res.json();
    if (!res.ok) {
      setBannerMessage({ type: 'error', text: data.error || 'تعذر حفظ التعديل.' });
      return;
    }
    setSelectedProject(data.project as FlityProject);
    await fetchProjects();
    setBannerMessage({
      type: 'info',
      text: `تم حفظ التعديل في ${path}. أعد بناء ملف JAR لتطبيق التغيير.`,
    });
  };

  const handleBuild = async () => {
    if (!selectedProject) return;
    setBuilding(true);
    setBannerMessage(null);
    try {
      const res = await fetch(`/api/projects/${encodeURIComponent(selectedProject.id)}/build`, {
        method: 'POST',
      });
      const data = await res.json();
      if (data.project) setSelectedProject(data.project as FlityProject);
      await fetchProjects();
      await fetchToolchain();
      if (!res.ok) {
        throw new Error(data.error || 'فشل بناء ملف JAR.');
      }
      setBannerMessage({
        type: 'success',
        text: 'نجح البناء الفعلي وتم التحقق من ملف JAR وهو متاح الآن للتنزيل.',
      });
    } catch (err) {
      setBannerMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'فشل بناء ملف JAR.',
      });
    } finally {
      setBuilding(false);
    }
  };

  const handleDeleteProject = async (id: string) => {
    try {
      const res = await fetch(`/api/projects/${encodeURIComponent(id)}`, { method: 'DELETE' });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'تعذر حذف المشروع.');
      }
      if (selectedProject?.id === id) {
        setSelectedProject(null);
        setActiveTab('projects');
      }
      await fetchProjects();
    } catch (err) {
      setBannerMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'تعذر حذف المشروع.',
      });
    }
  };

  const navItems: Array<{ id: MainTab; label: string }> = [
    { id: 'projects', label: 'المشاريع' },
    { id: 'inspector', label: 'الفحص والصور' },
    { id: 'builder', label: 'الكود والبناء' },
    { id: 'documents', label: 'تحليل المستندات' },
    { id: 'github', label: 'GitHub' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 dark:bg-[#0B0F14] dark:text-slate-100">
      {/* Hidden input triggered by primary header CTA */}
      <input
        ref={headerFileRef}
        type="file"
        accept=".zip,.jar"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleUpload(f);
          e.target.value = '';
        }}
      />

      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 border-b border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-[#0B0F14]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-4 py-3.5 sm:px-6 lg:px-8">
          <button
            type="button"
            onClick={() => setActiveTab('projects')}
            className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            Flity Craft
          </button>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-400">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  activeTab === item.id
                    ? 'text-slate-900 dark:text-white underline underline-offset-8 decoration-emerald-500 decoration-2'
                    : 'hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <button
            type="button"
            disabled={uploading}
            onClick={() => headerFileRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-emerald-500 disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
            <span>رفع مود</span>
          </button>
        </div>
      </header>

      {/* Mobile Tab Strip (non-sticky to respect 15% mobile sticky cap) */}
      <nav className="flex md:hidden overflow-x-auto gap-1 border-b border-slate-200 dark:border-slate-800 px-4 py-2 bg-white dark:bg-[#121820]">
        {navItems.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setActiveTab(item.id)}
            className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === item.id
                ? 'bg-emerald-600 text-white'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            {item.label}
          </button>
        ))}
      </nav>

      {/* Workspace Main Content */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8 space-y-6">
        {/* Compact Workspace Utility Bar (outside header) */}
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600 dark:text-slate-400">
          <div className="flex flex-wrap items-center gap-2">
            <span>مساحة العمل</span>
            {selectedProject && (
              <>
                <span aria-hidden="true">/</span>
                <span className="font-medium text-slate-900 dark:text-slate-200">
                  {selectedProject.name}
                </span>
              </>
            )}
          </div>
          <button
            type="button"
            onClick={() => setDarkMode((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121820] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            {darkMode ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            <span>{darkMode ? 'الوضع الفاتح' : 'الوضع الداكن'}</span>
          </button>
        </div>

        {/* Feedback Banner */}
        {bannerMessage && (
          <div
            className={`flex items-center justify-between gap-3 rounded-lg border px-4 py-3 text-xs font-medium ${
              bannerMessage.type === 'error'
                ? 'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300'
                : bannerMessage.type === 'success'
                  ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                  : 'border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300'
            }`}
          >
            <span>{bannerMessage.text}</span>
            <button
              type="button"
              onClick={() => setBannerMessage(null)}
              className="underline opacity-80 hover:opacity-100 cursor-pointer shrink-0"
            >
              إغلاق
            </button>
          </div>
        )}

        {/* Tab: Projects / Home */}
        {activeTab === 'projects' && (
          <div className="space-y-8">
            {/* Hero Section */}
            <section className="grid items-stretch gap-6 lg:grid-cols-12 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121820] overflow-hidden">
              <div className="lg:col-span-6 p-6 sm:p-8 lg:p-10 flex flex-col justify-between gap-6">
                <div className="space-y-4">
                  <div className="flex items-center gap-3">
                    <img
                      src={EMBLEM_IMAGE}
                      alt="شعار Flity Craft"
                      referrerPolicy="no-referrer"
                      className="h-10 w-10 rounded-lg object-cover shrink-0"
                    />
                    <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                      Paper · Purpur · Server-Side
                    </span>
                  </div>
                  <h1 className="text-3xl sm:text-4xl font-bold leading-tight text-slate-900 dark:text-white [text-wrap:balance]">
                    حوّل مودات Minecraft إلى إضافات سيرفر حقيقية بدون تنزيل مودات
                  </h1>
                  <p className="max-w-xl text-sm sm:text-base text-slate-600 dark:text-slate-400 leading-relaxed">
                    ارفع ملف المود ZIP أو JAR لفحص جميع الملفات واستخراج الصور، وتحويل الوظائف إلى إضافة Java 21 متوافقة مع Paper وPurpur، ثم بناء ملف JAR حقيقي بعد التحقق الكامل من التصريف.
                  </p>
                </div>

                <UploadZone onUpload={handleUpload} uploading={uploading} compact />
              </div>

              <div className="lg:col-span-6 relative min-h-[260px] lg:min-h-full bg-[#0B0F14]">
                <img
                  src={HERO_IMAGE}
                  alt="تحويل مكعبات المودات إلى خوادم Paper وPurpur"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0B0F14]/80 via-transparent to-transparent lg:bg-gradient-to-r lg:from-transparent lg:to-[#121820]/30" />
              </div>
            </section>

            {/* Real Pipeline Summary Row */}
            <section className="grid gap-4 sm:grid-cols-3 border-y border-slate-200 dark:border-slate-800 py-5">
              <div className="space-y-1">
                <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  01. فحص كامل واستخراج الصور
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  قراءة جميع ملفات التعريف والوصفات والكود واستخراج الخامات والصور لعرضها وتصدير حزمة موارد اختيارية.
                </p>
              </div>
              <div className="space-y-1">
                <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  02. تحويل متوافق مع Paper وPurpur
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  بناء مشروع Maven من جهة السيرفر باستخدام PersistentDataContainer والوصفات والأوامر والأحداث.
                </p>
              </div>
              <div className="space-y-1">
                <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  03. بناء فعلي وإصلاح أخطاء
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  تصريف حقيقي بـ OpenJDK 21 وMaven مع التحقق من وجود Bytecode صالح قبل إظهار رابط تنزيل JAR.
                </p>
              </div>
            </section>

            {/* Uploaded Projects Table */}
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  المشاريع المرفوعة ({projects.length})
                </h2>
              </div>

              {loadingList ? (
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121820] p-8 flex justify-center">
                  <Loader2 className="h-5 w-5 animate-spin text-slate-400" />
                </div>
              ) : projects.length === 0 ? (
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121820] p-10 text-center space-y-2">
                  <FolderOpen className="mx-auto h-8 w-8 text-slate-400" />
                  <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                    لا توجد مودات مرفوعة بعد
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    ارفع ملف المود ZIP أو JAR من الأعلى لبدء الفحص الفعلي واستخراج الصور.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121820]">
                  <table className="w-full text-right text-sm">
                    <thead className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                      <tr>
                        <th className="px-4 py-3 font-medium">المشروع</th>
                        <th className="px-4 py-3 font-medium">النوع / الإصدار</th>
                        <th className="px-4 py-3 font-medium">الملفات والصور</th>
                        <th className="px-4 py-3 font-medium">حالة البناء</th>
                        <th className="px-4 py-3 font-medium">آخر تحديث</th>
                        <th className="px-4 py-3 font-medium text-left">إجراءات</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                      {projects.map((p) => {
                        const meta = BUILD_STATUS_META[p.buildStatus];
                        return (
                          <tr key={p.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-colors">
                            <td className="px-4 py-3">
                              <button
                                type="button"
                                onClick={() => void openProject(p.id, 'inspector')}
                                className="flex items-center gap-3 text-right cursor-pointer"
                              >
                                {p.previewImageUrl ? (
                                  <img
                                    src={p.previewImageUrl}
                                    alt={p.name}
                                    referrerPolicy="no-referrer"
                                    className="h-9 w-9 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 object-contain pixelated shrink-0"
                                  />
                                ) : (
                                  <div className="h-9 w-9 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 flex items-center justify-center text-slate-400 shrink-0">
                                    <Hammer className="h-4 w-4" />
                                  </div>
                                )}
                                <div className="min-w-0">
                                  <p className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                                    {p.name}
                                  </p>
                                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate font-mono" dir="ltr">
                                    {p.originalFileName}
                                  </p>
                                </div>
                              </button>
                            </td>
                            <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400 tabular-nums whitespace-nowrap">
                              {LOADER_LABELS[p.loader]} · {p.minecraftVersion}
                            </td>
                            <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400 tabular-nums whitespace-nowrap">
                              {p.totalFiles} ملف · {p.totalImages} صورة · {formatBytes(p.archiveSize)}
                            </td>
                            <td className={`px-4 py-3 text-xs font-medium whitespace-nowrap ${meta.tone}`}>
                              {p.hasArtifact && <CheckCircle2 className="inline h-3.5 w-3.5 ml-1" />}
                              {meta.label}
                            </td>
                            <td className="px-4 py-3 text-xs text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                              {formatDateTime(p.updatedAt)}
                            </td>
                            <td className="px-4 py-3 text-left whitespace-nowrap">
                              <div className="inline-flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => void openProject(p.id, p.generatedFilesCount > 0 ? 'builder' : 'inspector')}
                                  className="text-xs font-medium text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
                                >
                                  فتح
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleDeleteProject(p.id)}
                                  className="rounded-md p-1 text-slate-400 hover:bg-rose-500/10 hover:text-rose-500 cursor-pointer"
                                  aria-label={`حذف ${p.name}`}
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        )}

        {/* Tab: Inspector & Images */}
        {activeTab === 'inspector' && (
          selectedProject ? (
            <InspectorTab
              project={selectedProject}
              analyzing={analyzing}
              onAnalyze={handleAnalyze}
              onGoToBuilder={() => setActiveTab('builder')}
            />
          ) : (
            <div className="space-y-4">
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121820] p-8 text-center space-y-2">
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  اختر مشروعاً أو ارفع ملف مود جديد لفحصه
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  بعد الرفع ستُعرض هنا جميع الملفات، الصور المستخرجة، وتحليل وظائف المود.
                </p>
              </div>
              <UploadZone onUpload={handleUpload} uploading={uploading} />
            </div>
          )
        )}

        {/* Tab: Builder & Code Editor */}
        {activeTab === 'builder' && (
          selectedProject ? (
            <BuilderTab
              project={selectedProject}
              toolchain={toolchain}
              generating={generating}
              building={building}
              onSaveConfig={handleSaveConfig}
              onGenerate={handleGenerate}
              onBuild={handleBuild}
              onSavePluginFile={handleSavePluginFile}
              onGoToGitHub={() => setActiveTab('github')}
            />
          ) : (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121820] p-10 text-center space-y-3">
              <Hammer className="mx-auto h-7 w-7 text-slate-400" />
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                لا يوجد مشروع محدد للبناء
              </p>
              <button
                type="button"
                onClick={() => setActiveTab('projects')}
                className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-500 cursor-pointer"
              >
                العودة إلى المشاريع
              </button>
            </div>
          )
        )}

        {/* Tab: Documents Analysis */}
        {activeTab === 'documents' && <DocumentsTab />}

        {/* Tab: GitHub */}
        {activeTab === 'github' && <GitHubTab project={selectedProject} />}
      </main>

      {/* Quiet Footer */}
      <footer className="mt-12 border-t border-slate-200 dark:border-slate-800">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-5 text-xs text-slate-500 dark:text-slate-400 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <span>Flity Craft — منصة تحويل مودات Minecraft إلى إضافات Paper وPurpur</span>
          <span>بناء ملفات JAR حقيقية من جهة السيرفر</span>
        </div>
      </footer>
    </div>
  );
}
