import { useMemo } from 'react';
import { useShallow } from 'zustand/react/shallow';
import useAppStore from '../store/appStore';
import { hitungDampakNominal } from '../lib/dampakNominalIuran';
import { fmt } from '../utils';

// Muncul di bawah kolom nominal selama angkanya berbeda dari yang tersimpan.
export default function PeringatanNominalIuran({ jenis, sebutan = 'warga' }) {
  const data = useAppStore(useShallow(s => ({
    settings: s.settings, wargaList: s.wargaList, txns: s.txns, arisans: s.arisans, familyGroups: s.familyGroups,
  })));
  const d = useMemo(
    () => hitungDampakNominal({ ...data, jenis: { id: jenis.id }, nominalBaru: jenis.nominal_default }),
    [data, jenis.id, jenis.nominal_default]
  );
  if (!d) return null;
  const orang = String(sebutan || 'warga').toLowerCase();

  return (
    <div role="status" style={{ background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 12, padding: '12px 14px', fontSize: 12.5, lineHeight: 1.6, color: '#78350f' }}>
      <div style={{ fontWeight: 800, marginBottom: 4 }}>Nominal diubah dari {fmt(d.lama)} ke {fmt(d.baru)}</div>
      <ul style={{ margin: 0, paddingLeft: 18, listStyle: 'disc' }}>
        <li>Bulan yang sudah dibayar tetap lunas. Saldo tidak berubah.</li>
        {d.bulanTunggakan > 0 && (d.baru > 0 ? (
          <li>
            <b>{d.bulanTunggakan} tagihan yang belum dibayar</b> sampai bulan ini ({d.wargaTunggakan} {orang}) ikut
            memakai nominal baru: dari {fmt(d.totalLama)} menjadi {fmt(d.totalBaru)}.
            {d.lama > 0 && ' Kalau ada yang sudah membayar dengan nominal lama, catat dulu sebelum menekan Simpan.'}
          </li>
        ) : (
          <li><b>{d.bulanTunggakan} tagihan yang belum dibayar</b> ({d.wargaTunggakan} {orang}) tidak ditagih lagi.</li>
        ))}
        {d.nominalSendiri > 0 && (
          <li>
            <b>{d.nominalSendiri} {orang} punya nominal sendiri</b>, jadi tagihannya tidak ikut berubah
            {d.sendiriSamaLama > 0 && `, termasuk ${d.sendiriSamaLama} yang nominalnya masih ${fmt(d.lama)}`}.
            Ubah atau kosongkan nominalnya di data masing-masing {orang}.
          </li>
        )}
      </ul>
    </div>
  );
}
