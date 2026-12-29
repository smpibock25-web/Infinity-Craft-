import 'dotenv/config';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import AdmZip from 'adm-zip';
import express, { type NextFunction, type Request, type Response } from 'express';
import multer from 'multer';
import { createServer as createViteServer } from 'vite';
import type { BuildLogEntry, FlityProject, PluginSourceFile } from './shared/types.ts';
import {
  analyzeDocumentWithGemini,
  analyzeModWithGemini,
  createOrEditModWithGemini,
  generatePaperPluginWithGemini,
  repairPluginCodeWithGemini,
} from './server/gemini.ts';
import {
  ensureToolchainReady,
  getToolchainStatus,
  runRealMavenBuild,
  verifyJarArtifact,
} from './server/javaToolchain.ts';
import {
  buildResourcePackZipBuffer,
  collectInspectionContext,
  extractAndInspectModArchive,
  sanitizeSlug,
  toPascalCase,
} from './server/modInspector.ts';
import {
  deleteProject,
  ensureWorkspaceDirs,
  getProjectArtifactDir,
  getProjectExtractedDir,
  getProjectImagesDir,
  listProjects,
  loadProject,
  resolveInsideDir,
  saveProject,
  writePluginFilesToDisk,
} from './server/projectStore.ts';

ensureWorkspaceDirs();

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '4mb' }));

// Security headers for API responses
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  next();
});

const uploadMod = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 60 * 1024 * 1024 }, // 60 MB archive limit
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (ext === '.zip' || ext === '.jar') {
      cb(null, true);
    } else {
      cb(new Error('يُسمح فقط برفع ملفات بصيغة ZIP أو JAR.'));
    }
  },
});

const ALLOWED_DOC_MIMES = new Map<string, string>([
  ['.pdf', 'application/pdf'],
  ['.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
  ['.xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
  ['.pptx', 'application/vnd.openxmlformats-officedocument.presentationml.presentation'],
]);

const uploadDoc = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 20 * 1024 * 1024 }, // 20 MB document limit
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (ALLOWED_DOC_MIMES.has(ext)) {
      cb(null, true);
    } else {
      cb(new Error('الصيغ المدعومة للمستندات هي PDF وDOCX وXLSX وPPTX فقط.'));
    }
  },
});

const IMAGE_MIME_MAP: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
};

const activeBuilds = new Set<string>();

function addLog(project: FlityProject, level: BuildLogEntry['level'], message: string): void {
  project.buildLogs.push({
    timestamp: new Date().toISOString(),
    level,
    message: message.slice(0, 600),
  });
  if (project.buildLogs.length > 400) {
    project.buildLogs = project.buildLogs.slice(-400);
  }
}

// --- Toolchain ---
app.get('/api/toolchain/status', async (_req: Request, res: Response) => {
  try {
    const status = await getToolchainStatus();
    res.json(status);
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to inspect toolchain' });
  }
});

app.post('/api/toolchain/prepare', async (_req: Request, res: Response) => {
  try {
    await ensureToolchainReady();
    const status = await getToolchainStatus();
    res.json(status);
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to prepare toolchain' });
  }
});

// --- Projects ---
app.get('/api/projects', (_req: Request, res: Response) => {
  try {
    res.json({ projects: listProjects() });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to list projects' });
  }
});

