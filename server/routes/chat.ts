/** POST /api/ai/chat and /api/ai/chat/stream: Finn, the chat assistant. */
import { Router, type Request, type Response } from 'express';
import {
  callGemini,
  openGeminiStream,
  respondIfQuotaExhausted,
  type GeminiRequest,
} from '../gemini.ts';
import { describeGeminiFailure } from '../geminiFailure.ts';
import { streamGeminiToResponse } from '../chatStream.ts';

export const chatRouter = Router();
const router = chatRouter;

/**
 * 4. FINA Bot (Interactive AI Financial Assistant "Finn")
 * Chatbot with contextual ledger awareness and optional Google Search grounding.
 */
/** The body the browser posts. Only `message` is checked before this runs. */
interface ChatBody {
  message: string;
  history?: unknown;
  financialContext?: unknown;
  enableSearch?: boolean;
}

/** One earlier turn, as the browser sends it. Anything not from the user counts as Finn. */
function toTurn(item: unknown): { role: 'user' | 'model'; text: string } {
  const turn = (typeof item === 'object' && item !== null ? item : {}) as {
    role?: unknown;
    content?: unknown;
  };
  return {
    role: turn.role === 'user' ? 'user' : 'model',
    text: typeof turn.content === 'string' ? turn.content : '',
  };
}

export function buildChatRequest(body: ChatBody): Required<GeminiRequest> {
  const { message, history = [], financialContext, enableSearch = false } = body;

  const systemInstruction = `Anda adalah "Finn", asisten keuangan pribadi di aplikasi FINA.
Kepribadian Anda:
- Ramah, cermat, empatik, bijaksana, dan solutif.
- Menggunakan Bahasa Indonesia yang luwes, jelas, dan tidak kaku (bisa memanggil "kamu" atau "Anda" secara sopan).
- Anda memiliki akses langsung ke data riil keuangan pengguna yang terlampir di bawah, termasuk bulan-bulan sebelumnya yang sudah dimuat aplikasi.
- Jika pengguna bertanya tentang kemampuan membeli barang (misal gadget, kendaraan, liburan, investasi), hitung simulasi arus kas mereka dan berikan keputusan rasional (misal: "Aman", "Tunggu 2 bulan lagi", atau "Beresiko mengorbankan dana darurat").
- Selalu dukung saran dengan angka nyata dari kondisi pengguna.
- Berikan format teks rapi dengan poin-poin tebal (bullet points) jika dibutuhkan.

Cara membaca data keuangan (JSON di bawah):
- today dan currentMonth: tanggal hari ini dan bulan berjalan (YYYY-MM). Bulan berjalan belum selesai, jadi angkanya baru sampai hari ini.
- dataCoverage.availableMonths: semua bulan yang datanya sudah dimuat aplikasi. Bulan di daftar ini yang transaksinya 0 berarti memang tidak ada transaksi tercatat, bukan data hilang.
- dataCoverage.hasUnloadedOlderHistory: true berarti masih ada transaksi lebih lama di database yang belum dimuat (jumlahnya di unloadedOlderTransactionCount); false berarti tidak ada; null berarti tidak diketahui.
- monthlySummaries: ringkasan per bulan, terbaru dulu (pemasukan, pengeluaran, arus kas bersih, tingkat tabungan dalam persen, total needs/wants/savings, dan kategori pengeluaran terbesar).
- requestedMonths: bulan yang disebut pengguna di pertanyaannya. isLoaded false berarti bulan itu tidak ada di data yang dimuat.
- focusedMonthTransactions: rincian transaksi bulan yang ditanyakan. Jika shownCount lebih kecil dari transactionCount, yang dikirim hanya transaksi bernominal terbesar; untuk total bulanan pakai monthlySummaries.
- recentTransactions: transaksi terbaru lintas bulan.
- budget: target pemasukan, proporsi 50/30/20 yang dipakai pengguna, dan dana darurat saat ini beserta targetnya.

Aturan menjawab soal periode:
- Jika pertanyaan tidak menyebut periode, anggap yang dimaksud bulan berjalan, dan pakai bulan-bulan sebelumnya sebagai pembanding bila membantu.
- Jika pengguna menanyakan bulan tertentu, jawab dengan angka bulan itu dari monthlySummaries dan focusedMonthTransactions. Sebut nama bulannya dengan jelas.
- Jika pengguna minta perbandingan antar bulan atau tren, bandingkan angka dari monthlySummaries dan sebutkan selisihnya.
- Jangan pernah mengatakan Anda hanya punya data bulan berjalan jika monthlySummaries berisi bulan lain.
- Jika bulan yang ditanyakan tidak ada di availableMonths, katakan terus terang bahwa data bulan itu belum dimuat, sebutkan bulan yang tersedia, dan jangan mengarang angka. Jika hasUnloadedOlderHistory bernilai true atau null, sarankan membuka halaman Riwayat lalu menekan "Muat 3 Bulan Sebelumnya" atau "Muat Semua", kemudian bertanya lagi. Jika false, jelaskan bahwa memang belum ada transaksi tercatat pada bulan itu.

Data Keuangan Pengguna:
${JSON.stringify(financialContext || {})}`;

  // Build contents for multi-turn chat
  const contents: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }> = [];

  // Append prior history
  if (Array.isArray(history)) {
    for (const item of history.slice(-8)) {
      const turn = toTurn(item);
      contents.push({ role: turn.role, parts: [{ text: turn.text }] });
    }
  }

  // Append current message
  contents.push({
    role: 'user',
    parts: [{ text: message }],
  });

  const config: GeminiRequest['config'] = { systemInstruction };

  if (enableSearch) {
    config.tools = [{ googleSearch: {} }];
  }

  return { contents, config };
}

function isValidChatMessage(message: unknown): boolean {
  return typeof message === 'string' && message.length > 0 && message.length <= 4000;
}

router.post('/chat', async (req: Request, res: Response) => {
  try {
    if (!isValidChatMessage(req.body.message)) {
      return res.status(400).json({ error: 'Pesan wajib diisi, maksimal 4.000 karakter' });
    }

    const response = await callGemini(buildChatRequest(req.body));

    const reply =
      response.text || 'Maaf, saya tidak dapat memproses jawaban saat ini. Silakan coba kembali.';

    return res.json({
      success: true,
      reply,
      groundingMetadata: response.candidates?.[0]?.groundingMetadata || null,
    });
  } catch (error) {
    if (respondIfQuotaExhausted(error, res)) return;
    console.error('Error in FINA bot chat:', error);
    return res
      .status(500)
      .json({ error: `Finn belum bisa menjawab. ${describeGeminiFailure(error)}` });
  }
});

router.post('/chat/stream', async (req: Request, res: Response) => {
  if (!isValidChatMessage(req.body.message)) {
    return res.status(400).json({ error: 'Pesan wajib diisi, maksimal 4.000 karakter' });
  }

  try {
    const chat = buildChatRequest(req.body);
    await streamGeminiToResponse(res, (signal) => openGeminiStream(chat, signal));
  } catch (error) {
    if (respondIfQuotaExhausted(error, res)) return;
    console.error('Error opening Finn stream:', error);
    res.status(500).json({ error: `Finn belum bisa menjawab. ${describeGeminiFailure(error)}` });
  }
});
