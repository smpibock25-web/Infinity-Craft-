import { GoogleGenAI } from '@google/genai';
import AdmZip from 'adm-zip';
import type {
  DetectedModMetadata,
  DocumentAnalysisResult,
  ModAnalysisResult,
  PluginSourceFile,
} from '../shared/types.ts';

function getClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in server environment secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function stripCodeFences(text: string): string {
  const trimmed = text.trim();
  if (trimmed.startsWith('```')) {
    return trimmed.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
  }
  return trimmed;
}

function parseJsonSafe<T>(raw: string | undefined, fallbackLabel: string): T {
  if (!raw || !raw.trim()) {
    throw new Error(`Model returned empty output for ${fallbackLabel}.`);
  }
  const cleaned = stripCodeFences(raw);
  return JSON.parse(cleaned) as T;
}

function inferLanguage(filePath: string): PluginSourceFile['language'] {
  const lower = filePath.toLowerCase();
  if (lower.endsWith('.java')) return 'java';
  if (lower.endsWith('.xml')) return 'xml';
  if (lower.endsWith('.yml') || lower.endsWith('.yaml')) return 'yaml';
  if (lower.endsWith('.gradle') || lower.endsWith('.kts')) return 'gradle';
  if (lower.endsWith('.md')) return 'markdown';
  if (lower.endsWith('.properties')) return 'properties';
  if (lower.endsWith('.json')) return 'json';
  return 'text';
}

export async function analyzeModWithGemini(
  metadata: DetectedModMetadata,
  inspectionContext: string,
  totalFiles: number,
  totalImages: number
): Promise<ModAnalysisResult> {
  const ai = getClient();

  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    store: false,
    system_instruction:
      'You are a senior Minecraft Java plugin architect specializing in porting Forge, NeoForge, Fabric, Quilt, and Datapack mods into pure Server-Side Paper & Purpur plugins (Java 21) so vanilla players can join with zero client mods. Write all prose summaries, descriptions, strategies, and limitations in clear, natural Arabic. Keep Minecraft IDs, class names, commands, and API symbols in English where appropriate.',
    input: `Analyze this uploaded Minecraft mod thoroughly and map every detectable feature to a pure server-side Paper / Purpur plugin design.

Detected Metadata:
- Name: ${metadata.name}
- Mod ID: ${metadata.modId}
- Version: ${metadata.version}
- Loader: ${metadata.loader}
- Minecraft Version: ${metadata.minecraftVersion}
- Authors: ${metadata.authors.join(', ') || 'Unknown'}
- Total files in archive: ${totalFiles}
- Total extracted images/textures: ${totalImages}
- Manifest files: ${metadata.manifestFiles.join(', ') || 'None'}
- Entry points: ${metadata.entryPoints.join(', ') || 'None'}

Archive Contents & Snippets:
${inspectionContext}`,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          summary: { type: 'string', description: 'Arabic overview of what this mod does.' },
          serverSideFeasibility: {
            type: 'string',
            description: 'Arabic assessment of how well this mod converts to a server-side Paper/Purpur plugin.',
          },
          recommendedPaperVersion: {
            type: 'string',
            description: 'Recommended Paper API Minecraft version like 1.21.4 or 1.21.1.',
          },
          resourcePackRecommended: { type: 'boolean' },
          dependencies: { type: 'array', items: { type: 'string' } },
          limitations: {
            type: 'array',
            items: { type: 'string' },
            description: 'Honest Arabic notes about client-only features that must be adapted server-side.',
          },
          features: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                id: { type: 'string' },
                name: { type: 'string' },
                category: {
                  type: 'string',
                  enum: ['item', 'block', 'command', 'mechanic', 'event', 'entity', 'recipe', 'gui', 'worldgen', 'permission', 'other'],
                },
                description: { type: 'string' },
                sourceHints: { type: 'array', items: { type: 'string' } },
                serverSideSupport: {
                  type: 'string',
                  enum: ['full', 'adapted', 'partial', 'resourcepack'],
                },
                conversionStrategy: { type: 'string' },
                preservedBehavior: { type: 'string' },
              },
              required: [
                'id',
                'name',
                'category',
                'description',
                'sourceHints',
                'serverSideSupport',
                'conversionStrategy',
                'preservedBehavior',
              ],
            },
          },
        },
        required: [
          'summary',
          'serverSideFeasibility',
          'recommendedPaperVersion',
          'resourcePackRecommended',
          'dependencies',
          'limitations',
          'features',
        ],
      },
    },
  });

  const parsed = parseJsonSafe<Omit<ModAnalysisResult, 'analyzedAt'>>(
    interaction.output_text,
    'mod analysis'
  );

  return {
    ...parsed,
    analyzedAt: new Date().toISOString(),
  };
}