app.post('/api/projects/upload', uploadMod.single('modFile'), (req: Request, res: Response) => {
  try {
    if (!req.file) {
      res.status(400).json({ error: 'يرجى اختيار ملف مود بصيغة ZIP أو JAR.' });
      return;
    }

    const projectId = `fc_${Date.now().toString(36)}_${crypto.randomBytes(4).toString('hex')}`;
    const originalFileName = path.basename(req.file.originalname);

    const inspected = extractAndInspectModArchive(projectId, req.file.buffer, originalFileName);
    const hasAssets = inspected.files.some((f) => f.path.toLowerCase().includes('assets/'));
    const pluginName = toPascalCase(inspected.metadata.name || inspected.metadata.modId);
    const pkgSlug = sanitizeSlug(inspected.metadata.modId || pluginName);
    const mcVer = /^1\.\d+(?:\.\d+)?$/.test(inspected.metadata.minecraftVersion)
      ? inspected.metadata.minecraftVersion.split('.').length === 2
        ? `${inspected.metadata.minecraftVersion}.4`
        : inspected.metadata.minecraftVersion
      : '1.21.4';
    const supportedPaperVersions = ['1.21.4', '1.21.1', '1.20.6', '1.20.4'];
    const targetMcVersion = supportedPaperVersions.includes(mcVer) ? mcVer : '1.21.4';

    const now = new Date().toISOString();
    const project: FlityProject = {
      id: projectId,
      name: inspected.metadata.name || originalFileName,
      originalFileName,
      uploadedAt: now,
      updatedAt: now,
      archiveSize: req.file.size,
      totalFiles: inspected.files.length,
      totalImages: inspected.images.length,
      loader: inspected.metadata.loader,
      minecraftVersion: inspected.metadata.minecraftVersion,
      modVersion: inspected.metadata.version,
      buildStatus: 'idle',
      hasArtifact: false,
      analyzed: false,
      generatedFilesCount: 0,
      previewImageUrl: inspected.images[0]?.url,
      metadata: inspected.metadata,
      files: inspected.files,
      images: inspected.images,
      analysis: null,
      pluginConfig: {
        pluginName,
        packageName: `com.flitycraft.${pkgSlug}`,
        version: inspected.metadata.version || '1.0.0',
        mainClass: `${pluginName}Plugin`,
        author: inspected.metadata.authors[0] || 'Flity Craft',
        serverPlatform: 'Paper',
        targetMcVersion,
        customInstructions: '',
      },
      pluginFiles: [],
      buildLogs: [
        {
          timestamp: now,
          level: 'success',
          message: `تم فك ضغط ${originalFileName} وفحص ${inspected.files.length} ملف واستخراج ${inspected.images.length} صورة بنجاح.`,
        },
      ],
      buildAttempts: 0,
      lastBuildError: null,
      artifact: null,
      resourcePackReady: hasAssets,
    };

    saveProject(project);
    res.status(201).json({ project });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'تعذر قراءة أو فك ضغط ملف المود.' });
  }
});

app.get('/api/projects/:id', (req: Request, res: Response) => {
  try {
    const project = loadProject(String(req.params.id));
    if (!project) {
      res.status(404).json({ error: 'المشروع غير موجود.' });
      return;
    }
    res.json({ project });
  } catch {
    res.status(400).json({ error: 'معرّف المشروع غير صالح.' });
  }
});

app.delete('/api/projects/:id', (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    if (activeBuilds.has(id)) {
      res.status(409).json({ error: 'لا يمكن حذف مشروع أثناء عملية البناء.' });
      return;
    }
    const ok = deleteProject(id);
    if (!ok) {
      res.status(404).json({ error: 'المشروع غير موجود.' });
      return;
    }
    res.json({ deleted: true });
  } catch {
    res.status(400).json({ error: 'معرّف المشروع غير صالح.' });
  }
});

app.get('/api/projects/:id/images/:fileName', (req: Request, res: Response) => {
  try {
    const fileName = String(req.params.fileName);
    if (!/^[a-f0-9]{8,32}\.(png|jpg|jpeg|webp|gif)$/i.test(fileName)) {
      res.status(400).json({ error: 'اسم الصورة غير صالح.' });
      return;
    }
    const imagesDir = getProjectImagesDir(String(req.params.id));
    const fullPath = resolveInsideDir(imagesDir, fileName);
    if (!fs.existsSync(fullPath)) {
      res.status(404).json({ error: 'الصورة غير موجودة.' });
      return;
    }
    const ext = path.extname(fileName).toLowerCase();
    res.setHeader('Content-Type', IMAGE_MIME_MAP[ext] ?? 'application/octet-stream');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.sendFile(fullPath);
  } catch {
    res.status(400).json({ error: 'تعذر عرض الصورة.' });
  }
});

