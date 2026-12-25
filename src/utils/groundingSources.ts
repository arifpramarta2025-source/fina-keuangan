export interface GroundingSource {
  title: string;
  uri: string;
}

/**
 * The web pages Gemini cites, read from the groundingMetadata it returns with a searched
 * answer. That object comes from outside the app, so every field is checked, and only https
 * links are kept because they are shown as clickable.
 */
export function groundingSources(groundingMetadata: unknown): GroundingSource[] {
  const chunks = (groundingMetadata as { groundingChunks?: unknown } | null)?.groundingChunks;
  if (!Array.isArray(chunks)) return [];

  const sources: GroundingSource[] = [];
  for (const chunk of chunks) {
    const web = (chunk as { web?: { uri?: unknown; title?: unknown } } | null)?.web;
    if (typeof web?.uri !== 'string' || !web.uri.startsWith('https://')) continue;
    sources.push({
      title: typeof web.title === 'string' && web.title ? web.title : 'Sumber Web',
      uri: web.uri,
    });
  }
  return sources;
}
