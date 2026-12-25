import { Link } from 'react-router-dom';
import { BRAND_NAME, LOGO_SRC } from '../constants';
import { daftarPanduan } from '../seo/panduan';
import { getSeoPage, pageHref } from '../seo/seoCatalog';
import { useSeoHead } from '../seo/useSeoHead';
import './SeoArticlePage.css';

const KELOMPOK = daftarPanduan();

export default function PanduanPage() {
  const page = getSeoPage('/panduan');
  useSeoHead('/panduan');

  return (
    <main className="seo-article-page">
      <header className="seo-article-hero">
        <nav className="seo-article-nav" aria-label="Navigasi halaman">
          <Link to="/" className="seo-brand">
            <img src={LOGO_SRC} alt="Logo DANAWARGA" />
            <span>{BRAND_NAME} <small>Aplikasi iuran warga</small></span>
          </Link>
          <div className="seo-nav-actions">
            <Link to="/login" className="seo-nav-primary">Masuk</Link>
          </div>
        </nav>
        <section className="seo-hero-content">
          <p className="seo-eyebrow">{page.eyebrow}</p>
          <h1>{page.h1}</h1>
          <p className="seo-lead">{page.description}</p>
        </section>
      </header>

      <div className="seo-article-shell seo-panduan">
        <nav className="seo-article-aside" aria-label="Kelompok panduan">
          {KELOMPOK.map(k => <a key={k.id} href={`#${k.id}`}>{k.judul}</a>)}
        </nav>
        <div className="seo-article-content">
          {KELOMPOK.map(k => (
            <section key={k.id} id={k.id}>
              <h2>{k.judul}</h2>
              <ul>
                {k.isi.map(p => (
                  <li key={p.path}>
                    <Link to={pageHref(p.path)}>{p.shortTitle || p.title}</Link>
                    <span>{p.description}</span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </div>
    </main>
  );
}