app.get('/api/projects/:id/file', (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    const relPath = typeof req.query.path === 'string' ? req.query.path : '';
    if (!relPath) {
      res.status(400).json({ error: 'مسار الملف مطلوب.' });
      return;
    }
    const project = loadProject(id);
    if (!project) {
      res.status(404).json({ error: 'المشروع غير موجود.' });
      return;
    }
    const entry = project.files.find((f) => f.path === relPath);
    if (!entry) {
      res.status(404).json({ error: 'الملف غير موجود داخل الأرشيف.' });
      return;
    }
    if (!entry.isTextReadable) {
      res.status(415).json({ error: 'هذا الملف ثنائي ولا يمكن عرضه كنص.' });
      return;
    }
    const extractedDir = getProjectExtractedDir(id);
    const fullPath = resolveInsideDir(extractedDir, relPath);
    const content = fs.readFileSync(fullPath, 'utf8');
    res.json({ path: relPath, size: entry.size, content });
  } catch {
    res.status(400).json({ error: 'تعذر قراءة الملف.' });
  }
});

app.post('/api/projects/:id/analyze', async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    const project = loadProject(id);
    if (!project) {
      res.status(404).json({ error: 'المشروع غير موجود.' });
      return;
    }

    const context = collectInspectionContext(id, project.files);
    const analysis = await analyzeModWithGemini(
      project.metadata,
      context,
      project.totalFiles,
      project.totalImages
    );

    project.analysis = analysis;
    project.analyzed = true;
    addLog(project, 'success', `اكتمل فحص المود واكتُشفت ${analysis.features.length} وظيفة قابلة للتحويل إلى Paper/Purpur.`);
    saveProject(project);
    res.json({ project });
  } catch (err) {
    res.status(502).json({
      error: err instanceof Error ? err.message : 'تعذر تحليل المود عبر Gemini.',
    });
  }
});

app.patch('/api/projects/:id/config', (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    const project = loadProject(id);
    if (!project) {
      res.status(404).json({ error: 'المشروع غير موجود.' });
      return;
    }

    const body = req.body as Partial<FlityProject['pluginConfig']>;
    if (typeof body.pluginName === 'string' && body.pluginName.trim()) {
      const cleaned = body.pluginName.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32);
      if (cleaned) project.pluginConfig.pluginName = cleaned;
    }
    if (typeof body.packageName === 'string' && body.packageName.trim()) {
      const cleaned = body.packageName.toLowerCase().replace(/[^a-z0-9.]/g, '').replace(/\.{2,}/g, '.');
      if (cleaned && /^[a-z][a-z0-9]*(\.[a-z][a-z0-9]*)+$/.test(cleaned)) {
        project.pluginConfig.packageName = cleaned;
      }
    }
    if (typeof body.version === 'string' && body.version.trim()) {
      project.pluginConfig.version = body.version.replace(/[^a-zA-Z0-9._-]/g, '').slice(0, 24) || '1.0.0';
    }
    if (typeof body.mainClass === 'string' && body.mainClass.trim()) {
      const cleaned = body.mainClass.replace(/[^a-zA-Z0-9_]/g, '').slice(0, 36);
      if (cleaned && /^[A-Za-z]/.test(cleaned)) project.pluginConfig.mainClass = cleaned;
    }
    if (typeof body.author === 'string') {
      project.pluginConfig.author = body.author.trim().slice(0, 48) || 'Flity Craft';
    }
    if (body.serverPlatform === 'Paper' || body.serverPlatform === 'Purpur') {
      project.pluginConfig.serverPlatform = body.serverPlatform;
    }
    if (typeof body.targetMcVersion === 'string' && ['1.21.4', '1.21.1', '1.20.6', '1.20.4'].includes(body.targetMcVersion)) {
      project.pluginConfig.targetMcVersion = body.targetMcVersion;
    }
    if (typeof body.customInstructions === 'string') {
      project.pluginConfig.customInstructions = body.customInstructions.slice(0, 2000);
    }

    saveProject(project);
    res.json({ project });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'تعذر تحديث الإعدادات.' });
  }
});

