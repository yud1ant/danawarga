import { buildArticleGraph, buildHomeGraph, getSeoPage } from './seoCatalog';
import { usePasangHead } from './pasangHead';

const buatSchema = (path, entry) => (path === '/' ? buildHomeGraph() : buildArticleGraph(entry));

// Untuk halaman yang judul, deskripsi, atau skemanya ada di katalog artikel.
// Halaman yang membawa judulnya sendiri memakai useHeadRingan (pasangHead.js).
export function useSeoHead(path, overrides = {}) {
  usePasangHead(path, overrides, getSeoPage, buatSchema);
}
