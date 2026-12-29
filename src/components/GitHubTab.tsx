import { Download, FileCode2, GitBranch, Workflow } from 'lucide-react';
import type { FlityProject } from '../../shared/types.ts';

interface GitHubTabProps {
  project: FlityProject | null;
}

const DEFAULT_WORKFLOW = `name: Build Flity Craft Plugin

on:
  push:
    branches: [ "main" ]
  pull_request:
    branches: [ "main" ]
  workflow_dispatch:

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-java@v4
        with:
          java-version: '21'
          distribution: 'temurin'
          cache: maven
      - name: Compile Paper/Purpur JAR
        run: mvn -B -DskipTests package
      - name: Upload Compiled Plugin JAR
        uses: actions/upload-artifact@v4
        with:
          name: flity-craft-plugin-jar
          path: target/*.jar
`;

export function GitHubTab({ project }: GitHubTabProps) {
  const workflowFile = project?.pluginFiles.find((f) => f.path.includes('workflows/'));
  const workflowContent = workflowFile?.content ?? DEFAULT_WORKFLOW;

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-200 dark:border-slate-800 pb-5 space-y-1.5">
        <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
          إدارة GitHub والتحديثات المستمرة
        </h2>
        <p className="max-w-2xl text-sm text-slate-600 dark:text-slate-400">
          اربط مشروع Flity Craft بمستودع GitHub من خلال زر GitHub في الشريط العلوي أو المحادثة، وصدّر ملفات الإضافة الجاهزة مع GitHub Actions لإعادة بناء ملف JAR تلقائياً عند كل تعديل.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121820] p-6 space-y-4">
          <div className="inline-flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
            <GitBranch className="h-4 w-4 text-emerald-500" />
            <span>خطوات الربط وتعديل الملفات على GitHub</span>
          </div>
          <ol className="space-y-3 text-sm text-slate-700 dark:text-slate-300 list-decimal list-inside leading-relaxed">
            <li>
              اربط تطبيق <strong className="font-semibold">Flity Craft</strong> مباشرة بمستودع باسم <span className="font-mono" dir="ltr">Flity-Craft</span> عبر لوحة GitHub المدمجة.
            </li>
            <li>
              بعد توليد كود الإضافة لأي مود، صدّر حزمة الكود المصدرية الكاملة التي تحتوي على <span className="font-mono" dir="ltr">pom.xml</span> وملفات Java و<span className="font-mono" dir="ltr">plugin.yml</span>.
            </li>
            <li>
              يتم تضمين ملف سير العمل <span className="font-mono" dir="ltr">.github/workflows/build.yml</span> لبناء ملف <span className="font-mono" dir="ltr">.jar</span> تلقائياً على خوادم GitHub عند كل حفظ أو تعديل.
            </li>
            <li>
              يمكنك أيضاً تعديل أي ملف Java أو YAML داخل تبويب «الكود والبناء» وإعادة البناء الفعلي فوراً قبل الرفع.
            </li>
          </ol>

          {project && project.pluginFiles.length > 0 ? (
            <div className="pt-2 flex flex-wrap gap-2">
              <a
                href={`/api/projects/${encodeURIComponent(project.id)}/download/source-zip`}
                className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-emerald-500 transition-colors"
              >
                <Download className="h-4 w-4" />
                <span>تصدير مشروع الإضافة لـ GitHub (ZIP)</span>
              </a>
              {project.buildStatus === 'succeeded' && project.artifact && (
                <a
                  href={project.artifact.downloadUrl}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 px-4 py-2.5 text-sm font-medium text-slate-900 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  <FileCode2 className="h-4 w-4" />
                  <span>تنزيل آخر JAR ناجح</span>
                </a>
              )}
            </div>
          ) : (
            <p className="pt-2 text-xs text-slate-500 dark:text-slate-400">
              ارفع موداً وولّد كود الإضافة ليظهر زر تصدير المشروع الجاهز لـ GitHub هنا.
            </p>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121820] overflow-hidden flex flex-col">
          <div className="border-b border-slate-200 dark:border-slate-800 px-4 py-3 flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-slate-100">
            <Workflow className="h-4 w-4 text-emerald-500" />
            <span dir="ltr">.github/workflows/build.yml</span>
          </div>
          <pre
            dir="ltr"
            className="flex-1 overflow-auto bg-slate-50 dark:bg-[#0B0F14] p-4 font-mono text-xs leading-relaxed text-slate-800 dark:text-slate-200"
          >
            {workflowContent}
          </pre>
        </div>
      </div>
    </div>
  );
}
