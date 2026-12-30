import { useState } from 'react';
import { fmtDate, todayStr } from '../../utils';
import { HUBUNGAN, kolomAktif, NOMOR_RAHASIA, samarkan, STATUS, umur } from '../../lib/dataWarga';

function Nilai({ kolom: k, value }) {
  const [buka, setBuka] = useState(false);
  if (NOMOR_RAHASIA.includes(k.id)) {
    return <>{buka ? value : samarkan(value)}<button type="button" className="dt-tautan" aria-label={`${buka ? 'Sembunyikan' : 'Tampilkan'} ${k.label}`} onClick={() => setBuka(x => !x)}>{buka ? 'Sembunyikan' : 'Tampilkan'}</button></>;
  }
  if (k.jenis !== 'tanggal') return value;
  const n = k.id === 'lahir' ? umur(value, todayStr()) : null;
  return `${fmtDate(value)}${n === null ? '' : ` (${n} tahun)`}`;
}

// Yang kosong cukup disebut namanya di bawah, supaya ringkasannya pendek.
function Rincian({ kolom, isi }) {
  const kosong = kolom.filter(k => !isi[k.id]).map(k => k.label);
  return (
    <>
      <dl className="dt-lihat">{kolom.filter(k => isi[k.id]).map(k => <div key={k.id}><dt>{k.label}</dt><dd><Nilai kolom={k} value={isi[k.id]} /></dd></div>)}</dl>
      {kosong.length > 0 && <p className="dt-kosong">Belum diisi: {kosong.join(', ')}</p>}
    </>
  );
}

// Data keluarga yang sudah tersimpan, hanya untuk dibaca. Isinya persis dari server, bukan isian awal formulir.
export default function LihatKeluarga({ kolom, isi, baru = 0, onUbah }) {
  const [buka, setBuka] = useState(isi.orang.length === 1 ? isi.orang[0].id : '');
  const kolomKeluarga = kolomAktif(kolom, 'keluarga');
  const kolomOrang = kolomAktif(kolom, 'orang');
  return (
    <div className="tm-form">
      {kolomKeluarga.length > 0 && <div><h3 className="dw-sec">Data keluarga</h3><Rincian kolom={kolomKeluarga} isi={isi.k} /></div>}
      <h3 className="dw-sec">Anggota keluarga ({isi.orang.length})</h3>
      {isi.orang.map(o => {
        const kepala = <span>{o.nama}<small>{HUBUNGAN[o.hubungan]}{o.status !== 'tetap' ? `, ${STATUS[o.status].toLowerCase()}` : ''}</small></span>;
        if (!kolomOrang.length) return <section key={o.id} className="dt-orang"><div className="dt-orang-baca">{kepala}</div></section>;
        const terbuka = buka === o.id;
        return (
          <section key={o.id} className="dt-orang">
            <button type="button" aria-expanded={terbuka} onClick={() => setBuka(terbuka ? '' : o.id)}>{kepala}<b>{terbuka ? 'Tutup' : 'Lihat'}</b></button>
            {terbuka && <div className="dt-orang-isi"><div><Rincian kolom={kolomOrang} isi={o.n} /></div></div>}
          </section>
        );
      })}
      <div className="tm-aksi"><button type="button" className="tm-tombol" onClick={onUbah}>{baru > 0 ? 'Lengkapi data' : 'Ubah data'}</button></div>
    </div>
  );
}
