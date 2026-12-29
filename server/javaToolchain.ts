import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { spawn } from 'child_process';
import AdmZip from 'adm-zip';
import type { BuildArtifactInfo, BuildLogEntry, ToolchainStatus } from '../shared/types.ts';
import { getProjectArtifactDir, getProjectPluginDir } from './projectStore.ts';

const TOOLCHAIN_ROOT = '/tmp/flitycraft-toolchain';
const JDK_DIR = path.join(TOOLCHAIN_ROOT, 'jdk');
const MAVEN_DIR = path.join(TOOLCHAIN_ROOT, 'maven');
const MAVEN_REPO_DIR = path.join(TOOLCHAIN_ROOT, 'm2-repo');

// Fixed official HTTPS URLs (no user input)
const TEMURIN_JDK21_URL =
  'https://api.adoptium.net/v3/binary/latest/21/ga/linux/x64/jdk/hotspot/normal/eclipse';
const MAVEN_VERSION = '3.9.9';
const MAVEN_URL = `https://repo.maven.apache.org/maven2/org/apache/maven/apache-maven/${MAVEN_VERSION}/apache-maven-${MAVEN_VERSION}-bin.tar.gz`;

let currentStatus: ToolchainStatus = {
  state: 'checking',
  message: 'جارٍ فحص بيئة البناء Java 21 وMaven...',
  hasJavac: false,
  hasMaven: false,
};

let preparePromise: Promise<ToolchainStatus> | null = null;

function runExec(
  command: string,
  args: string[],
  options: { cwd?: string; env?: NodeJS.ProcessEnv; timeoutMs?: number; onLine?: (line: string, isErr: boolean) => void } = {}
): Promise<{ code: number; stdout: string; stderr: string }> {
  return new Promise((resolve) => {
    const child = spawn(command, args, {
      cwd: options.cwd,
      env: options.env ?? process.env,
      shell: false,
    });

    let stdout = '';
    let stderr = '';
    let killedByTimeout = false;

    const timer = options.timeoutMs
      ? setTimeout(() => {
          killedByTimeout = true;
          child.kill('SIGTERM');
          setTimeout(() => child.kill('SIGKILL'), 3000);
        }, options.timeoutMs)
      : null;

    child.stdout.on('data', (chunk: Buffer) => {
      const text = chunk.toString('utf8');
      stdout += text;
      if (options.onLine) {
        for (const line of text.split(/\r?\n/)) {
          if (line.trim()) options.onLine(line, false);
        }
      }
    });

    child.stderr.on('data', (chunk: Buffer) => {
      const text = chunk.toString('utf8');
      stderr += text;
      if (options.onLine) {
        for (const line of text.split(/\r?\n/)) {
          if (line.trim()) options.onLine(line, true);
        }
      }
    });

    child.on('error', (err) => {
      if (timer) clearTimeout(timer);
      resolve({ code: -1, stdout, stderr: `${stderr}\n${err.message}` });
    });

    child.on('close', (code) => {
      if (timer) clearTimeout(timer);
      resolve({
        code: killedByTimeout ? -2 : (code ?? -1),
        stdout,
        stderr: killedByTimeout ? `${stderr}\nCommand timed out.` : stderr,
      });
    });
  });
}

function findBinary(localCandidate: string, systemName: string): Promise<string | null> {
  if (fs.existsSync(localCandidate)) return Promise.resolve(localCandidate);
  return runExec('which', [systemName]).then((res) => {
    if (res.code === 0 && res.stdout.trim()) return res.stdout.trim().split('\n')[0];
    return null;
  });
}

export async function getToolchainStatus(): Promise<ToolchainStatus> {
  const javacBin = await findBinary(path.join(JDK_DIR, 'bin', 'javac'), 'javac');
  const mvnBin = await findBinary(path.join(MAVEN_DIR, 'bin', 'mvn'), 'mvn');

  if (preparePromise) {
    return currentStatus;
  }

  let javaVersion: string | undefined;
  let mavenVersion: string | undefined;

  if (javacBin) {
    const res = await runExec(javacBin, ['-version']);
    javaVersion = (res.stdout || res.stderr).trim().split('\n')[0];
  }
  if (mvnBin) {
    const env = javacBin
      ? { ...process.env, JAVA_HOME: path.dirname(path.dirname(javacBin)) }
      : process.env;
    const res = await runExec(mvnBin, ['-version'], { env });
    mavenVersion = res.stdout.trim().split('\n')[0];
  }

  const ready = Boolean(javacBin && mvnBin);
  currentStatus = {
    state: ready ? 'ready' : 'missing',
    message: ready
      ? 'بيئة البناء الحقيقية (Java 21 + Maven) جاهزة لتصريف ملفات JAR.'
      : 'سيتم تثبيت OpenJDK 21 وApache Maven تلقائياً عند أول عملية بناء حقيقية.',
    hasJavac: Boolean(javacBin),
    hasMaven: Boolean(mvnBin),
    javaVersion,
    mavenVersion,
  };
  return currentStatus;
}

