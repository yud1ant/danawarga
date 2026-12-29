import { Link } from 'react-router-dom';
import { nomorTutorial, videoUrl } from './artikelTutorial.js';

export function SeoTldr({ text, label = 'Jawaban Singkat' }) {
  if (!text) return null;
  return (
    <aside className="seo-tldr-box" aria-label={label}>
      <strong className="seo-tldr-label">{label}</strong>
      <p>{text}</p>
    </aside>
  );
}

export function SeoUnduhan({ unduhan, id = 'unduhan' }) {
  if (!unduhan?.berkas?.length) return null;
  return (
    <section className="seo-tool-card seo-download-card" aria-labelledby={id}>
      <div className="seo-tool-eyebrow">Unduh Gratis</div>
      <h2 id={id}>{unduhan.judul}</h2>
      <p className="seo-tool-desc">{unduhan.isi}</p>
      <div className="seo-tool-actions">
        {unduhan.berkas.map((berkas, i) => (
          <a
            key={berkas.path}
            href={berkas.path}
            download={berkas.path.split('/').pop()}
            className={`seo-button ${i === 0 ? 'seo-button-primary' : 'seo-button-secondary'}`}
          >
            {berkas.label}
          </a>
        ))}
      </div>
    </section>
  );
}

export function SeoGambar({ gambar = [] }) {
  return gambar.map((g) => (
    <figure className={`seo-gambar${g.hp ? ' seo-gambar-hp' : ''}`} key={g.path}>
      <img src={g.path} alt={g.alt} width={g.lebar} height={g.tinggi} loading="lazy" decoding="async" />
      <figcaption>{g.keterangan}</figcaption>
    </figure>
  ));
}

// Urutan tonton per peran: nomornya melompat ke video di halaman yang sama.
export function SeoJalur({ jalur = [] }) {
  if (!jalur.length) return null;
  return (
    <ul className="seo-jalur">
      {jalur.map((j) => (
        <li key={j.untuk}>
          <strong>{j.untuk}</strong>
          <span>
            {j.nomor.map((no) => (
              <a key={no} href={`#tutorial-${nomorTutorial(no)}`} aria-label={`Tutorial ${nomorTutorial(no)}`}>{nomorTutorial(no)}</a>
            ))}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function SeoVideo({ video = [] }) {
  if (!video.length) return null;
  return (
    <ul className="seo-video-list">
      {video.map((v) => (
        <li key={v.id} id={`tutorial-${nomorTutorial(v.no)}`}>
          <h3><span>{nomorTutorial(v.no)}</span> {v.judul}</h3>
          <p>{v.isi}</p>
          <a href={videoUrl(v.id)} target="_blank" rel="noopener noreferrer" aria-label={`Tonton video: ${v.judul}`}>▶ Tonton video</a>
        </li>
      ))}
    </ul>
  );
}

export function SeoSumber({ sumber = [], catatan }) {
  if (!sumber.length && !catatan) return null;
  return (
    <section className="seo-sumber">
      {sumber.length > 0 && (
        <>
          <h2>Sumber</h2>
          <ul>
            {sumber.map((s) => <li key={s.url}><a href={s.url} target="_blank" rel="noopener noreferrer">{s.judul}</a></li>)}
          </ul>
        </>
      )}
      {catatan && <p>{catatan}</p>}
    </section>
  );
}

export function SeoComparisonTable({ table }) {
  if (!table?.headers?.length || !table?.rows?.length) return null;
  return (
    <div className="seo-table-card">
      {table.caption && <div className="seo-table-caption">{table.caption}</div>}
      <div className="seo-table-wrap">
        <table className={`seo-comparison-table${table.polos ? ' seo-table-polos' : ''}${table.headers.length === 2 ? ' seo-table-dua' : ''}${table.ringkas ? ' seo-table-ringkas' : ''}`}>
          <thead>
            <tr>
              {table.headers.map((header) => (
                <th key={header} scope="col">{header}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.map((row) => (
              <tr key={row[0]}>
                {row.map((cell, idx) => (
                  idx === 0
                    ? <th key={`${row[0]}-${idx}`} scope="row">{cell}</th>
                    : <td key={`${row[0]}-${idx}`}>{cell}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function SeoFaqSection({ faqs = [], heading = 'Pertanyaan yang Sering Diajukan', id = 'faq' }) {
  if (!faqs.length) return null;
  return (
    <section aria-labelledby={id}>
      <h2 id={id}>{heading}</h2>
      <div className="seo-faq-list">
        {faqs.map(([question, answer, link]) => (
          <div className="seo-faq-item" key={question}>
            <h3>{question}</h3>
            <p>{answer}{link && <> <Link to={`${link.path}/`} className="seo-tautan">{link.label}</Link></>}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
