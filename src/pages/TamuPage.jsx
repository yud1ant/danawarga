import { useEffect, useMemo, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { useShallow } from 'zustand/react/shallow';
import useAppStore from '../store/appStore';
import useAuthStore from '../store/authStore';
import useTamuStore from '../store/tamuStore';
import ConfirmActionModal from '../components/ConfirmActionModal';
import KembaliTutupForm from '../components/KembaliTutupForm';
import { FotoPenuh, KotakCari } from '../components/DaftarWargaParts';
import TamuForm from '../components/TamuForm';
import { cocokCari, isTampilDiDirektori, nomorWa } from '../lib/daftarWarga';
import { bukaKtp, unggahKtp } from '../lib/fotoKtp';
import { copyText } from '../lib/inviteLink';
import { linkKirimWa } from '../lib/linkBukti';
import { notifyApprovers } from '../lib/pushNotifications';
import {
  BATAS_LAMA, aksiTamu, buatLinkTamu, jumlahDewasa, jumlahOrang, kelompokTamu, lamaMenginap,
  perluDicek, rekapBulan, simpanTamu, teksLinkTamu, teksTanggal, waktu,
} from '../lib/tamu';
import { findUserWarga, fmtDate, fmtMonth, getEffectiveDawis, todayStr } from '../utils';
import './DaftarWarga.css';

function PilihTuanRumah({ daftar, nilai, onPilih }) {
  const [cari, setCari] = useState('');
  const cocok = cari.trim() ? daftar.filter(w => cocokCari(w, cari)).slice(0, 20) : [];
  return (
    <div className="tm-isian">
      <span>Tuan rumah</span>
      {nilai ? (
        <div className="tm-pilih">
          <span>{nilai.nama}{nilai.alamat && <small>{nilai.alamat}</small>}</span>
          <button type="button" className="dw-link" onClick={() => onPilih(null)}>Ganti</button>
        </div>
      ) : (
        <>
          <KotakCari value={cari} onChange={setCari} placeholder="Cari nama atau alamat" />
          {cari.trim() && (
            <div className="tm-hasil">
              {cocok.map(w => <button key={w.id} type="button" onClick={() => { setCari(''); onPilih(w); }}>{w.nama}{w.alamat && <small>{w.alamat}</small>}</button>)}
              {cocok.length === 0 && <p>Tidak ada warga yang cocok.</p>}
            </div>
          )}
        </>
      )}
    </div>
  );
}

function KirimLink({ teks }) {
  const [tersalin, setTersalin] = useState(false);
  return (
    <div className="tm-atas">
      <button type="button" className="dw-btn ghost" onClick={async () => setTersalin(await copyText(teks))}>{tersalin ? '✓ Tersalin' : 'Salin pesan'}</button>
      <a className="dw-btn ok" href={linkKirimWa('', teks)} target="_blank" rel="noopener noreferrer">Kirim WA</a>
    </div>
  );
}

const TANYA = {
  tolak: { title: 'Tolak laporan ini?', message: 'Laporan pindah ke Riwayat dan ditandai ditolak. Tuan rumah masih bisa memperbaikinya. Foto KTP, bila ada, ikut dihapus.', confirmLabel: 'Ya, Tolak' },
  pulang: { title: 'Tamu sudah pulang?', message: 'Laporan pindah ke Riwayat.', confirmLabel: 'Ya, Sudah Pulang' },
  hapus: { title: 'Hapus laporan ini?', message: 'Data tamu, termasuk foto KTP bila ada, dihapus dan tidak bisa dikembalikan.', confirmLabel: 'Ya, Hapus' },
  batal: { title: 'Batalkan link ini?', message: 'Tamu tidak bisa lagi membuka formulirnya.', confirmLabel: 'Ya, Batalkan' },
};
const SELESAI = { diketahui: 'Laporan ditandai sudah diketahui', tolak: 'Laporan ditolak', pulang: 'Tamu ditandai sudah pulang', hapus: 'Laporan dihapus', batal: 'Link dibatalkan' };
const LABEL = { menunggu: ['tm-cek', 'Menunggu dicek'], ditolak: ['tm-no', 'Ditolak'], diketahui: ['tm-ok', 'Sudah diketahui'] };
const PENGISI = { link: 'Tamu lewat link', pengurus: 'Pengurus', warga: 'Tuan rumah' };

function BarisTamu({ t, hariIni, kelola, wajibKtp, buka, sibuk, onBuka, onUbah, onAksi, onLihatKtp }) {
  const menginap = kelompokTamu(t, hariIni) === 'menginap';
  const lain = jumlahOrang(t) - 1;
  const malam = lamaMenginap(t);
  const [kelas, label] = LABEL[t.status];
  const wa = nomorWa({ hp: t.hp });
  return (
    <li>
      <div className="dw-row">
        <button type="button" className="dw-main" aria-expanded={buka} onClick={onBuka}>
          <span className="dw-name">{t.nama}{lain > 0 && ` dan ${lain} orang lain`}</span>
          <span className="dw-sub">Di rumah {t.tuan_rumah}{t.alamat && `, ${t.alamat}`}</span>
          <span className="dw-sub">{teksTanggal(t)}</span>
          <span className="dw-tags">
            <span className={`dw-tag ${kelas}`}>{label}</span>
            {menginap && t.datang > hariIni && <span className="dw-tag">Akan datang</span>}
            {menginap && malam > BATAS_LAMA && <span className="dw-tag tm-lama">Menginap {malam} malam</span>}
          </span>
        </button>
        <span className={`dw-caret${buka ? ' open' : ''}`} aria-hidden="true">▾</span>
      </div>
      {buka && (
        <>
          <dl className="tm-rinci">
            <div><dt>Dewasa ({jumlahDewasa(t)})</dt><dd>{[t.nama, ...(t.tamu_lain || [])].join('\n')}</dd></div>
            {t.anak > 0 && <div><dt>Anak-anak</dt><dd>{t.anak}</dd></div>}
            <div><dt>Asal</dt><dd>{t.asal}</dd></div>
            <div><dt>Hubungan</dt><dd>{t.hubungan}</dd></div>
            {t.hp && <div><dt>Nomor HP</dt><dd>{wa ? <a href={linkKirimWa(wa, '')} target="_blank" rel="noopener noreferrer">{t.hp}</a> : t.hp}</dd></div>}
            {t.plat && <div><dt>Kendaraan</dt><dd>{t.plat}</dd></div>}
            {t.catatan && <div><dt>Catatan</dt><dd>{t.catatan}</dd></div>}
            {t.ktp && (
              <div><dt>Foto KTP</dt><dd>{kelola && t.hak !== 'tuan' ? <button type="button" className="dw-link" disabled={sibuk} onClick={onLihatKtp}>Lihat foto</button> : 'Sudah dikirim'}</dd></div>
            )}
            {!t.ktp && wajibKtp && menginap && <div><dt>Foto KTP</dt><dd>Belum ada</dd></div>}
            {kelola && t.ktp_dilihat?.length > 0 && <div><dt>KTP dibuka oleh</dt><dd>{t.ktp_dilihat.map(l => `${l.oleh}, ${waktu(l.waktu)}`).join('\n')}</dd></div>}
            <div><dt>Diisi oleh</dt><dd>{PENGISI[t.sumber]}{t.diisi_at && `\n${waktu(t.diisi_at)}`}</dd></div>
            {t.diperiksa_oleh && <div><dt>Diperiksa</dt><dd>{t.diperiksa_oleh}</dd></div>}
          </dl>
          <div className="tm-tindakan">
            {kelola && t.status !== 'diketahui' && <button type="button" className="dw-btn ok" onClick={() => onAksi('diketahui', t)}>Diketahui</button>}
            {kelola && t.status === 'menunggu' && <button type="button" className="dw-btn no" onClick={() => onAksi('tolak', t)}>Tolak</button>}
            <button type="button" className="dw-btn ghost" onClick={onUbah}>Ubah / perpanjang</button>
            {menginap && t.datang <= hariIni && <button type="button" className="dw-btn ghost" onClick={() => onAksi('pulang', t)}>Sudah pulang</button>}
            {(kelola || t.status === 'menunggu') && <button type="button" className="dw-btn no" onClick={() => onAksi('hapus', t)}>Hapus</button>}
          </div>
        </>
      )}
    </li>
  );
}

const TAB = [['menginap', 'Menginap'], ['riwayat', 'Riwayat'], ['link', 'Link aktif']];
const KOSONG = {
  menginap: ['Belum ada tamu', 'Tamu yang menginap atau akan datang tampil di sini.'],
  riwayat: ['Belum ada riwayat', 'Tamu yang sudah pulang tampil di sini, lalu dihapus otomatis setelah 90 hari.'],
  link: ['Tidak ada link aktif', 'Link yang belum diisi tamu tampil di sini.'],
};
const BELUM_TERMUAT = 'Data warga Anda belum termuat. Tutup lalu buka lagi aplikasinya.';

export default function TamuPage() {
  const { effectiveMode } = useOutletContext() || {};
  const { wargaList, settings, familyGroups, tenantId, setToast } = useAppStore(useShallow(s => ({
    wargaList: s.wargaList, settings: s.settings, familyGroups: s.familyGroups, tenantId: s.activeCommunityId, setToast: s.setToast,
  })));
  const user = useAuthStore(s => s.user);
  const { daftar: semua, hariIni: hariServer, status, galat, muat } = useTamuStore();
  const akunId = user?.account_id || user?.id;
  const aktif = settings?.tamu_aktif === true;
  const wajibKtp = settings?.tamu_wajib_ktp === true;
  const kelola = effectiveMode === 'admin' || effectiveMode === 'koordinator';
  const saya = useMemo(() => findUserWarga(user, wargaList, tenantId), [user, wargaList, tenantId]);
  const sayaId = saya?.id || user?.warga_id;
  const hariIni = hariServer || todayStr();

  const [tab, setTab] = useState('menginap');
  const [terbuka, setTerbuka] = useState('');
  const [layar, setLayar] = useState(null); // { jenis: 'form', data? } | { jenis: 'link', teks? }
  const [tuan, setTuan] = useState(null);
  const [tanya, setTanya] = useState(null); // { aksi, t }
  const [sibuk, setSibuk] = useState(false);
  const [galatLink, setGalatLink] = useState('');
  const [fotoKtp, setFotoKtp] = useState(null);

  useEffect(() => { if (aktif) muat(tenantId, akunId); }, [aktif, tenantId, akunId, muat]);

  // Mode warga hanya menampilkan tamu di rumah sendiri, walaupun akunnya juga pengurus.
  const daftar = useMemo(() => (kelola ? semua : semua.filter(t => t.hak === 'tuan' || t.warga_id === sayaId)), [semua, kelola, sayaId]);
  const grup = useMemo(() => {
    const g = { menginap: [], riwayat: [], link: [] };
    daftar.forEach(t => g[kelompokTamu(t, hariIni)].push(t));
    // Yang perlu dicek di atas, lalu yang paling dekat pulangnya.
    g.menginap.sort((a, b) => Number(b.status === 'menunggu') - Number(a.status === 'menunggu') || a.pulang.localeCompare(b.pulang));
    g.riwayat.sort((a, b) => b.pulang.localeCompare(a.pulang));
    return g;
  }, [daftar, hariIni]);
  const rekap = useMemo(() => rekapBulan(daftar, hariIni.slice(0, 7)), [daftar, hariIni]);
  const jumlahCek = daftar.filter(t => perluDicek(t, hariIni)).length;

  // Koordinator hanya bisa memilih warga di wilayahnya; server memeriksa ulang.
  const calonTuan = useMemo(() => {
    if (!kelola) return [];
    const wilayah = effectiveMode === 'koordinator' ? (getEffectiveDawis(saya || {}, familyGroups, wargaList) || '-') : '';
    return (wargaList || [])
      .filter(w => isTampilDiDirektori(w) && (!wilayah || getEffectiveDawis(w, familyGroups, wargaList) === wilayah))
      .sort((a, b) => (a.nama || '').localeCompare(b.nama || '', 'id'));
  }, [kelola, effectiveMode, saya, familyGroups, wargaList]);

  if (!aktif) {
    return <div className="dw"><div className="dw-empty"><strong>Fitur tamu belum dinyalakan</strong>Admin bisa menyalakannya di Setting, bagian Fitur aktif.</div></div>;
  }

  const segarkan = () => muat(tenantId, akunId);
  const tutup = () => { setLayar(null); setTuan(null); setGalatLink(''); };
  const tuanRumah = kelola ? tuan : saya;

  const simpan = async (isi, foto) => {
    const { data } = layar;
    const wargaId = data?.warga_id || tuanRumah?.id;
    if (!wargaId) return kelola ? 'Pilih tuan rumah dulu.' : BELUM_TERMUAT;
    const k = await unggahKtp(wajibKtp ? foto : null, { tenant_id: tenantId, warga_id: wargaId });
    if (k.galat) return k.galat;
    const h = await simpanTamu({ tenantId, wargaId, isi: { ...isi, ktp: k.tiket }, id: data?.id });
    if (h.ktp_ulang && foto) foto.tiket = '';
    if (!h.ok) return h.galat;
    const menunggu = h.status === 'menunggu';
    setToast(menunggu ? 'Laporan terkirim, menunggu dicek pengurus' : 'Data tamu tersimpan', 'success');
    if (menunggu) {
      // Nama tamu sengaja tidak ikut di notifikasi.
      notifyApprovers({
        tenantId, sender: user, roles: ['admin'], url: '/tamu', title: data ? 'Laporan tamu diubah' : 'Lapor tamu menginap',
        body: `${saya?.nama || 'Warga'} melaporkan ${jumlahOrang(isi)} tamu, datang ${fmtDate(isi.datang)}.`,
      });
    }
    tutup();
    setTab('menginap');
    segarkan();
    return '';
  };

  const buatLink = async () => {
    if (!tuanRumah?.id) { setGalatLink(kelola ? 'Pilih tuan rumah dulu.' : BELUM_TERMUAT); return; }
    setSibuk(true);
    setGalatLink('');
    const h = await buatLinkTamu({ tenantId, wargaId: tuanRumah.id });
    setSibuk(false);
    if (!h.ok) { setGalatLink(h.galat); return; }
    setLayar({ jenis: 'link', teks: teksLinkTamu({ kode: h.kode, sampai: h.sampai, tuanRumah: tuanRumah.nama, komunitas: settings?.nama_komunitas }) });
    segarkan();
  };

  const jalankan = async (aksi, t) => {
    if (sibuk) return;
    setSibuk(true);
    const h = await aksiTamu({ tenantId, id: t.id, aksi: aksi === 'batal' ? 'hapus' : aksi });
    setSibuk(false);
    setToast(h.ok ? SELESAI[aksi] : h.galat, h.ok ? 'success' : 'error');
    segarkan();
  };
  const lihatKtp = async (t) => {
    if (sibuk) return;
    setSibuk(true);
    const h = await bukaKtp(tenantId, t.id);
    setSibuk(false);
    if (h.galat) { setToast(h.galat, 'error'); return; }
    setFotoKtp({ src: h.url, nama: `KTP ${t.nama}` });
    segarkan();
  };
  const tutupKtp = () => { if (fotoKtp) URL.revokeObjectURL(fotoKtp.src); setFotoKtp(null); };
  const mintaAksi = (aksi, t) => (TANYA[aksi] ? setTanya({ aksi, t }) : jalankan(aksi, t));

  if (layar?.jenis === 'form') {
    const { data } = layar;
    return (
      <div className="dw">
        <section className="dw-panel tm-panel">
          <KembaliTutupForm onTutup={tutup} />
          <h2>{data ? 'Ubah data tamu' : kelola ? 'Catat tamu' : 'Lapor tamu'}</h2>
          <p>
            {kelola ? 'Satu laporan untuk satu rombongan. Laporan dari pengurus langsung tercatat sudah diketahui.'
              : data ? 'Perubahan akan dicek pengurus lagi.' : 'Satu laporan untuk satu rombongan yang menginap di rumah Anda.'}
          </p>
          <TamuForm
            awal={data} hariIni={hariIni} onBatal={tutup} onKirim={simpan}
            ktp={wajibKtp ? { wajib: !kelola, sudahAda: !!data?.ktp, komunitas: settings?.nama_komunitas } : undefined}
            tombol={data ? 'Simpan perubahan' : kelola ? 'Simpan' : 'Kirim laporan'}
            atas={data
              ? <div className="tm-pilih"><span>{data.tuan_rumah}<small>Tuan rumah{data.alamat && `, ${data.alamat}`}</small></span></div>
              : kelola && <PilihTuanRumah daftar={calonTuan} nilai={tuan} onPilih={setTuan} />}
          />
        </section>
      </div>
    );
  }

  if (layar?.jenis === 'link') {
    return (
      <div className="dw">
        <section className="dw-panel tm-panel" data-sibuk={sibuk ? 'true' : undefined}>
          <KembaliTutupForm onTutup={tutup} terisi={false} />
          <h2>Kirim link ke tamu</h2>
          {layar.teks ? (
            <>
              <p>Kirim pesan ini ke satu orang saja. Orang itu mengisi nama semua tamu dalam rombongannya.</p>
              <div className="tm-teks">{layar.teks}</div>
              <KirimLink teks={layar.teks} />
            </>
          ) : (
            <>
              <p>Tamu mengisi datanya sendiri tanpa akun. Link hanya bisa diisi sekali dan berlaku 3 hari.</p>
              {kelola && <PilihTuanRumah daftar={calonTuan} nilai={tuan} onPilih={w => { setTuan(w); setGalatLink(''); }} />}
              {galatLink && <div className="tm-galat" role="alert" style={{ marginTop: 12 }}>{galatLink}</div>}
            </>
          )}
          <div className="dw-actions">
            <button type="button" className="dw-btn ghost" disabled={sibuk} onClick={tutup}>{layar.teks ? 'Selesai' : 'Batal'}</button>
            {!layar.teks && <button type="button" className="dw-btn main" disabled={sibuk} onClick={buatLink}>{sibuk ? 'Membuat…' : 'Buat link'}</button>}
          </div>
        </section>
      </div>
    );
  }

  const [judulKosong, isiKosong] = KOSONG[tab];
  return (
    <div className="dw">
      <header className="dw-head">
        <div>
          <h1>Tamu Menginap</h1>
          <p>{!kelola ? 'Laporkan tamu yang menginap di rumah Anda' : jumlahCek ? `${jumlahCek} laporan perlu dicek` : 'Data tamu di lingkungan'}</p>
        </div>
      </header>
      <div className="tm-atas">
        <button type="button" className="dw-btn main" onClick={() => setLayar({ jenis: 'form' })}>{kelola ? '+ Catat tamu' : '+ Lapor tamu'}</button>
        <button type="button" className="dw-btn ghost" onClick={() => setLayar({ jenis: 'link' })}>Kirim link ke tamu</button>
      </div>
      <div className="dw-chips">
        {TAB.map(([id, label]) => (
          <button key={id} type="button" className="dw-chip" aria-pressed={tab === id} onClick={() => { setTab(id); setTerbuka(''); }}>{label}<b>{grup[id].length}</b></button>
        ))}
      </div>
      {kelola && rekap.laporan > 0 && <p className="dw-info">{fmtMonth(hariIni.slice(0, 7))}: {rekap.laporan} laporan, {rekap.dewasa} dewasa, {rekap.anak} anak</p>}
      {galat && <div className="tm-galat" role="alert">{galat} <button type="button" className="dw-link" onClick={segarkan}>Coba lagi</button></div>}

      {grup[tab].length === 0 && !galat && (
        <div className="dw-empty">{status === 'siap' ? <><strong>{judulKosong}</strong>{isiKosong}</> : 'Memuat data tamu…'}</div>
      )}
      {grup[tab].length > 0 && (
        <ul className="dw-list">
          {grup[tab].map(t => (tab === 'link' ? (
            <li key={t.id}>
              <div className="dw-row">
                <div className="dw-main">
                  <span className="dw-name">Tamu {t.tuan_rumah}</span>
                  <span className="dw-sub">Belum diisi, berlaku sampai {waktu(t.link_sampai)}</span>
                </div>
              </div>
              <div style={{ padding: '0 14px 8px' }}>
                <KirimLink teks={teksLinkTamu({ kode: t.kode, sampai: t.link_sampai, tuanRumah: t.tuan_rumah, komunitas: settings?.nama_komunitas })} />
              </div>
              <div className="tm-tindakan"><button type="button" className="dw-btn no" onClick={() => mintaAksi('batal', t)}>Batalkan link</button></div>
            </li>
          ) : (
            <BarisTamu
              key={t.id} t={t} hariIni={hariIni} kelola={kelola} wajibKtp={wajibKtp} sibuk={sibuk} buka={terbuka === t.id}
              onLihatKtp={() => lihatKtp(t)}
              onBuka={() => setTerbuka(terbuka === t.id ? '' : t.id)}
              onUbah={() => setLayar({ jenis: 'form', data: t })} onAksi={mintaAksi}
            />
          )))}
        </ul>
      )}

      <FotoPenuh foto={fotoKtp} onClose={tutupKtp} />
      <ConfirmActionModal
        open={!!tanya} {...(tanya ? TANYA[tanya.aksi] : {})} cancelLabel="Tidak Jadi"
        onCancel={() => setTanya(null)}
        onConfirm={() => { const { aksi, t } = tanya; setTanya(null); jalankan(aksi, t); }}
      />
    </div>
  );
}
