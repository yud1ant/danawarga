import './FormWarga.css';

// Nama tempelan yang mirip dengan orang yang sudah ada: pengurus yang menjawab, tidak ditebak.
export default function NamaMirip({ baris, sibuk, onJawab }) {
  return baris.filter(b => b.kandidat.length).map(b => (
    <section key={b.k} className="hf-kartu" aria-label={b.n}>
      <div className="wf-nama"><b>{b.n}</b><span>Orangnya sama dengan yang sudah ada?</span></div>
      <div className="wf-pilih">
        {[...b.kandidat.map(w => [w.id, `Ya, ini ${w.nama}`]), ['baru', 'Bukan, orang baru']].map(([v, label]) => (
          <button key={v} type="button" aria-pressed={b.jawab === v} disabled={sibuk} onClick={() => onJawab(b.k, v)}>{label}</button>
        ))}
      </div>
    </section>
  ));
}