export async function generatePaperPluginWithGemini(params: {
  metadata: DetectedModMetadata;
  analysis: ModAnalysisResult;
  inspectionContext: string;
  pluginName: string;
  packageName: string;
  version: string;
  mainClass: string;
  author: string;
  serverPlatform: 'Paper' | 'Purpur';
  targetMcVersion: string;
  customInstructions: string;
}): Promise<PluginSourceFile[]> {
  const ai = getClient();
  const paperApiCoord = `${params.targetMcVersion}-R0.1-SNAPSHOT`;
  const apiVersion = params.targetMcVersion.split('.').slice(0, 2).join('.');

  const prompt = `Generate a COMPLETE, REAL, COMPILABLE Java 21 Maven project for a pure Server-Side ${params.serverPlatform} plugin (${params.targetMcVersion}) converting this Minecraft mod.

STRICT COMPILATION RULES (MUST PASS \`mvn -B -DskipTests package\` ON THE FIRST TRY):
1. Target Java 21 (<maven.compiler.source>21</maven.compiler.source>, <maven.compiler.target>21</maven.compiler.target>).
2. In \`pom.xml\`, use:
   - groupId: ${params.packageName}
   - artifactId: ${params.pluginName.toLowerCase().replace(/[^a-z0-9-]/g, '') || 'flityplugin'}
   - version: ${params.version}
   - PaperMC repository: https://repo.papermc.io/repository/maven-public/
   - Single dependency: io.papermc.paper:paper-api:${paperApiCoord} with scope provided.
   - maven-compiler-plugin 3.13.0 with <release>21</release>
   - maven-jar-plugin 3.4.2
   - DO NOT include shade/shadow plugins or extra unresolvable third-party dependencies.
3. In \`src/main/resources/plugin.yml\`:
   - name: ${params.pluginName}
   - version: '${params.version}'
   - main: ${params.packageName}.${params.mainClass}
   - api-version: '${apiVersion}'
   - author: '${params.author}'
   - description matching the mod
   - Declare EVERY command registered via getCommand(...) and all permissions.
4. Keep Java code 100% pure Paper/Bukkit API (NO NMS, NO net.minecraft.*, NO CraftBukkit imports, NO Fabric/Forge imports, NO deprecated Adventure/ChatColor mismatches).
   - Use net.kyori.adventure.text.Component (Component.text(...), NamedTextColor.*) or org.bukkit.ChatColor consistently — prefer Component.text with NamedTextColor for Paper 1.20/1.21!
   - NEVER use non-existent Material or Sound enum constants! Stick to guaranteed standard Minecraft ${params.targetMcVersion} Material/Sound/Particle/Attribute/Enchantment/EntityType enum values (e.g., Material.DIAMOND_SWORD, Material.NETHER_STAR, Material.EMERALD, Sound.ENTITY_PLAYER_LEVELUP, Particle.HAPPY_VILLAGER, Particle.FLAME, Particle.PORTAL).
   - Always import java.util.*, org.bukkit.*, org.bukkit.entity.*, org.bukkit.event.*, org.bukkit.inventory.*, org.bukkit.inventory.meta.*, org.bukkit.persistence.*, org.bukkit.command.*, etc. accurately.
   - For custom items, use PersistentDataContainer (NamespacedKey) + ItemMeta.displayName(Component...) + lore + CustomModelData (when resource pack recommended).
   - Implement genuine server-side gameplay mechanics, listeners, crafting recipes (ShapedRecipe/ShapelessRecipe), admin/player commands with TabCompleter, and configurable values in \`src/main/resources/config.yml\`.
5. Include clean modular Java files (main class ${params.mainClass}, plus managers/listeners/commands as appropriate — typically 3–6 Java files).
6. Also include:
   - \`README.md\` (in Arabic + English setup steps for Paper/Purpur servers)
   - \`.github/workflows/build.yml\` (GitHub Actions workflow using temurin 21 + \`mvn -B package\` to rebuild automatically when edited on GitHub)
   - \`build.gradle.kts\` is NOT needed in Maven compile, omit or keep optional.

Plugin Target Configuration:
- Plugin Name: ${params.pluginName}
- Package: ${params.packageName}
- Main Class: ${params.mainClass}
- Version: ${params.version}
- Platform: ${params.serverPlatform} (API ${paperApiCoord})
- Author: ${params.author}
- Extra User Instructions: ${params.customInstructions || 'Preserve original mod feel and mechanics as closely as possible server-side.'}

Analyzed Mod Features:
${JSON.stringify(params.analysis.features, null, 2)}

Mod Summary:
${params.analysis.summary}

Reference Snippets from Mod:
${params.inspectionContext.slice(0, 26000)}`;

  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    store: false,
    system_instruction:
      'You are an expert PaperMC Java 21 plugin engineer. Every single Java file you generate MUST compile cleanly with Maven and io.papermc.paper:paper-api with zero syntax errors, zero missing imports, and zero invalid enum names. Return strictly valid JSON matching the requested schema.',
    input: prompt,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          files: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                path: { type: 'string', description: 'Relative path like pom.xml or src/main/java/...' },
                content: { type: 'string', description: 'Complete file contents' },
                description: { type: 'string', description: 'Brief Arabic description of the file' },
              },
              required: ['path', 'content'],
            },
          },
        },
        required: ['files'],
      },
    },
  });

  const parsed = parseJsonSafe<{ files: Array<{ path: string; content: string; description?: string }> }>(
    interaction.output_text,
    'plugin source generation'
  );

  if (!parsed.files || parsed.files.length === 0) {
    throw new Error('Generator returned no source files.');
  }

  return parsed.files
    .filter((f) => f.path && typeof f.content === 'string' && !f.path.includes('..') && !f.path.startsWith('/'))
    .map((f) => ({
      path: f.path.replace(/\\/g, '/').replace(/^\/+/, ''),
      content: f.content,
      language: inferLanguage(f.path),
      description: f.description,
    }));
}

