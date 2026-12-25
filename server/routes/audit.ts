/** POST /api/ai/audit: explains a financial health review whose figures the app has computed. */
import { Router, type Request, type Response } from 'express';
import { Type } from '@google/genai';
import { callGemini, respondIfQuotaExhausted } from '../gemini.ts';
import { describeGeminiFailure } from '../geminiFailure.ts';
import type { AuditFacts } from '../../src/utils/auditMetrics.ts';

export const auditRouter = Router();
const router = auditRouter;

const MAX_FACTS_CHARS = 30_000;

/** The facts come from the browser, so only their outline is checked before they reach a prompt. */
export function readAuditFacts(value: unknown): AuditFacts | null {
  if (typeof value !== 'object' || value === null) return null;
  const facts = value as Partial<AuditFacts>;
  const isComplete =
    typeof facts.period?.month === 'string' &&
    typeof facts.totals?.income === 'number' &&
    typeof facts.score?.value === 'number' &&
    typeof facts.allocation === 'object' &&
    typeof facts.emergencyFund === 'object';
  if (!isComplete || JSON.stringify(facts).length > MAX_FACTS_CHARS) return null;
  return facts as AuditFacts;
}

export function buildAuditPrompt(facts: AuditFacts): string {
  const partialMonth = facts.period.isRunningMonth
    ? `Periode ini masih berjalan (hari ke-${facts.period.dayOfMonth} dari ${facts.period.daysInMonth}), jadi totalnya belum final. Jangan menyimpulkan pengeluaran turun hanya karena bulan belum selesai, dan sebutkan bahwa angkanya sementara.`
    : 'Periode ini adalah bulan penuh yang sudah selesai.';

  return `Anda adalah analis keuangan pribadi untuk aplikasi FINA. Tulis penjelasan audit kesehatan keuangan untuk periode ${facts.period.label} dalam Bahasa Indonesia yang lugas.

ATURAN ANGKA (wajib):
- Semua angka, persentase, dan skor di bawah sudah dihitung aplikasi dari transaksi yang tercatat. Jangan menghitung ulang, membulatkan ulang, atau mengubahnya.
- Setiap angka yang Anda tulis harus dikutip dari data ini. Jangan membuat angka, estimasi, atau proyeksi baru.
- Skor kesehatan dan statusnya sudah final; tugas Anda menjelaskan penyebabnya dengan merujuk score.breakdown, bukan menilainya ulang.
- ${partialMonth}

Cara membaca data:
- totals: pemasukan, pengeluaran, arus kas bersih, dan tingkat tabungan periode ini. Tingkat tabungan = (setoran tabungan + sisa kas) dibagi pemasukan.
- allocation: porsi needs, wants, dan savings terhadap pemasukan, beserta target milik pengguna (target, dalam persen).
- emergencyFund: saldo dana darurat, biaya hidup bulanan rata-rata, dan berapa bulan yang tertutup. monthsCovered null berarti belum ada bulan penuh untuk mengukurnya.
- score.breakdown: poin tiap komponen skor dan alasannya.
- categories: pengeluaran per kategori. previousMonthlyAverage dan changePercent membandingkan dengan rata-rata bulan di comparisonMonths; null berarti tidak ada pembanding.
- frequentMerchants: tempat yang dibayar berulang kali dalam periode ini, dengan jumlah transaksi dan totalnya.
- largestExpenses: transaksi pengeluaran terbesar.

Yang harus ditulis:
1. headline: satu kalimat tajam tentang kondisi keuangan periode ini.
2. analysis: 2-3 kalimat tentang porsi needs, wants, dan savings dibandingkan target pengguna.
3. spendingLeaks: paling banyak 3 pos yang layak diwaspadai, dipilih dari categories yang naik dibanding rata-rata sebelumnya, frequentMerchants, atau largestExpenses yang tergolong wants. estimatedMonthlyImpact harus berupa nominal yang ada di data. Jika tidak ada yang menonjol, kembalikan daftar kosong, jangan mengada-ada.
4. emergencyStatusMessage: 1-2 kalimat tentang kesiapan dana darurat.
5. actionRecommendations: 3-4 langkah konkret yang merujuk pos dan nominal di data, diurutkan dari yang paling berdampak.
6. inspirationalQuote: satu kalimat penutup yang sopan dan tidak berlebihan.

Data:
${JSON.stringify(facts)}`;
}

router.post('/audit', async (req: Request, res: Response) => {
  const facts = readAuditFacts(req.body?.facts);
  if (!facts) {
    return res
      .status(400)
      .json({ error: 'Data audit tidak lengkap. Muat ulang halaman lalu coba lagi.' });
  }

  try {
    const response = await callGemini({
      contents: buildAuditPrompt(facts),
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            headline: { type: Type.STRING },
            analysis: { type: Type.STRING },
            spendingLeaks: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  description: { type: Type.STRING },
                  estimatedMonthlyImpact: { type: Type.STRING },
                  severity: { type: Type.STRING, enum: ['high', 'medium', 'low'] },
                },
                required: ['title', 'description', 'severity'],
              },
            },
            emergencyStatusMessage: { type: Type.STRING },
            actionRecommendations: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  priority: { type: Type.INTEGER },
                  title: { type: Type.STRING },
                  action: { type: Type.STRING },
                  category: { type: Type.STRING },
                },
                required: ['priority', 'title', 'action'],
              },
            },
            inspirationalQuote: { type: Type.STRING },
          },
          required: [
            'headline',
            'analysis',
            'spendingLeaks',
            'emergencyStatusMessage',
            'actionRecommendations',
          ],
        },
      },
    });

    return res.json({ success: true, data: JSON.parse(response.text || '{}') });
  } catch (error) {
    if (respondIfQuotaExhausted(error, res)) return;
    console.error('Error generating financial audit:', error);
    return res
      .status(500)
      .json({ error: `Audit AI belum bisa dibuat. ${describeGeminiFailure(error)}` });
  }
});
