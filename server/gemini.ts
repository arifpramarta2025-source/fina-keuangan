/**
 * The server's only connection to Gemini. The key is read once from the GEMINI_API_KEY
 * secret, and every call goes through the quota-aware model picker in ./geminiQuota.ts.
 * server.ts loads .env before this file runs, so a local key is seen too.
 */
import type { Response } from 'express';
import { GoogleGenAI, type ContentListUnion, type GenerateContentConfig } from '@google/genai';
import {
  QuotaExhaustedError,
  createCooldowns,
  createGeminiCaller,
  describeQuotaError,
} from './geminiQuota.ts';

// The key lives only in the server's GEMINI_API_KEY secret, never in this repository.
const geminiApiKey = (process.env.GEMINI_API_KEY ?? '').trim();
export const hasApiKey = geminiApiKey !== '' && geminiApiKey !== 'MY_GEMINI_API_KEY';

if (!hasApiKey) {
  console.error('GEMINI_API_KEY belum terpasang. Fitur AI dimatikan sampai secret diisi.');
}

// Initialize Google Gemini API server-side
const ai = new GoogleGenAI({
  apiKey: hasApiKey ? geminiApiKey : 'not-configured',
  // Version 3 of the SDK moved its default to 'v1'. Fina stays on the API it was built and
  // tried against: search grounding and newer models are not all served on 'v1'.
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

class GeminiNotConfiguredError extends Error {}

// Shared by every request, because a quota limit outlives the request that hit it.
const geminiCooldowns = createCooldowns();

const GEMINI_MODELS = ['gemini-3.8-flash', 'gemini-3.1-flash-lite'];
const GEMINI_TIMEOUT_MS = 20_000;

/** What a Gemini call is asked: the prompt, and how the reply should be shaped. */
export interface GeminiRequest {
  contents: ContentListUnion;
  config?: GenerateContentConfig;
}

const failureReason = (error: unknown) => (error instanceof Error ? error.message : error);

// Calls Gemini with a fast timeout, skipping any model that has hit its quota.
export async function callGemini(params: GeminiRequest & { timeoutMs?: number }) {
  if (!hasApiKey) {
    throw new GeminiNotConfiguredError();
  }

  const call = createGeminiCaller({
    models: GEMINI_MODELS,
    timeoutMs: params.timeoutMs ?? GEMINI_TIMEOUT_MS,
    cooldowns: geminiCooldowns,
    generate: (model, abortSignal) =>
      ai.models.generateContent({
        model,
        contents: params.contents,
        config: { ...params.config, abortSignal },
      }),
    onModelFailed: (model, error) => {
      console.warn(`Gemini attempt with ${model} failed:`, failureReason(error));
    },
  });

  return call();
}

// Opens a streamed reply. streamSignal stays in force after the first response headers arrive.
export async function openGeminiStream(params: GeminiRequest, streamSignal: AbortSignal) {
  if (!hasApiKey) {
    throw new GeminiNotConfiguredError();
  }

  const openStream = createGeminiCaller({
    models: GEMINI_MODELS,
    timeoutMs: GEMINI_TIMEOUT_MS,
    cooldowns: geminiCooldowns,
    generate: (model, timeoutSignal) =>
      ai.models.generateContentStream({
        model,
        contents: params.contents,
        config: { ...params.config, abortSignal: AbortSignal.any([timeoutSignal, streamSignal]) },
      }),
    onModelFailed: (model, error) => {
      console.warn(`Gemini stream with ${model} failed:`, failureReason(error));
    },
  });

  return openStream();
}

/** Sends a clear quota message when that was the cause. Returns false for any other error. */
export function respondIfQuotaExhausted(error: unknown, res: Response): boolean {
  if (error instanceof GeminiNotConfiguredError) {
    res
      .status(503)
      .json({ error: 'Kunci Gemini belum terpasang di server. Isi secret GEMINI_API_KEY.' });
    return true;
  }
  if (!(error instanceof QuotaExhaustedError)) return false;
  res.status(429).json({ error: describeQuotaError(error, Date.now()) });
  return true;
}