async function downloadFile(url: string, destPath: string): Promise<void> {
  const res = await fetch(url, { redirect: 'follow' });
  if (!res.ok) {
    throw new Error(`Download failed (${res.status} ${res.statusText})`);
  }
  const arrayBuffer = await res.arrayBuffer();
  fs.writeFileSync(destPath, Buffer.from(arrayBuffer));
}

export async function ensureToolchainReady(onLog?: (entry: BuildLogEntry) => void): Promise<{
  javacBin: string;
  javaHome: string;
  mvnBin: string;
}> {
  const log = (level: BuildLogEntry['level'], message: string) => {
    onLog?.({ timestamp: new Date().toISOString(), level, message });
  };

  if (preparePromise) {
    await preparePromise;
  }

  let javacBin = await findBinary(path.join(JDK_DIR, 'bin', 'javac'), 'javac');
  let mvnBin = await findBinary(path.join(MAVEN_DIR, 'bin', 'mvn'), 'mvn');

  if (javacBin && mvnBin) {
    return { javacBin, javaHome: path.dirname(path.dirname(javacBin)), mvnBin };
  }

  preparePromise = (async () => {
    fs.mkdirSync(TOOLCHAIN_ROOT, { recursive: true });
    fs.mkdirSync(MAVEN_REPO_DIR, { recursive: true });

    if (!javacBin) {
      currentStatus = {
        ...currentStatus,
        state: 'downloading_jdk',
        message: 'جارٍ تنزيل OpenJDK 21 (Eclipse Temurin)...',
      };
      log('info', 'Downloading Eclipse Temurin OpenJDK 21 for real server-side JAR compilation...');
      const jdkTar = path.join(TOOLCHAIN_ROOT, 'jdk21.tar.gz');
      await downloadFile(TEMURIN_JDK21_URL, jdkTar);

      currentStatus = {
        ...currentStatus,
        state: 'extracting_jdk',
        message: 'جارٍ فك ضغط OpenJDK 21...',
      };
      log('info', 'Extracting OpenJDK 21...');
      if (fs.existsSync(JDK_DIR)) fs.rmSync(JDK_DIR, { recursive: true, force: true });
      fs.mkdirSync(JDK_DIR, { recursive: true });
      const extractRes = await runExec('tar', ['-xzf', jdkTar, '-C', JDK_DIR, '--strip-components=1'], {
        timeoutMs: 120_000,
      });
      if (fs.existsSync(jdkTar)) fs.rmSync(jdkTar, { force: true });
      if (extractRes.code !== 0) {
        throw new Error(`Failed to extract JDK: ${extractRes.stderr}`);
      }
      log('success', 'OpenJDK 21 installed successfully.');
    }

    if (!mvnBin) {
      currentStatus = {
        ...currentStatus,
        state: 'downloading_maven',
        message: `جارٍ تنزيل Apache Maven ${MAVEN_VERSION}...`,
      };
      log('info', `Downloading Apache Maven ${MAVEN_VERSION} from Maven Central...`);
      const mvnTar = path.join(TOOLCHAIN_ROOT, 'maven.tar.gz');
      await downloadFile(MAVEN_URL, mvnTar);

      currentStatus = {
        ...currentStatus,
        state: 'extracting_maven',
        message: 'جارٍ فك ضغط Apache Maven...',
      };
      log('info', 'Extracting Apache Maven...');
      if (fs.existsSync(MAVEN_DIR)) fs.rmSync(MAVEN_DIR, { recursive: true, force: true });
      fs.mkdirSync(MAVEN_DIR, { recursive: true });
      const extractRes = await runExec('tar', ['-xzf', mvnTar, '-C', MAVEN_DIR, '--strip-components=1'], {
        timeoutMs: 60_000,
      });
      if (fs.existsSync(mvnTar)) fs.rmSync(mvnTar, { force: true });
      if (extractRes.code !== 0) {
        throw new Error(`Failed to extract Maven: ${extractRes.stderr}`);
      }
      log('success', `Apache Maven ${MAVEN_VERSION} installed successfully.`);
    }

    return await getToolchainStatus();
  })();

  try {
    await preparePromise;
  } catch (err) {
    currentStatus = {
      ...currentStatus,
      state: 'error',
      message: 'تعذر تثبيت بيئة البناء.',
      error: err instanceof Error ? err.message : String(err),
    };
    throw err;
  } finally {
    preparePromise = null;
  }

  javacBin = await findBinary(path.join(JDK_DIR, 'bin', 'javac'), 'javac');
  mvnBin = await findBinary(path.join(MAVEN_DIR, 'bin', 'mvn'), 'mvn');
  if (!javacBin || !mvnBin) {
    throw new Error('Java 21 / Maven binaries were not found after installation.');
  }
  return { javacBin, javaHome: path.dirname(path.dirname(javacBin)), mvnBin };
}

