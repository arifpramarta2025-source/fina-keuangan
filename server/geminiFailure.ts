/**
 * Turns a failed Gemini call into one sentence the person can act on. Without it every
 * failure looks the same on screen, and the cause is only in the server log.
 * The sentence names the kind of failure, never the raw error.
 */

const read = (error: unknown) => {
  const status = Number((error as { status?: unknown } | null)?.status) || 0;
  const name = error instanceof Error ? error.name : '';
  const message = error instanceof Error ? error.message : String(error ?? '');
  return { status, name, message };
};

export function describeGeminiFailure(error: unknown): string {
  const { status, name, message } = read(error);

  if (error instanceof SyntaxError) {
    return 'Jawaban Gemini terpotong atau tidak utuh. Coba lagi.';
  }
  if (name === 'AbortError' || /abort|timed? ?out|deadline/i.test(message)) {
    return 'Gemini tidak menjawab dalam batas waktu. Coba lagi sebentar lagi.';
  }
  if (
    status === 401 ||
    status === 403 ||
    /API key|PERMISSION_DENIED|UNAUTHENTICATED/i.test(message)
  ) {
    return 'Kunci Gemini ditolak. Periksa secret GEMINI_API_KEY di AI Studio.';
  }
  if (status === 404 || /NOT_FOUND/.test(message)) {
    return 'Model Gemini yang dipakai Fina tidak tersedia lagi. Kode perlu diperbarui.';
  }
  if (status === 400 || /INVALID_ARGUMENT/.test(message)) {
    return 'Gemini menolak permintaan ini. Jika berkasnya besar atau PDF, coba foto yang lebih kecil.';
  }
  if (status >= 500 || /UNAVAILABLE|overloaded|INTERNAL/i.test(message)) {
    return 'Gemini sedang sibuk atau terganggu. Coba lagi beberapa menit lagi.';
  }
  if (/fetch failed|ECONN|ENOTFOUND|network/i.test(message)) {
    return 'Server tidak bisa menghubungi Gemini. Coba lagi sebentar lagi.';
  }
  return status
    ? `Gemini gagal menjawab (kode ${status}). Coba lagi.`
    : 'Gemini gagal menjawab karena sebab yang tidak dikenali. Coba lagi.';
}
