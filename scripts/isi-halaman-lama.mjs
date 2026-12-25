// Halaman artikel lama menulis isinya langsung di komponen React, bukan di seoCatalog.js.
// Tanpa file ini, HTML statisnya hanya memuat ringkasan katalog (20-290 kata), sehingga mesin
// yang tidak menjalankan JavaScript tidak membaca isi lengkapnya. Di sini komponennya
// dirender sekali saat build, jadi HTML statis sama dengan yang dilihat pengunjung.
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { createServer } from 'vite';

export const HALAMAN_LAMA = {
  '/aplikasi-iuran-kas-rt-rw': ['SeoArticlePage', 'default'],
  '/aplikasi-rt-pintar': ['SeoRtPintarPage', 'default'],
  '/aplikasi-rt-rw-resmi-indonesia': ['SeoRtRwResmiPage', 'default'],
  '/danawarga-bukan-aplikasi-pinjol': ['SeoBukanPinjolPage', 'default'],
  '/aplikasi-android-pencatatan-kas-iuran-laporan-rt': ['SeoAndroidKasRtPage', 'default'],
  '/aplikasi-simpan-pinjam-warga': ['SeoSimpanPinjamPage', 'default'],
  '/iuran-jimpitan-rt-digital': ['SeoJimpitanRtPage', 'default'],
  '/aplikasi-sapa-warga-rt-digital': ['SeoSapaWargaPage', 'default'],
  '/aplikasi-sayang-warga-rt-digital': ['SeoSayangWargaPage', 'default'],
  '/aplikasi-arisan-gratis': ['SeoArisanKasPages', 'SeoArisanGratisPage'],
  '/buku-kas-rt-excel': ['SeoArisanKasPages', 'SeoBukuKasExcelPage'],
  '/aplikasi-iuran-lingkungan-digital': ['SeoKeywordArticlePages', 'SeoIuranLingkunganPage'],
  '/aplikasi-manajemen-iuran-warga': ['SeoKeywordArticlePages', 'SeoManajemenIuranPage'],
  '/aplikasi-data-warga-rt-digital': ['SeoKeywordArticlePages', 'SeoDataWargaPage'],
  '/sistem-informasi-manajemen-rt': ['SeoKeywordArticlePages', 'SeoSistemInformasiRtPage'],
};

const AWAL = '<div class="seo-article-content">';
const AKHIR = '</div></article>';

export async function ambilIsiHalamanLama() {
  // constants.js membaca localStorage saat dimuat; di Node belum tentu ada.
  globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
  const server = await createServer({
    configFile: false,
    logLevel: 'error',
    appType: 'custom',
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
    optimizeDeps: { noDiscovery: true },
    oxc: { jsx: { runtime: 'automatic' } },
  });
  try {
    const hasil = new Map();
    for (const [path, [berkas, nama]] of Object.entries(HALAMAN_LAMA)) {
      const modul = await server.ssrLoadModule(`/src/pages/${berkas}.jsx`);
      const html = renderToStaticMarkup(createElement(MemoryRouter, null, createElement(modul[nama])));
      const mulai = html.indexOf(AWAL);
      const selesai = html.lastIndexOf(AKHIR);
      if (mulai < 0 || selesai < mulai) throw new Error(`Isi artikel ${path} tidak ditemukan`);
      hasil.set(path, html.slice(mulai + AWAL.length, selesai));
    }
    return hasil;
  } finally {
    await server.close();
  }
}