export async function repairPluginCodeWithGemini(params: {
  files: PluginSourceFile[];
  buildErrorExcerpt: string;
  targetMcVersion: string;
  serverPlatform: 'Paper' | 'Purpur';
}): Promise<{ explanation: string; updatedFiles: PluginSourceFile[] }> {
  const ai = getClient();

  const fileBundle = params.files
    .filter((f) => f.language === 'java' || f.language === 'xml' || f.language === 'yaml')
    .map((f) => `=== FILE: ${f.path} ===\n${f.content}`)
    .join('\n\n');

  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    store: false,
    system_instruction:
      'You are debugging a real Maven + Paper API Java 21 compilation failure. Fix ONLY the files causing errors while preserving all plugin features and behavior. Never remove functionality just to silence an error unless an API genuinely does not exist in Paper.',
    input: `The Maven build for this ${params.serverPlatform} ${params.targetMcVersion} plugin failed. Fix every compilation error reported below and return ONLY the updated files (complete full file contents for each modified file).

MAVEN / JAVAC ERRORS:
${params.buildErrorExcerpt}

CURRENT PROJECT FILES:
${fileBundle}`,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          explanation: { type: 'string', description: 'Short Arabic explanation of what errors were fixed.' },
          updatedFiles: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                path: { type: 'string' },
                content: { type: 'string' },
              },
              required: ['path', 'content'],
            },
          },
        },
        required: ['explanation', 'updatedFiles'],
      },
    },
  });

  const parsed = parseJsonSafe<{
    explanation: string;
    updatedFiles: Array<{ path: string; content: string }>;
  }>(interaction.output_text, 'build repair');

  const updatedFiles = parsed.updatedFiles
    .filter((f) => f.path && typeof f.content === 'string' && !f.path.includes('..') && !f.path.startsWith('/'))
    .map((f) => ({
      path: f.path.replace(/\\/g, '/').replace(/^\/+/, ''),
      content: f.content,
      language: inferLanguage(f.path),
    }));

  return {
    explanation: parsed.explanation,
    updatedFiles,
  };
}

function decodeXmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, num) => String.fromCharCode(Number(num)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
}

