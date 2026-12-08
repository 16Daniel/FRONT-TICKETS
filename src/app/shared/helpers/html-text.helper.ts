/**
 * Convierte contenido HTML (por ejemplo, generado por el editor Quill) a texto plano limpio.
 */
export function htmlATextoPlano(html?: string | null): string {
  const raw = String(html || '');
  if (!raw) return '';

  const conEspacios = raw
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<\/(p|div|li|h[1-6])>/gi, ' ');

  if (typeof DOMParser !== 'undefined') {
    const doc = new DOMParser().parseFromString(conEspacios, 'text/html');
    return (doc.body.textContent || '').replace(/\s+/g, ' ').trim();
  }

  return conEspacios
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
