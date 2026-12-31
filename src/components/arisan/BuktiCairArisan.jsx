import { fmt, fmtDate } from '../../utils';
import { TombolKirimBukti } from '../BagikanBukti';
import { teksCair } from '../../lib/linkBukti';
import '../AdminMultiPaymentPage.css';

// Tampil setelah dana arisan dicairkan, sama seperti hasil setoran. Hanya menampilkan, tidak menulis apa pun.
export default function BuktiCairArisan({ cair, nomor, onClose }) {
  const baris = [
    ['Penerima', cair.nama], ['Arisan', cair.arisan], ['Tanggal', fmtDate(cair.tanggal)],
    ['Metode', `${cair.metode === 'transfer' ? 'Transfer' : 'Tunai'}${cair.adaFoto ? ' · ada bukti' : ''}`],
    ...(cair.sisa > 0 ? [['Sisa jatah', fmt(cair.sisa)]] : []),
    ...(cair.pencatat ? [['Dicatat oleh', cair.pencatat]] : []),
  ];
  return (
    <div className="amp-done" style={{ padding: '8px 0 0' }}>
      <div className="amp-done-check" aria-hidden="true">✓</div>
      <div className="amp-done-label">Dana arisan dicairkan</div>
      <div className="amp-done-total">{fmt(cair.jumlah)}</div>
      <div className="amp-receipt">
        <div className="amp-receipt-head">Bukti pencairan</div>
        <dl className="amp-receipt-meta">
          {baris.map(([label, isi]) => <div key={label}><dt>{label}</dt><dd>{isi}</dd></div>)}
        </dl>
      </div>
      <div className="amp-kirim"><TombolKirimBukti teks={teksCair(cair)} nomor={nomor} /></div>
      <button type="button" className="btn-primary btn-block" style={{ marginTop: 10 }} onClick={onClose}>Selesai</button>
    </div>
  );
}