function extractOoxmlText(buffer: Buffer, fileName: string): string {
  const zip = new AdmZip(buffer);
  const lower = fileName.toLowerCase();
  const chunks: string[] = [];

  if (lower.endsWith('.docx')) {
    const docEntry = zip.getEntry('word/document.xml');
    if (docEntry) {
      const xml = docEntry.getData().toString('utf8');
      const paragraphs = xml.split(/<\/w:p>/);
      for (const p of paragraphs) {
        const texts = Array.from(p.matchAll(/<w:t[^>]*>([\s\S]*?)<\/w:t>/g)).map((m) => decodeXmlEntities(m[1]));
        const line = texts.join('').trim();
        if (line) chunks.push(line);
      }
    }
  } else if (lower.endsWith('.pptx')) {
    const slideEntries = zip
      .getEntries()
      .filter((e) => /^ppt\/slides\/slide\d+\.xml$/i.test(e.entryName))
      .sort((a, b) => a.entryName.localeCompare(b.entryName, undefined, { numeric: true }));
    for (const s of slideEntries) {
      const xml = s.getData().toString('utf8');
      const texts = Array.from(xml.matchAll(/<a:t[^>]*>([\s\S]*?)<\/a:t>/g)).map((m) => decodeXmlEntities(m[1]));
      if (texts.length > 0) {
        chunks.push(`[${s.entryName}]\n${texts.join(' ')}`);
      }
    }
  } else if (lower.endsWith('.xlsx')) {
    const sharedStringsEntry = zip.getEntry('xl/sharedStrings.xml');
    const sharedStrings: string[] = [];
    if (sharedStringsEntry) {
      const xml = sharedStringsEntry.getData().toString('utf8');
      const sis = xml.split(/<\/si>/);
      for (const si of sis) {
        const parts = Array.from(si.matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)).map((m) => decodeXmlEntities(m[1]));
        if (parts.length > 0) sharedStrings.push(parts.join(''));
      }
    }
    const sheets = zip
      .getEntries()
      .filter((e) => /^xl\/worksheets\/sheet\d+\.xml$/i.test(e.entryName))
      .sort((a, b) => a.entryName.localeCompare(b.entryName, undefined, { numeric: true }));
    for (const sheet of sheets) {
      const xml = sheet.getData().toString('utf8');
      const rows = xml.split(/<\/row>/);
      const rowLines: string[] = [];
      for (const row of rows.slice(0, 200)) {
        const cells = Array.from(row.matchAll(/<c\b([^>]*)>([\s\S]*?)<\/c>/g));
        const values: string[] = [];
        for (const c of cells) {
          const attrs = c[1];
          const inner = c[2];
          const vMatch = inner.match(/<v[^>]*>([\s\S]*?)<\/v>/);
          const isMatch = inner.match(/<t[^>]*>([\s\S]*?)<\/t>/);
          if (attrs.includes('t="s"') && vMatch) {
            values.push(sharedStrings[Number(vMatch[1])] ?? '');
          } else if (vMatch) {
            values.push(decodeXmlEntities(vMatch[1]));
          } else if (isMatch) {
            values.push(decodeXmlEntities(isMatch[1]));
          }
        }
        if (values.some((v) => v.trim())) rowLines.push(values.join(' | '));
      }
      if (rowLines.length > 0) {
        chunks.push(`[${sheet.entryName}]\n${rowLines.join('\n')}`);
      }
    }
  }

  return chunks.join('\n\n').slice(0, 70000);
}

export async function analyzeDocumentWithGemini(params: {
  fileBuffer: Buffer;
  mimeType: string;
  fileName: string;
  mode: 'summary' | 'extract' | 'qa';
  question?: string;
}): Promise<DocumentAnalysisResult> {
  const ai = getClient();

  const taskInstruction =
    params.mode === 'summary'
      ? 'Summarize the key points, architecture, requirements, and main findings of this document clearly in Arabic.'
      : params.mode === 'extract'
        ? 'Extract all structured data (specifications, items, commands, tables, schedules, requirements, metrics, key-value facts) from this document cleanly in Arabic.'
        : `Answer this specific question strictly grounded in the uploaded document (respond in Arabic): ${params.question || 'ما أبرز النقاط الواردة في المستند؟'}`;

  const schema = {
    type: 'object',
    properties: {
      summary: { type: 'string', description: 'Concise Arabic summary grounded in the file.' },
      keyPoints: { type: 'array', items: { type: 'string' } },
      structuredData: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            section: { type: 'string' },
            items: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  key: { type: 'string' },
                  value: { type: 'string' },
                },
                required: ['key', 'value'],
              },
            },
          },
          required: ['section', 'items'],
        },
      },
      answer: { type: 'string', description: 'Direct grounded answer when mode is qa.' },
    },
    required: ['summary', 'keyPoints', 'structuredData'],
  };

  let processingNote: string | undefined;
  let outputText: string | undefined;

  // Attempt native multimodal inlineData document submission first with the exact MIME type
  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      store: false,
      system_instruction:
        'You analyze uploaded PDF, Word, Excel, and PowerPoint documents accurately. Stay strictly grounded in the provided file content without inventing missing facts. Respond in clear Arabic.',
      input: [
        {
          type: 'document',
          mime_type: params.mimeType,
          data: params.fileBuffer.toString('base64'),
        },
        {
          type: 'text',
          text: `File name: ${params.fileName}\n\n${taskInstruction}`,
        },
      ],
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema,
      },
    });
    outputText = interaction.output_text;
  } catch (nativeErr) {
    const errMsg = nativeErr instanceof Error ? nativeErr.message : String(nativeErr);
    const isOffice = /\.(docx|xlsx|pptx)$/i.test(params.fileName);
    if (!isOffice) {
      throw nativeErr;
    }
    // Extract OOXML text when binary Office MIME isn't accepted directly by the endpoint
    const extractedText = extractOoxmlText(params.fileBuffer, params.fileName);
    if (!extractedText.trim()) {
      throw new Error(`Could not analyze Office document (${errMsg}).`);
    }
    processingNote = 'تم استخراج نص وجداول مستند Office وتحليلها بالكامل عبر Gemini Helium.';
    const fallbackInteraction = await ai.interactions.create({
      model: 'gemini-helium',
      store: false,
      system_instruction:
        'You analyze extracted content from uploaded Word, Excel, and PowerPoint documents accurately. Stay strictly grounded in the provided content without inventing missing facts. Respond in clear Arabic.',
      input: `File name: ${params.fileName}\nMIME Type: ${params.mimeType}\n\n${taskInstruction}\n\nDOCUMENT CONTENT:\n${extractedText}`,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema,
      },
    });
    outputText = fallbackInteraction.output_text;
  }

  const parsed = parseJsonSafe<{
    summary: string;
    keyPoints: string[];
    structuredData: DocumentAnalysisResult['structuredData'];
    answer?: string;
  }>(outputText, 'document analysis');

  return {
    fileName: params.fileName,
    mimeType: params.mimeType,
    fileSize: params.fileBuffer.length,
    mode: params.mode,
    summary: parsed.summary,
    keyPoints: parsed.keyPoints ?? [],
    structuredData: parsed.structuredData ?? [],
    answer: parsed.answer,
    processingNote,
    analyzedAt: new Date().toISOString(),
  };
}

