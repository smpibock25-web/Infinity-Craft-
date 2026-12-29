import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import AdmZip from 'adm-zip';
import type {
  ArchiveFileCategory,
  ArchiveFileEntry,
  DetectedModMetadata,
  ExtractedImageEntry,
  ModLoaderType,
} from '../shared/types.ts';
import {
  getProjectExtractedDir,
  getProjectImagesDir,
  resolveInsideDir,
} from './projectStore.ts';

const MAX_ENTRIES = 5000;
const MAX_TOTAL_UNCOMPRESSED_BYTES = 180 * 1024 * 1024; // 180 MB
const MAX_SINGLE_FILE_BYTES = 35 * 1024 * 1024; // 35 MB
const IMAGE_EXTENSIONS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif']);
const TEXT_EXTENSIONS = new Set([
  '.json',
  '.mcmeta',
  '.toml',
  '.yml',
  '.yaml',
  '.java',
  '.kt',
  '.groovy',
  '.gradle',
  '.kts',
  '.xml',
  '.properties',
  '.cfg',
  '.conf',
  '.txt',
  '.md',
  '.info',
  '.mf',
  '.lang',
  '.snbt',
  '.nbt',
  '.mcfunction',
  '.mixins',
  '.refmap',
  '.accesswidener',
  '.csv',
]);

function getExtension(filePath: string): string {
  const base = path.basename(filePath);
  const dot = base.lastIndexOf('.');
  if (dot <= 0) return '';
  return base.slice(dot).toLowerCase();
}

function classifyFile(entryPath: string): ArchiveFileCategory {
  const lower = entryPath.toLowerCase();
  const ext = getExtension(lower);

  if (
    lower.endsWith('fabric.mod.json') ||
    lower.endsWith('quilt.mod.json') ||
    lower.endsWith('mods.toml') ||
    lower.endsWith('mcmod.info') ||
    lower.endsWith('plugin.yml') ||
    lower.endsWith('paper-plugin.yml') ||
    lower.endsWith('bungee.yml') ||
    lower.endsWith('velocity-plugin.json') ||
    lower.endsWith('pack.mcmeta') ||
    lower.endsWith('manifest.mf')
  ) {
    return 'manifest';
  }
  if (IMAGE_EXTENSIONS.has(ext) || ext === '.svg') return 'image';
  if (ext === '.java' || ext === '.kt' || ext === '.groovy' || ext === '.mcfunction' || ext === '.class') return 'code';
  if (lower.includes('/lang/') || ext === '.lang') return 'lang';
  if (lower.includes('/models/') || lower.includes('/blockstates/')) return 'model';
  if (lower.includes('/sounds/') || ext === '.ogg' || ext === '.wav' || ext === '.mp3') return 'sound';
  if (lower.includes('/data/') || lower.includes('/recipes/') || lower.includes('/loot_table') || lower.includes('/tags/')) {
    return 'data';
  }
  if (ext === '.toml' || ext === '.yml' || ext === '.yaml' || ext === '.cfg' || ext === '.properties' || ext === '.conf') {
    return 'config';
  }
  if (ext === '.json' || ext === '.xml' || ext === '.mcmeta') return 'data';
  if (ext === '.jar' || ext === '.zip' || ext === '.so' || ext === '.dll' || ext === '.bin') return 'binary';
  return 'other';
}

function classifyImage(entryPath: string): ExtractedImageEntry['category'] {
  const lower = entryPath.toLowerCase();
  const base = path.basename(lower);
  if (base === 'icon.png' || base === 'logo.png' || base === 'pack.png' || base.includes('icon')) {
    return 'icon';
  }
  if (lower.includes('/textures/block') || lower.includes('/textures/blocks')) return 'texture-block';
  if (lower.includes('/textures/item') || lower.includes('/textures/items')) return 'texture-item';
  if (lower.includes('/textures/entity')) return 'texture-entity';
  if (lower.includes('/textures/gui')) return 'texture-gui';
  if (lower.includes('/textures/')) return 'texture-other';
  return 'asset';
}

function parsePngDimensions(buf: Buffer): { width: number; height: number } | null {
  if (buf.length < 24) return null;
  if (
    buf[0] !== 0x89 ||
    buf[1] !== 0x50 ||
    buf[2] !== 0x4e ||
    buf[3] !== 0x47 ||
    buf[4] !== 0x0d ||
    buf[5] !== 0x0a ||
    buf[6] !== 0x1a ||
    buf[7] !== 0x0a
  ) {
    return null;
  }
  const width = buf.readUInt32BE(16);
  const height = buf.readUInt32BE(20);
  if (width > 0 && height > 0 && width <= 16384 && height <= 16384) {
    return { width, height };
  }
  return null;
}

