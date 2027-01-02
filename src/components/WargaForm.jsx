import { useEffect, useRef, useState } from 'react';
import { DEFAULT_JENIS_IURAN } from '../constants';
import { IURAN_MULAI_KEY, fmt, fmtMonth, getBirthdayValue, getWargaIuranMulai, getJenisIuranMulai, localDateStr, resolveImageUrl, resolveIuranNominal, getEffectiveDawis } from '../utils';
import { uploadImage } from '../lib/mediaUpload';
import RupiahInput from './RupiahInput';
import HalamanForm, { Centang, Kolom, Pilihan, Salah } from './HalamanForm';
import './FormWarga.css';
import { passwordAcak, tanpaAplikasi, usernameOtomatis } from '../lib/wargaTanpaAplikasi';
import { daftarKoordinator, isKoordinatorAktif } from '../lib/fiturKomunitas';

export default function WargaForm({ data, onSubmit, settings, isAdmin = false, isSelf = false, editScope = 'community', familyGroups = [], wargaList = [], mulaiTanpaAplikasi = false, bagian = '' }) {
  // Dibuka lewat "Peran & jabatan" atau "Atur iuran": langsung ke bagiannya. Isi dan cara simpan tetap sama.
  useEffect(() => {
    if (!bagian) return undefined;
    const t = setTimeout(() => document.getElementById(`warga-bagian-${bagian}`)?.scrollIntoView({ block: 'start' }), 60);
    return () => clearTimeout(t);
  }, [bagian]);
  const ji = settings?.jenis_iuran || DEFAULT_JENIS_IURAN;
  const koordList = daftarKoordinator(settings);
  const gunakan_dawis = koordList.length > 0;
  const sebutanKoor = settings?.sebutan_koordinator || 'Koordinator';
  const badgeDefs = (settings?.badge_defs || []).filter(b => b?.active !== false && b?.label);
  const selectedBadges = f => Array.isArray(f.custom_values?.badges) ? f.custom_values.badges : [];
  const isFamilyAdminEdit = editScope === 'family_admin';
  const canManageCommunityFields = isAdmin && !isFamilyAdminEdit;
  const family = (familyGroups || []).find(fm =>
    data?.id && (fm.anggota || []).some(a => a.id === data.id && a.status === 'active')
  );
  const isFamilyMember = family && family.admin_id !== data?.id;
  const inheritedDawis = getEffectiveDawis(data || {}, familyGroups, wargaList);
  const inheritedKoordinator = koordList.find(k => k.id === inheritedDawis)?.nama || inheritedDawis;
  

  const initIuran = {};
  ji.forEach(j => {
    initIuran[j.id] = {
      aktif: data?.iuran?.[j.id]?.aktif !== false,
      nominal: data?.iuran?.[j.id]?.nominal || '',
      mulai: getJenisIuranMulai(data || {}, j),
      // Tunggakan buku lama tidak diubah di sini, hanya dipertahankan (diisi dari halaman Tunggakan).
      ...(data?.iuran?.[j.id]?.lama ? { lama: data.iuran[j.id].lama } : {}),
    };
  });

  // Bulan mulai ditagih iuran (kosong = ikut bulan mulai komunitas). Selalu dipertahankan saat simpan.
  const [iuranMulai, setIuranMulai] = useState(getWargaIuranMulai(data || {}));
  const komunitasMulai = settings?.iuran_mulai || '';
  const mulaiUmum = [komunitasMulai, iuranMulai].filter(Boolean).sort().pop() || '';

  // Centang iuran yang tadinya mati pada warga lama -> mulai bulan ini (bisa diubah/dikosongkan),
  // supaya bulan-bulan sebelumnya tidak tiba-tiba jadi tunggakan.
  const toggleIuran = (jenis, checked) => setF(p => {
    const current = p.iuran[jenis.id] || {};
    const wasOffBefore = data?.id && data?.iuran?.[jenis.id]?.aktif === false;
    const autoMulai = checked && wasOffBefore && !current.mulai ? localDateStr(new Date()).slice(0, 7) : current.mulai;
    return { ...p, iuran: { ...p.iuran, [jenis.id]: { ...current, aktif: checked, mulai: autoMulai || '' } } };
  });
  const setJenisMulai = (jenis, value) => setF(p => ({ ...p, iuran: { ...p.iuran, [jenis.id]: { ...p.iuran[jenis.id], mulai: value } } }));

  const [f, setF] = useState({
    nama: data?.nama || '', alamat: data?.alamat || '', hp: data?.hp || '', hp2: data?.hp2 || '',
    dawis: data?.dawis || '', aktif: data?.aktif !== false,
    roles: data?.roles || ['warga'],
    iuran: initIuran,
    foto: data?.foto || '',
    // Password lama tidak pernah ditampilkan. Untuk warga lama, isi hanya jika ingin mengatur ulang.
    password: '',
    admin_password: '',
    nama_tabungan: data?.nama_tabungan || '',
    target_nominal: data?.target_nominal || '',
    penabung_external: data?.penabung_external || false,
    custom_values: data?.custom_values || {},
  });

  const isPenabung = !isFamilyAdminEdit && (f.roles || []).includes('penabung') && !(f.roles || []).includes('warga');
  // Hanya untuk warga baru, atau warga yang memang didaftarkan tanpa aplikasi. Akun warga lain tidak berubah.
  const awalTanpaApp = tanpaAplikasi(data);
  const [centangTanpaApp, setCentangTanpaApp] = useState(awalTanpaApp || (mulaiTanpaAplikasi && !data?.id));
  const bisaTanpaApp = canManageCommunityFields && !isPenabung && (!data?.id || awalTanpaApp);
  const tanpaApp = bisaTanpaApp && centangTanpaApp;
  const awalPenabung = !!data?.id && (data.roles || []).includes('penabung') && !(data.roles || []).includes('warga');
  const setAccessType = (type) => {
    setF(prev => {
      if (type === 'penabung_only') return { ...prev, roles: ['penabung'] };
      const current = Array.isArray(prev.roles) ? prev.roles : [];
      const roles = current.length === 1 && current[0] === 'penabung'
        ? ['warga']
        : [...new Set([...current, 'warga'])];
      return { ...prev, roles };
    });
  };
  const roleHelp = {
    koordinator: {
      label: sebutanKoor,
      desc: 'Dapat mengakses menu koordinator untuk membantu mencatat dan menyerahkan hasil kolektif iuran warga.',
    },
    bendahara: {
      label: 'Bendahara',
      desc: 'Dapat membantu mengelola transaksi keuangan, laporan, dan proses pembayaran komunitas.',
    },
  };

  const toggleBadge = (badgeId) => {
    setF(prev => {
      const current = selectedBadges(prev);
      const nextBadges = current.includes(badgeId)
        ? current.filter(id => id !== badgeId)
        : [...current, badgeId];
      return {
        ...prev,
        custom_values: {
          ...(prev.custom_values || {}),
          badges: nextBadges,
        },
      };
    });
  };

  const toggleRole = (role) => {
    const cur = f.roles || [];
    setF(p => ({ ...p, roles: cur.includes(role) ? cur.filter(r => r !== role) : [...cur, role] }));
  };

  const susunIsi = (f, iuranMulai) => ({
    ...f,
    // Data diri sendiri: peran & status aktif tidak ikut berubah dari form ini.
    ...(isSelf && data?.id ? { roles: data.roles || f.roles, aktif: data.aktif } : {}),
    iuran: (() => {
      const next = {};
      Object.entries(f.iuran || {}).forEach(([key, value]) => {
        if (!value || typeof value !== 'object') { next[key] = value; return; }
        const { mulai, ...rest } = value;
        next[key] = mulai ? { ...rest, mulai } : rest;
      });
      if (iuranMulai && (!komunitasMulai || iuranMulai > komunitasMulai)) next[IURAN_MULAI_KEY] = iuranMulai;
      return next;
    })(),
    target_nominal: f.target_nominal ? +f.target_nominal : 0,
    custom_values: f.custom_values,
  });
  // Isi form saat dibuka: pembanding supaya hanya yang diubah yang disimpan.
  const [isiAwal] = useState(() => susunIsi(f, iuranMulai));

  // Tetap sama selama form terbuka, supaya menekan Simpan lagi setelah gagal tidak membuat warga dobel.
  const percobaan = useRef(new Map());
  const akunOtomatis = useRef(null);
  const [menyimpan, setMenyimpan] = useState(false);
  const [mengunggah, setMengunggah] = useState(false);
  const [terbuka, setTerbuka] = useState(bagian); // bagian yang sedang dibuka: iuran, peran, lain, password, status
  const [error, setError] = useState('');

  const submit = async () => {
    if (menyimpan) return;
    if (!f.nama.trim()) return setError('Isi namanya dulu.');
    if (!isPenabung && !tanpaApp && !f.hp.trim()) return setError('Isi username dulu, atau pilih tidak memakai aplikasi.');
    let isi = f;
    // Penabung tanpa username juga butuh username otomatis: server menolak username kosong yang kedua.
    if (!data?.id && (tanpaApp || (isPenabung && !f.hp.trim()))) {
      akunOtomatis.current ||= { hp: usernameOtomatis(f.nama), password: passwordAcak() };
      isi = { ...f, ...akunOtomatis.current, custom_values: { ...f.custom_values, tanpa_aplikasi: true } };
    } else if (awalTanpaApp && bisaTanpaApp && !tanpaApp) {
      // Password lamanya acak dan tidak diketahui siapa pun, jadi harus diisi yang baru.
      if (f.password.trim().length < 6) return setError('Isi password baru, paling sedikit 6 karakter.');
      isi = { ...f, custom_values: { ...f.custom_values, tanpa_aplikasi: false } };
    } else if (awalTanpaApp && isPenabung && f.password) {
      isi = { ...f, custom_values: { ...f.custom_values, tanpa_aplikasi: false } };
    }
    setMenyimpan(true);
    try {
      await onSubmit(susunIsi(isi, iuranMulai), isiAwal, percobaan.current);
    } finally {
      setMenyimpan(false);
    }
  };

  const pilihFoto = async e => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setMengunggah(true);
    setError('');
    try {
      const media = await uploadImage(file, { folder: 'danawarga/profiles', maxW: 400, maxH: 400 });
      setF(p => ({ ...p, foto: media }));
    } catch {
      setError('Foto gagal diunggah. Periksa sinyal, lalu pilih fotonya lagi.');
    } finally {
      setMengunggah(false);
    }
  };
  const isi = patch => { setError(''); setF(p => ({ ...p, ...patch })); };
  const isiLain = (kunci, nilai) => setF(p => ({ ...p, custom_values: { ...(p.custom_values || {}), [kunci]: nilai } }));

  const beriAkses = awalTanpaApp && bisaTanpaApp && !tanpaApp; // tadinya tanpa aplikasi: perlu username dan password baru
  const passwordDiAtas = canManageCommunityFields && !tanpaApp && (!data?.id || beriAkses);
  const siap = f.nama.trim() !== '' && (isPenabung || tanpaApp || f.hp.trim() !== '') && !(data?.id && f.password && canManageCommunityFields && !tanpaApp && !f.admin_password) && !(beriAkses && f.password.trim().length < 6);
  const warga = (f.roles || ['warga']).includes('warga');
  const iuranAktif = ji.filter(j => f.iuran[j.id]?.aktif !== false);
  const totalIuran = iuranAktif.reduce((n, j) => n + (Number(resolveIuranNominal({ iuran: f.iuran }, j)) || 0), 0);
  const ringkasIuran = !iuranAktif.length ? 'Tidak ditagih iuran'
    : [totalIuran > 0 ? fmt(totalIuran) : `${iuranAktif.length} iuran`, mulaiUmum && `mulai ${fmtMonth(mulaiUmum)}`].filter(Boolean).join(', ');
  const namaPeran = { admin: 'Admin', koordinator: sebutanKoor, bendahara: 'Bendahara', fotografer: 'Fotografer', penabung: 'Penabung', warga: 'Warga' };
  const ringkasPeran = (f.roles || ['warga']).map(r => namaPeran[r] || r).join(', ');
  const kolomLain = settings?.custom_fields || [];
  const ringkasLain = [!data?.id && 'foto', 'tanggal lahir', ...kolomLain.map(k => k.label), badgeDefs.length > 0 && 'lencana'].filter(Boolean).join(', ');
  const peranBisa = ['koordinator', 'bendahara'].filter(r => r !== 'koordinator' || isKoordinatorAktif(settings) || (data?.roles || []).includes(r));
  const bagianForm = (id, judul, ket, isiBagian) => (
    <div className="wf-bagian" id={`warga-bagian-${id}`}>
      <button type="button" aria-expanded={terbuka === id} onClick={() => setTerbuka(t => (t === id ? '' : id))}>
        <span className="hd-isi"><b>{judul}</b><small>{ket}</small></span><em>{terbuka === id ? 'Tutup' : 'Ubah'}</em>
      </button>
      {terbuka === id && <div className="wf-isi">{isiBagian()}</div>}
    </div>
  );
  const kolomFoto = () => (
    <div className="wf-foto">
      <span>{f.foto ? <img src={resolveImageUrl(f.foto, 'thumb')} alt="Foto profil" /> : (f.nama.trim()[0] || '?').toUpperCase()}</span>
      <label>{mengunggah ? 'Mengunggah foto...' : f.foto ? 'Ganti foto' : 'Pilih foto'}<input type="file" accept="image/*" disabled={mengunggah} onChange={pilihFoto} /></label>
    </div>
  );
  const kolomPassword = () => <>
    <Kolom label={data?.id ? 'Password baru' : 'Password'} ket={data?.id ? 'Paling sedikit 6 karakter. Password lama tidak bisa dilihat.' : 'Username dan password berlaku untuk semua komunitas yang diikuti akun ini.'}>{id => (
      <input id={id} type="text" autoComplete="off" value={f.password} onChange={e => isi({ password: e.target.value })} placeholder={data?.id ? 'Kosongkan kalau tidak diubah' : 'Kosong = 123456'} />
    )}</Kolom>
    {data?.id && f.password && <Kolom label="Password Anda (admin)" ket="Untuk memastikan Anda yang mengubahnya.">{id => (
      <input id={id} type="password" autoComplete="current-password" value={f.admin_password} onChange={e => isi({ admin_password: e.target.value })} />
    )}</Kolom>}
  </>;

  return (
    <div className="hf-bungkus" data-sibuk={menyimpan}>
      <HalamanForm
        judul={`${data?.id ? 'Edit' : 'Tambah'} ${isPenabung ? 'penabung' : 'warga'}`}
        ket={data?.id ? data.nama : isPenabung || tanpaApp ? 'Yang wajib hanya nama' : 'Yang wajib hanya nama dan username'}
        kaki={<button type="button" className="hd-buat" disabled={!siap || menyimpan || mengunggah} onClick={submit}>{menyimpan ? 'Menyimpan...' : mengunggah ? 'Menunggu foto...' : !siap ? 'Lengkapi data' : data?.id ? 'Simpan perubahan' : 'Simpan warga'}</button>}
      >
        <section className="hf-kartu">
          {(data?.id || !canManageCommunityFields) && kolomFoto()}
          <Kolom label="Nama">{id => <input id={id} type="text" autoComplete="off" value={f.nama} onChange={e => isi({ nama: e.target.value })} placeholder="Nama warga" />}</Kolom>
          {/* "Penabung saja" disembunyikan (24 Des 2026, hampir tidak terpakai). Data penabung lama tetap bisa diedit. */}
          {canManageCommunityFields && awalPenabung && (
            <Pilihan label="Jenis akses" nilai={isPenabung ? 'penabung_only' : 'warga'} daftar={[['warga', 'Warga komunitas'], ['penabung_only', 'Penabung saja']]} onPilih={setAccessType} ket="Penabung saja hanya bisa membuka simpanan." />
          )}
          {bisaTanpaApp && (
            <Pilihan
              label="Memakai aplikasi?" nilai={centangTanpaApp ? 'tidak' : 'ya'} daftar={[['ya', 'Ya'], ['tidak', 'Tidak']]} onPilih={v => { setError(''); setCentangTanpaApp(v === 'tidak'); }}
              ket={tanpaApp ? 'Iuran, tunggakan, tabungan, dan pinjamannya tetap dicatat pengurus seperti biasa.' : beriAkses ? 'Isi username dan password baru supaya warga ini bisa masuk.' : ''}
            />
          )}
          {!tanpaApp && (
            <Kolom label={isPenabung ? 'Username (boleh kosong)' : 'Username'}>{id => <input id={id} type="text" autoCapitalize="none" autoComplete="off" value={f.hp} disabled={!canManageCommunityFields} onChange={e => isi({ hp: e.target.value })} placeholder="Contoh: siti.aminah" />}</Kolom>
          )}
          {passwordDiAtas && kolomPassword()}
        </section>

        <section className="hf-kartu">
          <Kolom label="Alamat (boleh kosong)">{id => <input id={id} type="text" value={f.alamat} onChange={e => isi({ alamat: e.target.value })} placeholder="Contoh: Blok C 12" />}</Kolom>
          {isPenabung ? <>
            <Kolom label="Tujuan menabung (boleh kosong)">{id => <input id={id} type="text" value={f.nama_tabungan} onChange={e => isi({ nama_tabungan: e.target.value })} placeholder="Contoh: beli motor" />}</Kolom>
            <Kolom label="Target tabungan (boleh kosong)">{id => <RupiahInput id={id} value={f.target_nominal} onChange={e => isi({ target_nominal: e.target.value })} placeholder="0" />}</Kolom>
          </> : (
            <Kolom label="Nomor HP (boleh kosong)" ket={canManageCommunityFields ? 'Tidak boleh sama dengan warga lain.' : ''}>{id => <input id={id} type="tel" inputMode="numeric" value={f.hp2} onChange={e => isi({ hp2: e.target.value })} placeholder="08xxxxxxxxxx" />}</Kolom>
          )}
          {!isPenabung && canManageCommunityFields && gunakan_dawis && (
            <Kolom label={sebutanKoor} ket={isFamilyMember ? `Mengikuti ${sebutanKoor.toLowerCase()} kepala keluarga.` : ''}>{id => (isFamilyMember
              ? <input id={id} type="text" value={inheritedKoordinator || 'Mengikuti kepala keluarga'} disabled />
              : <select id={id} value={f.dawis || ''} onChange={e => isi({ dawis: e.target.value })}>
                <option value="">Tanpa {sebutanKoor.toLowerCase()}</option>
                {f.dawis && !koordList.some(k => k.id === f.dawis) && <option value={f.dawis}>{f.dawis}</option>}
                {koordList.map(k => <option key={k.id} value={k.id}>{k.nama}</option>)}
              </select>
            )}</Kolom>
          )}
        </section>

        {canManageCommunityFields && (
          <section className="hd-kartu">
            {!isPenabung && warga && bagianForm('iuran', 'Iuran', ringkasIuran, () => <>
              <div>
                <Kolom label="Mulai ditagih" ket={`Sudah bayar sampai Maret? Pilih April.${komunitasMulai ? ` Kosong = ${fmtMonth(komunitasMulai)}, sama dengan komunitas.` : ''}`}>{id => <input id={id} type="month" value={iuranMulai} min={komunitasMulai || undefined} onChange={e => setIuranMulai(e.target.value)} />}</Kolom>
                {iuranMulai && <button type="button" className="wf-kosong" onClick={() => setIuranMulai('')}>Kosongkan</button>}
              </div>
              {ji.map(j => {
                const nyala = f.iuran[j.id]?.aktif !== false;
                const umum = resolveIuranNominal({}, j);
                return (
                  <div className="wf-iuran" key={j.id}>
                    <Centang polos nilai={nyala} onUbah={v => toggleIuran(j, v)}><b>{j.nama}</b>{!nyala && <small>Tidak ditagih ke warga ini</small>}</Centang>
                    {nyala && f.iuran[j.id]?.lama?.length > 0 && <p className="hf-ingat">Tunggakan buku lama: {f.iuran[j.id].lama.map(m => fmtMonth(m)).join(', ')}</p>}
                    {nyala && <>
                      <Kolom label="Jumlah per bulan" ket={umum > 0 ? `Kosong = ${fmt(umum)}, sama dengan warga lain.` : ''}>{id => (
                        <RupiahInput id={id} value={f.iuran[j.id]?.nominal || ''} placeholder={umum > 0 ? fmt(umum) : '0'}
                          onChange={e => setF(p => ({ ...p, iuran: { ...p.iuran, [j.id]: { ...p.iuran[j.id], nominal: e.target.value ? +e.target.value : '' } } }))} />
                      )}</Kolom>
                      <div>
                        <Kolom label="Mulai bulan" ket={f.iuran[j.id]?.mulai ? '' : `Kosong = ikut mulai ditagih${mulaiUmum ? `, ${fmtMonth(mulaiUmum)}` : ' di atas'}.`}>{id => <input id={id} type="month" value={f.iuran[j.id]?.mulai || ''} min={mulaiUmum || undefined} onChange={e => setJenisMulai(j, e.target.value)} />}</Kolom>
                        {f.iuran[j.id]?.mulai && <button type="button" className="wf-kosong" onClick={() => setJenisMulai(j, '')}>Kosongkan</button>}
                      </div>
                    </>}
                  </div>
                );
              })}
            </>)}
            {/* Peran dan status tidak untuk data diri sendiri, supaya admin tidak mengunci dirinya sendiri. */}
            {!isPenabung && bagianForm('peran', 'Peran', ringkasPeran, () => (isSelf
              ? <p className="hf-teks">Ini data Anda sendiri, jadi peran dan statusnya tidak bisa diubah dari sini. Untuk melepas peran admin, buka Pengaturan, Pengurus, lalu Serahkan admin.</p>
              : <div className="wf-peran">{peranBisa.map(r => <Centang polos key={r} nilai={(f.roles || []).includes(r)} onUbah={() => toggleRole(r)}><b>{roleHelp[r].label}</b><small>{roleHelp[r].desc}</small></Centang>)}</div>))}
            {!isPenabung && bagianForm('lain', 'Data lain', ringkasLain[0].toUpperCase() + ringkasLain.slice(1), () => <>
              {!data?.id && kolomFoto()}
              <Kolom label="Tanggal lahir" ket="Untuk ucapan ulang tahun. Tidak ditampilkan ke warga lain.">{id => <input id={id} type="date" value={f.custom_values?.tanggal_lahir || getBirthdayValue(data || {}) || ''} onChange={e => isiLain('tanggal_lahir', e.target.value)} />}</Kolom>
              {kolomLain.map(k => {
                const nilai = f.custom_values?.[k.id] || '';
                const opsi = k.type === 'select' ? (k.options || '').split(',').map(o => o.trim()).filter(Boolean) : [];
                return <Kolom key={k.id} label={k.label}>{id => (k.type === 'select'
                  ? <select id={id} value={nilai} onChange={e => isiLain(k.id, e.target.value)}><option value="">Belum dipilih</option>{nilai && !opsi.includes(nilai) && <option value={nilai}>{nilai}</option>}{opsi.map(o => <option key={o} value={o}>{o}</option>)}</select>
                  : <input id={id} type={k.type} inputMode={k.type === 'number' ? 'numeric' : undefined} value={nilai} onChange={e => isiLain(k.id, e.target.value)} />)}</Kolom>;
              })}
              {badgeDefs.length > 0 && (
                <div className="hf-kolom" role="group" aria-label="Lencana">
                  <span className="hf-label">Lencana</span>
                  <div className="hf-cip">{badgeDefs.map(b => { const on = selectedBadges(f).includes(b.id); return <button key={b.id} type="button" role="checkbox" aria-checked={on} onClick={() => toggleBadge(b.id)}>{on ? '✓ ' : ''}{b.label}</button>; })}</div>
                </div>
              )}
            </>)}
            {data?.id && !tanpaApp && !passwordDiAtas && bagianForm('password', 'Atur ulang password', f.password ? 'Password baru sudah diisi' : 'Kalau warga lupa password', kolomPassword)}
            {!isSelf && data?.id && bagianForm('status', 'Status', f.aktif !== false ? 'Aktif' : 'Tidak aktif', () => (
              <Pilihan label="Masih ikut komunitas?" nilai={f.aktif !== false ? 'ya' : 'tidak'} daftar={[['ya', 'Aktif'], ['tidak', 'Tidak aktif']]} onPilih={v => isi({ aktif: v === 'ya' })} ket="Tidak aktif untuk warga yang sudah pindah atau berhenti. Riwayatnya tetap tersimpan." />
            ))}
          </section>
        )}
        {data?.id && f.password && !f.admin_password && canManageCommunityFields && !tanpaApp && <p className="hf-ingat">Isi juga password Anda untuk mengatur ulang password warga ini.</p>}
        <Salah>{error}</Salah>
      </HalamanForm>
    </div>
  );
}
