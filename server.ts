import 'dotenv/config';
import fs from 'fs';
import { createServer as createHttpServer } from 'http';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import {
  buildLlmsTxt,
  buildRobotsTxt,
  buildSitemapXml,
  getSeoMetadata,
  injectSeoIntoHtml,
  normalizeSeoLang,
} from './src/utils/seo.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

type GrammaticalCase =
  | 'marfu'
  | 'mansub'
  | 'majrur'
  | 'majzum'
  | 'mabni'
  | 'damir'
  | 'none';

const VALID_GRAMMATICAL_CASES = new Set<GrammaticalCase>([
  'marfu',
  'mansub',
  'majrur',
  'majzum',
  'mabni',
  'damir',
  'none',
]);

interface VerbDetailsPayload {
  babName: string;
  madi: string;
  mudari: string;
  amr: string;
  activeParticiple: string;
  passiveParticiple: string;
  masdar: string;
}

interface GrammarAnalysisPayload {
  word: string;
  meaningBn: string;
  partOfSpeechBn: string;
  partOfSpeechAr: string;
  grammaticalCase: GrammaticalCase;
  caseLabelBn: string;
  grammaticalRoleBn: string;
  grammaticalRoleAr: string;
  root: string;
  lemma: string;
  isVerb: boolean;
  verbDetails: VerbDetailsPayload;
  irabArabic: string;
  irabExplanationBn: string;
}

const grammarCache = new Map<string, GrammarAnalysisPayload>();
const pendingRequests = new Map<string, Promise<GrammarAnalysisPayload>>();

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getHttpStatusFromError(err: unknown): number {
  if (typeof err === 'object' && err !== null) {
    const anyErr = err as { status?: unknown; code?: unknown };
    if (typeof anyErr.status === 'number') return anyErr.status;
    if (typeof anyErr.code === 'number') return anyErr.code;
  }
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('403') || msg.includes('PERMISSION_DENIED')) return 403;
  if (msg.includes('400') || msg.includes('API_KEY_INVALID')) return 400;
  if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) return 429;
  if (msg.includes('404') || msg.includes('NOT_FOUND')) return 404;
  if (msg.includes('504') || msg.toLowerCase().includes('timeout')) return 504;
  if (msg.includes('503') || msg.includes('UNAVAILABLE')) return 503;
  if (msg.includes('502')) return 502;
  return 500;
}

function parseJsonSafely(raw: string): Record<string, unknown> {
  let cleaned = raw.trim();
  // Strip optional markdown code fences (```json ... ``` or ``` ... ```)
  const fencedMatch = cleaned.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  if (fencedMatch && fencedMatch[1]) {
    cleaned = fencedMatch[1].trim();
  }

  try {
    const parsed = JSON.parse(cleaned) as unknown;
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
  } catch {
    // Fallback: extract substring from first '{' to last '}'
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      const slice = cleaned.slice(firstBrace, lastBrace + 1);
      try {
        const parsed = JSON.parse(slice) as unknown;
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          return parsed as Record<string, unknown>;
        }
      } catch {
        // Fall through to descriptive error
      }
    }
  }

  throw new Error('মডেল থেকে সঠিক JSON ফরম্যাটে ব্যাকরণ তথ্য পাওয়া যায়নি।');
}

function asString(val: unknown, fallback = ''): string {
  return typeof val === 'string' ? val.trim() : fallback;
}

