import HalamanForm from '../HalamanForm';
import { Panah } from '../HalamanDaftar';
import { ADMIN_MULTI_PAYMENT_ENABLED, FINANCIAL_BALANCE_ADMIN_ENABLED } from '../../config/featureFlags';
import { isIuranAktif } from '../../lib/fiturKomunitas';
import { isMasjid } from '../../lib/masjid';

const Daftar = ({ isi }) => (
  <ul className="hd-kartu hd-daftar">{isi.map(([judul, ket, buka]) => (
    <li key={judul}><button type="button" className="hd-baris" onClick={buka}><span className="hd-isi"><b>{judul}</b><small>{ket}</small></span><Panah /></button></li>
  ))}</ul>
);

// Pintu semua uang masuk. Isinya mengikuti peran dan fitur komunitas.
export default function PilihUangMasuk({ setModal, isKolektor, isAdmin, isBendahara, settings }) {
  const pengurusKas = isAdmin || isBendahara;
  const iuran = isIuranAktif(settings);
  const arisan = settings?.arisan_aktif !== false;
  const simpin = settings?.sp_aktif === true;
  // Tanpa iuran, simpan pinjam, dan arisan tidak ada setoran warga yang perlu dicatat sekaligus.
  const sekaligus = ADMIN_MULTI_PAYMENT_ENABLED && pengurusKas && (iuran || simpin || settings?.arisan_aktif === true);
  // Koordinator: tampilan sama, tapi hanya iuran dan masuk Kas Dawis.
  const dawis = ADMIN_MULTI_PAYMENT_ENABLED && isKolektor && !pengurusKas && iuran;
  const buka = type => () => setModal({ type, dari: 'masuk_pilih' });
  const jenis = [iuran && 'iuran', arisan && 'arisan', simpin && 'tabungan', simpin && 'angsuran'].filter(Boolean);
  const isiSekaligus = jenis.length ? `${jenis.join(', ')}, atau sumbangan` : 'sumbangan dari warga';

  const spLama = !sekaligus && settings?.sp_aktif !== false && !isKolektor;
  const lain = [
    !sekaligus && !dawis && iuran && ['Iuran warga', 'Catat pembayaran iuran', buka('iuran')],
    spLama && ['Simpanan warga', 'Masuk ke dana Simpan Pinjam', buka('simpanan')],
    spLama && ['Angsuran pinjaman', 'Pilih pinjaman yang dibayar', buka('angsuran_pilih')],
    // Sumbangan dan hibah hanya dicatat admin atau bendahara; koordinator cukup iuran.
    (pengurusKas || !isKolektor) && (isMasjid(settings)
      ? ['Infaq, donatur, dan pemasukan lain', 'Infaq Jumat, kotak amal, donasi, dan lainnya', buka('lainlain')]
      : iuran ? ['Pemasukan lain', 'Hibah, sewa, atau bukan dari warga tertentu', buka('lainlain')]
        : ['Pemasukan kas', 'Infaq, sumbangan, hibah, dan lainnya', buka('lainlain')]),
  ].filter(Boolean);

  return (
    <HalamanForm judul="Catat uang masuk" ket="Pilih yang mau dicatat">
      {sekaligus && (
        <section className="hf-kartu hf-utama">
          <div><b>Pembayaran warga</b><p className="hf-teks">{isiSekaligus[0].toUpperCase() + isiSekaligus.slice(1)}. Bisa beberapa sekaligus.</p></div>
          <button type="button" className="hd-buat" onClick={() => setModal({ type: 'multi_admin' })}>Catat pembayaran warga</button>
        </section>
      )}
      {dawis && (
        <section className="hf-kartu hf-utama">
          <div><b>Iuran warga</b><p className="hf-teks">Satu keluarga bisa sekaligus. Uangnya masuk Kas Dawis, lalu Anda setorkan ke bendahara.</p></div>
          <button type="button" className="hd-buat" onClick={() => setModal({ type: 'multi_dawis' })}>Catat iuran warga</button>
        </section>
      )}
      {lain.length > 0 ? <Daftar isi={lain} /> : !dawis && <div className="hd-kartu hd-kosong">Belum ada yang bisa Anda catat di sini.</div>}
      {pengurusKas && FINANCIAL_BALANCE_ADMIN_ENABLED && <>
        <h3 className="hf-bagian">Mengatur saldo</h3>
        <Daftar isi={[
          ['Saldo awal', 'Saldo pembuka kas, hanya sekali', buka('saldo_awal_admin')],
          ['Penyesuaian saldo', 'Kalau saldo berbeda dengan uang yang ada', buka('penyesuaian_saldo_admin')],
        ]} />
      </>}
    </HalamanForm>
  );
}