app.post('/api/projects/:id/generate', async (req: Request, res: Response) => {
  const id = String(req.params.id);
  const project = loadProject(id);
  if (!project) {
    res.status(404).json({ error: 'المشروع غير موجود.' });
    return;
  }
  if (activeBuilds.has(id)) {
    res.status(409).json({ error: 'توجد عملية بناء جارية حالياً لهذا المشروع.' });
    return;
  }

  try {
    if (!project.analysis) {
      const context = collectInspectionContext(id, project.files);
      project.analysis = await analyzeModWithGemini(
        project.metadata,
        context,
        project.totalFiles,
        project.totalImages
      );
      project.analyzed = true;
    }

    project.buildStatus = 'generating';
    project.artifact = null;
    project.hasArtifact = false;
    project.lastBuildError = null;
    addLog(project, 'info', `بدء توليد كود إضافة ${project.pluginConfig.serverPlatform} ${project.pluginConfig.targetMcVersion} من جهة السيرفر...`);
    saveProject(project);

    const context = collectInspectionContext(id, project.files);
    const files = await generatePaperPluginWithGemini({
      metadata: project.metadata,
      analysis: project.analysis,
      inspectionContext: context,
      ...project.pluginConfig,
    });

    project.pluginFiles = files;
    project.generatedFilesCount = files.length;
    project.buildStatus = 'idle';
    writePluginFilesToDisk(id, files);
    addLog(project, 'success', `تم توليد ${files.length} ملف مصدري (Java 21 + Maven + plugin.yml + GitHub Actions). جاهز للبناء الفعلي.`);
    saveProject(project);
    res.json({ project });
  } catch (err) {
    project.buildStatus = 'failed';
    project.lastBuildError = err instanceof Error ? err.message : 'تعذر توليد كود الإضافة.';
    addLog(project, 'error', project.lastBuildError);
    saveProject(project);
    res.status(502).json({ error: project.lastBuildError, project });
  }
});

app.put('/api/projects/:id/plugin-file', (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    const project = loadProject(id);
    if (!project) {
      res.status(404).json({ error: 'المشروع غير موجود.' });
      return;
    }
    const { path: filePath, content } = req.body as { path?: string; content?: string };
    if (!filePath || typeof content !== 'string') {
      res.status(400).json({ error: 'المسار والمحتوى مطلوبان.' });
      return;
    }
    const cleanedPath = filePath.replace(/\\/g, '/').replace(/^\/+/, '');
    if (cleanedPath.includes('..') || !cleanedPath) {
      res.status(400).json({ error: 'مسار الملف غير صالح.' });
      return;
    }

    const existing = project.pluginFiles.find((f) => f.path === cleanedPath);
    if (existing) {
      existing.content = content;
    } else {
      const lang: PluginSourceFile['language'] = cleanedPath.endsWith('.java')
        ? 'java'
        : cleanedPath.endsWith('.xml')
          ? 'xml'
          : cleanedPath.endsWith('.yml') || cleanedPath.endsWith('.yaml')
            ? 'yaml'
            : cleanedPath.endsWith('.md')
              ? 'markdown'
              : 'text';
      project.pluginFiles.push({ path: cleanedPath, content, language: lang });
    }
    // Editing source code invalidates the previously built JAR until rebuilt!
    project.artifact = null;
    project.hasArtifact = false;
    project.buildStatus = 'idle';
    project.generatedFilesCount = project.pluginFiles.length;
    writePluginFilesToDisk(id, project.pluginFiles);
    addLog(project, 'info', `تم حفظ التعديل في ${cleanedPath} — يرجى إعادة البناء لتحديث ملف JAR.`);
    saveProject(project);
    res.json({ project });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'تعذر حفظ الملف.' });
  }
});

