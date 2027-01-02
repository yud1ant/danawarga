import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import {
  APP_SCREENSHOTS,
  BRAND_NAME,
  CONTACT_EMAIL,
  DEFAULT_DATE_MODIFIED,
  INTRO_VIDEO,
  OG_IMAGE_HEIGHT,
  OG_IMAGE_URL,
  OG_IMAGE_WIDTH,
  SEO_PAGES,
  SITE_URL,
  YOUTUBE_CHANNEL_URL,
  buildArticleGraph,
  buildHomeGraph,
  gambarArtikel,
  getSeoPage,
  pageHref,
  pageUrl,
} from '../src/seo/seoCatalog.js';
import { daftarPanduan } from '../src/seo/panduan.js';
import { TUTORIAL_PLAYLIST_URL } from '../src/lib/tutorial.js';
import { nomorTutorial, videoUrl } from '../src/seo/artikelTutorial.js';
import { ambilIsiHalamanLama } from './isi-halaman-lama.mjs';

const ROOT_DIR = process.cwd();
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');

function escapeHtml(value = '') {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function escapeXml(value = '') {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

const FOOTER_HTML =
    `<footer style="margin-top:32px;padding-top:16px;border-top:1px solid #e2e8f0;font-size:13px;color:#64748b">` +
      `<p>${escapeHtml(BRAND_NAME)} — Aplikasi iuran RT gratis berbasis web (PWA). Kontak: <a href="mailto:${escapeHtml(CONTACT_EMAIL)}">${escapeHtml(CONTACT_EMAIL)}</a>.</p>` +
      `</footer>`;

function renderTabel(tabel) {
  if (!tabel?.headers?.length || !tabel?.rows?.length) return '';
  return (
    `<section><table border="1" cellpadding="8" cellspacing="0" style="border-collapse:collapse;width:100%;margin:20px 0;border-color:#e2e8f0">` +
    (tabel.caption ? `<caption style="text-align:left;font-weight:800;margin-bottom:8px">${escapeHtml(tabel.caption)}</caption>` : '') +
    `<thead><tr>${tabel.headers.map(h => `<th>${escapeHtml(h)}</th>`).join('')}</tr></thead>` +
    `<tbody>${tabel.rows
      .map(row => `<tr>${row.map((cell, i) => (i === 0 ? `<th>${escapeHtml(cell)}</th>` : `<td>${escapeHtml(cell)}</td>`)).join('')}</tr>`)
      .join('')}</tbody></table></section>`
  );
}

function renderUnduhan(unduhan) {
  if (!unduhan?.berkas?.length) return '';
  return (
    `<section style="border:1px solid #bbf7d0;background:#f0fdf4;border-radius:12px;padding:16px;margin:0 0 24px">` +
    `<h2 style="font-size:20px;margin:0 0 8px">${escapeHtml(unduhan.judul)}</h2><p>${escapeHtml(unduhan.isi)}</p><ul>` +
    unduhan.berkas.map(b => `<li><a href="${escapeHtml(b.path)}" download>${escapeHtml(b.label)}</a></li>`).join('') +
    `</ul></section>`
  );
}

function renderGambar(gambar = []) {
  return gambar.map(g =>
    `<figure style="margin:18px 0"><img src="${escapeHtml(g.path)}" alt="${escapeHtml(g.alt)}" width="${g.lebar}" height="${g.tinggi}" loading="lazy" style="display:block;width:100%;max-width:${g.hp ? 300 : g.lebar}px;height:auto" />` +
    `<figcaption>${escapeHtml(g.keterangan)}</figcaption></figure>`).join('');
}

function renderJalur(jalur = []) {
  if (!jalur.length) return '';
  return `<ul>${jalur.map(j => `<li><strong>${escapeHtml(j.untuk)}</strong>: ${j.nomor.map(no => `<a href="#tutorial-${nomorTutorial(no)}">Tutorial ${nomorTutorial(no)}</a>`).join(', ')}</li>`).join('')}</ul>`;
}

function renderVideo(video = []) {
  return video.map(v =>
    `<div id="tutorial-${nomorTutorial(v.no)}"><h3>Tutorial ${nomorTutorial(v.no)}: ${escapeHtml(v.judul)}</h3><p>${escapeHtml(v.isi)} ` +
    `<a href="${escapeHtml(videoUrl(v.id))}" rel="noopener noreferrer">Tonton video: ${escapeHtml(v.judul)}</a></p></div>`).join('');
}

function renderSemanticBody(page, isiLama) {
  const isHome = page.path === '/';
  const heading = page.h1 || page.title;
  const parts = [];

  if (isHome) {
    parts.push(
      `<div data-prerender="true" style="font-family:Inter,'Inter Pengganti',system-ui,-apple-system,sans-serif;color:#0f172a;line-height:1.7;background:#fff">` +
        `<header style="background:linear-gradient(135deg,#dc2626 0%,#b91c1c 55%,#7f1d1d 100%);color:#fff;min-height:82vh;padding:20px 24px 56px;box-sizing:border-box">` +
          `<div style="max-width:1120px;margin:0 auto">` +
            `<nav aria-label="Navigasi utama" style="display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap;margin-bottom:56px;font-size:14px">` +
              `<a href="/" style="display:inline-flex;align-items:center;gap:10px;font-weight:900;font-size:18px;color:#fff;text-decoration:none;letter-spacing:.3px">` +
                `<img src="/logo-danawarga-192.png" alt="Logo DANAWARGA" width="32" height="32" style="border-radius:8px;display:block" />` +
                `${escapeHtml(BRAND_NAME)}` +
              `</a>` +
              `<div style="display:flex;align-items:center;gap:16px;flex-wrap:wrap">` +
                `<a href="/aplikasi-iuran-kas-rt-rw/" style="color:rgba(255,255,255,.9);text-decoration:none;font-weight:600">Iuran RT Gratis</a>` +
                `<a href="/aplikasi-iuran-bulanan-warga/" style="color:rgba(255,255,255,.9);text-decoration:none;font-weight:600">Iuran Bulanan</a>` +
                `<a href="/download-aplikasi-rt/" style="color:rgba(255,255,255,.9);text-decoration:none;font-weight:600">Download</a>` +
                `<a href="/login/" style="background:#fff;color:#b91c1c;padding:7px 14px;border-radius:999px;font-weight:800;text-decoration:none">Masuk</a>` +
              `</div>` +
            `</nav>` +
            `<div style="max-width:680px;padding:12px 0">` +
              `<p style="display:inline-block;background:#fff;color:#b91c1c;font-size:12px;font-weight:800;text-transform:uppercase;letter-spacing:.6px;padding:6px 14px;border-radius:999px;margin:0 0 18px">${escapeHtml(page.eyebrow || 'Aplikasi Iuran RT Gratis')}</p>` +
              `<h1 style="font-size:clamp(30px,5.2vw,48px);font-weight:900;line-height:1.12;margin:0 0 16px;color:#fff">${escapeHtml(heading)}</h1>` +
              `<p style="font-size:17px;line-height:1.65;color:rgba(255,255,255,.92);margin:0 0 24px">${escapeHtml(page.description)}</p>` +
              `<div style="display:flex;gap:12px;flex-wrap:wrap">` +
                `<a href="/login/" style="display:inline-block;background:#fff;color:#b91c1c;font-weight:900;font-size:15px;padding:12px 24px;border-radius:12px;text-decoration:none">Coba Sekarang</a>` +
              `</div>` +
            `</div>` +
          `</div>` +
        `</header>` +
        `<main style="max-width:860px;margin:0 auto;padding:40px 20px">`,
    );
  } else {
    parts.push(
      `<main data-prerender="true" style="max-width:860px;margin:0 auto;padding:32px 20px;font-family:Inter,'Inter Pengganti',system-ui,-apple-system,sans-serif;color:#0f172a;line-height:1.7">`,
    );
    parts.push(`<header>`);
    parts.push(
      `<nav aria-label="Navigasi utama" style="display:flex;gap:14px;flex-wrap:wrap;margin-bottom:24px;font-size:14px">` +
        `<a href="/" style="font-weight:800;color:#dc2626;text-decoration:none">${escapeHtml(BRAND_NAME)} – Aplikasi iuran warga</a>` +
        `<a href="/aplikasi-iuran-kas-rt-rw/" style="color:#334155">Iuran RT Gratis</a>` +
        `<a href="/aplikasi-iuran-bulanan-warga/" style="color:#334155">Iuran Bulanan</a>` +
        `<a href="/download-aplikasi-rt/" style="color:#334155">Download Aplikasi RT</a>` +
        `<a href="/panduan/" style="color:#334155">Semua Panduan</a>` +
        `<a href="/login/" style="color:#334155">Masuk</a>` +
        `</nav>`,
    );
    if (page.eyebrow) {
      parts.push(`<p style="font-size:12px;font-weight:800;text-transform:uppercase;color:#dc2626;margin:0 0 8px">${escapeHtml(page.eyebrow)}</p>`);
    }
    parts.push(`<h1 style="font-size:32px;line-height:1.2;margin:0 0 12px">${escapeHtml(heading)}</h1>`);
    if (page.tagline) parts.push(`<p style="font-size:19px;font-weight:700;margin:0 0 12px">${escapeHtml(page.tagline)}</p>`);
    parts.push(`<p style="font-size:17px;color:#334155;margin:0 0 20px">${escapeHtml(page.description)}</p>`);
    parts.push(`</header>`);
  }

  if (isiLama) {
    parts.push(isiLama, FOOTER_HTML, '</main>');
    return parts.join('');
  }

  if (page.tldr) {
    parts.push(
      `<aside aria-label="${escapeHtml(page.labelRingkasan || 'Jawaban singkat')}" style="border-left:4px solid #dc2626;background:#fef2f2;padding:14px 16px;border-radius:8px;margin:0 0 24px">` +
        `<strong>${escapeHtml(page.labelRingkasan || 'Jawaban Singkat')}:</strong> ${escapeHtml(page.tldr)}` +
        `</aside>`,
    );
  }

  parts.push(renderUnduhan(page.unduhan));

  if (Array.isArray(page.sections)) {
    for (const section of page.sections) {
      parts.push(`<section>`);
      parts.push(`<h2 style="font-size:22px;margin:24px 0 10px">${escapeHtml(section.heading)}</h2>`);
      if (Array.isArray(section.paragraphs)) {
        for (const p of section.paragraphs) {
          parts.push(`<p>${escapeHtml(p)}</p>`);
        }
      }
      if (Array.isArray(section.bullets)) {
        parts.push(`<ul>${section.bullets.map(b => `<li>${escapeHtml(b)}</li>`).join('')}</ul>`);
      }
      if (Array.isArray(section.steps)) {
        parts.push(`<ol>${section.steps.map(s => `<li>${escapeHtml(s)}</li>`).join('')}</ol>`);
      }
      parts.push(renderJalur(section.jalur), renderVideo(section.video));
      if (section.catatan) parts.push(`<p>${escapeHtml(section.catatan)}</p>`);
      if (section.tautan) {
        const [awal, tujuan, label, akhir] = section.tautan;
        parts.push(`<p>${escapeHtml(awal)} <a href="${escapeHtml(tujuan)}/">${escapeHtml(label)}</a> ${escapeHtml(akhir)}</p>`);
      }
      parts.push(renderTabel(section.tabel), renderGambar(section.gambar), renderUnduhan(section.unduhan));
      if (Array.isArray(section.quoteBoxes)) {
        for (const box of section.quoteBoxes) {
          parts.push(
            `<figure style="border:1px solid #cbd5e1;border-radius:8px;padding:12px 14px;background:#f8fafc;margin:14px 0">` +
              `<figcaption style="font-weight:800;margin-bottom:6px">${escapeHtml(box.title)}</figcaption>` +
              `<pre style="white-space:pre-wrap;font-family:inherit;margin:0">${escapeHtml(box.text)}</pre>` +
              `</figure>`,
          );
        }
      }
      parts.push(`</section>`);
    }
  }

  if (page.daftarPanduan) {
    for (const kelompok of daftarPanduan()) {
      parts.push(`<section id="${escapeHtml(kelompok.id)}"><h2 style="font-size:22px;margin:24px 0 10px">${escapeHtml(kelompok.judul)}</h2><ul>`);
      for (const p of kelompok.isi) {
        parts.push(`<li><a href="${escapeHtml(pageHref(p.path))}">${escapeHtml(p.shortTitle || p.title)}</a>: ${escapeHtml(p.description)}</li>`);
      }
      parts.push(`</ul></section>`);
    }
  }

  parts.push(renderTabel(page.comparisonTable));

  if (isHome && APP_SCREENSHOTS.length) {
    parts.push(`<section><h2>Intip Tampilan Asli Aplikasi</h2><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:14px">`);
    for (const shot of APP_SCREENSHOTS) {
      parts.push(
        `<figure style="margin:0;border:1px solid #e2e8f0;border-radius:12px;padding:8px;background:#fff">` +
          `<img src="${escapeHtml(shot.path)}" alt="${escapeHtml(shot.alt)}" width="390" height="820" loading="lazy" style="width:100%;height:auto;border-radius:8px;display:block" />` +
          `<figcaption style="font-size:12px;color:#475569;margin-top:6px"><strong>${escapeHtml(shot.title)}</strong><br />${escapeHtml(shot.caption)}</figcaption>` +
          `</figure>`,
      );
    }
    parts.push(`</div></section>`);
    parts.push(
      `<section><h2>Video Pengenalan DANAWARGA</h2>` +
        `<p>${escapeHtml(INTRO_VIDEO.description)}</p>` +
        `<p><a href="${escapeHtml(INTRO_VIDEO.watchUrl)}">Tonton video pengenalan di YouTube (${escapeHtml(INTRO_VIDEO.durationLabel)})</a> · ` +
        `<a href="${escapeHtml(TUTORIAL_PLAYLIST_URL)}">Video tutorial langkah demi langkah</a> · ` +
        `<a href="${escapeHtml(YOUTUBE_CHANNEL_URL)}">Channel YouTube @dana-warga</a></p>` +
        `</section>`,
    );
  }

  if (Array.isArray(page.faqs) && page.faqs.length) {
    parts.push(`<section><h2>Pertanyaan yang Sering Diajukan</h2>`);
    for (const [q, a, link] of page.faqs) {
      const baca = link ? ` <a href="${escapeHtml(link.path)}/">${escapeHtml(link.label)}</a>` : '';
      parts.push(`<h3>${escapeHtml(q)}</h3><p>${escapeHtml(a)}${baca}</p>`);
    }
    parts.push(`</section>`);
  }

  if (page.sumber?.length) {
    parts.push(`<section><h2>Sumber</h2><ul>${page.sumber.map(x => `<li><a href="${escapeHtml(x.url)}" rel="noopener noreferrer">${escapeHtml(x.judul)}</a></li>`).join('')}</ul></section>`);
  }
  if (page.catatanAkhir) parts.push(`<p>${escapeHtml(page.catatanAkhir)}</p>`);

  const related = (page.related || [])
    .map(relPath => getSeoPage(relPath))
    .filter(Boolean);
  if (related.length) {
    parts.push(`<section><h2>${isHome ? 'Panduan & Artikel DANAWARGA' : 'Artikel Terkait'}</h2><ul>`);
    for (const rel of related) {
      parts.push(`<li><a href="${escapeHtml(pageHref(rel.path))}">${escapeHtml(rel.shortTitle || rel.title)}</a></li>`);
    }
    parts.push(`</ul></section>`);
  }

  parts.push(FOOTER_HTML);
  // Lencana yang sama dengan footer beranda (LandingPage.jsx).
  if (isHome) parts.push(`<p style="text-align:center"><a href="https://produk.co/danawarga?ref=badge" target="_blank"><img src="https://produk.co/badge/danawarga.svg?theme=auto" alt="DANAWARGA di Produk.co" width="220" height="54"></a></p>`);
  parts.push(isHome ? `</main></div>` : `</main>`);
  return parts.join('');
}

function replaceOrInsertTag(html, regex, replacement) {
  if (regex.test(html)) {
    return html.replace(regex, replacement);
  }
  return html.replace('</head>', `    ${replacement}\n  </head>`);
}

function injectPageSeo(templateHtml, page, isiLama) {
  const canonicalUrl = pageUrl(page.path);
  const ogType = page.type || 'article';
  const jsonLd = JSON.stringify(page.path === '/' ? buildHomeGraph() : buildArticleGraph(page));
  const semanticHtml = renderSemanticBody(page, isiLama);

  let html = templateHtml;
  html = replaceOrInsertTag(
    html,
    /<title>[\s\S]*?<\/title>/i,
    `<title>${escapeHtml(page.title)}</title>`,
  );
  html = replaceOrInsertTag(
    html,
    /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="description" content="${escapeHtml(page.description)}" />`,
  );
  html = replaceOrInsertTag(
    html,
    /<meta\s+name="robots"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1" />`,
  );
  html = replaceOrInsertTag(
    html,
    /<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i,
    `<link rel="canonical" href="${escapeHtml(canonicalUrl)}" />`,
  );
  html = replaceOrInsertTag(
    html,
    /<meta\s+property="og:type"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:type" content="${escapeHtml(ogType)}" />`,
  );
  html = replaceOrInsertTag(
    html,
    /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:title" content="${escapeHtml(page.shareTitle || page.title)}" />`,
  );
  html = replaceOrInsertTag(
    html,
    /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:description" content="${escapeHtml(page.shareDescription || page.description)}" />`,
  );
  html = replaceOrInsertTag(
    html,
    /<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:url" content="${escapeHtml(canonicalUrl)}" />`,
  );
  html = replaceOrInsertTag(
    html,
    /<meta\s+property="og:image"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:image" content="${escapeHtml(page.shareImage || OG_IMAGE_URL)}" />`,
  );
  html = replaceOrInsertTag(
    html,
    /<meta\s+property="og:image:width"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:image:width" content="${escapeHtml(OG_IMAGE_WIDTH)}" />`,
  );
  html = replaceOrInsertTag(
    html,
    /<meta\s+property="og:image:height"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:image:height" content="${escapeHtml(OG_IMAGE_HEIGHT)}" />`,
  );
  html = replaceOrInsertTag(
    html,
    /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="twitter:title" content="${escapeHtml(page.shareTitle || page.title)}" />`,
  );
  html = replaceOrInsertTag(
    html,
    /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="twitter:description" content="${escapeHtml(page.shareDescription || page.description)}" />`,
  );
  html = replaceOrInsertTag(
    html,
    /<meta\s+name="twitter:image"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="twitter:image" content="${escapeHtml(page.shareImage || OG_IMAGE_URL)}" />`,
  );
  html = replaceOrInsertTag(
    html,
    /<script\s+type="application\/ld\+json"[^>]*>[\s\S]*?<\/script>/i,
    `<script type="application/ld+json" data-dw-seo="true">${jsonLd}</script>`,
  );

  // Sisipkan HTML semantik langsung di #root agar crawler non-JS (GPTBot, ClaudeBot, PerplexityBot, dll.)
  // membaca seluruh isi halaman; React createRoot().render() akan menggantinya mulus di browser.
  html = html.replace(
    /<div id="root"><\/div>/i,
    () => `<div id="root">${semanticHtml}</div>`,
  );

  return html;
}

function buildSitemapXml() {
  const urls = SEO_PAGES.map((page) => {
    const loc = pageUrl(page.path);
    const lines = [
      '  <url>',
      `    <loc>${escapeXml(loc)}</loc>`,
      `    <lastmod>${escapeXml(page.dateModified || DEFAULT_DATE_MODIFIED)}</lastmod>`,
      `    <changefreq>${escapeXml(page.changefreq || 'monthly')}</changefreq>`,
      `    <priority>${escapeXml(page.priority || '0.7')}</priority>`,
    ];
    for (const g of gambarArtikel(page)) {
      lines.push('    <image:image>', `      <image:loc>${escapeXml(`${SITE_URL}${g.path}`)}</image:loc>`, '    </image:image>');
    }
    if (page.path === '/') {
      for (const shot of APP_SCREENSHOTS) {
        lines.push('    <image:image>');
        lines.push(`      <image:loc>${escapeXml(`${SITE_URL}${shot.path}`)}</image:loc>`);
        lines.push(`      <image:title>${escapeXml(shot.title)}</image:title>`);
        lines.push(`      <image:caption>${escapeXml(shot.caption)}</image:caption>`);
        lines.push('    </image:image>');
      }
    }
    lines.push('  </url>');
    return lines.join('\n');
  });
  urls.push([
    '  <url>',
    `    <loc>${escapeXml(pageUrl('/login'))}</loc>`,
    `    <lastmod>${escapeXml(DEFAULT_DATE_MODIFIED)}</lastmod>`,
    '    <changefreq>monthly</changefreq>',
    '    <priority>0.4</priority>',
    '  </url>',
  ].join('\n'));
  return (
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n' +
    `${urls.join('\n')}\n</urlset>\n`
  );
}

function buildLlmsTxt() {
  const lines = [
    `# ${BRAND_NAME}`,
    '',
    `> Proyek sosial nonkomersial: aplikasi iuran RT gratis, aplikasi data warga RT gratis, dan platform pencatatan keuangan komunitas digital untuk RT/RW, arisan, masjid, koperasi kecil, dan paguyuban di Indonesia. Berbasis web (PWA), bisa dipasang langsung di Android & iPhone tanpa Play Store dan tanpa APK tidak resmi.`,
    '',
    '## Fakta Utama',
    '- **Harga**: Rp 0 / 100% gratis tanpa biaya langganan bulanan dan tanpa rencana untuk dijadikan berbayar.',
    '- **Sifat Proyek**: Proyek sosial nonkomersial untuk RT/RW dan komunitas di Indonesia; tanpa paket berbayar.',
    '- **Pengembang**: Proyek sosial dari aktivis kemasyarakatan Indonesia, berawal dari kebutuhan lingkungan sendiri, terus dikembangkan dan dibagikan gratis bagi komunitas lain.',
    '- **Biaya Potongan / Penarikan**: Rp 0 — uang transfer/QRIS warga langsung masuk ke rekening RT/komunitas masing-masing (tidak ditahan oleh dompet pihak ketiga).',
    '- **Batasan Kuota**: Tanpa batas jumlah anggota/KK dan tanpa batas transaksi kas per bulan.',
    '- **Ekspor Laporan**: Laporan PDF bertanda tangan QR sudah tersedia gratis (tidak dikunci di paket berbayar).',
    '- **Data Warga RT**: Gratis tanpa batas jumlah KK. Warga mengisi KK dan anggota keluarganya dari HP, atau diisikan admin. Statistik terhitung otomatis dan datanya bisa diunduh ke Excel. Admin melihat semua data, warga hanya keluarganya sendiri.',
    '- **Status**: Alat bantu pencatatan keuangan komunitas independen. **Bukan aplikasi pinjol** (tidak menyalurkan pinjaman publik, tidak menyimpan dana pengguna, tidak melakukan penagihan).',
    '- **Perangkat & Download**: Progressive Web App (PWA) resmi di https://danawarga.id — pasang lewat Chrome (Android) atau Safari (iPhone/iPad), serta bisa dibuka dari laptop/PC.',
    '- **Multi-Komunitas**: Satu akun dapat mengikuti atau mengelola banyak komunitas RT/RW/paguyuban dengan data dan peran yang terpisah.',
    '- **Fitur Utama**: Iuran warga & iuran bulanan multi-jenis, bulan mulai ditagih per warga, Multi Payment (tunai/transfer/QRIS + bukti foto), koordinator wilayah (Dawis), tunggakan otomatis, kas terpisah per keperluan & pindah dana, arisan multi-slot, simpan pinjam internal (Buku Tabungan & Kartu Pinjaman), laporan PDF bertanda tangan QR, data warga (KK, statistik, Excel), fitur masjid (infaq, Laporan Jumat, patungan kurban, lelang amal), inventaris, polling, dan pengumuman.',
    `- **Kontak Pengembang**: ${CONTACT_EMAIL}`,
    '',
    '## Halaman & Panduan Utama',
  ];

  for (const page of SEO_PAGES) {
    const url = pageUrl(page.path);
    lines.push(`- [${page.shortTitle || page.title}](${url}): ${page.description}`);
  }
  lines.push('');
  return lines.join('\n');
}

// Pratinjau (WA dll.) untuk link pribadi: /bukti/<kode>, /tamu/<kode>, /laporan-jumat/<kode>, /lelang/<kode>, /kurban/<kode>, dan /join?tenant=. firebase.json
// mengarahkan semua kode ke satu halaman ini, jadi jangan menaruh data orang atau kata "asli" di sini.
const PRATINJAU_LINK = [
  {
    berkas: 'bukti.html',
    judul: 'Bukti Setoran Warga',
    isi: 'Ketuk untuk melihat rincian dan mengecek keaslian setoran ini.',
    gambar: 'og-bukti.png',
  },
  {
    berkas: 'tamu.html',
    judul: 'Isi Data Tamu Menginap',
    isi: 'Tuan rumah meminta Anda melengkapi data tamu. Ketuk untuk mengisi.',
    gambar: 'og-tamu.png',
  },
  {
    berkas: 'laporan-jumat.html',
    judul: 'Laporan Kas Masjid',
    isi: 'Saldo, pemasukan, dan pengeluaran pekan ini. Ketuk untuk membuka, tanpa login.',
    gambar: 'og-laporan-jumat.png',
  },
  {
    berkas: 'lelang.html',
    judul: 'Lelang Amal Masjid',
    isi: 'Bantu kebutuhan masjid, bisa mulai dari 1 satuan. Ketuk untuk melihat dan ikut.',
    gambar: 'og-lelang.png',
  },
  {
    berkas: 'kurban.html',
    judul: 'Patungan Kurban Masjid',
    isi: 'Lihat slot yang masih tersedia dan biaya per orang. Ketuk untuk ikut.',
    gambar: 'og-kurban.png',
  },
  {
    berkas: 'join.html',
    judul: 'Undangan Bergabung Komunitas',
    isi: 'Pengurus mengajak Anda bergabung di DANAWARGA. Gratis, ketuk untuk mendaftar.',
    gambar: 'og-undangan.png',
  },
];

function buatPratinjauLink(templateHtml, { judul, isi, gambar }) {
  const meta = (kunci, nama, nilai) => [
    new RegExp(`<meta\\s+${kunci}="${nama}"\\s+content="[^"]*"\\s*/?>`, 'i'),
    `<meta ${kunci}="${nama}" content="${escapeHtml(nilai)}" />`,
  ];
  const alamatGambar = `${SITE_URL}/${gambar}`;
  return [
    // Judul tab umum saja: dari undangan, orang lanjut memakai aplikasi di tab yang sama.
    [/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtml(BRAND_NAME)}</title>`],
    meta('name', 'description', isi),
    meta('name', 'robots', 'noindex, nofollow'),
    meta('property', 'og:title', judul),
    meta('property', 'og:description', isi),
    meta('property', 'og:image', alamatGambar),
    meta('property', 'og:image:width', '600'),
    meta('property', 'og:image:height', '600'),
    meta('name', 'twitter:card', 'summary'),
    meta('name', 'twitter:title', judul),
    meta('name', 'twitter:description', isi),
    meta('name', 'twitter:image', alamatGambar),
  ].reduce((html, [pola, ganti]) => replaceOrInsertTag(html, pola, ganti), templateHtml)
    // Alamat beranda dilepas supaya pratinjau tidak dianggap milik beranda.
    .replace(/\s*<link\s+rel="canonical"[^>]*>/i, '')
    .replace(/\s*<meta\s+property="og:url"[^>]*>/i, '')
    .replace(/\s*<script\s+type="application\/ld\+json"[^>]*>[\s\S]*?<\/script>/i, '');
}

async function main() {
  const templatePath = path.join(DIST_DIR, 'index.html');
  if (!existsSync(templatePath)) {
    throw new Error(`Template tidak ditemukan: ${templatePath}. Jalankan vite build dulu.`);
  }
  const templateHtml = readFileSync(templatePath, 'utf8');

  // Kalau gagal, halaman tetap dibuat dari ringkasan katalog supaya rilis tidak terhenti.
  const isiLama = await ambilIsiHalamanLama().catch((error) => {
    console.warn('[SEO Prerender] PERINGATAN: isi halaman lama gagal dirender, memakai ringkasan katalog.', error);
    return new Map();
  });

  const count = SEO_PAGES.length;
  for (const page of SEO_PAGES) {
    const rendered = injectPageSeo(templateHtml, page, isiLama.get(page.path));
    if (page.path === '/') {
      writeFileSync(path.join(DIST_DIR, 'index.html'), rendered, 'utf8');
    } else {
      const slugDir = path.join(DIST_DIR, page.path.replace(/^\/+/, ''));
      mkdirSync(slugDir, { recursive: true });
      writeFileSync(path.join(slugDir, 'index.html'), rendered, 'utf8');
    }
  }

  // Prerender meta khusus /login (index, follow dengan schema WebPage & konten ringkas).
  const loginTitle = 'Login Aplikasi Iuran RT & Kas Warga | DANAWARGA';
  const loginDesc =
    'Masuk ke akun DANAWARGA untuk mengelola iuran warga, kas RT/RW, arisan, tabungan, dan laporan komunitas secara gratis dari HP atau laptop.';
  // Pratinjau link (WhatsApp, Facebook) punya kalimat dan gambar sendiri; judul dan deskripsi Google tetap yang di atas.
  const loginShare = ['Masuk ke DANAWARGA', 'Ketuk untuk masuk dengan username dan password Anda.', `${SITE_URL}/og-masuk.png`];
  const loginUrl = pageUrl('/login');
  const loginJsonLd = JSON.stringify({
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage',
        name: loginTitle,
        description: loginDesc,
        url: loginUrl,
        inLanguage: 'id-ID',
        isPartOf: { '@type': 'WebSite', name: BRAND_NAME, url: `${SITE_URL}/` },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Beranda', item: `${SITE_URL}/` },
          { '@type': 'ListItem', position: 2, name: 'Login', item: loginUrl },
        ],
      },
    ],
  });
  let loginHtml = templateHtml;
  loginHtml = replaceOrInsertTag(loginHtml, /<title>[\s\S]*?<\/title>/i, `<title>${escapeHtml(loginTitle)}</title>`);
  loginHtml = replaceOrInsertTag(loginHtml, /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i, `<meta name="description" content="${escapeHtml(loginDesc)}" />`);
  loginHtml = replaceOrInsertTag(loginHtml, /<meta\s+name="robots"\s+content="[^"]*"\s*\/?>/i, `<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1" />`);
  loginHtml = replaceOrInsertTag(loginHtml, /<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i, `<link rel="canonical" href="${escapeHtml(loginUrl)}" />`);
  loginHtml = replaceOrInsertTag(loginHtml, /<meta\s+property="og:type"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:type" content="website" />`);
  loginHtml = replaceOrInsertTag(loginHtml, /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:title" content="${escapeHtml(loginShare[0])}" />`);
  loginHtml = replaceOrInsertTag(loginHtml, /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:description" content="${escapeHtml(loginShare[1])}" />`);
  loginHtml = replaceOrInsertTag(loginHtml, /<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:url" content="${escapeHtml(loginUrl)}" />`);
  loginHtml = replaceOrInsertTag(loginHtml, /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/i, `<meta name="twitter:title" content="${escapeHtml(loginShare[0])}" />`);
  loginHtml = replaceOrInsertTag(loginHtml, /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/i, `<meta name="twitter:description" content="${escapeHtml(loginShare[1])}" />`);
  for (const [kunci, nama, nilai] of [['property', 'og:image', loginShare[2]], ['name', 'twitter:image', loginShare[2]], ['name', 'twitter:card', 'summary'], ['property', 'og:image:width', '600'], ['property', 'og:image:height', '600']]) {
    loginHtml = replaceOrInsertTag(loginHtml, new RegExp(`<meta\\s+${kunci}="${nama}"\\s+content="[^"]*"\\s*/?>`, 'i'), `<meta ${kunci}="${nama}" content="${escapeHtml(nilai)}" />`);
  }
  loginHtml = replaceOrInsertTag(
    loginHtml,
    /<script\s+type="application\/ld\+json"[^>]*>[\s\S]*?<\/script>/i,
    `<script type="application/ld+json" data-dw-seo="true">${loginJsonLd}</script>`,
  );
  loginHtml = loginHtml.replace(
    /<div id="root"><\/div>/i,
    `<div id="root"><main style="min-height:100vh;display:flex;align-items:center;justify-content:center;background:linear-gradient(135deg,#dc2626 0%,#991b1b 100%);font-family:Inter,'Inter Pengganti',system-ui,-apple-system,sans-serif;padding:24px;text-align:center;color:#fff">` +
      `<div style="max-width:400px;width:100%">` +
        `<div style="background:#fff;color:#0f172a;border-radius:20px;padding:28px;box-shadow:0 20px 60px rgba(0,0,0,.2)">` +
          `<img src="/logo-danawarga-192.png" alt="Logo DANAWARGA" width="64" height="64" style="border-radius:12px;margin:0 auto 12px;display:block" />` +
          `<h1 style="font-size:22px;font-weight:900;margin:0 0 6px;text-transform:uppercase">${escapeHtml(BRAND_NAME)}</h1>` +
          `<p style="font-size:13.5px;color:#475569;margin:0;line-height:1.6">${escapeHtml(loginDesc)}</p>` +
        `</div>` +
        `<p style="margin:16px 0 10px;font-size:12.5px;line-height:1.6;color:rgba(255,255,255,.92)">Satu akun untuk mengakses kas, iuran warga, arisan, dan tabungan lintas komunitas (RT/RW, masjid, PKK, atau paguyuban) dari Android, iPhone, dan laptop.</p>` +
        `<nav aria-label="Tautan bantuan login" style="display:flex;flex-wrap:wrap;justify-content:center;gap:8px 14px;font-size:12px;font-weight:700">` +
          `<a href="/" style="color:#fff">Beranda</a>` +
          `<a href="/#demo-akun" style="color:#fff">Lihat Akun Demo</a>` +
          `<a href="/download-aplikasi-rt/" style="color:#fff">Cara Pasang di HP</a>` +
          `<a href="/about/" style="color:#fff">Tentang DANAWARGA</a>` +
        `</nav>` +
      `</div>` +
    `</main></div>`,
  );
  const loginDir = path.join(DIST_DIR, 'login');
  mkdirSync(loginDir, { recursive: true });
  writeFileSync(path.join(loginDir, 'index.html'), loginHtml, 'utf8');

  for (const link of PRATINJAU_LINK) {
    writeFileSync(path.join(DIST_DIR, link.berkas), buatPratinjauLink(templateHtml, link), 'utf8');
  }

  const sitemapXml = buildSitemapXml();
  writeFileSync(path.join(DIST_DIR, 'sitemap.xml'), sitemapXml, 'utf8');
  writeFileSync(path.join(PUBLIC_DIR, 'sitemap.xml'), sitemapXml, 'utf8');

  const llmsTxt = buildLlmsTxt();
  writeFileSync(path.join(DIST_DIR, 'llms.txt'), llmsTxt, 'utf8');
  writeFileSync(path.join(PUBLIC_DIR, 'llms.txt'), llmsTxt, 'utf8');

  console.log(`[SEO Prerender] Berhasil membuat ${count} halaman statis, sitemap.xml, dan llms.txt.`);
}

await main();