function normalizeGrammarPayload(
  rawObj: Record<string, unknown>,
  fallbackWord: string
): GrammarAnalysisPayload {
  const rawCase = asString(rawObj.grammaticalCase, 'none').toLowerCase() as GrammaticalCase;
  const grammaticalCase: GrammaticalCase = VALID_GRAMMATICAL_CASES.has(rawCase)
    ? rawCase
    : 'none';

  const isVerb = Boolean(rawObj.isVerb);
  const rawVerb =
    rawObj.verbDetails &&
    typeof rawObj.verbDetails === 'object' &&
    !Array.isArray(rawObj.verbDetails)
      ? (rawObj.verbDetails as Record<string, unknown>)
      : {};

  const verbDetails: VerbDetailsPayload = isVerb
    ? {
        babName: asString(rawVerb.babName),
        madi: asString(rawVerb.madi),
        mudari: asString(rawVerb.mudari),
        amr: asString(rawVerb.amr),
        activeParticiple: asString(rawVerb.activeParticiple),
        passiveParticiple: asString(rawVerb.passiveParticiple),
        masdar: asString(rawVerb.masdar),
      }
    : {
        babName: '',
        madi: '',
        mudari: '',
        amr: '',
        activeParticiple: '',
        passiveParticiple: '',
        masdar: '',
      };

  return {
    word: asString(rawObj.word, fallbackWord) || fallbackWord,
    meaningBn: asString(rawObj.meaningBn, '—'),
    partOfSpeechBn: asString(rawObj.partOfSpeechBn, 'শব্দ'),
    partOfSpeechAr: asString(rawObj.partOfSpeechAr),
    grammaticalCase,
    caseLabelBn: asString(rawObj.caseLabelBn),
    grammaticalRoleBn: asString(rawObj.grammaticalRoleBn),
    grammaticalRoleAr: asString(rawObj.grammaticalRoleAr),
    root: asString(rawObj.root, '—') || '—',
    lemma: asString(rawObj.lemma, fallbackWord) || fallbackWord,
    isVerb,
    verbDetails,
    irabArabic: asString(rawObj.irabArabic),
    irabExplanationBn: asString(rawObj.irabExplanationBn),
  };
}

const GRAMMAR_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    word: {
      type: Type.STRING,
      description: 'The selected Quranic Arabic word with full tashkeel (no waqf pause marks).',
    },
    meaningBn: {
      type: Type.STRING,
      description: 'Concise, accurate Bengali meaning of this word in the context of the ayah.',
    },
    partOfSpeechBn: {
      type: Type.STRING,
      description: 'Part of speech in Bengali, e.g. বিশেষ্য, ক্রিয়া (ফে\'ল), অব্যয় (হার্ফ), সর্বনাম (দমির).',
    },
    partOfSpeechAr: {
      type: Type.STRING,
      description: 'Arabic grammatical category term with diacritics.',
    },
    grammaticalCase: {
      type: Type.STRING,
      enum: ['marfu', 'mansub', 'majrur', 'majzum', 'mabni', 'damir', 'none'],
      description:
        'Grammatical inflection/state matching irabArabic: marfu, mansub, majrur, majzum, mabni, damir, or none.',
    },
    caseLabelBn: {
      type: Type.STRING,
      description:
        'Pure Bengali term + pure Arabic script in parentheses, strictly one of: মারফু (مرفوع), মানসুব (منصوب), মাজরুর (مجرور), মাজ্জুম (مجزوم), মাবনি (مبني), দমির (ضمير). Never mix Bengali and Arabic characters inside the same word.',
    },
    grammaticalRoleBn: {
      type: Type.STRING,
      description:
        'Short 2-6 word syntactic role label in Bengali, e.g. ফায়েল (কর্তা), মাফউল বিহি (কর্ম), মুদাফ ইলাইহি, মুবতাদা, খবর, ফে\'ল মুদারি. Do not put a full sentence here.',
    },
    grammaticalRoleAr: {
      type: Type.STRING,
      description: 'Short syntactic role in Arabic with diacritics, e.g. فَاعِلٌ or مُضَافٌ إِلَيْهِ.',
    },
    root: {
      type: Type.STRING,
      description:
        'Three- or four-letter Arabic root separated by spaces (e.g. أ م ن), or — if particle without root.',
    },
    lemma: {
      type: Type.STRING,
      description: 'Base dictionary lemma / masdar form in Arabic with diacritics.',
    },
    isVerb: {
      type: Type.BOOLEAN,
      description: 'True only if the main word is an Arabic verb (فعل).',
    },
    verbDetails: {
      type: Type.OBJECT,
      description: 'Verb conjugation details (empty strings if isVerb is false).',
      properties: {
        babName: {
          type: Type.STRING,
          description: 'Verb Baab in Bengali & Arabic, e.g. বাবে ইফ\'আল (إِفْعَال) — ফর্ম ৪.',
        },
        madi: { type: Type.STRING, description: 'Past tense (الماضي) 3rd masc. singular with diacritics.' },
        mudari: { type: Type.STRING, description: 'Imperfect tense (المضارع) 3rd masc. singular with diacritics.' },
        amr: { type: Type.STRING, description: 'Imperative (الأمر) with diacritics.' },
        activeParticiple: { type: Type.STRING, description: 'Active participle (اسم الفاعل) with diacritics.' },
        passiveParticiple: { type: Type.STRING, description: 'Passive participle (اسم المفعول) with diacritics.' },
        masdar: { type: Type.STRING, description: 'Verbal noun (المصدر) with diacritics.' },
      },
      required: [
        'babName',
        'madi',
        'mudari',
        'amr',
        'activeParticiple',
        'passiveParticiple',
        'masdar',
      ],
    },
    irabArabic: {
      type: Type.STRING,
      description:
        'Classical Arabic I\'rab with full tashkeel. ALWAYS separate every distinct grammatical clause with an Arabic comma (،). Do not use bullets.',
    },
    irabExplanationBn: {
      type: Type.STRING,
      description: 'Clear 1-2 sentence explanation in Bengali of the word\'s grammar and role in this ayah.',
    },
  },
  required: [
    'word',
    'meaningBn',
    'partOfSpeechBn',
    'partOfSpeechAr',
    'grammaticalCase',
    'caseLabelBn',
    'grammaticalRoleBn',
    'grammaticalRoleAr',
    'root',
    'lemma',
    'isVerb',
    'verbDetails',
    'irabArabic',
    'irabExplanationBn',
  ],
};