app.post('/api/projects/:id/build', async (req: Request, res: Response) => {
  const id = String(req.params.id);
  const project = loadProject(id);
  if (!project) {
    res.status(404).json({ error: 'المشروع غير موجود.' });
    return;
  }
  if (activeBuilds.has(id)) {
    res.status(409).json({ error: 'عملية البناء قيد التنفيذ بالفعل.' });
    return;
  }
  if (project.pluginFiles.length === 0) {
    res.status(400).json({ error: 'يرجى توليد ملفات كود الإضافة أولاً قبل البناء.' });
    return;
  }

  activeBuilds.add(id);
  project.artifact = null;
  project.hasArtifact = false;
  project.lastBuildError = null;
  project.buildStatus = 'preparing_toolchain';
  project.buildAttempts += 1;
  writePluginFilesToDisk(id, project.pluginFiles);
  addLog(project, 'info', `بدء دورة البناء الحقيقية رقم #${project.buildAttempts}...`);
  saveProject(project);

  try {
    const MAX_REPAIR_ATTEMPTS = 3;
    let built = false;
    let lastError = '';

    for (let attempt = 1; attempt <= MAX_REPAIR_ATTEMPTS; attempt++) {
      project.buildStatus = attempt === 1 ? 'building' : 'repairing';
      saveProject(project);

      const outcome = await runRealMavenBuild(id, {
        pluginName: project.pluginConfig.pluginName,
        serverPlatform: project.pluginConfig.serverPlatform,
        targetMcVersion: project.pluginConfig.targetMcVersion,
        onLog: (entry) => {
          addLog(project, entry.level, entry.message);
          saveProject(project);
        },
      });

      if (outcome.success && outcome.artifactInfo) {
        project.artifact = {
          ...outcome.artifactInfo,
          downloadUrl: `/api/projects/${encodeURIComponent(id)}/download/jar`,
          sourceZipUrl: `/api/projects/${encodeURIComponent(id)}/download/source-zip`,
          resourcePackUrl: project.resourcePackReady
            ? `/api/projects/${encodeURIComponent(id)}/download/resource-pack`
            : undefined,
        };
        project.hasArtifact = true;
        project.buildStatus = 'succeeded';
        project.lastBuildError = null;
        built = true;
        saveProject(project);
        break;
      }

      lastError = outcome.errorExcerpt || 'Maven build failed.';
      addLog(project, 'error', `فشلت محاولة التصريف ${attempt}/${MAX_REPAIR_ATTEMPTS}.`);

      if (attempt < MAX_REPAIR_ATTEMPTS) {
        project.buildStatus = 'repairing';
        addLog(project, 'warn', 'تحليل أخطاء المترجم وإصلاح ملفات Java تلقائياً عبر Gemini Helium...');
        saveProject(project);

        const repair = await repairPluginCodeWithGemini({
          files: project.pluginFiles,
          buildErrorExcerpt: lastError,
          targetMcVersion: project.pluginConfig.targetMcVersion,
          serverPlatform: project.pluginConfig.serverPlatform,
        });

        for (const updated of repair.updatedFiles) {
          const idx = project.pluginFiles.findIndex((f) => f.path === updated.path);
          if (idx >= 0) {
            project.pluginFiles[idx] = { ...project.pluginFiles[idx], content: updated.content };
          } else {
            project.pluginFiles.push(updated);
          }
        }
        project.generatedFilesCount = project.pluginFiles.length;
        writePluginFilesToDisk(id, project.pluginFiles);
        addLog(project, 'info', `تم تطبيق الإصلاح (${repair.updatedFiles.length} ملف): ${repair.explanation}`);
        saveProject(project);
      }
    }

    if (!built) {
      project.buildStatus = 'failed';
      project.hasArtifact = false;
      project.artifact = null;
      project.lastBuildError = lastError;
      saveProject(project);
      res.status(422).json({
        error: 'فشل بناء الإضافة بعد محاولات الإصلاح التلقائي. يمكنك مراجعة السجل وتعديل الكود يدوياً.',
        project,
      });
      return;
    }

    res.json({ project });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'حدث خطأ غير متوقع أثناء البناء.';
    project.buildStatus = 'failed';
    project.hasArtifact = false;
    project.artifact = null;
    project.lastBuildError = msg;
    addLog(project, 'error', msg);
    saveProject(project);
    res.status(500).json({ error: msg, project });
  } finally {
    activeBuilds.delete(id);
  }
});

