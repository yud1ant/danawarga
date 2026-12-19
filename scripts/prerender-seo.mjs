import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import {
  APP_SCREENSHOTS,
  BRAND_NAME,
  CONTACT_EMAIL,
  DEFAULT_DATE_MODIFIED,
  OG_IMAGE_HEIGHT,
  OG_IMAGE_URL,
  OG_IMAGE_WIDTH,
  SEO_PAGES,
  SITE_URL,
  buildArticleGraph,
  buildHomeGraph,
  getSeoPage,
} from '../src/seo/seoCatalog.js';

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

function renderSemanticBody(page) {
  const isHome = page.path === '/';
  const heading = page.h1 || page.title;
  const parts = [];

  parts.push(
    `<main data-prerender="true" style="max-width:860px;margin:0 auto;padding:32px 20px;font-family:Inter,system-ui,-apple-system,sans-serif;color:#0f172a;line-height:1.7">`,
  );
  parts.push(`<header>`);
  parts.push(
    `<nav aria-label="Navigasi utama" style="display:flex;gap:14px;flex-wrap:wrap;margin-bottom:24px;font-size:14px">` +
      `<a href="/" style="font-weight:800;color:#dc2626;text-decoration:none">${escapeHtml(BRAND_NAME)}</a>` +
      `<a href="/aplikasi-iuran-kas-rt-rw" style="color:#334155">Iuran RT Gratis</a>` +
      `<a href="/aplikasi-iuran-bulanan-warga" style="color:#334155">Iuran Bulanan</a>` +
      `<a href="/download-aplikasi-rt" style="color:#334155">Download Aplikasi RT</a>` +
      `<a href="/login" style="color:#334155">Masuk</a>` +
      `</nav>`,
  );
  if (page.eyebrow) {
    parts.push(`<p style="font-size:12px;font-weight:800;text-transform:uppercase;color:#dc2626;margin:0 0 8px">${escapeHtml(page.eyebrow)}</p>`);
  }
  parts.push(`<h1 style="font-size:32px;line-height:1.2;margin:0 0 12px">${escapeHtml(heading)}</h1>`);
  parts.push(`<p style="font-size:17px;color:#334155;margin:0 0 20px">${escapeHtml(page.description)}</p>`);
  parts.push(`</header>`);

  if (page.tldr) {
    parts.push(
      `<aside aria-label="Jawaban singkat" style="border-left:4px solid #dc2626;background:#fef2f2;padding:14px 16px;border-radius:8px;margin:0 0 24px">` +
        `<strong>Jawaban Singkat:</strong> ${escapeHtml(page.tldr)}` +
        `</aside>`,
    );
  }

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

  if (page.comparisonTable?.headers?.length && page.comparisonTable?.rows?.length) {
    parts.push(`<section>`);
    parts.push(`<table border="1" cellpadding="8" cellspacing="0" style="border-collapse:collapse;width:100%;margin:20px 0;border-color:#e2e8f0">`);
    if (page.comparisonTable.caption) {
      parts.push(`<caption style="text-align:left;font-weight:800;margin-bottom:8px">${escapeHtml(page.comparisonTable.caption)}</caption>`);
    }
    parts.push(`<thead><tr>${page.comparisonTable.headers.map(h => `<th>${escapeHtml(h)}</th>`).join('')}</tr></thead>`);
    parts.push(
      `<tbody>${page.comparisonTable.rows
        .map(row => `<tr>${row.map((cell, i) => (i === 0 ? `<th>${escapeHtml(cell)}</th>` : `<td>${escapeHtml(cell)}</td>`)).join('')}</tr>`)
        .join('')}</tbody>`,
    );
    parts.push(`</table></section>`);
  }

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
  }

  if (Array.isArray(page.faqs) && page.faqs.length) {
    parts.push(`<section><h2>Pertanyaan yang Sering Diajukan</h2>`);
    for (const [q, a] of page.faqs) {
      parts.push(`<h3>${escapeHtml(q)}</h3><p>${escapeHtml(a)}</p>`);
    }
    parts.push(`</section>`);
  }

  const related = (page.related || [])
    .map(relPath => getSeoPage(relPath))
    .filter(Boolean);
  if (related.length) {
    parts.push(`<section><h2>${isHome ? 'Panduan & Artikel DANAWARGA' : 'Artikel Terkait'}</h2><ul>`);
    for (const rel of related) {
      parts.push(`<li><a href="${escapeHtml(rel.path)}">${escapeHtml(rel.shortTitle || rel.title)}</a></li>`);
    }
    parts.push(`</ul></section>`);
  }

  parts.push(
    `<footer style="margin-top:32px;padding-top:16px;border-top:1px solid #e2e8f0;font-size:13px;color:#64748b">` +
      `<p>${escapeHtml(BRAND_NAME)} — Aplikasi iuran RT gratis berbasis web (PWA). Kontak: <a href="mailto:${escapeHtml(CONTACT_EMAIL)}">${escapeHtml(CONTACT_EMAIL)}</a>.</p>` +
      `</footer>`,
  );
  parts.push(`</main>`);
  return parts.join('');
}

function replaceOrInsertTag(html, regex, replacement) {
  if (regex.test(html)) {
    return html.replace(regex, replacement);
  }
  return html.replace('</head>', `    ${replacement}\n  </head>`);
}