export async function createOrEditModWithGemini(params: {
  mode: 'create' | 'edit';
  modName: string;
  targetMcVersion: string;
  serverPlatform: 'Paper' | 'Purpur';
  prompt: string;
  existingFiles?: PluginSourceFile[];
}): Promise<{
  summary: string;
  files: PluginSourceFile[];
}> {
  const ai = getClient();
  const existingBlock =
    params.mode === 'edit' && params.existingFiles && params.existingFiles.length > 0
      ? params.existingFiles
          .map((f) => `=== FILE: ${f.path} ===\n${f.content}`)
          .join('\n\n')
          .slice(0, 32000)
      : '';

  const instruction =
    params.mode === 'edit'
      ? `Modify the existing ${params.serverPlatform} ${params.targetMcVersion} plugin project below according to the user's request. Return the updated complete project files preserving working features and ensuring Java 21 + Paper API compatibility.\n\nMODIFICATION REQUEST:\n${params.prompt}\n\nEXISTING FILES:\n${existingBlock}`
      : `Create a brand-new, complete, compilable Java 21 Maven project for a pure Server-Side ${params.serverPlatform} ${params.targetMcVersion} plugin named "${params.modName || 'InfinityAddon'}".\n\nUSER SPECIFICATION:\n${params.prompt}\n\nREQUIREMENTS:\n- Include pom.xml (PaperMC repo, io.papermc.paper:paper-api:${params.targetMcVersion}-R0.1-SNAPSHOT scope provided, Java 21), src/main/resources/plugin.yml, src/main/resources/config.yml, clean Java 21 classes using Adventure Component API and PersistentDataContainer, and README.md.\n- Keep it 100% pure Paper/Bukkit API with valid enum constants and zero missing imports.`;

  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    store: false,
    system_instruction:
      'You are an expert Minecraft Paper & Purpur Java 21 plugin developer for Infinity Craft. Generate clean, real, compilable server-side plugins that require zero client mods. Write summary and file descriptions in clear Arabic.',
    input: instruction,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          summary: { type: 'string', description: 'Arabic explanation of what was created or modified.' },
          files: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                path: { type: 'string' },
                content: { type: 'string' },
                description: { type: 'string' },
              },
              required: ['path', 'content'],
            },
          },
        },
        required: ['summary', 'files'],
      },
    },
  });

  const parsed = parseJsonSafe<{
    summary: string;
    files: Array<{ path: string; content: string; description?: string }>;
  }>(interaction.output_text, 'AI mod studio');

  return {
    summary: parsed.summary,
    files: (parsed.files ?? [])
      .filter((f) => f.path && typeof f.content === 'string' && !f.path.includes('..') && !f.path.startsWith('/'))
      .map((f) => ({
        path: f.path.replace(/\\/g, '/').replace(/^\/+/, ''),
        content: f.content,
        language: inferLanguage(f.path),
        description: f.description,
      })),
  };
}

