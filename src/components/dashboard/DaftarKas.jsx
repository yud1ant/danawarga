import { useState } from 'react';
import { fmt, fmtNum } from '../../utils';
import { AngkaKas } from '../StatusKas';
import KembaliTutup from '../KembaliTutup';
import '../HalamanDaftar.css';
import './Dashboard.css';

const ISTILAH = [
  ['Saldo Buku', 'Saldo tercatat aplikasi.'],
  ['Piutang', 'Dana yang sedang menjadi piutang.'],
  ['Cadangan', 'Dana yang ditahan.'],
  ['Kas Efektif', 'Kas setelah dikurangi piutang.'],
  ['Batas Pinjaman', 'Dana yang masih bisa dipinjamkan.'],
];
const tanpaDana = nama => String(nama || '').replace(/^Dana\s+/i, '');
const Rinci = ({ nama, nilai, tebal, children }) => <div className={tebal ? 'tebal' : undefined}><dt>{nama}</dt><dd>{nilai}</dd>{children && <small>{children}</small>}</div>;

// Saldo tiap kas, dipakai Dashboard pengurus dan warga. Hanya menampilkan: semua angka dari getFin().
// `talangan` hanya dikirim untuk pengurus (talangan SP antarkas, SQL 15).
export default function DaftarKas({ fin, funds, talangan = null, siap = true, bukaAwal = false }) {
  const [buka, setBuka] = useState(bukaAwal);
  const [info, setInfo] = useState(false);
  const minus = funds.filter(f => f.saldo < 0);
  const penalang = funds.filter(f => f.saldo > 0 && f.id !== 'SP' && !f.is_arisan).sort((a, b) => b.saldo - a.saldo)[0];
  return (
    <section className="hd-kartu" aria-label="Daftar kas">
      <button type="button" className="dash-buka" aria-expanded={buka} onClick={() => setBuka(b => !b)}>
        <span className="hd-isi"><b>Daftar kas</b><small>{siap ? `${funds.length} kas, tekan untuk ${buka ? 'menutup' : 'melihat saldonya'}` : <AngkaKas />}</small></span>
        <span className="hd-panah" aria-hidden="true">›</span>
      </button>
      {buka && siap && (funds.length === 0 ? <div className="hd-kosong">Belum ada kas terdaftar</div> : (
        <>
          <ul className="hd-daftar">{[...funds].sort((a, b) => b.saldo - a.saldo).map(f => {
            const piutang = fin.piutangByFund?.[f.id] || 0;
            const cadangan = fin.cadanganByFund?.[f.id] || 0;
            const bisaDipinjam = f.bisa_dipinjam !== false && !f.id.startsWith('FUND-');
            const ditalangkan = talangan?.byFund[f.id]?.sisa || 0;
            const utang = talangan && f.id === 'SP' ? talangan.total : 0;
            const adaRinci = piutang > 0 || (bisaDipinjam && cadangan > 0) || ditalangkan > 0 || utang > 0;
            const saldo = piutang > 0 ? Math.max(0, (f.saldo || 0) - piutang) : f.saldo;
            return (
              <li key={f.id}>
                <div className="hd-baris">
                  <span className="hd-isi"><b>{tanpaDana(f.nama).replace(/^Arisan:\s+/i, 'Arisan ')}</b>{f.saldo < 0 && <small>Hutang talangan</small>}</span>
                  <span className={`hd-uang ${saldo >= 0 ? 'sisa' : 'keluar'}`}>{fmtNum(saldo)}</span>
                </div>
                {adaRinci && (
                  <dl className="dash-rinci">
                    <Rinci nama="Saldo Buku" nilai={fmt(f.saldo || 0)} />
                    <Rinci nama="Piutang" nilai={`- ${fmt(piutang)}`} />
                    {bisaDipinjam && cadangan > 0 && <Rinci nama="Cadangan" nilai={`- ${fmt(cadangan)}`} />}
                    {f.id === 'SP' && fin.reservasiJP > 0 && <Rinci nama="Reservasi simpanan JP" nilai={`- ${fmt(fin.reservasiJP)}`} />}
                    <Rinci tebal nama="Kas Efektif" nilai={fmt(saldo)} />
                    {bisaDipinjam && <Rinci tebal nama="Batas Pinjaman" nilai={fmt(fin.loanCapacityByFund?.[f.id] || 0)} />}
                    {ditalangkan > 0 && <Rinci nama="Ditalangkan ke SP" nilai={fmt(ditalangkan)}>Kembali otomatis dari angsuran. Saldo milik kas ini: {fmt((f.saldo || 0) + ditalangkan)}</Rinci>}
                    {utang > 0 && <Rinci nama="Utang talangan" nilai={fmt(utang)}>{Object.values(talangan.byFund).map(t => `${funds.find(x => x.id === t.fund_id)?.nama || t.fund_id} ${fmt(t.sisa)}`).join(', ')}</Rinci>}
                  </dl>
                )}
                {f.id === penalang?.id && minus.length > 0 && (
                  <dl className="dash-rinci">{minus.map(d => <Rinci key={d.id} nama={`Dipakai untuk ${tanpaDana(d.nama)}`} nilai={fmt(Math.abs(d.saldo))} />)}</dl>
                )}
              </li>
            );
          })}</ul>
          <button type="button" className="dash-teks biru" onClick={() => setInfo(true)}>Arti istilah di daftar ini</button>
        </>
      ))}
      {info && (
        <div className="dash-tirai">
          <KembaliTutup onTutup={() => setInfo(false)} />
          <div className="dash-info" role="dialog" aria-modal="true" aria-label="Arti istilah">
            <h3>Arti istilah</h3>
            <dl>{ISTILAH.map(([nama, arti]) => <div key={nama}><dt>{nama}</dt><dd>{arti}</dd></div>)}<div><dt>Sumber Dana Pinjaman</dt></div></dl>
            <p>Aplikasi otomatis memakai dana yang punya <strong>Batas Pinjaman</strong>. Prioritasnya <strong>Simpan Pinjam</strong>; jika kurang, sisanya dari dana lain yang diizinkan. Cadangan, arisan, dan dana non-pinjaman tidak dipakai. Rincian pencairan dicatat per sumber dana.</p>
            <button type="button" className="hd-buat" onClick={() => setInfo(false)}>Mengerti</button>
          </div>
        </div>
      )}
    </section>
  );
}