function sanitizeArchivePath(rawName: string): string | null {
  const normalized = rawName.replace(/\\/g, '/');
  if (!normalized || normalized.endsWith('/')) return null;
  if (normalized.startsWith('/') || /^[a-zA-Z]:/.test(normalized)) return null;
  const parts = normalized.split('/').filter((p) => p.length > 0);
  if (parts.length === 0) return null;
  if (parts.some((p) => p === '..' || p === '.' || p.includes('\0'))) return null;
  if (parts[0] === '__MACOSX') return null;
  return parts.join('/');
}

function parseTomlValue(content: string, key: string): string | undefined {
  const re = new RegExp(`^\\s*${key}\\s*=\\s*["']([^"']+)["']`, 'm');
  const match = content.match(re);
  return match?.[1]?.trim();
}

function parseYamlValue(content: string, key: string): string | undefined {
  const re = new RegExp(`^${key}\\s*:\\s*["']?([^"'\\r\\n]+)["']?`, 'm');
  const match = content.match(re);
  return match?.[1]?.trim();
}

export function sanitizeSlug(input: string): string {
  return (
    input
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '')
      .slice(0, 28) || 'flityplugin'
  );
}

export function toPascalCase(input: string): string {
  const cleaned = input.replace(/[^a-zA-Z0-9]+/g, ' ').trim();
  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length === 0) return 'FlityModPlugin';
  const joined = words
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join('')
    .slice(0, 32);
  return /^[A-Za-z]/.test(joined) ? joined : `Mod${joined}`;
}

export interface InspectArchiveResult {
  files: ArchiveFileEntry[];
  images: ExtractedImageEntry[];
  metadata: DetectedModMetadata;
  hasNestedJar: boolean;
}

export function extractAndInspectModArchive(
  projectId: string,
  archiveBuffer: Buffer,
  originalFileName: string
): InspectArchiveResult {
  const extractedDir = getProjectExtractedDir(projectId);
  const imagesDir = getProjectImagesDir(projectId);
  fs.mkdirSync(extractedDir, { recursive: true });
  fs.mkdirSync(imagesDir, { recursive: true });

  const zip = new AdmZip(archiveBuffer);
  const entries = zip.getEntries();

  if (entries.length > MAX_ENTRIES) {
    throw new Error(`Archive contains too many entries (${entries.length} > ${MAX_ENTRIES}).`);
  }

  let totalBytes = 0;
  const files: ArchiveFileEntry[] = [];
  const images: ExtractedImageEntry[] = [];
  let hasNestedJar = false;

  for (const entry of entries) {
    if (entry.isDirectory) continue;
    const safePath = sanitizeArchivePath(entry.entryName);
    if (!safePath) continue;

    // Skip symlink-like Unix mode bits if encoded in zip header
    const externalAttr = (entry.header as unknown as { attr?: number }).attr ?? 0;
    const unixMode = (externalAttr >>> 16) & 0o170000;
    if (unixMode === 0o120000) continue;

    const uncompressedSize = entry.header.size || 0;
    if (uncompressedSize > MAX_SINGLE_FILE_BYTES) continue;
    totalBytes += uncompressedSize;
    if (totalBytes > MAX_TOTAL_UNCOMPRESSED_BYTES) {
      throw new Error('Archive exceeds maximum uncompressed size limit (180 MB).');
    }

    const data = entry.getData();
    const destPath = resolveInsideDir(extractedDir, safePath);
    fs.mkdirSync(path.dirname(destPath), { recursive: true });
    fs.writeFileSync(destPath, data);

    const ext = getExtension(safePath);
    const category = classifyFile(safePath);
    if (ext === '.jar') hasNestedJar = true;

    const isTextReadable =
      TEXT_EXTENSIONS.has(ext) ||
      safePath.toLowerCase().endsWith('license') ||
      safePath.toLowerCase().endsWith('readme');

    files.push({
      path: safePath,
      size: data.length,
      compressedSize: entry.header.compressedSize || 0,
      extension: ext,
      category,
      isTextReadable: isTextReadable && data.length <= 2 * 1024 * 1024,
    });

    if (IMAGE_EXTENSIONS.has(ext)) {
      const imageId = crypto.createHash('sha1').update(safePath).digest('hex').slice(0, 16);
      const imageFileName = `${imageId}${ext}`;
      const imageDest = resolveInsideDir(imagesDir, imageFileName);
      fs.writeFileSync(imageDest, data);
      const dims = ext === '.png' ? parsePngDimensions(data) : null;
      images.push({
        id: imageId,
        path: safePath,
        fileName: path.basename(safePath),
        size: data.length,
        width: dims?.width,
        height: dims?.height,
        category: classifyImage(safePath),
        url: `/api/projects/${encodeURIComponent(projectId)}/images/${encodeURIComponent(imageFileName)}`,
      });
    }
  }

  // Sort images so icons and item/block textures appear first
  const imagePriority: Record<ExtractedImageEntry['category'], number> = {
    icon: 0,
    'texture-item': 1,
    'texture-block': 2,
    'texture-entity': 3,
    'texture-gui': 4,
    'texture-other': 5,
    asset: 6,
  };
  images.sort((a, b) => imagePriority[a.category] - imagePriority[b.category] || a.path.localeCompare(b.path));
  files.sort((a, b) => a.path.localeCompare(b.path));

  const metadata = detectMetadata(extractedDir, files, originalFileName);
  return { files, images, metadata, hasNestedJar };
}