export interface MavenBuildOutcome {
  success: boolean;
  outputLog: string;
  errorExcerpt: string;
  artifactPath?: string;
  artifactInfo?: Omit<BuildArtifactInfo, 'downloadUrl' | 'sourceZipUrl' | 'resourcePackUrl'>;
}

export function verifyJarArtifact(jarPath: string): {
  valid: boolean;
  manifestVerified: boolean;
  pluginYmlVerified: boolean;
  bytecodeVerified: boolean;
  classFiles: string[];
  entriesCount: number;
  sha256: string;
  size: number;
} {
  const buf = fs.readFileSync(jarPath);
  const sha256 = crypto.createHash('sha256').update(buf).digest('hex');
  const zip = new AdmZip(buf);
  const entries = zip.getEntries();
  const names = entries.map((e) => e.entryName);

  const manifestVerified = names.some((n) => n === 'META-INF/MANIFEST.MF');
  const pluginYmlVerified = names.some((n) => n === 'plugin.yml' || n === 'paper-plugin.yml');
  const classFiles = names.filter((n) => n.endsWith('.class'));

  let bytecodeVerified = false;
  for (const cls of classFiles) {
    const entry = zip.getEntry(cls);
    if (!entry) continue;
    const data = entry.getData();
    if (
      data.length >= 4 &&
      data[0] === 0xca &&
      data[1] === 0xfe &&
      data[2] === 0xba &&
      data[3] === 0xbe
    ) {
      bytecodeVerified = true;
      break;
    }
  }

  return {
    valid: manifestVerified && pluginYmlVerified && bytecodeVerified && classFiles.length > 0,
    manifestVerified,
    pluginYmlVerified,
    bytecodeVerified,
    classFiles,
    entriesCount: entries.length,
    sha256,
    size: buf.length,
  };
}

