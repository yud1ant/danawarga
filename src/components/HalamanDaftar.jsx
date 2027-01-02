import './HalamanDaftar.css';

// Bagian bersama untuk halaman berisi daftar (Surat, Data Warga): kepala, tombol utama, tab berangka, dan pintu ke halaman lain.
const GAMBAR = {
  atur: <><path d="M4 7h9M17 7h3M4 17h3M11 17h9" /><circle cx="15" cy="7" r="2" /><circle cx="9" cy="17" r="2" /></>,
  buku: <><path d="M5 4h12a2 2 0 0 1 2 2v14H7a2 2 0 0 1-2-2z" /><path d="M5 18a2 2 0 0 1 2-2h12M9 8h6" /></>,
  statistik: <path d="M5 20V11M12 20V4M19 20v-6" />,
  unduh: <path d="M12 4v11M7.5 11l4.5 4.5 4.5-4.5M5 20h14" />,
  lonceng: <path d="M6 10a6 6 0 0 1 12 0v4l2 3H4l2-3zM10 20h4" />,
  wa: <path d="M4 20l1.3-4A8 8 0 1 1 8.5 19z" />,
};
export const Ikon = ({ nama, ukuran = 22 }) => <svg viewBox="0 0 24 24" width={ukuran} height={ukuran} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{GAMBAR[nama]}</svg>;

export function KepalaDaftar({ judul, ket, atur, onAtur }) {
  return (
    <header className="hd-kepala">
      <div><h1>{judul}</h1>{ket && <p>{ket}</p>}</div>
      <button type="button" className="hd-atur" onClick={onAtur}><Ikon nama="atur" ukuran={18} />{atur}</button>
    </header>
  );
}

// pilihan: [{ id, label, n, baru }]. n kosong = tanpa angka; baru = angkanya merah walau tabnya tidak dipilih.
export function TabDaftar({ pilihan, nilai, onPilih, label }) {
  return (
    <div className="hd-tab" role="group" aria-label={label}>
      {pilihan.map(p => <button key={p.id} type="button" aria-pressed={p.id === nilai} onClick={() => onPilih(p.id)}>{p.label}{p.n != null && <span className={p.baru ? 'baru' : undefined}>{p.n}</span>}</button>)}
    </div>
  );
}

export const Panah = () => <span className="hd-panah" aria-hidden="true">›</span>;

// Saringan berupa daftar pilihan HP. pilihan: [{ id, label }].
export function PilihSaring({ label, nilai, pilihan, onPilih }) {
  return (
    <label className="hd-pilih">{label}
      <select value={nilai} onChange={e => onPilih(e.target.value)}>{pilihan.map(p => <option key={p.id} value={p.id}>{p.label}</option>)}</select>
    </label>
  );
}

// Tidak tampil bila isinya cukup satu halaman.
export function GantiHalaman({ halaman, total, onGanti }) {
  if (total <= 1) return null;
  return (
    <div className="hd-halaman">
      <button type="button" className="hd-garis" disabled={halaman <= 1} onClick={() => onGanti(halaman - 1)}>Sebelumnya</button>
      <span>{halaman} / {total}</span>
      <button type="button" className="hd-garis" disabled={halaman >= total} onClick={() => onGanti(halaman + 1)}>Berikutnya</button>
    </div>
  );
}
