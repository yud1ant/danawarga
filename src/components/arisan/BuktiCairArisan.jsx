import { useEffect, useState } from 'react';
import { fmt, fmtDate } from '../../utils';
import { TombolKirimBukti } from '../BagikanBukti';
import { buatLinkBukti, teksCair } from '../../lib/linkBukti';
import HalamanForm, { Angka } from '../HalamanForm';

// Tampil setelah dana arisan dicairkan, sama seperti hasil setoran. Hanya menampilkan, tidak menulis apa pun.
export default function BuktiCairArisan({ cair, nomor, onClose }) {
  const { tenantId, txnId } = cair;
  const [url, setUrl] = useState(null); // null = sedang disiapkan
  useEffect(() => {
    let hidup = true;
    // Transaksinya bisa belum sampai di server, jadi dicoba beberapa kali.
    buatLinkBukti({ tenantId, sumber: 'ARISAN', ref: txnId, coba: 4 }).then(h => { if (hidup) setUrl(h.url); });
    return () => { hidup = false; };
  }, [tenantId, txnId]);
  const baris = [
    ['Arisan', cair.arisan], ['Tanggal', fmtDate(cair.tanggal)],
    ['Lewat', `${cair.metode === 'transfer' ? 'Transfer' : 'Tunai'}${cair.adaFoto ? ', ada foto bukti' : ''}`],
    ...(cair.sisa > 0 ? [['Sisa jatah', fmt(cair.sisa)]] : []),
    ...(cair.pencatat ? [['Dicatat oleh', cair.pencatat]] : []),
  ];
  return (
    <HalamanForm judul="Bukti pencairan" ket="Dana arisan sudah dicairkan" kaki={<button type="button" className="hd-buat" onClick={onClose}>Selesai</button>}>
      <section className="hf-kartu hf-selesai" data-selesai>
        <svg viewBox="0 0 24 24" width="44" height="44" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
        <p>Diserahkan ke {cair.nama}</p><b>{fmt(cair.jumlah)}</b>
      </section>
      <section className="hf-kartu"><Angka baris={baris} /></section>
      {url === null ? <p className="hf-teks" role="status">Menyiapkan link bukti...</p> : <TombolKirimBukti garis teks={teksCair({ ...cair, url })} nomor={nomor} />}
    </HalamanForm>
  );
}