// STRICT: Never allow downloading a JAR before build succeeds & passes bytecode verification
app.get('/api/projects/:id/download/jar', (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    const project = loadProject(id);
    if (!project) {
      res.status(404).json({ error: 'المشروع غير موجود.' });
      return;
    }
    if (project.buildStatus !== 'succeeded' || !project.artifact) {
      res.status(409).json({ error: 'لا يتوفر ملف JAR للتنزيل قبل نجاح البناء الفعلي والتحقق منه.' });
      return;
    }
    const artifactDir = getProjectArtifactDir(id);
    const jarPath = resolveInsideDir(artifactDir, project.artifact.fileName);
    if (!fs.existsSync(jarPath)) {
      res.status(404).json({ error: 'ملف JAR غير موجود على السيرفر.' });
      return;
    }
    const check = verifyJarArtifact(jarPath);
    if (!check.valid) {
      res.status(409).json({ error: 'ملف JAR لم يجتز فحص الصلاحية.' });
      return;
    }
    res.setHeader('Content-Type', 'application/java-archive');
    res.setHeader('Content-Disposition', `attachment; filename="${project.artifact.fileName}"`);
    res.sendFile(jarPath);
  } catch {
    res.status(400).json({ error: 'تعذر تنزيل ملف JAR.' });
  }
});

app.get('/api/projects/:id/download/source-zip', (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    const project = loadProject(id);
    if (!project || project.pluginFiles.length === 0) {
      res.status(404).json({ error: 'لا توجد ملفات مصدرية للتصدير.' });
      return;
    }
    const zip = new AdmZip();
    for (const file of project.pluginFiles) {
      zip.addFile(file.path, Buffer.from(file.content, 'utf8'));
    }
    if (project.analysis) {
      zip.addFile('flity-analysis.json', Buffer.from(JSON.stringify(project.analysis, null, 2), 'utf8'));
    }
    const buf = zip.toBuffer();
    const safeName = `${project.pluginConfig.pluginName.replace(/[^a-zA-Z0-9_-]/g, '') || 'FlityPlugin'}-source.zip`;
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="${safeName}"`);
    res.send(buf);
  } catch {
    res.status(500).json({ error: 'تعذر تصدير المشروع.' });
  }
});

app.get('/api/projects/:id/download/resource-pack', (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    const project = loadProject(id);
    if (!project) {
      res.status(404).json({ error: 'المشروع غير موجود.' });
      return;
    }
    const buf = buildResourcePackZipBuffer(id, project.name, project.files);
    if (!buf) {
      res.status(404).json({ error: 'لا يحتوي هذا المود على أصول textures/models لإنشاء حزمة موارد.' });
      return;
    }
    const safeName = `${sanitizeSlug(project.name)}-resourcepack.zip`;
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="${safeName}"`);
    res.send(buf);
  } catch {
    res.status(500).json({ error: 'تعذر إنشاء حزمة الموارد.' });
  }
});

// --- Infinity Craft Real Source Download ---
app.get('/api/infinity-craft/download/source-zip', (_req: Request, res: Response) => {
  try {
    const zipPath = path.resolve(process.cwd(), 'public/downloads/infinity-craft-1.0.0-source.zip');
    if (!fs.existsSync(zipPath)) {
      res.status(404).json({ error: 'ملف الحزمة المصدرية غير موجود.' });
      return;
    }
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', 'attachment; filename="infinity-craft-1.0.0-source.zip"');
    res.sendFile(zipPath);
  } catch {
    res.status(500).json({ error: 'تعذر تنزيل الحزمة المصدرية.' });
  }
});

