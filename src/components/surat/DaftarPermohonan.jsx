import { fmtDate } from '../../utils';
import { nomorTampil, statusSurat } from '../../lib/surat/permohonan';
import { Ikon, Panah, TabDaftar } from '../HalamanDaftar';

const KELOMPOK = [
  { id: 'menunggu', label: 'Menunggu', status: ['menunggu'], kosong: 'Tidak ada yang menunggu', ket: 'Permohonan warga akan tampil di sini.' },
  { id: 'proses', label: 'Diproses', status: ['disetujui'], kosong: 'Tidak ada yang diproses', ket: 'Surat yang sudah disetujui akan tampil di sini.' },
  { id: 'selesai', label: 'Selesai', status: ['siap', 'ditolak', 'batal'], kosong: 'Belum ada yang selesai', ket: 'Surat yang siap, ditolak, atau dibatalkan akan tampil di sini.' },
];
const tanggalRingkas = t => fmtDate(t).replace(` ${new Date().getFullYear()}`, '');

// Halaman utama Surat untuk admin dan sekretaris: satu tindakan utama, daftar dengan saringannya, lalu buku surat.
export default function DaftarPermohonan({ permohonan, tab, setTab, onBuka, onBuat, onBuku }) {
  const aktif = KELOMPOK.find(k => k.id === tab) || KELOMPOK[0];
  const isi = permohonan.filter(p => aktif.status.includes(p.status));
  return (
    <>
      <button type="button" className="hd-buat" onClick={onBuat}>+ Buat surat</button>
      <section className="hd-kartu" aria-label="Permohonan surat">
        <TabDaftar label="Status permohonan" nilai={aktif.id} onPilih={setTab} pilihan={KELOMPOK.map(k => {
          const n = permohonan.filter(p => k.status.includes(p.status)).length;
          return { id: k.id, label: k.label, n: k.id === 'selesai' || !n ? null : n, baru: k.id === 'menunggu' };
        })} />
        {isi.length ? (
          <ul className="hd-daftar">{isi.map(p => {
            const status = statusSurat(p, true);
            return (
              <li key={p.id}>
                <button type="button" className="hd-baris" onClick={() => onBuka(p.id)}>
                  <span className="hd-isi">
                    <b>{p.nama || 'Tanpa nama'}</b>
                    <small>{p.jenis}{p.nomor ? `, nomor ${nomorTampil(p)}` : ''}</small>
                    {p.keperluan && <small>{p.keperluan}</small>}
                    {/* Status hanya ditulis bila nama tabnya belum menjelaskan. */}
                    {(aktif.id === 'selesai' || p.perbaikan) && <span className={`dw-tag ${status.kelas}`}>{status.label}</span>}
                  </span>
                  <time>{tanggalRingkas(p.dibuat_at)}</time>
                  <Panah />
                </button>
              </li>
            );
          })}</ul>
        ) : <div className="hd-kosong"><b>{aktif.kosong}</b>{aktif.ket}</div>}
      </section>
      <button type="button" className="hd-buku" onClick={onBuku}>
        <span className="hd-ikon"><Ikon nama="buku" /></span>
        <span className="hd-isi"><b>Buku surat</b><small>Semua surat yang sudah bernomor</small></span>
        <Panah />
      </button>
    </>
  );
}
