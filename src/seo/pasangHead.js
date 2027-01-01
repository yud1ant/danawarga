import { useEffect } from 'react';
import { OG_IMAGE_HEIGHT, OG_IMAGE_URL, OG_IMAGE_WIDTH, pageUrl } from './dasarSeo';

function setHeadTag(selector, tagName, attrs) {
  const existing = document.head.querySelector(selector);
  const el = existing || document.createElement(tagName);
  const prevAttrs = Object.fromEntries(
    Object.keys(attrs).map(key => [key, el.getAttribute(key)]),
  );
  Object.entries(attrs).forEach(([key, value]) => {
    if (value !== undefined && value !== null) {
      el.setAttribute(key, String(value));
    }
  });
  if (!existing) document.head.appendChild(el);
  return () => {
    if (!existing) {
      el.remove();
      return;
    }
    Object.entries(prevAttrs).forEach(([key, prevValue]) => {
      if (prevValue === null) el.removeAttribute(key);
      else el.setAttribute(key, prevValue);
    });
  };
}

/**
 * Isi bersama useSeoHead (dengan katalog artikel) dan useHeadRingan (tanpa katalog).
 * ambilHalaman dan buatSchema harus fungsi tetap di tingkat modul.
 * Mengatur <title>, meta description, Open Graph, Twitter Card, <link rel="canonical">,
 * dan JSON-LD terstruktur untuk setiap halaman publik, lalu memulihkannya saat unmount.
 */
export function usePasangHead(path, overrides, ambilHalaman, buatSchema) {
  const entryKey = path || '/';
  const overrideTitle = overrides.title;
  const overrideDescription = overrides.description;
  const overrideType = overrides.type;
  const overrideRobots =
    overrides.robots || 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1';
  const skipSchema = Boolean(overrides.skipSchema);

  useEffect(() => {
    const base = ambilHalaman?.(entryKey) || { path: entryKey, type: 'article' };
    const title = overrideTitle || base.title || document.title;
    const description = overrideDescription || base.description || '';
    const shareTitle = overrideTitle || base.shareTitle || title;
    const shareDescription = overrideDescription || base.shareDescription || description;
    const type = overrideType || base.type || 'article';
    const canonicalUrl = pageUrl(entryKey);
    const entry = { ...base, title, description, type };

    const previousTitle = document.title;
    document.title = title;

    const restores = [
      setHeadTag('meta[name="description"]', 'meta', { name: 'description', content: description }),
      setHeadTag('meta[name="robots"]', 'meta', { name: 'robots', content: overrideRobots }),
      setHeadTag('link[rel="canonical"]', 'link', { rel: 'canonical', href: canonicalUrl }),
      setHeadTag('meta[property="og:type"]', 'meta', { property: 'og:type', content: type }),
      setHeadTag('meta[property="og:title"]', 'meta', { property: 'og:title', content: shareTitle }),
      setHeadTag('meta[property="og:description"]', 'meta', { property: 'og:description', content: shareDescription }),
      setHeadTag('meta[property="og:url"]', 'meta', { property: 'og:url', content: canonicalUrl }),
      setHeadTag('meta[property="og:image"]', 'meta', { property: 'og:image', content: base.shareImage || OG_IMAGE_URL }),
      setHeadTag('meta[property="og:image:width"]', 'meta', { property: 'og:image:width', content: OG_IMAGE_WIDTH }),
      setHeadTag('meta[property="og:image:height"]', 'meta', { property: 'og:image:height', content: OG_IMAGE_HEIGHT }),
      setHeadTag('meta[name="twitter:card"]', 'meta', { name: 'twitter:card', content: 'summary_large_image' }),
      setHeadTag('meta[name="twitter:title"]', 'meta', { name: 'twitter:title', content: shareTitle }),
      setHeadTag('meta[name="twitter:description"]', 'meta', { name: 'twitter:description', content: shareDescription }),
      setHeadTag('meta[name="twitter:image"]', 'meta', { name: 'twitter:image', content: base.shareImage || OG_IMAGE_URL }),
    ];

    // Hapus script JSON-LD dinamis lama agar tidak duplikat.
    document.head.querySelectorAll('script[data-dw-seo="true"]').forEach(el => el.remove());
    let schemaScript = null;
    if (!skipSchema && buatSchema) {
      schemaScript = document.createElement('script');
      schemaScript.type = 'application/ld+json';
      schemaScript.setAttribute('data-dw-seo', 'true');
      schemaScript.textContent = JSON.stringify(buatSchema(entryKey, entry));
      document.head.appendChild(schemaScript);
    }

    return () => {
      document.title = previousTitle;
      restores.forEach(restore => restore());
      schemaScript?.remove();
    };
  }, [entryKey, overrideTitle, overrideDescription, overrideType, overrideRobots, skipSchema, ambilHalaman, buatSchema]);
}

// Untuk halaman yang membawa judul dan deskripsinya sendiri dan tanpa skema: katalog artikel tidak ikut diunduh.
export function useHeadRingan(path, overrides = {}) {
  usePasangHead(path, overrides);
}