// --- AI Mod Creator & Editor (gemini-helium) ---
app.post('/api/ai/mod-studio', async (req: Request, res: Response) => {
  try {
    const { mode, modName, targetMcVersion, serverPlatform, prompt, existingFiles } = req.body as {
      mode?: 'create' | 'edit';
      modName?: string;
      targetMcVersion?: string;
      serverPlatform?: 'Paper' | 'Purpur';
      prompt?: string;
      existingFiles?: PluginSourceFile[];
    };

    if (!prompt || typeof prompt !== 'string' || prompt.trim().length < 5) {
      res.status(400).json({ error: 'يرجى كتابة وصف واضح للمود أو التعديل المطلوب.' });
      return;
    }

    const result = await createOrEditModWithGemini({
      mode: mode === 'edit' ? 'edit' : 'create',
      modName: typeof modName === 'string' ? modName.slice(0, 48) : 'InfinityAddon',
      targetMcVersion: ['1.21.11', '1.21.4', '1.21.1', '1.20.4'].includes(String(targetMcVersion))
        ? String(targetMcVersion)
        : '1.21.4',
      serverPlatform: serverPlatform === 'Purpur' ? 'Purpur' : 'Paper',
      prompt: prompt.slice(0, 3000),
      existingFiles: Array.isArray(existingFiles) ? existingFiles.slice(0, 20) : undefined,
    });

    res.json({ result });
  } catch (err) {
    res.status(502).json({
      error: err instanceof Error ? err.message : 'تعذر إنشاء أو تعديل المود بالذكاء الاصطناعي.',
    });
  }
});

// --- AI Studio Export Generated Mod Files as Real ZIP ---
app.post('/api/ai/export-zip', (req: Request, res: Response) => {
  try {
    const { modName, files } = req.body as { modName?: string; files?: PluginSourceFile[] };
    if (!Array.isArray(files) || files.length === 0) {
      res.status(400).json({ error: 'لا توجد ملفات للتصدير.' });
      return;
    }
    const zip = new AdmZip();
    for (const f of files.slice(0, 40)) {
      if (!f?.path || typeof f.content !== 'string') continue;
      const safePath = f.path.replace(/\\/g, '/').replace(/^\/+/, '');
      if (safePath.includes('..') || !safePath) continue;
      zip.addFile(safePath, Buffer.from(f.content, 'utf8'));
    }
    const buf = zip.toBuffer();
    const safeName = `${sanitizeSlug(modName || 'infinity-mod')}-source.zip`;
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="${safeName}"`);
    res.send(buf);
  } catch {
    res.status(500).json({ error: 'تعذر إنشاء ملف ZIP.' });
  }
});

// --- Analyze docs & files (PDF, DOCX, XLSX, PPTX) via gemini-helium ---
app.post('/api/documents/analyze', uploadDoc.single('document'), async (req: Request, res: Response) => {
  try {
    if (!req.file) {
      res.status(400).json({ error: 'يرجى رفع مستند بصيغة PDF أو DOCX أو XLSX أو PPTX.' });
      return;
    }
    const ext = path.extname(req.file.originalname).toLowerCase();
    const mimeType = ALLOWED_DOC_MIMES.get(ext);
    if (!mimeType) {
      res.status(400).json({ error: 'نوع الملف غير مدعوم.' });
      return;
    }

    const rawMode = String(req.body?.mode || 'summary');
    const mode: 'summary' | 'extract' | 'qa' =
      rawMode === 'extract' || rawMode === 'qa' ? rawMode : 'summary';
    const question = typeof req.body?.question === 'string' ? req.body.question.slice(0, 1500) : undefined;

    const result = await analyzeDocumentWithGemini({
      fileBuffer: req.file.buffer,
      mimeType,
      fileName: path.basename(req.file.originalname),
      mode,
      question,
    });

    res.json({ result });
  } catch (err) {
    res.status(502).json({
      error: err instanceof Error ? err.message : 'تعذر تحليل المستند عبر Gemini.',
    });
  }
});

// Upload & error handler
app.use('/api', (err: Error, _req: Request, res: Response, _next: NextFunction) => {
  res.status(400).json({ error: err.message || 'خطأ في الطلب.' });
});

async function start(): Promise<void> {
  const port = Number(process.env.PORT) || 3000;
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Flity Craft server running at http://localhost:${port}`);
  });
}

start().catch((err) => {
  console.error('Failed to start Flity Craft server:', err);
  process.exit(1);
});