function readExtractedText(extractedDir: string, relPath: string): string | null {
  try {
    const full = resolveInsideDir(extractedDir, relPath);
    if (!fs.existsSync(full)) return null;
    return fs.readFileSync(full, 'utf8');
  } catch {
    return null;
  }
}

function detectMetadata(
  extractedDir: string,
  files: ArchiveFileEntry[],
  originalFileName: string
): DetectedModMetadata {
  const baseName = originalFileName.replace(/\.(zip|jar)$/i, '').replace(/[_-]+/g, ' ').trim();
  const manifestPaths = files
    .filter((f) => f.category === 'manifest')
    .map((f) => f.path);

  let loader: ModLoaderType = 'unknown';
  let name = baseName || 'Unnamed Mod';
  let modId = sanitizeSlug(name);
  let version = '1.0.0';
  let minecraftVersion = '1.21.4';
  let description = '';
  let authors: string[] = [];
  let license: string | undefined;
  const entryPoints: string[] = [];

  const findManifest = (suffix: string) =>
    files.find((f) => f.path.toLowerCase() === suffix.toLowerCase() || f.path.toLowerCase().endsWith('/' + suffix.toLowerCase()));

  const fabricFile = findManifest('fabric.mod.json');
  const quiltFile = findManifest('quilt.mod.json');
  const neoForgeFile = findManifest('META-INF/neoforge.mods.toml');
  const forgeFile = findManifest('META-INF/mods.toml');
  const mcmodFile = findManifest('mcmod.info');
  const paperPluginFile = findManifest('paper-plugin.yml');
  const bukkitPluginFile = findManifest('plugin.yml');
  const packFile = findManifest('pack.mcmeta');

  if (fabricFile) {
    loader = 'fabric';
    const raw = readExtractedText(extractedDir, fabricFile.path);
    if (raw) {
      try {
        const json = JSON.parse(raw);
        if (typeof json.name === 'string' && json.name.trim()) name = json.name.trim();
        if (typeof json.id === 'string' && json.id.trim()) modId = json.id.trim();
        if (typeof json.version === 'string' && json.version.trim()) version = json.version.trim();
        if (typeof json.description === 'string') description = json.description.trim();
        if (typeof json.license === 'string') license = json.license;
        if (Array.isArray(json.authors)) {
          authors = json.authors
            .map((a: unknown) => (typeof a === 'string' ? a : typeof a === 'object' && a && 'name' in a ? String((a as { name: unknown }).name) : ''))
            .filter(Boolean);
        }
        if (json.depends?.minecraft) {
          const mc = String(json.depends.minecraft);
          const m = mc.match(/1\.\d+(?:\.\d+)?/);
          if (m) minecraftVersion = m[0];
        }
        if (json.entrypoints && typeof json.entrypoints === 'object') {
          for (const arr of Object.values(json.entrypoints)) {
            if (Array.isArray(arr)) {
              for (const item of arr) {
                if (typeof item === 'string') entryPoints.push(item);
                else if (item && typeof item === 'object' && 'value' in item) entryPoints.push(String((item as { value: unknown }).value));
              }
            }
          }
        }
      } catch {
        // Ignore malformed JSON
      }
    }
  } else if (quiltFile) {
    loader = 'quilt';
    const raw = readExtractedText(extractedDir, quiltFile.path);
    if (raw) {
      try {
        const json = JSON.parse(raw);
        const ql = json.quilt_loader ?? {};
        if (typeof ql.metadata?.name === 'string') name = ql.metadata.name;
        if (typeof ql.id === 'string') modId = ql.id;
        if (typeof ql.version === 'string') version = ql.version;
        if (typeof ql.metadata?.description === 'string') description = ql.metadata.description;
        if (ql.metadata?.contributors && typeof ql.metadata.contributors === 'object') {
          authors = Object.keys(ql.metadata.contributors);
        }
      } catch {
        // Ignore malformed JSON
      }
    }
  } else if (neoForgeFile || forgeFile) {
    const file = neoForgeFile ?? forgeFile!;
    loader = neoForgeFile ? 'neoforge' : 'forge';
    const raw = readExtractedText(extractedDir, file.path);
    if (raw) {
      name = parseTomlValue(raw, 'displayName') ?? name;
      modId = parseTomlValue(raw, 'modId') ?? modId;
      version = parseTomlValue(raw, 'version') ?? version;
      license = parseTomlValue(raw, 'license');
      const auth = parseTomlValue(raw, 'authors');
      if (auth) authors = auth.split(',').map((a) => a.trim()).filter(Boolean);
      const descMatch = raw.match(/description\s*=\s*'''([\s\S]*?)'''|description\s*=\s*"""([\s\S]*?)"""|description\s*=\s*["']([^"']+)["']/);
      if (descMatch) description = (descMatch[1] ?? descMatch[2] ?? descMatch[3] ?? '').trim();
      const mcMatch = raw.match(/versionRange\s*=\s*["'][^"']*?(1\.\d+(?:\.\d+)?)[^"']*?["']/);
      if (mcMatch) minecraftVersion = mcMatch[1];
    }
  } else if (mcmodFile) {
    loader = 'forge';
    const raw = readExtractedText(extractedDir, mcmodFile.path);
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        const info = Array.isArray(parsed) ? parsed[0] : parsed.modList?.[0];
        if (info) {
          if (info.name) name = String(info.name);
          if (info.modid) modId = String(info.modid);
          if (info.version) version = String(info.version);
          if (info.description) description = String(info.description);
          if (info.mcversion) minecraftVersion = String(info.mcversion);
          if (Array.isArray(info.authorList)) authors = info.authorList.map(String);
        }
      } catch {
        // Ignore malformed JSON
      }
    }
  } else if (paperPluginFile || bukkitPluginFile) {
    loader = 'bukkit-paper';
    const file = paperPluginFile ?? bukkitPluginFile!;
    const raw = readExtractedText(extractedDir, file.path);
    if (raw) {
      name = parseYamlValue(raw, 'name') ?? name;
      modId = sanitizeSlug(name);
      version = parseYamlValue(raw, 'version') ?? version;
      description = parseYamlValue(raw, 'description') ?? '';
      const author = parseYamlValue(raw, 'author');
      if (author) authors = [author];
      const main = parseYamlValue(raw, 'main');
      if (main) entryPoints.push(main);
      const apiVer = parseYamlValue(raw, 'api-version');
      if (apiVer) minecraftVersion = apiVer;
    }
  } else if (packFile) {
    const hasData = files.some((f) => f.path.includes('data/'));
    loader = hasData ? 'datapack' : 'resourcepack';
    const raw = readExtractedText(extractedDir, packFile.path);
    if (raw) {
      try {
        const json = JSON.parse(raw);
        if (typeof json.pack?.description === 'string') {
          description = json.pack.description.replace(/§[0-9a-fk-or]/gi, '').trim();
        }
      } catch {
        // Ignore
      }
    }
  }

  // Fallback for version placeholders like "${version}"
  if (!version || version.includes('${')) version = '1.0.0';

  return {
    name,
    modId,
    version,
    loader,
    minecraftVersion,
    description,
    authors,
    license,
    entryPoints: entryPoints.slice(0, 12),
    manifestFiles: manifestPaths.slice(0, 20),
  };
}

