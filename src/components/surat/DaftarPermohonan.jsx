import { fmtDate } from '../../utils';
import { nomorTampil, statusSurat } from '../../lib/surat/permohonan';
import './DaftarPermohonan.css';

const KELOMPOK = [
  { id: 'menunggu', label: 'Menunggu', status: ['menunggu'], kosong: 'Tidak ada yang menunggu', ket: 'Permohonan warga akan tampil di sini.' },
  { id: 'proses', label: 'Diproses', status: ['disetujui'], kosong: 'Tidak ada yang diproses', ket: 'Surat yang sudah disetujui akan tampil di sini.' },
  { id: 'selesai', label: 'Selesai', status: ['siap', 'ditolak', 'batal'], kosong: 'Belum ada yang selesai', ket: 'Surat yang siap, ditolak, atau dibatalkan akan tampil di sini.' },
];
const tanggalRingkas = t => fmtDate(t).replace(` ${new Date().getFullYear()}`, '');
const Ikon = ({ ukuran, children }) => <svg viewBox="0 0 24 24" width={ukuran} height={ukuran} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>;

export function KepalaSurat({ onAtur }) {
  return (
    <header className="sp-kepala">
      <h1>Surat</h1>
      <button type="button" className="sp-atur" onClick={onAtur}><Ikon ukuran="18"><path d="M4 7h9M17 7h3M4 17h3M11 17h9" /><circle cx="15" cy="7" r="2" /><circle cx="9" cy="17" r="2" /></Ikon>Pengaturan</button>
    </header>
  );
}

// Halaman utama Surat untuk admin dan sekretaris: satu tindakan utama, daftar dengan saringannya, lalu buku surat.
export default function DaftarPermohonan({ permohonan, tab, setTab, onBuka, onBuat, onBuku }) {
  const aktif = KELOMPOK.find(k => k.id === tab) || KELOMPOK[0];
  const isi = permohonan.filter(p => aktif.status.includes(p.status));
  return (
    <>
      <button type="button" className="sp-buat" onClick={onBuat}>+ Buat surat</button>
      <section className="sp-kartu" aria-label="Permohonan surat">
        <div className="sp-tab" role="group" aria-label="Status permohonan">
          {KELOMPOK.map(k => {
            const n = k.id === 'selesai' ? 0 : permohonan.filter(p => k.status.includes(p.status)).length;
            return <button key={k.id} type="button" aria-pressed={aktif === k} onClick={() => setTab(k.id)}>{k.label}{n > 0 && <span className={k.id === 'menunggu' ? 'baru' : undefined}>{n}</span>}</button>;
          })}
        </div>
        {isi.length ? (
          <ul className="sp-daftar">{isi.map(p => {
            const status = statusSurat(p, true);
            return (
              <li key={p.id}>
                <button type="button" onClick={() => onBuka(p.id)}>
                  <span className="sp-isi">
                    <b>{p.nama || 'Tanpa nama'}</b>
                    <small>{p.jenis}{p.nomor ? `, nomor ${nomorTampil(p)}` : ''}</small>
                    {p.keperluan && <small>{p.keperluan}</small>}
                    {/* Status hanya ditulis bila nama tabnya belum menjelaskan. */}
                    {(aktif.id === 'selesai' || p.perbaikan) && <span className={`dw-tag ${status.kelas}`}>{status.label}</span>}
                  </span>
                  <time>{tanggalRingkas(p.dibuat_at)}</time>
                  <span className="sp-panah" aria-hidden="true">›</span>
                </button>
              </li>
            );
          })}</ul>
        ) : <div className="sp-kosong"><b>{aktif.kosong}</b>{aktif.ket}</div>}
      </section>
      <button type="button" className="sp-buku" onClick={onBuku}>
        <span className="sp-ikon"><Ikon ukuran="22"><path d="M5 4h12a2 2 0 0 1 2 2v14H7a2 2 0 0 1-2-2z" /><path d="M5 18a2 2 0 0 1 2-2h12M9 8h6" /></Ikon></span>
        <span className="sp-isi"><b>Buku surat</b><small>Semua surat yang sudah bernomor</small></span>
        <span className="sp-panah" aria-hidden="true">›</span>
      </button>
    </>
  );
}