function injectPageSeo(templateHtml, page) {
  const canonicalUrl = `${SITE_URL}${page.path === '/' ? '/' : page.path}`;
  const ogType = page.type || 'article';
  const jsonLd = JSON.stringify(page.path === '/' ? buildHomeGraph() : buildArticleGraph(page));
  const semanticHtml = renderSemanticBody(page);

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
    `<meta property="og:title" content="${escapeHtml(page.title)}" />`,
  );
  html = replaceOrInsertTag(
    html,
    /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:description" content="${escapeHtml(page.description)}" />`,
  );
  html = replaceOrInsertTag(
    html,
    /<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:url" content="${escapeHtml(canonicalUrl)}" />`,
  );
  html = replaceOrInsertTag(
    html,
    /<meta\s+property="og:image"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:image" content="${escapeHtml(OG_IMAGE_URL)}" />`,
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
    `<meta name="twitter:title" content="${escapeHtml(page.title)}" />`,
  );
  html = replaceOrInsertTag(
    html,
    /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="twitter:description" content="${escapeHtml(page.description)}" />`,
  );
  html = replaceOrInsertTag(
    html,
    /<meta\s+name="twitter:image"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="twitter:image" content="${escapeHtml(OG_IMAGE_URL)}" />`,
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
    `<div id="root">${semanticHtml}</div>`,
  );

  return html;
}

function buildSitemapXml() {
  const urls = SEO_PAGES.map((page) => {
    const loc = `${SITE_URL}${page.path === '/' ? '/' : page.path}`;
    const lines = [
      '  <url>',
      `    <loc>${escapeXml(loc)}</loc>`,
      `    <lastmod>${escapeXml(page.dateModified || DEFAULT_DATE_MODIFIED)}</lastmod>`,
      `    <changefreq>${escapeXml(page.changefreq || 'monthly')}</changefreq>`,
      `    <priority>${escapeXml(page.priority || '0.7')}</priority>`,
    ];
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
    `> Aplikasi iuran RT gratis dan platform pencatatan keuangan komunitas digital untuk RT/RW, arisan, masjid, koperasi kecil, dan paguyuban di Indonesia. Berbasis web (PWA), bisa dipasang langsung di Android & iPhone tanpa Play Store dan tanpa APK tidak resmi.`,
    '',
    '## Fakta Utama',
    '- **Harga**: Gratis untuk fitur inti (tanpa biaya langganan wajib).',
    '- **Status**: Alat bantu pencatatan keuangan komunitas independen. **Bukan aplikasi pinjol** (tidak menyalurkan pinjaman publik, tidak menyimpan dana pengguna, tidak melakukan penagihan).',
    '- **Perangkat & Download**: Progressive Web App (PWA) resmi di https://danawarga.id — pasang lewat Chrome (Android) atau Safari (iPhone/iPad), serta bisa dibuka dari laptop/PC.',
    '- **Multi-Komunitas**: Satu akun dapat mengikuti atau mengelola banyak komunitas RT/RW/paguyuban dengan data dan peran yang terpisah.',
    '- **Fitur Utama**: Iuran warga & iuran bulanan multi-jenis, bulan mulai ditagih per warga, Multi Payment (tunai/transfer/QRIS + bukti foto), koordinator wilayah (Dawis), tunggakan otomatis, kas multi-dompet & pindah dana, arisan multi-slot, simpan pinjam internal (Buku Tabungan & Kartu Pinjaman), laporan PDF bertanda tangan QR, data warga, inventaris, galeri, polling, dan pengumuman.',
    `- **Kontak Pengembang**: ${CONTACT_EMAIL}`,
    '',
    '## Halaman & Panduan Utama',
  ];

  for (const page of SEO_PAGES) {
    const url = `${SITE_URL}${page.path === '/' ? '/' : page.path}`;
    lines.push(`- [${page.shortTitle || page.title}](${url}): ${page.description}`);
  }
  lines.push('');
  return lines.join('\n');
}

function main() {
  const templatePath = path.join(DIST_DIR, 'index.html');
  if (!existsSync(templatePath)) {
    throw new Error(`Template tidak ditemukan: ${templatePath}. Jalankan vite build dulu.`);
  }
  const templateHtml = readFileSync(templatePath, 'utf8');

  let count = 0;
  for (const page of SEO_PAGES) {
    const rendered = injectPageSeo(templateHtml, page);
    if (page.path === '/') {
      writeFileSync(path.join(DIST_DIR, 'index.html'), rendered, 'utf8');
    } else {
      const slugDir = path.join(DIST_DIR, page.path.replace(/^\/+/, ''));
      mkdirSync(slugDir, { recursive: true });
      writeFileSync(path.join(slugDir, 'index.html'), rendered, 'utf8');
    }
    count += 1;
  }

  const sitemapXml = buildSitemapXml();
  writeFileSync(path.join(DIST_DIR, 'sitemap.xml'), sitemapXml, 'utf8');
  writeFileSync(path.join(PUBLIC_DIR, 'sitemap.xml'), sitemapXml, 'utf8');

  const llmsTxt = buildLlmsTxt();
  writeFileSync(path.join(DIST_DIR, 'llms.txt'), llmsTxt, 'utf8');
  writeFileSync(path.join(PUBLIC_DIR, 'llms.txt'), llmsTxt, 'utf8');

  console.log(`[SEO Prerender] Berhasil membuat ${count} halaman statis, sitemap.xml, dan llms.txt.`);
}

main();