export function collectInspectionContext(projectId: string, files: ArchiveFileEntry[]): string {
  const extractedDir = getProjectExtractedDir(projectId);
  const parts: string[] = [];

  const fileTree = files.slice(0, 220).map((f) => `${f.path} (${f.category}, ${f.size}B)`).join('\n');
  parts.push(`ARCHIVE FILE TREE (${files.length} total files, showing first ${Math.min(220, files.length)}):\n${fileTree}`);

  // Prioritize manifests, lang files, source files, recipes, item/block JSONs, configs
  const priorityScore = (f: ArchiveFileEntry): number => {
    const lower = f.path.toLowerCase();
    if (f.category === 'manifest') return 1;
    if (f.extension === '.java' || f.extension === '.kt' || f.extension === '.mcfunction') return 2;
    if (f.category === 'lang' && lower.includes('en_us')) return 3;
    if (f.category === 'lang') return 4;
    if (lower.includes('/recipes/') || lower.includes('/recipe/')) return 5;
    if (lower.includes('/loot_table') || lower.includes('/advancement')) return 6;
    if (f.category === 'config') return 7;
    if (f.extension === '.json' && (lower.includes('item') || lower.includes('block') || lower.includes('entity'))) return 8;
    if (f.extension === '.md' || f.extension === '.txt') return 9;
    return 10;
  };

  const readable = files
    .filter((f) => f.isTextReadable && f.size > 0 && f.size < 120_000)
    .sort((a, b) => priorityScore(a) - priorityScore(b) || a.path.localeCompare(b.path));

  let budget = 55_000;
  for (const f of readable) {
    if (budget <= 0) break;
    const text = readExtractedText(extractedDir, f.path);
    if (!text) continue;
    const snippet = text.length > 3800 ? `${text.slice(0, 3800)}\n...[truncated]` : text;
    if (snippet.length > budget) continue;
    parts.push(`\n--- FILE: ${f.path} ---\n${snippet}`);
    budget -= snippet.length;
  }

  // Also list class file names (compiled mods often ship .class instead of .java)
  const classFiles = files
    .filter((f) => f.extension === '.class')
    .slice(0, 120)
    .map((f) => f.path);
  if (classFiles.length > 0) {
    parts.push(`\n--- COMPILED JAVA CLASSES (${classFiles.length} listed) ---\n${classFiles.join('\n')}`);
  }

  return parts.join('\n');
}

