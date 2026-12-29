/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Download,
  FileCode2,
  Hammer,
  Sparkles,
  Upload,
} from 'lucide-react';
import type { FlityProject, ProjectSummary, ToolchainStatus } from '../shared/types.ts';
import { BuilderTab } from './components/BuilderTab.tsx';
import { InspectorTab } from './components/InspectorTab.tsx';
import { AiStudioPage } from './components/infinity/AiStudioPage.tsx';
import { ModDetailPage } from './components/infinity/ModDetailPage.tsx';
import { ProjectsFilesPage } from './components/infinity/ProjectsFilesPage.tsx';
import { UploadModsPage } from './components/infinity/UploadModsPage.tsx';
import {
  BUILTIN_MODS,
  INFINITY_STONES,
  SITE_MEDIA,
  type ModCatalogItem,
} from './data/infinityCraftData.ts';

type RouteView =
  | { page: 'home' }
  | { page: 'mods' }
  | { page: 'mod-detail'; slug: string }
  | { page: 'upload' }
  | { page: 'ai' }
  | { page: 'projects' }
  | { page: 'backend-project'; id: string };

const LOCAL_MODS_KEY = 'infinity_craft_custom_mods_v1';

function parseHash(): RouteView {
  const raw = window.location.hash.replace(/^#\/?/, '').trim();
  if (!raw) return { page: 'home' };
  const parts = raw.split('/').filter(Boolean);
  if (parts[0] === 'mods' && parts[1]) return { page: 'mod-detail', slug: parts[1] };
  if (parts[0] === 'mods') return { page: 'mods' };
  if (parts[0] === 'upload') return { page: 'upload' };
  if (parts[0] === 'ai') return { page: 'ai' };
  if (parts[0] === 'projects') return { page: 'projects' };
  if (parts[0] === 'inspect' && parts[1]) return { page: 'backend-project', id: parts[1] };
  return { page: 'home' };
}

function loadCustomMods(): ModCatalogItem[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_MODS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ModCatalogItem[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [route, setRoute] = useState<RouteView>(() => parseHash());
  const [customMods, setCustomMods] = useState<ModCatalogItem[]>(() => loadCustomMods());
  const [modFilter, setModFilter] = useState<string>('الكل');

  const [aiInitialMode, setAiInitialMode] = useState<'create' | 'edit'>('create');
  const [aiInitialPrompt, setAiInitialPrompt] = useState('');
  const [aiInitialName, setAiInitialName] = useState('InfinityAddon');

  const [backendProjects, setBackendProjects] = useState<ProjectSummary[]>([]);
  const [activeBackendProject, setActiveBackendProject] = useState<FlityProject | null>(null);
  const [backendSubView, setBackendSubView] = useState<'inspector' | 'builder'>('inspector');
  const [toolchain, setToolchain] = useState<ToolchainStatus | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [building, setBuilding] = useState(false);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const navigate = useCallback((hash: string) => {
    window.location.hash = hash;
    setRoute(parseHash());
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const onHash = () => setRoute(parseHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const allMods = useMemo(() => [...BUILTIN_MODS, ...customMods], [customMods]);

  const fetchBackendProjects = useCallback(async () => {
    try {
      const res = await fetch('/api/projects');
      if (!res.ok) return;
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) return;
      const data = await res.json();
      if (Array.isArray(data.projects)) setBackendProjects(data.projects as ProjectSummary[]);
    } catch {
      // Static GitHub Pages hosting — no backend server available
    }
  }, []);

  const fetchToolchain = useCallback(async () => {
    try {
      const res = await fetch('/api/toolchain/status');
      if (!res.ok) return;
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) return;
      setToolchain((await res.json()) as ToolchainStatus);
    } catch {
      // Ignore in static Pages mode
    }
  }, []);

  useEffect(() => {
    void fetchBackendProjects();
    void fetchToolchain();
  }, [fetchBackendProjects, fetchToolchain]);

  const openBackendProject = useCallback(async (id: string) => {
    try {
      const res = await fetch(`/api/projects/${encodeURIComponent(id)}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'تعذر فتح المشروع');
      setActiveBackendProject(data.project as FlityProject);
      setBackendSubView('inspector');
      navigate(`#/inspect/${id}`);
    } catch (err) {
      setToast({ type: 'error', text: err instanceof Error ? err.message : 'تعذر فتح المشروع.' });
    }
  }, [navigate]);

  useEffect(() => {
    if (route.page === 'backend-project' && (!activeBackendProject || activeBackendProject.id !== route.id)) {
      void openBackendProject(route.id);
    }
  }, [route, activeBackendProject, openBackendProject]);

  const addLocalMod = (entry: { name: string; description: string; mcVersion: string; platform: string; image?: string }) => {
    const slug = `custom-${Date.now().toString(36)}`;
    const newMod: ModCatalogItem = {
      slug,
      name: entry.name,
      tagline: entry.description.slice(0, 90),
      description: entry.description,
      image: entry.image ?? SITE_MEDIA.emeraldCoreImg,
      version: '1.0.0',
      minecraftVersion: entry.mcVersion,
      platform: entry.platform,
      category: 'حزمة ملفات جاهزة',
      availability: 'planned',
      sourceNote: 'تمت إضافة هذا المود محلياً في المتصفح. لتوفير زر تنزيل حقيقي ارفع ملفاته إلى GitHub أو ابنِه في استوديو الذكاء الاصطناعي.',
      abilities: [],
      commands: [],
      permissions: [],
      highlights: ['مضاف من لوحة Infinity Craft ويمكن تعديله وتوسعته عبر الذكاء الاصطناعي.'],
    };
    setCustomMods((prev) => {
      const next = [newMod, ...prev];
      try {
        window.localStorage.setItem(LOCAL_MODS_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota errors
      }
      return next;
    });
  };

  const selectedMod = useMemo(() => {
    if (route.page !== 'mod-detail') return null;
    return allMods.find((m) => m.slug === route.slug) ?? allMods[0] ?? null;
  }, [route, allMods]);

  const filteredMods = useMemo(() => {
    if (modFilter === 'الكل') return allMods;
    if (modFilter === 'متاح للتنزيل') return allMods.filter((m) => Boolean(m.downloadUrl && m.availability !== 'planned'));
    return allMods.filter((m) => m.category === modFilter);
  }, [allMods, modFilter]);

  const handleBackendAnalyze = async () => {
    if (!activeBackendProject) return;
    setAnalyzing(true);
    try {
      const res = await fetch(`/api/projects/${encodeURIComponent(activeBackendProject.id)}/analyze`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'تعذر التحليل');
      setActiveBackendProject(data.project as FlityProject);
      void fetchBackendProjects();
      setToast({ type: 'success', text: 'اكتمل تحليل وظائف المود.' });
    } catch (err) {
      setToast({ type: 'error', text: err instanceof Error ? err.message : 'تعذر التحليل.' });
    } finally {
      setAnalyzing(false);
    }
  };

  const handleBackendSaveConfig = async (config: FlityProject['pluginConfig']) => {
    if (!activeBackendProject) return;
    const res = await fetch(`/api/projects/${encodeURIComponent(activeBackendProject.id)}/config`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(config),
    });
    const data = await res.json();
    if (res.ok) setActiveBackendProject(data.project as FlityProject);
  };

  const handleBackendGenerate = async () => {
    if (!activeBackendProject) return;
    setGenerating(true);
    try {
      const res = await fetch(`/api/projects/${encodeURIComponent(activeBackendProject.id)}/generate`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'تعذر التوليد');
      setActiveBackendProject(data.project as FlityProject);
      void fetchBackendProjects();
      setToast({ type: 'success', text: 'تم توليد ملفات الإضافة بنجاح.' });
    } catch (err) {
      setToast({ type: 'error', text: err instanceof Error ? err.message : 'تعذر التوليد.' });
    } finally {
      setGenerating(false);
    }
  };

  const handleBackendSaveFile = async (path: string, content: string) => {
    if (!activeBackendProject) return;
    const res = await fetch(`/api/projects/${encodeURIComponent(activeBackendProject.id)}/plugin-file`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path, content }),
    });
    const data = await res.json();
    if (res.ok) setActiveBackendProject(data.project as FlityProject);
  };

  const handleBackendBuild = async () => {
    if (!activeBackendProject) return;
    setBuilding(true);
    try {
      const res = await fetch(`/api/projects/${encodeURIComponent(activeBackendProject.id)}/build`, { method: 'POST' });
      const data = await res.json();
      if (data.project) setActiveBackendProject(data.project as FlityProject);
      void fetchBackendProjects();
      void fetchToolchain();
      if (!res.ok) throw new Error(data.error || 'فشل البناء');
      setToast({ type: 'success', text: 'نجح بناء ملف JAR والتحقق منه!' });
    } catch (err) {
      setToast({ type: 'error', text: err instanceof Error ? err.message : 'فشل البناء.' });
    } finally {
      setBuilding(false);
    }
  };

  const navLinks: Array<{ hash: string; page: RouteView['page']; label: string }> = [
    { hash: '#/', page: 'home', label: 'الرئيسية' },
    { hash: '#/mods', page: 'mods', label: 'المودات' },
    { hash: '#/upload', page: 'upload', label: 'رفع مود' },
    { hash: '#/ai', page: 'ai', label: 'الذكاء الاصطناعي' },
    { hash: '#/projects', page: 'projects', label: 'المشاريع' },
  ];

  const renderModCard = (mod: ModCatalogItem) => {
    const hasDownload = Boolean(mod.downloadUrl && mod.availability !== 'planned');
    return (
      <article
        key={mod.slug}
        className="group flex flex-col overflow-hidden rounded-2xl border border-emerald-900/60 bg-[#0C1410] transition-colors hover:border-emerald-500/50"
      >
        <button
          type="button"
          onClick={() => navigate(`#/mods/${mod.slug}`)}
          className="relative aspect-[4/3] w-full overflow-hidden bg-[#060A08] cursor-pointer text-right"
        >
          <img
            src={mod.image}
            alt={mod.name}
            loading="lazy"
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0C1410] via-transparent to-transparent" />
        </button>

        <div className="flex flex-1 flex-col justify-between gap-4 p-5">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-x-2 text-[11px] text-emerald-400 tabular-nums">
              <span>{mod.category}</span>
              <span aria-hidden="true">·</span>
              <span>{mod.minecraftVersion}</span>
            </div>
            <h3 className="text-base font-bold text-white leading-snug">
              <button
                type="button"
                onClick={() => navigate(`#/mods/${mod.slug}`)}
                className="text-right hover:text-emerald-300 transition-colors cursor-pointer"
              >
                {mod.name}
              </button>
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed line-clamp-3">
              {mod.tagline}
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-emerald-900/40 pt-3.5">
            <button
              type="button"
              onClick={() => navigate(`#/mods/${mod.slug}`)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400 hover:text-emerald-300 cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>التفاصيل والقدرات</span>
              <ArrowLeft className="h-3.5 w-3.5" />
            </button>

            {hasDownload ? (
              <a
                href={mod.downloadUrl}
                download
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 py-1.5 text-xs font-semibold text-[#04100A] hover:bg-emerald-400 transition-colors whitespace-nowrap shrink-0"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Download</span>
              </a>
            ) : (
              <span className="text-[11px] text-slate-500 whitespace-nowrap">
                قيد التطوير
              </span>
            )}
          </div>
        </div>
      </article>
    );
  };

  return (
    <div className="min-h-screen flex flex-col text-slate-100">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 border-b border-emerald-900/50 bg-[#060A08]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-4 py-3.5 sm:px-6 lg:px-8">
          <a
            href="#/"
            onClick={(e) => {
              e.preventDefault();
              navigate('#/');
            }}
            className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            Infinity Craft
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-300">
            {navLinks.map((item) => {
              const active =
                route.page === item.page ||
                (item.page === 'mods' && route.page === 'mod-detail') ||
                (item.page === 'projects' && route.page === 'backend-project');
              return (
                <a
                  key={item.hash}
                  href={item.hash}
                  onClick={(e) => {
                    e.preventDefault();
                    navigate(item.hash);
                  }}
                  className={`whitespace-nowrap shrink-0 transition-colors ${
                    active
                      ? 'text-emerald-300 underline underline-offset-8 decoration-emerald-400 decoration-2'
                      : 'hover:text-white'
                  }`}
                >
                  {item.label}
                </a>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={() => navigate('#/mods')}
            className="rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-[#04100A] transition-colors hover:bg-emerald-400 emerald-glow whitespace-nowrap shrink-0 cursor-pointer"
          >
            استعرض المودات
          </button>
        </div>
      </header>

      {/* Mobile Nav Strip (non-sticky for <= 15% sticky height cap) */}
      <nav className="flex md:hidden overflow-x-auto gap-1 border-b border-emerald-900/50 bg-[#0A110E] px-4 py-2">
        {navLinks.map((item) => {
          const active =
            route.page === item.page ||
            (item.page === 'mods' && route.page === 'mod-detail');
          return (
            <button
              key={item.hash}
              type="button"
              onClick={() => navigate(item.hash)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                active ? 'bg-emerald-500 text-[#04100A] font-semibold' : 'text-slate-300'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8 space-y-10">
        {toast && (
          <div
            className={`flex items-center justify-between gap-3 rounded-lg border px-4 py-3 text-xs font-medium ${
              toast.type === 'error'
                ? 'border-rose-500/30 bg-rose-500/10 text-rose-200'
                : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
            }`}
          >
            <span>{toast.text}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="underline opacity-80 hover:opacity-100 cursor-pointer"
            >
              إغلاق
            </button>
          </div>
        )}

        {/* HOME */}
        {route.page === 'home' && (
          <div className="space-y-14">
            {/* Hero */}
            <section className="relative overflow-hidden rounded-3xl border border-emerald-500/25 bg-[#080F0B] emerald-border-glow">
              <div className="relative min-h-[420px] sm:min-h-[480px] flex items-end">
                <img
                  src={SITE_MEDIA.heroBanner}
                  alt="عالم Infinity Craft تحت أمطار النيازك الخضراء"
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 h-full w-full object-cover"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#060A08] via-[#060A08]/65 to-[#060A08]/20" />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-l from-[#060A08]/85 via-[#060A08]/35 to-transparent" />

                <div className="relative z-10 max-w-2xl p-6 sm:p-10 lg:p-12 space-y-5">
                  <p className="text-xs font-medium text-emerald-400">
                    Paper · Purpur · Server-Side · 1.21.11
                  </p>
                  <h1 className="text-4xl sm:text-5xl font-bold leading-tight text-white [text-wrap:balance]">
                    عالم Infinity Craft لمودات وإضافات السيرفر
                  </h1>
                  <p className="text-sm sm:text-base text-slate-200 leading-relaxed max-w-xl">
                    اكتشف الأحجار الخمسة ونظام النيازك الساقطة، نزّل الحزم المصدرية الحقيقية المتوفرة مباشرة، أو أنشئ وعدّل موداتك بالذكاء الاصطناعي في مكان واحد.
                  </p>
                  <div className="flex flex-wrap items-center gap-4 pt-1">
                    <button
                      type="button"
                      onClick={() => navigate('#/mods')}
                      className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-6 py-3 text-sm font-semibold text-[#04100A] hover:bg-emerald-400 transition-colors emerald-glow cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <span>استعرض قسم المودات</span>
                      <ArrowLeft className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate('#/ai')}
                      className="inline-flex items-center gap-2 text-sm font-medium text-emerald-300 hover:text-emerald-200 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Sparkles className="h-4 w-4" />
                      <span>استوديو الذكاء الاصطناعي</span>
                    </button>
                  </div>
                </div>
              </div>
            </section>

            {/* Infinity Craft Stones Section */}
            <section id="infinity-craft-stones" className="space-y-6">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div className="space-y-1">
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
                    Infinity Craft Stones
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-300">
                    أحجار Minecraft الخمسة: الأحمر، الأزرق، الأسود، الأصفر، والأخضر — تتفعّل تلقائياً داخل خانات المخزون 9–35 من جهة السيرفر دون تثبيت أي مود على جهاز اللاعب.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('#/mods/infinity-craft-core')}
                  className="text-xs font-medium text-emerald-400 hover:text-emerald-300 cursor-pointer whitespace-nowrap"
                >
                  صفحة المود الكاملة ←
                </button>
              </div>

              {/* Large Featured Mod Showcase Image */}
              <div className="relative overflow-hidden rounded-3xl border border-emerald-500/25 bg-[#080F0B] emerald-border-glow">
                <div className="relative aspect-[16/9] max-h-[420px] w-full">
                  <img
                    src={SITE_MEDIA.stonesShowcase}
                    alt="صورة رئيسية لأحجار Infinity Craft الخمسة: الأحمر والأزرق والأسود والأصفر والأخضر"
                    loading="eager"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#060A08]/90 via-[#060A08]/25 to-transparent" />
                  <div className="absolute bottom-0 right-0 left-0 p-5 sm:p-8 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                    <div className="space-y-1">
                      <p className="text-xs font-medium text-emerald-400">
                        مجموعة الأحجار الخمسة · CustomModelData 1001–1005
                      </p>
                      <h3 className="text-xl sm:text-2xl font-bold text-white">
                        قوة الأحجار الأبدية داخل سيرفر Paper وPurpur
                      </h3>
                    </div>
                    <a
                      href="./downloads/infinity-craft-1.0.0-source.zip"
                      download
                      className="inline-flex w-fit items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-[#04100A] hover:bg-emerald-400 transition-colors emerald-glow whitespace-nowrap shrink-0"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>تنزيل ملفات المود (ZIP)</span>
                    </a>
                  </div>
                </div>
              </div>

              {/* Five Individual Minecraft Stone Cards */}
              <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-5">
                {INFINITY_STONES.map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => navigate('#/mods/infinity-craft-core')}
                    className="group overflow-hidden rounded-2xl border bg-[#0C1410] text-right transition-all duration-200 hover:-translate-y-1 cursor-pointer flex flex-col"
                    style={{ borderColor: `${st.color}40` }}
                  >
                    <div className="relative aspect-square w-full overflow-hidden bg-[#060A08]">
                      <img
                        src={st.image}
                        alt={`${st.arabicName} — ${st.name}`}
                        loading="eager"
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0C1410] via-transparent to-transparent" />
                    </div>
                    <div className="p-4 space-y-1.5 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold" style={{ color: st.color }}>
                          {st.arabicName}
                        </span>
                        <span className="font-mono text-[10px] text-slate-400 tabular-nums" dir="ltr">
                          CMD {st.cmd}
                        </span>
                      </div>
                      <p className="text-[11px] font-medium text-slate-300" dir="ltr">{st.name}</p>
                      <p className="font-mono text-xs font-semibold text-emerald-300" dir="ltr">{st.power}</p>
                      <p className="text-[11px] text-slate-400 leading-relaxed pt-0.5">{st.detail}</p>
                    </div>
                  </button>
                ))}
              </div>
            </section>

            {/* Featured Mods */}
            <section className="space-y-5">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div className="space-y-1">
                  <h2 className="text-xl sm:text-2xl font-bold text-white">المودات والإضافات</h2>
                  <p className="text-xs sm:text-sm text-slate-400">
                    صور ظاهرة، وصف واضح، صفحة كاملة لكل مود، وأزرار تنزيل حقيقية فقط للملفات المتوفرة.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('#/mods')}
                  className="text-xs font-medium text-emerald-400 hover:text-emerald-300 cursor-pointer"
                >
                  عرض الكل ({allMods.length}) ←
                </button>
              </div>
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                {allMods.slice(0, 4).map(renderModCard)}
              </div>
            </section>

            {/* AI Forge Spotlight */}
            <section className="grid items-stretch gap-6 lg:grid-cols-12 rounded-2xl border border-emerald-500/20 bg-[#0C1410] overflow-hidden">
              <div className="lg:col-span-6 p-6 sm:p-8 lg:p-10 flex flex-col justify-center gap-4">
                <p className="text-xs font-medium text-emerald-400">إنشاء وتعديل بالذكاء الاصطناعي</p>
                <h2 className="text-2xl sm:text-3xl font-bold text-white [text-wrap:balance]">
                  صمّم مودك القادم أو عدّل قدرات Infinity Craft مباشرة
                </h2>
                <p className="text-sm text-slate-300 leading-relaxed">
                  أضف أحجاراً جديدة، خصّص أوامر السيرفر، عدّل توازن النيازك، وصدّر ملفات Java 21 وMaven الجاهزة للبناء في خطوة واحدة.
                </p>
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setAiInitialMode('create');
                      setAiInitialPrompt('');
                      navigate('#/ai');
                    }}
                    className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-[#04100A] hover:bg-emerald-400 cursor-pointer emerald-glow"
                  >
                    <Sparkles className="h-4 w-4" />
                    <span>افتح استوديو الذكاء الاصطناعي</span>
                  </button>
                </div>
              </div>
              <div className="lg:col-span-6 relative min-h-[240px] bg-[#060A08]">
                <img
                  src={SITE_MEDIA.aiForgeImg}
                  alt="ورشة الذكاء الاصطناعي لتطوير مودات Infinity Craft"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#060A08]/80 via-transparent to-transparent lg:bg-gradient-to-l lg:from-[#0C1410]/45 lg:to-transparent" />
              </div>
            </section>

            {/* Upload & Projects Quick Access */}
            <section className="grid gap-5 md:grid-cols-2">
              <div className="rounded-2xl border border-emerald-900/60 bg-[#0C1410] p-6 space-y-3 flex flex-col justify-between">
                <div className="space-y-2">
                  <Upload className="h-5 w-5 text-emerald-400" />
                  <h3 className="text-lg font-bold text-white">رفع وإضافة مودات لاحقاً</h3>
                  <p className="text-sm text-slate-300 leading-relaxed">
                    منطقة مخصصة لرفع ملفات ZIP أو JAR وفحص محتوياتها أو إضافة بطاقات مودات جديدة متى أردت.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('#/upload')}
                  className="w-fit text-xs font-medium text-emerald-400 hover:text-emerald-300 cursor-pointer pt-2"
                >
                  الانتقال إلى قسم الرفع ←
                </button>
              </div>

              <div className="rounded-2xl border border-emerald-900/60 bg-[#0C1410] p-6 space-y-3 flex flex-col justify-between">
                <div className="space-y-2">
                  <FileCode2 className="h-5 w-5 text-emerald-400" />
                  <h3 className="text-lg font-bold text-white">المشاريع والملفات وGitHub Pages</h3>
                  <p className="text-sm text-slate-300 leading-relaxed">
                    تصفّح كود إضافة Infinity Craft الحقيقي، نزّل ملفات المشروع، وراجع إعدادات النشر التلقائي على GitHub Pages.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('#/projects')}
                  className="w-fit text-xs font-medium text-emerald-400 hover:text-emerald-300 cursor-pointer pt-2"
                >
                  استعراض الملفات والمشاريع ←
                </button>
              </div>
            </section>
          </div>
        )}

        {/* MODS CATALOG */}
        {route.page === 'mods' && (
          <div className="space-y-6">
            <div className="flex flex-col gap-4 border-b border-emerald-900/60 pb-5 sm:flex-row sm:items-end sm:justify-between">
              <div className="space-y-1.5">
                <h1 className="text-2xl sm:text-3xl font-bold text-white">قسم المودات</h1>
                <p className="text-sm text-slate-300">
                  اختر أي مود لعرض صفحته الكاملة وصوره وقدراته وروابط التنزيل الحقيقية المتوفرة.
                </p>
              </div>

              <div className="flex flex-wrap gap-1 rounded-lg bg-[#0C1410] p-1 border border-emerald-900/60 w-fit">
                {['الكل', 'متاح للتنزيل', 'إضافة سيرفر كاملة', 'نظام نيازك وأحداث', 'نظام أحجار وقدرات'].map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setModFilter(cat)}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      modFilter === cat
                        ? 'bg-emerald-500 text-[#04100A] font-semibold'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {filteredMods.map(renderModCard)}
            </div>
          </div>
        )}

        {/* MOD DETAIL PAGE */}
        {route.page === 'mod-detail' && selectedMod && (
          <ModDetailPage
            mod={selectedMod}
            onBack={() => navigate('#/mods')}
            onOpenAiEdit={(mod) => {
              setAiInitialMode(mod.availability === 'planned' ? 'create' : 'edit');
              setAiInitialName(mod.slug === 'infinity-craft-core' ? 'InfinityCraft' : 'InfinityAddon');
              setAiInitialPrompt(
                mod.availability === 'planned'
                  ? `أنشئ إضافة ${mod.name}: ${mod.description}`
                  : `عدّل إضافة ${mod.name} مع الحفاظ على جميع القدرات الحالية: `
              );
              navigate('#/ai');
            }}
            onOpenFiles={() => navigate('#/projects')}
          />
        )}

        {/* UPLOAD MODS */}
        {route.page === 'upload' && (
          <UploadModsPage
            onBackendUploadSuccess={(proj) => {
              setActiveBackendProject(proj);
              void fetchBackendProjects();
              navigate(`#/inspect/${proj.id}`);
            }}
            onAddCatalogMod={addLocalMod}
          />
        )}

        {/* AI MOD STUDIO */}
        {route.page === 'ai' && (
          <AiStudioPage
            initialMode={aiInitialMode}
            initialPrompt={aiInitialPrompt}
            initialModName={aiInitialName}
            onSaveToLocalMods={(entry) => addLocalMod(entry)}
          />
        )}

        {/* PROJECTS & FILES */}
        {route.page === 'projects' && (
          <ProjectsFilesPage
            backendProjects={backendProjects}
            selectedBackendProject={activeBackendProject}
            onOpenBackendProject={(id) => void openBackendProject(id)}
          />
        )}

        {/* BACKEND UPLOADED MOD INSPECTOR / BUILDER */}
        {route.page === 'backend-project' && activeBackendProject && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-emerald-900/60 pb-4">
              <button
                type="button"
                onClick={() => navigate('#/projects')}
                className="text-xs font-medium text-emerald-400 hover:underline cursor-pointer"
              >
                العودة إلى المشاريع والملفات →
              </button>
              <div className="inline-flex gap-1 rounded-lg bg-[#0C1410] p-1 border border-emerald-900/60">
                <button
                  type="button"
                  onClick={() => setBackendSubView('inspector')}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
                    backendSubView === 'inspector' ? 'bg-emerald-500 text-[#04100A] font-semibold' : 'text-slate-300'
                  }`}
                >
                  <span>الفحص والصور</span>
                </button>
                <button
                  type="button"
                  onClick={() => setBackendSubView('builder')}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
                    backendSubView === 'builder' ? 'bg-emerald-500 text-[#04100A] font-semibold' : 'text-slate-300'
                  }`}
                >
                  <Hammer className="h-3.5 w-3.5" />
                  <span>الكود وبناء JAR</span>
                </button>
              </div>
            </div>

            {backendSubView === 'inspector' ? (
              <InspectorTab
                project={activeBackendProject}
                analyzing={analyzing}
                onAnalyze={handleBackendAnalyze}
                onGoToBuilder={() => setBackendSubView('builder')}
              />
            ) : (
              <BuilderTab
                project={activeBackendProject}
                toolchain={toolchain}
                generating={generating}
                building={building}
                onSaveConfig={handleBackendSaveConfig}
                onGenerate={handleBackendGenerate}
                onBuild={handleBackendBuild}
                onSavePluginFile={handleBackendSaveFile}
                onGoToGitHub={() => navigate('#/projects')}
              />
            )}
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="mt-14 border-t border-emerald-900/50 bg-[#050806]">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-6 text-xs text-slate-400 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <span className="font-display font-semibold text-white">Infinity Craft</span>
            <span aria-hidden="true">·</span>
            <span>مودات وإضافات Paper وPurpur من جهة السيرفر</span>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <a href="#/mods" onClick={(e) => { e.preventDefault(); navigate('#/mods'); }} className="hover:text-emerald-300">المودات</a>
            <a href="#/upload" onClick={(e) => { e.preventDefault(); navigate('#/upload'); }} className="hover:text-emerald-300">رفع مود</a>
            <a href="#/ai" onClick={(e) => { e.preventDefault(); navigate('#/ai'); }} className="hover:text-emerald-300">الذكاء الاصطناعي</a>
            <a href="#/projects" onClick={(e) => { e.preventDefault(); navigate('#/projects'); }} className="hover:text-emerald-300">المشاريع والملفات</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
