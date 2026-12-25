/**
 * The address a PDF preview frame may show. A file is taken as a PDF by its name as well as
 * its type, so its data URL can carry another type, such as text/html, which a frame would
 * run as a page. Stating the type here makes the browser open it with its PDF viewer only.
 */
export function pdfPreviewSource(dataUrl: string): string {
  return dataUrl.replace(/^data:[^;,]*/, 'data:application/pdf');
}
