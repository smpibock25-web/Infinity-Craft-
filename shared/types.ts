export type ModLoaderType =
  | 'fabric'
  | 'forge'
  | 'neoforge'
  | 'quilt'
  | 'bukkit-paper'
  | 'datapack'
  | 'resourcepack'
  | 'unknown';

export type ArchiveFileCategory =
  | 'code'
  | 'manifest'
  | 'image'
  | 'data'
  | 'lang'
  | 'model'
  | 'sound'
  | 'config'
  | 'binary'
  | 'other';

export interface ArchiveFileEntry {
  path: string;
  size: number;
  compressedSize: number;
  extension: string;
  category: ArchiveFileCategory;
  isTextReadable: boolean;
}

export interface ExtractedImageEntry {
  id: string;
  path: string;
  fileName: string;
  size: number;
  width?: number;
  height?: number;
  category: 'icon' | 'texture-block' | 'texture-item' | 'texture-entity' | 'texture-gui' | 'texture-other' | 'asset';
  url: string;
}

export interface DetectedModMetadata {
  name: string;
  modId: string;
  version: string;
  loader: ModLoaderType;
  minecraftVersion: string;
  description: string;
  authors: string[];
  license?: string;
  entryPoints: string[];
  manifestFiles: string[];
}

export interface ModFeatureItem {
  id: string;
  name: string;
  category: 'item' | 'block' | 'command' | 'mechanic' | 'event' | 'entity' | 'recipe' | 'gui' | 'worldgen' | 'permission' | 'other';
  description: string;
  sourceHints: string[];
  serverSideSupport: 'full' | 'adapted' | 'partial' | 'resourcepack';
  conversionStrategy: string;
  preservedBehavior: string;
}

export interface ModAnalysisResult {
  summary: string;
  serverSideFeasibility: string;
  limitations: string[];
  recommendedPaperVersion: string;
  features: ModFeatureItem[];
  dependencies: string[];
  resourcePackRecommended: boolean;
  analyzedAt: string;
}

export interface PluginSourceFile {
  path: string;
  content: string;
  language: 'java' | 'xml' | 'yaml' | 'gradle' | 'markdown' | 'properties' | 'json' | 'text';
  description?: string;
}

export type BuildStatus =
  | 'idle'
  | 'generating'
  | 'preparing_toolchain'
  | 'building'
  | 'repairing'
  | 'succeeded'
  | 'failed';

export interface BuildLogEntry {
  timestamp: string;
  level: 'info' | 'warn' | 'error' | 'success';
  message: string;
}

export interface BuildArtifactInfo {
  fileName: string;
  size: number;
  sha256: string;
  builtAt: string;
  serverPlatform: 'Paper' | 'Purpur';
  targetMcVersion: string;
  javaVersion: string;
  classCount: number;
  classFiles: string[];
  entriesCount: number;
  manifestVerified: boolean;
  pluginYmlVerified: boolean;
  bytecodeVerified: boolean;
  downloadUrl: string;
  sourceZipUrl: string;
  resourcePackUrl?: string;
}

export interface ProjectSummary {
  id: string;
  name: string;
  originalFileName: string;
  uploadedAt: string;
  updatedAt: string;
  archiveSize: number;
  totalFiles: number;
  totalImages: number;
  loader: ModLoaderType;
  minecraftVersion: string;
  modVersion: string;
  buildStatus: BuildStatus;
  hasArtifact: boolean;
  analyzed: boolean;
  generatedFilesCount: number;
  previewImageUrl?: string;
  artifactFileName?: string;
  artifactSize?: number;
}

export interface FlityProject extends ProjectSummary {
  metadata: DetectedModMetadata;
  files: ArchiveFileEntry[];
  images: ExtractedImageEntry[];
  analysis: ModAnalysisResult | null;
  pluginConfig: {
    pluginName: string;
    packageName: string;
    version: string;
    mainClass: string;
    author: string;
    serverPlatform: 'Paper' | 'Purpur';
    targetMcVersion: string;
    customInstructions: string;
  };
  pluginFiles: PluginSourceFile[];
  buildLogs: BuildLogEntry[];
  buildAttempts: number;
  lastBuildError: string | null;
  artifact: BuildArtifactInfo | null;
  resourcePackReady: boolean;
}

export interface ToolchainStatus {
  state: 'checking' | 'missing' | 'downloading_jdk' | 'extracting_jdk' | 'downloading_maven' | 'extracting_maven' | 'ready' | 'error';
  message: string;
  hasJavac: boolean;
  hasMaven: boolean;
  javaVersion?: string;
  mavenVersion?: string;
  error?: string;
}

export interface DocumentAnalysisResult {
  fileName: string;
  mimeType: string;
  fileSize: number;
  mode: 'summary' | 'extract' | 'qa';
  summary: string;
  keyPoints: string[];
  structuredData: Array<{
    section: string;
    items: Array<{ key: string; value: string }>;
  }>;
  answer?: string;
  processingNote?: string;
  analyzedAt: string;
}
