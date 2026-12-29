import fs from 'fs';
import path from 'path';
import type { FlityProject, ProjectSummary } from '../shared/types.ts';

const WORKSPACE_ROOT = path.resolve(process.cwd(), 'workspace-data');
const PROJECTS_DIR = path.join(WORKSPACE_ROOT, 'projects');

const SAFE_ID_REGEX = /^[a-zA-Z0-9_-]{4,64}$/;

export function ensureWorkspaceDirs(): void {
  fs.mkdirSync(PROJECTS_DIR, { recursive: true });
}

export function assertSafeProjectId(id: string): string {
  if (!SAFE_ID_REGEX.test(id)) {
    throw new Error('Invalid project ID');
  }
  return id;
}

export function getProjectDir(id: string): string {
  const safeId = assertSafeProjectId(id);
  const resolved = path.resolve(PROJECTS_DIR, safeId);
  if (!resolved.startsWith(PROJECTS_DIR + path.sep)) {
    throw new Error('Path traversal blocked');
  }
  return resolved;
}

export function resolveInsideDir(baseDir: string, relativePath: string): string {
  const normalizedBase = path.resolve(baseDir);
  const cleaned = relativePath.replace(/\\/g, '/').replace(/^\/+/, '');
  const resolved = path.resolve(normalizedBase, cleaned);
  if (resolved !== normalizedBase && !resolved.startsWith(normalizedBase + path.sep)) {
    throw new Error('Path escapes allowed directory');
  }
  return resolved;
}

export function getProjectJsonPath(id: string): string {
  return path.join(getProjectDir(id), 'project.json');
}

export function getProjectExtractedDir(id: string): string {
  return path.join(getProjectDir(id), 'extracted');
}

export function getProjectImagesDir(id: string): string {
  return path.join(getProjectDir(id), 'images');
}

export function getProjectPluginDir(id: string): string {
  return path.join(getProjectDir(id), 'plugin-src');
}

export function getProjectArtifactDir(id: string): string {
  return path.join(getProjectDir(id), 'artifact');
}

export function saveProject(project: FlityProject): void {
  ensureWorkspaceDirs();
  const dir = getProjectDir(project.id);
  fs.mkdirSync(dir, { recursive: true });
  project.updatedAt = new Date().toISOString();
  const jsonPath = getProjectJsonPath(project.id);
  const tmpPath = `${jsonPath}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(project, null, 2), 'utf8');
  fs.renameSync(tmpPath, jsonPath);
}

export function loadProject(id: string): FlityProject | null {
  try {
    const jsonPath = getProjectJsonPath(id);
    if (!fs.existsSync(jsonPath)) return null;
    const raw = fs.readFileSync(jsonPath, 'utf8');
    return JSON.parse(raw) as FlityProject;
  } catch {
    return null;
  }
}

export function deleteProject(id: string): boolean {
  const dir = getProjectDir(id);
  if (!fs.existsSync(dir)) return false;
  fs.rmSync(dir, { recursive: true, force: true });
  return true;
}

export function toProjectSummary(p: FlityProject): ProjectSummary {
  const iconImage = p.images.find((i) => i.category === 'icon') ?? p.images[0];
  return {
    id: p.id,
    name: p.name,
    originalFileName: p.originalFileName,
    uploadedAt: p.uploadedAt,
    updatedAt: p.updatedAt,
    archiveSize: p.archiveSize,
    totalFiles: p.totalFiles,
    totalImages: p.totalImages,
    loader: p.loader,
    minecraftVersion: p.minecraftVersion,
    modVersion: p.modVersion,
    buildStatus: p.buildStatus,
    hasArtifact: Boolean(p.artifact && p.buildStatus === 'succeeded'),
    analyzed: Boolean(p.analysis),
    generatedFilesCount: p.pluginFiles.length,
    previewImageUrl: iconImage?.url,
    artifactFileName: p.artifact?.fileName,
    artifactSize: p.artifact?.size,
  };
}

export function listProjects(): ProjectSummary[] {
  ensureWorkspaceDirs();
  const entries = fs.readdirSync(PROJECTS_DIR, { withFileTypes: true });
  const results: ProjectSummary[] = [];
  for (const entry of entries) {
    if (!entry.isDirectory() || !SAFE_ID_REGEX.test(entry.name)) continue;
    const proj = loadProject(entry.name);
    if (proj) {
      results.push(toProjectSummary(proj));
    }
  }
  results.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  return results;
}

export function writePluginFilesToDisk(projectId: string, files: FlityProject['pluginFiles']): void {
  const pluginDir = getProjectPluginDir(projectId);
  if (fs.existsSync(pluginDir)) {
    fs.rmSync(pluginDir, { recursive: true, force: true });
  }
  fs.mkdirSync(pluginDir, { recursive: true });
  for (const file of files) {
    const dest = resolveInsideDir(pluginDir, file.path);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, file.content, 'utf8');
  }
}