export async function runRealMavenBuild(
  projectId: string,
  options: {
    pluginName: string;
    serverPlatform: 'Paper' | 'Purpur';
    targetMcVersion: string;
    onLog?: (entry: BuildLogEntry) => void;
  }
): Promise<MavenBuildOutcome> {
  const pluginDir = getProjectPluginDir(projectId);
  const artifactDir = getProjectArtifactDir(projectId);
  const pomPath = path.join(pluginDir, 'pom.xml');

  if (!fs.existsSync(pomPath)) {
    return {
      success: false,
      outputLog: 'pom.xml not found in generated plugin directory.',
      errorExcerpt: 'Missing pom.xml',
    };
  }

  const { javaHome, mvnBin, javacBin } = await ensureToolchainReady(options.onLog);
  const verRes = await runExec(javacBin, ['-version']);
  const javaVersion = (verRes.stdout || verRes.stderr).trim().split('\n')[0] || 'javac 21';

  const env: NodeJS.ProcessEnv = {
    ...process.env,
    JAVA_HOME: javaHome,
    PATH: `${path.join(javaHome, 'bin')}${path.delimiter}${path.dirname(mvnBin)}${path.delimiter}${process.env.PATH ?? ''}`,
    MAVEN_OPTS: '-Xmx768m -Dfile.encoding=UTF-8',
  };

  options.onLog?.({
    timestamp: new Date().toISOString(),
    level: 'info',
    message: `Running Maven build: mvn -B -DskipTests package (${options.serverPlatform} ${options.targetMcVersion})`,
  });

  const targetDir = path.join(pluginDir, 'target');
  if (fs.existsSync(targetDir)) {
    fs.rmSync(targetDir, { recursive: true, force: true });
  }

  const buildRes = await runExec(
    mvnBin,
    ['-B', '-DskipTests', `-Dmaven.repo.local=${MAVEN_REPO_DIR}`, 'package'],
    {
      cwd: pluginDir,
      env,
      timeoutMs: 240_000,
      onLine: (line, isErr) => {
        if (line.includes('[ERROR]') || isErr) {
          options.onLog?.({ timestamp: new Date().toISOString(), level: 'error', message: line });
        } else if (line.includes('[WARNING]')) {
          options.onLog?.({ timestamp: new Date().toISOString(), level: 'warn', message: line });
        } else if (
          line.includes('BUILD SUCCESS') ||
          line.includes('Building jar:') ||
          line.includes('Compiling ') ||
          line.includes('Downloading from')
        ) {
          options.onLog?.({ timestamp: new Date().toISOString(), level: 'info', message: line });
        }
      },
    }
  );

  const combinedLog = `${buildRes.stdout}\n${buildRes.stderr}`.trim();

  if (buildRes.code !== 0) {
    const errorLines = combinedLog
      .split(/\r?\n/)
      .filter((l) => l.includes('[ERROR]') || l.includes('error:') || l.includes('symbol:') || l.includes('location:') || l.includes('BUILD FAILURE'))
      .slice(-60)
      .join('\n');
    return {
      success: false,
      outputLog: combinedLog.slice(-18000),
      errorExcerpt: errorLines || combinedLog.slice(-4000),
    };
  }

  // Locate compiled JAR (ignore original-*, sources, javadoc)
  if (!fs.existsSync(targetDir)) {
    return {
      success: false,
      outputLog: combinedLog.slice(-18000),
      errorExcerpt: 'Maven succeeded but target/ directory was not created.',
    };
  }

  const jarCandidates = fs
    .readdirSync(targetDir)
    .filter((f) => f.endsWith('.jar') && !f.startsWith('original-') && !f.includes('-sources') && !f.includes('-javadoc'));

  if (jarCandidates.length === 0) {
    return {
      success: false,
      outputLog: combinedLog.slice(-18000),
      errorExcerpt: 'No compiled plugin JAR found in target/.',
    };
  }

  const builtJarSrc = path.join(targetDir, jarCandidates[0]);
  const verification = verifyJarArtifact(builtJarSrc);
  if (!verification.valid) {
    return {
      success: false,
      outputLog: combinedLog.slice(-18000),
      errorExcerpt: `JAR verification failed: manifest=${verification.manifestVerified}, pluginYml=${verification.pluginYmlVerified}, bytecode=${verification.bytecodeVerified}, classes=${verification.classFiles.length}`,
    };
  }

  fs.mkdirSync(artifactDir, { recursive: true });
  const safeBase = options.pluginName.replace(/[^a-zA-Z0-9._-]+/g, '-') || 'FlityPlugin';
  const finalFileName = jarCandidates[0].includes(safeBase) ? jarCandidates[0] : `${safeBase}.jar`;
  const artifactPath = path.join(artifactDir, finalFileName);
  fs.copyFileSync(builtJarSrc, artifactPath);

  options.onLog?.({
    timestamp: new Date().toISOString(),
    level: 'success',
    message: `Verified real JAR: ${finalFileName} (${verification.classFiles.length} compiled .class files, SHA-256 ${verification.sha256.slice(0, 12)}…)`,
  });

  return {
    success: true,
    outputLog: combinedLog.slice(-18000),
    errorExcerpt: '',
    artifactPath,
    artifactInfo: {
      fileName: finalFileName,
      size: verification.size,
      sha256: verification.sha256,
      builtAt: new Date().toISOString(),
      serverPlatform: options.serverPlatform,
      targetMcVersion: options.targetMcVersion,
      javaVersion,
      classCount: verification.classFiles.length,
      classFiles: verification.classFiles,
      entriesCount: verification.entriesCount,
      manifestVerified: verification.manifestVerified,
      pluginYmlVerified: verification.pluginYmlVerified,
      bytecodeVerified: verification.bytecodeVerified,
    },
  };
}
