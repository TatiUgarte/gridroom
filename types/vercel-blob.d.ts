// Tipos mínimos de @vercel/blob para el chequeo local (en Vercel se instala el paquete real).
declare module '@vercel/blob' {
  export interface PutBlobResult { url: string; pathname: string; contentType: string; }
  export interface ListBlobResultBlob { url: string; pathname: string; size: number; uploadedAt: Date; }
  export interface ListBlobResult { blobs: ListBlobResultBlob[]; cursor?: string; hasMore: boolean; }
  export function put(pathname: string, body: string | Blob | ArrayBuffer, options: { access: 'public' | 'private'; addRandomSuffix?: boolean; allowOverwrite?: boolean; contentType?: string; cacheControlMaxAge?: number }): Promise<PutBlobResult>;
  export function list(options?: { prefix?: string; cursor?: string; limit?: number }): Promise<ListBlobResult>;
  export function del(url: string | string[]): Promise<void>;
}
