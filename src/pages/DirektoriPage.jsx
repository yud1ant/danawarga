import { useMemo, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import useAppStore from '../store/appStore';
import { useShallow } from 'zustand/react/shallow';
import { getEffectiveDawis } from '../utils';
import { cocokCari, isTampilDiDirektori, labelKeluarga, lencanaOf, namaKoordinator, rolesOf, tingkatPengurus, urutDirektori, urutPengurus } from '../lib/daftarWarga';
import { labelMasjid } from '../lib/masjid';
import { AvatarWarga, FotoPenuh, KotakCari, PilihKoordinator, TagWarga } from '../components/DaftarWargaParts';
import './DaftarWarga.css';

const PER_LOAD = 30;

// Daftar warga untuk sesama warga: hanya lihat. Nomor HP sengaja tidak ditampilkan.
export default function DirektoriPage() {
  const { wargaList, settings, familyGroups } = useAppStore(useShallow(s => ({ wargaList: s.wargaList, settings: s.settings, familyGroups: s.familyGroups })));
  const { isPenabung } = useOutletContext() || {};
  const [search, setSearch] = useState('');
  const [koor, setKoor] = useState('');
  const [limit, setLimit] = useState(PER_LOAD);
  const [foto, setFoto] = useState(null);

  const sebutan = settings?.sebutan_anggota || 'Warga';
  const pakaiKoor = settings?.gunakan_koordinator !== false;

  const semua = useMemo(() => (wargaList || []).filter(isTampilDiDirektori)
    .map(w => ({ ...w, _koor: pakaiKoor ? getEffectiveDawis(w, familyGroups, wargaList) : '' })), [wargaList, familyGroups, pakaiKoor]);
  const opsiKoor = useMemo(() => [...new Set(semua.map(w => w._koor).filter(Boolean))]
    .map(id => ({ id, label: namaKoordinator(id, settings) }))
    .sort((a, b) => a.label.localeCompare(b.label, 'id', { numeric: true })), [semua, settings]);

  const cocok = useMemo(() => semua.filter(w => (!koor || w._koor === koor) && cocokCari(w, search)), [semua, koor, search]);
  const pengurus = useMemo(() => urutPengurus(cocok.filter(w => tingkatPengurus(w) >= 0)), [cocok]);
  const lainnya = useMemo(() => urutDirektori(cocok.filter(w => tingkatPengurus(w) < 0), settings), [cocok, settings]);

  const baris = (w) => (
    <li key={w.id}>
      <div className="dw-row">
        <AvatarWarga warga={w} onZoom={setFoto} />
        <div className="dw-main">
          <span className="dw-name">{w.nama}</span>
          {(w._koor || w.alamat) && <span className="dw-sub">{[w._koor && namaKoordinator(w._koor, settings), w.alamat].filter(Boolean).join(' · ')}</span>}
          <TagWarga roles={rolesOf(w).filter(r => r !== 'warga')} lencana={lencanaOf(w, settings)} keluarga={labelKeluarga(w, familyGroups, wargaList)} />
        </div>
      </div>
    </li>
  );

  return (
    <div className="dw">
      <header className="dw-head">
        <div>
          <h1>{sebutan}</h1>
          <p>{semua.length} orang terdaftar</p>
        </div>
      </header>
      {!isPenabung && (
        <div className="dw-ajak">
          <Link className="dw-btn main" to="/invite">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><circle cx="9" cy="8" r="3.5" /><path d="M3 20a6 6 0 0 1 12 0M19 8v6M16 11h6" /></svg>
            {labelMasjid('Undang Warga', settings)}
          </Link>
          <Link className="dw-btn ghost" to="/kata-warga">{labelMasjid('Sapa Warga', settings)}</Link>
        </div>
      )}

      <KotakCari value={search} onChange={v => { setSearch(v); setLimit(PER_LOAD); }} placeholder="Cari nama atau alamat" />
      {opsiKoor.length > 1 && (
        <div className="dw-selects">
          <PilihKoordinator value={koor} onChange={v => { setKoor(v); setLimit(PER_LOAD); }} options={opsiKoor} />
        </div>
      )}

      {cocok.length === 0 && (
        <div className="dw-empty">
          <strong>Tidak ditemukan</strong>
          {(search || koor) && <button type="button" className="dw-link" onClick={() => { setSearch(''); setKoor(''); }}>Hapus pencarian dan saringan</button>}
        </div>
      )}
      {pengurus.length > 0 && (
        <>
          <h2 className="dw-sec">Pengurus ({pengurus.length})</h2>
          <ul className="dw-list">{pengurus.map(baris)}</ul>
        </>
      )}
      {lainnya.length > 0 && (
        <>
          <h2 className="dw-sec">{sebutan} ({lainnya.length})</h2>
          <ul className="dw-list">{lainnya.slice(0, limit).map(baris)}</ul>
        </>
      )}
      {lainnya.length > limit && (
        <button type="button" className="dw-btn ghost" onClick={() => setLimit(limit + PER_LOAD)}>Muat lebih banyak ({lainnya.length - limit} lagi)</button>
      )}
      <FotoPenuh foto={foto} onClose={() => setFoto(null)} />
    </div>
  );
}
