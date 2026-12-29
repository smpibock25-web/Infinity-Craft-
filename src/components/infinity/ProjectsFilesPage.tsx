import { useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileCode2,
  FileText,
  FolderOpen,
  GitBranch,
  Globe,
  Hammer,
} from 'lucide-react';
import type { FlityProject, ProjectSummary } from '../../../shared/types.ts';
import { INFINITY_CRAFT_FILES } from '../../data/infinityCraftData.ts';
import { BUILD_STATUS_META, formatBytes, LOADER_LABELS } from '../../lib/format.ts';
import { DocumentsTab } from '../DocumentsTab.tsx';

interface ProjectsFilesPageProps {
  backendProjects: ProjectSummary[];
  onOpenBackendProject: (projectId: string) => void;
  selectedBackendProject: FlityProject | null;
}

export function ProjectsFilesPage({
  backendProjects,
  onOpenBackendProject,
}: ProjectsFilesPageProps) {
  const [subTab, setSubTab] = useState<'repo' | 'uploads' | 'pages' | 'docs'>('repo');
  const [selectedPath, setSelectedPath] = useState<string>(INFINITY_CRAFT_FILES[0].path);
  const [copied, setCopied] = useState(false);

  const activeFile = INFINITY_CRAFT_FILES.find((f) => f.path === selectedPath) ?? INFINITY_CRAFT_FILES[0];

  const handleCopy = async () => {
    await navigator.clipboard.writeText(activeFile.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 border-b border-emerald-900/60 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <h1 className="text-2xl font-bold text-white">المشاريع والملفات</h1>
          <p className="max-w-2xl text-sm text-slate-300">
            تصفح الملفات الحقيقية لإضافة Infinity Craft وسير عمل GitHub Pages وبناء Maven، وأدر المشاريع المرفوعة ومستندات التخطيط.
          </p>
        </div>

        <a
          href="./downloads/infinity-craft-1.0.0-source.zip"
          download
          className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-[#04100A] hover:bg-emerald-400 transition-colors emerald-glow whitespace-nowrap shrink-0"
        >
          <Download className="h-4 w-4" />
          <span>تنزيل ملفات Infinity Craft (ZIP)</span>
        </a>
      </div>

      {/* Sub-navigation */}
      <div className="flex flex-wrap items-center gap-1 rounded-lg bg-[#0C1410] p-1 border border-emerald-900/60 w-fit">
        {[
          { id: 'repo', label: `ملفات المشروع (${INFINITY_CRAFT_FILES.length})`, icon: FileCode2 },
          { id: 'uploads', label: `المودات المرفوعة (${backendProjects.length})`, icon: FolderOpen },
          { id: 'pages', label: 'النشر على GitHub Pages', icon: Globe },
          { id: 'docs', label: 'تحليل المستندات', icon: FileText },
        ].map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id as typeof subTab)}
              className={`inline-flex items-center gap-2 rounded-md px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                subTab === tab.id
                  ? 'bg-emerald-500 text-[#04100A] font-semibold'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Repo File Explorer (Works 100% on GitHub Pages) */}
      {subTab === 'repo' && (
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="lg:col-span-4 rounded-xl border border-emerald-900/60 bg-[#0C1410] overflow-hidden">
            <div className="border-b border-emerald-900/60 px-4 py-3 text-xs font-semibold text-white">
              شجرة ملفات Infinity Craft
            </div>
            <div className="divide-y divide-emerald-900/40">
              {INFINITY_CRAFT_FILES.map((file) => {
                const active = file.path === activeFile.path;
                return (
                  <button
                    key={file.path}
                    type="button"
                    onClick={() => setSelectedPath(file.path)}
                    className={`w-full px-4 py-3 text-right transition-colors cursor-pointer ${
                      active
                        ? 'bg-emerald-500/15 text-emerald-300'
                        : 'text-slate-300 hover:bg-emerald-500/5'
                    }`}
                  >
                    <p className="truncate font-mono text-[11px]" dir="ltr">
                      {file.path}
                    </p>
                    <p className="text-[11px] text-slate-400 mt-1 leading-snug">
                      {file.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-8 rounded-xl border border-emerald-900/60 bg-[#0C1410] overflow-hidden flex flex-col">
            <div className="border-b border-emerald-900/60 px-4 py-2.5 flex items-center justify-between gap-2">
              <span className="truncate font-mono text-xs text-emerald-300" dir="ltr">
                {activeFile.path}
              </span>
              <button
                type="button"
                onClick={() => void handleCopy()}
                className="inline-flex items-center gap-1.5 rounded-md border border-emerald-900/70 px-2.5 py-1 text-[11px] text-slate-300 hover:bg-emerald-500/10 cursor-pointer shrink-0"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copied ? 'تم النسخ' : 'نسخ'}</span>
              </button>
            </div>
            <pre
              dir="ltr"
              className="max-h-[560px] flex-1 overflow-auto bg-[#060A08] p-4 font-mono text-xs leading-relaxed text-emerald-50/90"
            >
              {activeFile.content}
            </pre>
          </div>
        </div>
      )}

      {/* Backend Uploaded Mod Projects */}
      {subTab === 'uploads' && (
        <div className="rounded-xl border border-emerald-900/60 bg-[#0C1410] overflow-hidden">
          {backendProjects.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <Hammer className="mx-auto h-7 w-7 text-emerald-500/60" />
              <p className="text-sm font-medium text-white">لا توجد مودات مرفوعة على السيرفر بعد</p>
              <p className="text-xs text-slate-400">
                انتقل إلى صفحة «رفع مود» عند رغبتك في فحص ملف ZIP أو JAR وبنائه فعلياً إلى إضافة Paper وPurpur.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-right text-sm">
                <thead className="border-b border-emerald-900/60 text-xs text-slate-400">
                  <tr>
                    <th className="px-4 py-3 font-medium">المشروع</th>
                    <th className="px-4 py-3 font-medium">النوع</th>
                    <th className="px-4 py-3 font-medium">الملفات والصور</th>
                    <th className="px-4 py-3 font-medium">الحالة</th>
                    <th className="px-4 py-3 font-medium text-left">إجراء</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-emerald-900/40">
                  {backendProjects.map((proj) => {
                    const meta = BUILD_STATUS_META[proj.buildStatus];
                    return (
                      <tr key={proj.id} className="hover:bg-emerald-500/5">
                        <td className="px-4 py-3 font-medium text-white">{proj.name}</td>
                        <td className="px-4 py-3 text-xs text-slate-300 tabular-nums">
                          {LOADER_LABELS[proj.loader]} · {proj.minecraftVersion}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-300 tabular-nums">
                          {proj.totalFiles} ملف · {proj.totalImages} صورة · {formatBytes(proj.archiveSize)}
                        </td>
                        <td className={`px-4 py-3 text-xs font-medium ${meta.tone}`}>{meta.label}</td>
                        <td className="px-4 py-3 text-left">
                          <button
                            type="button"
                            onClick={() => onOpenBackendProject(proj.id)}
                            className="text-xs font-medium text-emerald-400 hover:underline cursor-pointer"
                          >
                            فحص وبناء
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* GitHub Pages Deployment Guide */}
      {subTab === 'pages' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-xl border border-emerald-900/60 bg-[#0C1410] p-6 space-y-4">
            <div className="inline-flex items-center gap-2 text-sm font-semibold text-white">
              <GitBranch className="h-4 w-4 text-emerald-400" />
              <span>جاهز للنشر التلقائي على GitHub Pages</span>
            </div>
            <ol className="space-y-3 text-sm text-slate-300 list-decimal list-inside leading-relaxed">
              <li>اضغط زر <strong className="text-white">GitHub</strong> لربط وحفظ جميع ملفات الموقع داخل مستودع باسم <span className="font-mono text-emerald-300" dir="ltr">Infinity-Craft</span>.</li>
              <li>من إعدادات المستودع في GitHub، افتح <span className="font-mono text-emerald-300" dir="ltr">Settings → Pages</span>.</li>
              <li>اختر المصدر <span className="font-mono text-emerald-300" dir="ltr">GitHub Actions</span> بدلاً من فرع ثابت.</li>
              <li>عند كل Push إلى فرع <span className="font-mono text-emerald-300" dir="ltr">main</span>، سيقوم ملف <span className="font-mono text-emerald-300" dir="ltr">.github/workflows/deploy-pages.yml</span> ببناء ونشر الموقع تلقائياً، ويقوم <span className="font-mono text-emerald-300" dir="ltr">build-infinity-craft.yml</span> ببناء ملف <span className="font-mono text-emerald-300" dir="ltr">.jar</span> الحقيقي للإضافة.</li>
            </ol>
          </div>
          <div className="rounded-xl border border-emerald-900/60 bg-[#0C1410] p-6 space-y-3">
            <p className="text-sm font-semibold text-white">ملفات التجهيز المضمّنة في المشروع</p>
            <ul className="space-y-2 text-xs text-slate-300 font-mono" dir="ltr">
              <li>.github/workflows/deploy-pages.yml</li>
              <li>.github/workflows/build-infinity-craft.yml</li>
              <li>vite.config.ts (base: './')</li>
              <li>public/downloads/infinity-craft-1.0.0-source.zip</li>
              <li>infinity-craft-plugin/pom.xml</li>
              <li>infinity-craft-plugin/src/main/java/lizak/InfinityCraftPlugin.java</li>
            </ul>
            <p className="text-xs text-slate-400 pt-2 leading-relaxed">
              جميع الصور مضمّنة عبر ES Imports ومسارات نسبية حتى تظهر كاملةً داخل صفحات GitHub Pages دون أي روابط مكسورة.
            </p>
          </div>
        </div>
      )}

      {/* Documents Analysis (PDF, DOCX, XLSX, PPTX via gemini-helium) */}
      {subTab === 'docs' && <DocumentsTab />}
    </div>
  );
}