async function callGeminiModel(
  ai: GoogleGenAI,
  model: string,
  prompt: string,
  fallbackWord: string
): Promise<GrammarAnalysisPayload> {
  const timeoutPromise = new Promise<never>((_, reject) => {
    setTimeout(() => {
      const err = new Error('ব্যাকরণ বিশ্লেষণে সার্ভারের সময়সীমা শেষ হয়েছে (Timeout)।') as Error & {
        status?: number;
      };
      err.status = 504;
      reject(err);
    }, 20000);
  });

  const response = await Promise.race([
    ai.models.generateContent({
      model,
      contents: prompt,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: GRAMMAR_RESPONSE_SCHEMA,
      },
    }),
    timeoutPromise,
  ]);

  const raw = (response.text ?? '').trim();
  if (!raw) {
    throw new Error('মডেল থেকে কোনো ব্যাকরণ তথ্য পাওয়া যায়নি।');
  }
  const parsedObj = parseJsonSafely(raw);
  return normalizeGrammarPayload(parsedObj, fallbackWord);
}

async function analyzeWordWithGemini(params: {
  surahId: number;
  surahName: string;
  ayahNumber: number;
  wordIndex: number;
  word: string;
  fullAyahText: string;
}): Promise<GrammarAnalysisPayload> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    const missingErr = new Error(
      'GEMINI_API_KEY কনফিগার করা নেই। Settings > Secrets প্যানেল থেকে API কী যোগ করুন।'
    ) as Error & { status?: number };
    missingErr.status = 403;
    throw missingErr;
  }

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  const prompt = `You are a classical Quranic Arabic grammar (النحو والصرف وإعراب القرآن) scholar who explains clearly in Bengali and classical Arabic.

Analyze the EXACT selected Quranic word in context:
- Surah: ${params.surahId} (${params.surahName})
- Ayah number: ${params.ayahNumber}
- Word position (1-based among content words): ${params.wordIndex + 1}
- Selected Arabic word: ${params.word}
- Full Arabic Ayah: ${params.fullAyahText}

Critical rules:
1. Analyze strictly the selected word "${params.word}" in its exact syntactic role inside this ayah.
2. grammaticalCase MUST strictly match irabArabic:
   - "marfu" if the main word is مرفوع (e.g. فاعل، مبتدأ، خبر، اسم كان، مضارع مرفوع).
   - "mansub" if منصوب (e.g. مفعول به، حال، تمييز، اسم إنّ، مضارع منصوب، ظرف).
   - "majrur" if مجرور (e.g. اسم مجرور، مضاف إليه، نعت مجرور).
   - "majzum" if مجزوم (فعل مضارع مجزوم).
   - "damir" if the main word is an independent pronoun (ضمير منفصل).
   - "mabni" if indeclinable particle, past tense verb, imperative, demonstrative, or relative noun (مبني).
   - If the word starts with an attached preposition (like بِسْمِ or لِلّٰهِ or فِيهِ), reflect the primary declined noun case ("majrur") unless it is strictly an uninflected particle/pronoun.
3. caseLabelBn: Write pure Bengali term + pure Arabic script in parentheses (e.g. "মারফু (مرفوع)", "মানসুব (منصوب)", "মাজরুর (مجرور)", "মাজ্জুম (مجزوم)", "মাবনি (مبني)", "দমির (ضمير)"). NEVER mix Bengali and Arabic letters inside the same word.
4. grammaticalRoleBn: Keep it a short 2-6 word label (e.g. "ফায়েল (কর্তা)", "মাফউল বিহি (কর্ম)", "মুদাফ ইলাইহি", "ফে'ল মুদারি"). Put detailed explanation in irabExplanationBn instead.
5. isVerb: Set true ONLY when the main word is a Verb (فعل). Provide accurate Baab name in Bengali + Arabic and all 6 Sarf forms (madi, mudari, amr, activeParticiple, passiveParticiple, masdar). If not a verb, set isVerb=false and empty strings in verbDetails.
6. irabArabic: Write authentic classical I'rab (إعراب) with full diacritics (تشكيل), and ALWAYS separate each grammatical clause with an Arabic comma "،" so clauses break onto separate lines cleanly.
7. Return strictly valid JSON matching the schema with no extra prose or markdown fences.`;

  const primaryModel = 'gemini-3.1-flash-lite';
  const fallbackModel = 'gemini-4-hydrogen';

  try {
    return await callGeminiModel(ai, primaryModel, prompt, params.word);
  } catch (err) {
    const status = getHttpStatusFromError(err);
    // Auth errors must surface immediately
    if (status === 400 || status === 403) {
      throw err;
    }

    // Transient 502/503/504: retry primary once after 400ms
    if (status === 502 || status === 503 || status === 504) {
      await sleep(400);
      try {
        return await callGeminiModel(ai, primaryModel, prompt, params.word);
      } catch {
        // Fall through to fallback model below
      }
    }

    // Do not retry/sleep on daily 429 quota errors; only try fallback on non-429 or JSON parse failures
    if (status !== 429) {
      return await callGeminiModel(ai, fallbackModel, prompt, params.word);
    }

    throw err;
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  app.post('/api/grammar', async (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as {
        surahId?: unknown;
        surahName?: unknown;
        ayahNumber?: unknown;
        wordIndex?: unknown;
        word?: unknown;
        fullAyahText?: unknown;
      };

      const surahId = Number(body.surahId);
      const ayahNumber = Number(body.ayahNumber);
      const wordIndex = Number(body.wordIndex);
      const surahName = typeof body.surahName === 'string' ? body.surahName.trim() : '';
      const word = typeof body.word === 'string' ? body.word.trim() : '';
      const fullAyahText =
        typeof body.fullAyahText === 'string' ? body.fullAyahText.trim() : '';

      if (
        !Number.isFinite(surahId) ||
        surahId < 1 ||
        surahId > 114 ||
        !Number.isFinite(ayahNumber) ||
        ayahNumber < 1 ||
        !Number.isFinite(wordIndex) ||
        wordIndex < 0 ||
        !word ||
        !fullAyahText
      ) {
        res.status(400).json({ error: 'আরবি শব্দ বিশ্লেষণের জন্য সঠিক তথ্য পাওয়া যায়নি।' });
        return;
      }

      const cacheKey = `${surahId}:${ayahNumber}:${wordIndex}:${word}`;
      const cached = grammarCache.get(cacheKey);
      if (cached) {
        res.json(cached);
        return;
      }

      let inFlight = pendingRequests.get(cacheKey);
      if (!inFlight) {
        inFlight = analyzeWordWithGemini({
          surahId,
          surahName,
          ayahNumber,
          wordIndex,
          word,
          fullAyahText,
        }).finally(() => {
          pendingRequests.delete(cacheKey);
        });
        pendingRequests.set(cacheKey, inFlight);
      }

      const analysis = await inFlight;
      grammarCache.set(cacheKey, analysis);
      res.json(analysis);
    } catch (err) {
      const status = getHttpStatusFromError(err);
      const rawMsg = err instanceof Error ? err.message : 'ব্যাকরণ বিশ্লেষণে সমস্যা হয়েছে।';
      let userMsg = rawMsg;
      if (status === 403 || status === 400) {
        userMsg =
          'API কী যাচাই করা যায়নি। অনুগ্রহ করে Settings > Secrets প্যানেল থেকে GEMINI_API_KEY পরীক্ষা করুন।';
      } else if (status === 429) {
        userMsg =
          'অনুরোধের সীমা পূর্ণ হয়েছে (429)। অনুগ্রহ করে কিছুক্ষণ পর আবার চেষ্টা করুন অথবা Settings > Secrets প্যানেল পরীক্ষা করুন।';
      }
      res.status(status).json({ error: userMsg });
    }
  });

  // Ensure /api/* routes always respond with JSON (even on unknown endpoints or malformed JSON body)
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API এন্ডপয়েন্ট পাওয়া যায়নি।' });
  });

  app.use(
    (err: unknown, req: Request, res: Response, next: NextFunction) => {
      if (req.path.startsWith('/api')) {
        const status = getHttpStatusFromError(err);
        const msg =
          err instanceof SyntaxError
            ? 'অনুরোধের JSON ফরম্যাট সঠিক নয়।'
            : err instanceof Error
              ? err.message
              : 'সার্ভার ত্রুটি হয়েছে।';
        res.status(status === 500 && err instanceof SyntaxError ? 400 : status).json({
          error: msg,
        });
        return;
      }
      next(err);
    }
  );

  const loadSurahCatalogMeta = (() => {
    let cached: { namesBn: Record<number, string>; ayahCounts: Record<number, number> } | null =
      null;
    const bnToAscii = (str: string) =>
      str.replace(/[০-৯]/g, (d) => String('০১২৩৪৫৬৭৮৯'.indexOf(d)));
    return () => {
      if (cached) return cached;
      const namesBn: Record<number, string> = {};
      const ayahCounts: Record<number, number> = {};
      try {
        const filePath = path.resolve(
          __dirname,
          'public',
          'assets',
          'aistudio',
          'surahs_fa8c1836.json'
        );
        if (fs.existsSync(filePath)) {
          const rawList = JSON.parse(fs.readFileSync(filePath, 'utf8')) as Array<{
            সিরিয়াল_নম্বর?: string;
            নাম?: string;
            আয়াত_সংখ্যা?: string;
          }>;
          for (const item of rawList) {
            const id = Number(bnToAscii(String(item.সিরিয়াল_নম্বর ?? '')));
            const count = Number(bnToAscii(String(item.আয়াত_সংখ্যা ?? '')));
            if (Number.isInteger(id) && id >= 1 && id <= 114) {
              if (item.নাম) namesBn[id] = item.নাম;
              if (Number.isInteger(count) && count > 0) ayahCounts[id] = count;
            }
          }
        }
      } catch {
        // Fallback cleanly to SURAH_NAMES_BY_ID
      }
      cached = { namesBn, ayahCounts };
      return cached;
    };
  })();

  const getRequestOrigin = (req: Request): string => {
    const protoHeader = String(req.headers['x-forwarded-proto'] || req.protocol || 'https');
    const proto = protoHeader.split(',')[0].trim() || 'https';
    const rawHost = String(req.headers['x-forwarded-host'] || req.get('host') || '');
    const host = rawHost.split(',')[0].trim();
    const isLocalHost =
      !host || host.startsWith('127.0.0.1') || host.startsWith('localhost');
    const envUrl = process.env.APP_URL?.trim();

    if (host && (!isLocalHost || !envUrl)) {
      const rawPrefix = String(req.headers['x-forwarded-prefix'] || '').trim();
      const cleanPrefix =
        rawPrefix && rawPrefix !== '/'
          ? `/${rawPrefix.replace(/^\/+|\/+$/g, '')}`
          : '';
      return `${proto}://${host}${cleanPrefix}`;
    }
    if (envUrl) {
      return envUrl.replace(/\/+$/, '');
    }
    return 'http://localhost:3000';
  };

  const resolveSeoForRequest = (req: Request) => {
    const origin = getRequestOrigin(req);
    const rawLang = typeof req.query.lang === 'string' ? req.query.lang : undefined;
    const hasExplicitLangParam =
      rawLang === 'bn' || rawLang === 'en' || rawLang === 'ar' || rawLang === 'zh';
    const lang = normalizeSeoLang(rawLang);

    let surahId: number | null = null;
    const pathMatch = req.path.match(/^\/surah\/(\d{1,3})\/?$/);
    if (pathMatch) {
      surahId = Number(pathMatch[1]);
    } else if (typeof req.query.surah === 'string') {
      surahId = Number(req.query.surah);
    }
    if (!surahId || !Number.isInteger(surahId) || surahId < 1 || surahId > 114) {
      surahId = null;
    }

    const catalog = loadSurahCatalogMeta();
    return getSeoMetadata({
      origin,
      lang,
      surahId,
      surahNameBn: surahId ? catalog.namesBn[surahId] : undefined,
      ayahCount: surahId ? catalog.ayahCounts[surahId] : undefined,
      hasExplicitLangParam,
    });
  };

  // Search, Answer & AI Crawler Discovery Endpoints (SEO / AEO / GEO)
  app.get('/robots.txt', (req: Request, res: Response) => {
    res
      .type('text/plain; charset=utf-8')
      .set('Cache-Control', 'public, max-age=3600')
      .send(buildRobotsTxt(getRequestOrigin(req)));
  });

  app.get('/sitemap.xml', (req: Request, res: Response) => {
    res
      .type('application/xml; charset=utf-8')
      .set('Cache-Control', 'public, max-age=3600')
      .send(buildSitemapXml(getRequestOrigin(req)));
  });

  app.get('/llms.txt', (req: Request, res: Response) => {
    res
      .type('text/markdown; charset=utf-8')
      .set('Cache-Control', 'public, max-age=3600')
      .send(buildLlmsTxt(getRequestOrigin(req), false));
  });

  app.get('/llms-full.txt', (req: Request, res: Response) => {
    const catalog = loadSurahCatalogMeta();
    res
      .type('text/markdown; charset=utf-8')
      .set('Cache-Control', 'public, max-age=3600')
      .send(buildLlmsTxt(getRequestOrigin(req), true, catalog.namesBn));
  });

  const httpServer = createHttpServer(app);

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(__dirname, 'dist');
    const prodHtmlPath = path.join(distDir, 'index.html');
    const sendProdSeoHtml = (req: Request, res: Response) => {
      if (!fs.existsSync(prodHtmlPath)) {
        res.status(404).send('Not Found');
        return;
      }
      const rawHtml = fs.readFileSync(prodHtmlPath, 'utf8');
      const meta = resolveSeoForRequest(req);
      const html = injectSeoIntoHtml(rawHtml, meta);
      res
        .status(200)
        .set('Content-Type', 'text/html; charset=utf-8')
        .set('Content-Language', meta.lang)
        .set(
          'Link',
          `<${meta.canonicalUrl}>; rel="canonical", <${getRequestOrigin(req)}/llms.txt>; rel="alternate"; type="text/plain"`
        )
        .send(html);
    };

    app.get(['/', '/index.html', '/surah/:id'], sendProdSeoHtml);
    app.use(express.static(distDir, { index: false }));
    app.use(['/assets', '/data', '/fonts'], (_req: Request, res: Response) => {
      res.status(404).json({ error: 'স্ট্যাটিক ফাইল পাওয়া যায়নি।' });
    });
    app.get('*', sendProdSeoHtml);
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr:
          process.env.DISABLE_HMR === 'true'
            ? false
            : {
                server: httpServer,
              },
        watch: process.env.DISABLE_HMR === 'true' ? null : {},
      },
      appType: 'spa',
    });

    app.get('*', async (req: Request, res: Response, next: NextFunction) => {
      const reqPath = req.path;
      const isInternalOrAsset =
        reqPath.startsWith('/@') ||
        reqPath.startsWith('/src/') ||
        reqPath.startsWith('/node_modules/') ||
        reqPath.startsWith('/assets/') ||
        reqPath.startsWith('/data/') ||
        reqPath.startsWith('/fonts/') ||
        reqPath.startsWith('/api/') ||
        'import' in req.query ||
        'html-proxy' in req.query ||
        (/\.[a-z0-9]+$/i.test(reqPath) && !reqPath.endsWith('/index.html'));

      if (isInternalOrAsset) {
        next();
        return;
      }

      const accept = String(req.headers.accept || '');
      const isExplicitNonHtml =
        accept.length > 0 &&
        !accept.includes('text/html') &&
        !accept.includes('application/xhtml+xml') &&
        !accept.includes('*/*');
      if (isExplicitNonHtml) {
        next();
        return;
      }

      try {
        const templatePath = path.resolve(__dirname, 'index.html');
        const rawHtml = fs.readFileSync(templatePath, 'utf8');
        const transformed = await vite.transformIndexHtml(req.originalUrl, rawHtml);
        const meta = resolveSeoForRequest(req);
        const html = injectSeoIntoHtml(transformed, meta);
        res
          .status(200)
          .set('Content-Type', 'text/html; charset=utf-8')
          .set('Content-Language', meta.lang)
          .set(
            'Link',
            `<${meta.canonicalUrl}>; rel="canonical", <${getRequestOrigin(req)}/llms.txt>; rel="alternate"; type="text/plain"`
          )
          .send(html);
      } catch (err) {
        next(err);
      }
    });

    app.use(vite.middlewares);
  }

  const port =
    process.env.NODE_ENV === 'production'
      ? Number(process.env.PORT) || 3000
      : 3000;
  httpServer.listen(port, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
