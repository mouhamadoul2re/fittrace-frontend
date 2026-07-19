/** Résout une URL de média (logo, photo) : passe telle quelle si déjà absolue, sinon préfixe l'API. */
export function resolveLogoUrl(url?: string | null): string {
  if (!url) return '';
  if (url.startsWith('http')) return url;
  return `${import.meta.env.VITE_API_URL ?? 'http://localhost:8080'}${url}`;
}