export function buildResourcePackZipBuffer(projectId: string, modName: string, files: ArchiveFileEntry[]): Buffer | null {
  const extractedDir = getProjectExtractedDir(projectId);
  const assetFiles = files.filter((f) => {
    const idx = f.path.toLowerCase().indexOf('assets/');
    return idx >= 0 && (f.category === 'image' || f.category === 'model' || f.category === 'lang' || f.category === 'sound' || f.extension === '.mcmeta');
  });

  if (assetFiles.length === 0) return null;

  const zip = new AdmZip();
  const packMeta = {
    pack: {
      pack_format: 46,
      supported_formats: { min_inclusive: 15, max_inclusive: 64 },
      description: `${modName} Server Resource Pack — Generated by Flity Craft`,
    },
  };
  zip.addFile('pack.mcmeta', Buffer.from(JSON.stringify(packMeta, null, 2), 'utf8'));

  let added = 0;
  for (const f of assetFiles) {
    if (added >= 1500) break;
    const lower = f.path.toLowerCase();
    const assetsIdx = lower.indexOf('assets/');
    const relPackPath = f.path.slice(assetsIdx);
    try {
      const full = resolveInsideDir(extractedDir, f.path);
      if (fs.existsSync(full)) {
        zip.addFile(relPackPath, fs.readFileSync(full));
        added++;
      }
    } catch {
      // Skip invalid
    }
  }

  if (added === 0) return null;

  // Add pack.png if an icon exists
  const icon = files.find((f) => {
    const base = path.basename(f.path).toLowerCase();
    return f.category === 'image' && (base === 'icon.png' || base === 'logo.png' || base === 'pack.png');
  });
  if (icon) {
    try {
      const iconPath = resolveInsideDir(extractedDir, icon.path);
      if (fs.existsSync(iconPath)) {
        zip.addFile('pack.png', fs.readFileSync(iconPath));
      }
    } catch {
      // Ignore
    }
  }

  return zip.toBuffer();
}
