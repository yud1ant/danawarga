import { useEffect, useRef, useState } from 'react';
import { DEFAULT_JENIS_IURAN } from '../constants';
import CustomSelect from './CustomSelect';
import { IURAN_MULAI_KEY, fmt, fmtMonth, getBirthdayValue, getWargaIuranMulai, getJenisIuranMulai, localDateStr, resolveImageUrl, resolveIuranNominal, getEffectiveDawis } from '../utils';
import { uploadImage } from '../lib/mediaUpload';
import RupiahInput from './RupiahInput';
import { passwordAcak, tanpaAplikasi, usernameOtomatis } from '../lib/wargaTanpaAplikasi';
import { daftarKoordinator, isKoordinatorAktif } from '../lib/fiturKomunitas';

export default function WargaForm({ data, onSubmit, onClose, settings, isAdmin = false, isSelf = false, editScope = 'community', familyGroups = [], wargaList = [], mulaiTanpaAplikasi = false, bagian = '' }) {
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
  
  const koordinatorOpts = [
    { id: '', nama: `-- TANPA ${sebutanKoor.toUpperCase()} --` },
    ...koordList.map(k => ({ id: k.id, nama: k.nama }))
  ];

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
    fotografer: {
      label: 'Fotografer Galeri',
      desc: 'Dapat membantu mengelola dokumentasi foto pada menu Galeri komunitas.',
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

  const submit = async () => {
    if (menyimpan) return;
    if (!f.nama.trim()) return alert('Masukkan nama');
    if (!isPenabung && !tanpaApp && !f.hp.trim()) return alert('Masukkan username');
    let isi = f;
    // Penabung tanpa username juga butuh username otomatis: server menolak username kosong yang kedua.
    if (!data?.id && (tanpaApp || (isPenabung && !f.hp.trim()))) {
      akunOtomatis.current ||= { hp: usernameOtomatis(f.nama), password: passwordAcak() };
      isi = { ...f, ...akunOtomatis.current, custom_values: { ...f.custom_values, tanpa_aplikasi: true } };
    } else if (awalTanpaApp && bisaTanpaApp && !tanpaApp) {
      // Password lamanya acak dan tidak diketahui siapa pun, jadi harus diisi yang baru.
      if (f.password.trim().length < 6) return alert('Isi password baru (min. 6 karakter) supaya warga ini bisa login.');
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

  return (
    <div data-sibuk={menyimpan}>
      <h2 style={{ fontSize: 16, fontWeight: 700, marginBottom: 16 }}>{data?.id ? '✏️ Edit' : '+ Tambah'} {isPenabung ? 'Penabung' : 'Warga'}</h2>

      {/* Foto Profile Upload */}
      <div className="field">
        <label className="lbl">Foto Profil</label>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ width: 60, height: 60, borderRadius: '50%', background: '#f1f5f9', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 24, overflow: 'hidden', border: '2px solid #e2e8f0', flexShrink: 0 }}>
            {f.foto ? <img src={resolveImageUrl(f.foto, 'thumb')} style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : '👤'}
          </div>
          <div style={{ flex: 1 }}>
            <input 
              type="file" 
              accept="image/*" 
              onChange={async (e) => {
                const file = e.target.files[0];
                if (file) {
                  try {
                    const media = await uploadImage(file, { folder: 'danawarga/profiles', maxW: 400, maxH: 400 });
                    setF(p => ({ ...p, foto: media }));
                  } catch {
                    alert('Gagal mengupload foto profil');
                  }
                }
              }}
              style={{ fontSize: 12 }}
            />
            <div style={{ fontSize: 10, color: '#94a3b8', marginTop: 4 }}>Format JPG/PNG, ukuran ideal 400x400px</div>
          </div>
        </div>
      </div>

      <div className="field"><label className="lbl">Nama *</label><input type="text" value={f.nama} onChange={e => setF(p => ({ ...p, nama: e.target.value }))} placeholder="Nama warga..." /></div>

      {/* "Penabung saja" disembunyikan (24 Des 2026, hampir tidak terpakai). Data penabung lama tetap bisa diedit. */}
      {canManageCommunityFields && awalPenabung && (
        <div className="field">
          <label className="lbl">Jenis Akses</label>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <button
              type="button"
              onClick={() => setAccessType('warga')}
              style={{
                padding: '12px 10px',
                borderRadius: 14,
                border: (f.roles || []).includes('warga') ? '2px solid #e11d48' : '1px solid #e2e8f0',
                background: (f.roles || []).includes('warga') ? '#fff1f2' : '#fff',
                color: '#0f172a',
                fontWeight: 800,
                cursor: 'pointer',
                textAlign: 'left',
              }}
            >
              Warga komunitas
              <span style={{ display: 'block', marginTop: 4, fontSize: 11, color: '#64748b', fontWeight: 600 }}>
                Akses menu warga normal.
              </span>
            </button>
            <button
              type="button"
              onClick={() => setAccessType('penabung_only')}
              style={{
                padding: '12px 10px',
                borderRadius: 14,
                border: isPenabung ? '2px solid #e11d48' : '1px solid #e2e8f0',
                background: isPenabung ? '#fff1f2' : '#fff',
                color: '#0f172a',
                fontWeight: 800,
                cursor: 'pointer',
                textAlign: 'left',
              }}
            >
              Penabung saja
              <span style={{ display: 'block', marginTop: 4, fontSize: 11, color: '#64748b', fontWeight: 600 }}>
                Akses dibatasi ke simpanan dan menu pendukung.
              </span>
            </button>
          </div>
        </div>
      )}

      {bisaTanpaApp && (
        <div className="field">
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
            <input type="checkbox" id="tanpa-app-cb" checked={centangTanpaApp} onChange={e => setCentangTanpaApp(e.target.checked)} style={{ marginTop: 2 }} />
            <label htmlFor="tanpa-app-cb" style={{ fontSize: 13, cursor: 'pointer', fontWeight: 600 }}>Warga ini tidak memakai aplikasi</label>
          </div>
          <div style={{ fontSize: 11, color: '#64748b', marginTop: 4, paddingLeft: 26, lineHeight: 1.5 }}>
            {awalTanpaApp
              ? 'Hilangkan centang untuk memberi akses, lalu isi username dan password baru.'
              : 'Username dan password tidak perlu diisi. Iuran, tunggakan, tabungan, dan pinjamannya tetap dicatat pengurus seperti biasa.'}
          </div>
        </div>
      )}

      {!isPenabung && (
        <>
          {tanpaApp ? null : canManageCommunityFields ? (
            <div className="field"><label className="lbl">Username *</label><input type="text" value={f.hp} onChange={e => setF(p => ({ ...p, hp: e.target.value }))} placeholder="Username" /></div>
          ) : (
            <div className="field">
              <label className="lbl">Username</label>
              <input type="text" value={f.hp} disabled />
            </div>
          )}
          <div className="field"><label className="lbl">Alamat{canManageCommunityFields ? ' (boleh kosong)' : ''}</label><input type="text" value={f.alamat} onChange={e => setF(p => ({ ...p, alamat: e.target.value }))} placeholder="Alamat..." /></div>
          <div className="field">
            <label className="lbl">No HP{canManageCommunityFields ? ' (boleh kosong)' : ''}</label>
            <input type="tel" inputMode="numeric" value={f.hp2} onChange={e => setF(p => ({ ...p, hp2: e.target.value }))} placeholder="08xxxxxxxxxx" />
            {canManageCommunityFields && (
              <div style={{ fontSize: 11, color: '#64748b', marginTop: 3 }}>Kalau diisi, tidak boleh sama dengan warga lain.</div>
            )}
          </div>
          {canManageCommunityFields && (
            <div className="field">
              <label className="lbl">Tanggal Lahir (khusus admin)</label>
              <input
                type="date"
                value={f.custom_values?.tanggal_lahir || getBirthdayValue(data || {}) || ''}
                onChange={e => setF(p => ({
                  ...p,
                  custom_values: {
                    ...(p.custom_values || {}),
                    tanggal_lahir: e.target.value,
                  },
                }))}
              />
              <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 3 }}>Dipakai untuk ucapan ulang tahun otomatis. Tidak ditampilkan di direktori warga.</div>
            </div>
          )}

          {canManageCommunityFields && gunakan_dawis && !isFamilyMember && (
            <CustomSelect 
              label={sebutanKoor}
              options={koordinatorOpts}
              value={f.dawis || ''}
              onChange={val => setF(p => ({ ...p, dawis: val }))}
            />
          )}

          {canManageCommunityFields && gunakan_dawis && isFamilyMember && (
            <div className="field">
              <label className="lbl">{sebutanKoor}</label>
              <input type="text" value={inheritedKoordinator || 'Mengikuti kepala keluarga'} disabled />
              <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 3 }}>Anggota keluarga otomatis mengikuti {sebutanKoor.toLowerCase()} kepala keluarga.</div>
            </div>
          )}

          {/* Custom Fields */}
          {canManageCommunityFields && (settings?.custom_fields || []).map(cf => (
            <div key={cf.id}>
              {cf.type === 'select' ? (
                <CustomSelect 
                  label={cf.label}
                  placeholder={`-- Pilih ${cf.label} --`}
                  options={(cf.options || '').split(',').map(o => ({ id: o.trim(), nama: o.trim() }))}
                  value={f.custom_values?.[cf.id] || ''}
                  onChange={val => setF(p => ({ ...p, custom_values: { ...p.custom_values, [cf.id]: val } }))}
                />
              ) : (
                <div className="field">
                  <label className="lbl">{cf.label}</label>
                  <input type={cf.type} inputMode={cf.type === 'number' ? 'numeric' : undefined} value={f.custom_values?.[cf.id] || ''} onChange={e => setF(p => ({ ...p, custom_values: { ...p.custom_values, [cf.id]: e.target.value } }))} placeholder={cf.label + '...'} />
                </div>
              )}
            </div>
          ))}


          {/* Roles: tidak untuk data diri sendiri (supaya admin tidak mencabut/mengunci dirinya sendiri) */}
          {canManageCommunityFields && isSelf && (
            <div className="field" id="warga-bagian-peran">
              <label className="lbl">Peran</label>
              <div style={{ fontSize: 12, color: '#64748b', lineHeight: 1.5, padding: 12, border: '1px solid #e2e8f0', borderRadius: 14, background: '#f8fafc' }}>
                Ini data Anda sendiri. Peran dan status aktif Anda tidak bisa diubah dari sini. Untuk melepas peran admin, pakai <strong>Pengaturan → Pengurus → Serahkan admin</strong>.
              </div>
            </div>
          )}
          {canManageCommunityFields && !isSelf && (
            <div className="field" id="warga-bagian-peran">
              <label className="lbl">Peran Tambahan</label>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 12 }}>
                {/* Peran koordinator hanya ditawarkan bila fiturnya menyala, atau orangnya sudah memegangnya (supaya bisa dilepas). */}
                {['koordinator', 'bendahara'].filter(r => r !== 'koordinator' || isKoordinatorAktif(settings) || (data?.roles || []).includes(r)).map(r => {
                  const meta = roleHelp[r];
                  return (
                    <label key={r} style={{ display: 'flex', alignItems: 'flex-start', gap: 10, cursor: 'pointer', fontSize: 13, fontWeight: 600, padding: 12, border: '1px solid #e2e8f0', borderRadius: 14, background: '#f8fafc' }}>
                      <input type="checkbox" checked={(f.roles || []).includes(r)} onChange={() => toggleRole(r)} style={{ marginTop: 2 }} />
                      <span>
                        <span style={{ display: 'block', color: '#0f172a' }}>{meta.label}</span>
                        <span style={{ display: 'block', fontSize: 11, color: '#64748b', lineHeight: 1.5, marginTop: 4, fontWeight: 500 }}>{meta.desc}</span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          {canManageCommunityFields && badgeDefs.length > 0 && (
            <div className="field">
              <label className="lbl">Lencana Komunitas</label>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
                {badgeDefs.map(badge => {
                  const checked = selectedBadges(f).includes(badge.id);
                  return (
                    <label key={badge.id} style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer', fontSize: 13, fontWeight: 600 }}>
                      <input type="checkbox" checked={checked} onChange={() => toggleBadge(badge.id)} />
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                        <span
                          style={{
                            fontSize: 10,
                            fontWeight: 800,
                            padding: '3px 8px',
                            borderRadius: 999,
                            background: badge.color || '#e0f2fe',
                            color: '#0f172a',
                            border: '1px solid rgba(15,23,42,0.08)',
                          }}
                        >
                          {badge.label}
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          {/* Iuran settings */}
          {canManageCommunityFields && (f.roles || ['warga']).includes('warga') && (
            <div className="field" id="warga-bagian-iuran">
              <label className="lbl">Pengaturan Iuran</label>
              <div style={{ padding: '8px 0 12px', borderBottom: '1px solid #f1f5f9' }}>
                <label htmlFor="warga-iuran-mulai" style={{ display: 'block', fontSize: 13, fontWeight: 700, color: '#334155', marginBottom: 6 }}>Mulai ditagih iuran</label>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <input id="warga-iuran-mulai" type="month" value={iuranMulai} min={komunitasMulai || undefined}
                    onChange={e => setIuranMulai(e.target.value)} style={{ flex: 1 }} />
                  {iuranMulai && <button type="button" className="btn-ghost" style={{ padding: '10px 12px', fontSize: 12 }} onClick={() => setIuranMulai('')}>Kosongkan</button>}
                </div>
                <div style={{ fontSize: 11, color: '#64748b', marginTop: 4 }}>
                  Untuk warga baru, atau yang sudah bayar di muka. Contoh: sudah lunas sampai Maret, pilih April.{komunitasMulai ? ` Kosong = ikut mulai komunitas (${fmtMonth(komunitasMulai)}).` : ''}
                </div>
              </div>
              {ji.map(j => (
                <div key={j.id} style={{ padding: '10px 0', borderBottom: '1px solid #f1f5f9' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 10, flex: 1, cursor: 'pointer', fontSize: 13, fontWeight: 600 }}>
                    <input type="checkbox" checked={f.iuran[j.id]?.aktif !== false} onChange={e => toggleIuran(j, e.target.checked)} />
                    {j.nama}
                  </label>
                  {f.iuran[j.id]?.aktif !== false && (
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 3 }}>
                      <RupiahInput
                        inputMode="numeric"
                        value={f.iuran[j.id]?.nominal || ''}
                        onChange={e => setF(p => ({ ...p, iuran: { ...p.iuran, [j.id]: { ...p.iuran[j.id], nominal: e.target.value ? +e.target.value : '' } } }))}
                        placeholder={resolveIuranNominal({}, j) > 0 ? fmt(resolveIuranNominal({}, j)) : 'Nominal/bln'}
                        style={{ width: 110, padding: '4px 8px', fontSize: 12, border: '1px solid #e2e8f0', borderRadius: 6 }}
                      />
                      {resolveIuranNominal({}, j) > 0 && (
                        <span style={{ fontSize: 10, color: '#94a3b8', fontWeight: 600 }}>
                          kosong = {fmt(resolveIuranNominal({}, j))}
                        </span>
                      )}
                    </div>
                  )}
                </div>
                {f.iuran[j.id]?.aktif !== false && f.iuran[j.id]?.lama?.length > 0 && (
                  <div style={{ fontSize: 12, color: '#92400e', marginTop: 6, paddingLeft: 34 }}>Tunggakan buku lama: {f.iuran[j.id].lama.map(m => fmtMonth(m)).join(', ')}</div>
                )}
                {f.iuran[j.id]?.aktif !== false && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 6, paddingLeft: 34, flexWrap: 'wrap' }}>
                    <label htmlFor={`mulai-${j.id}`} style={{ fontSize: 12, color: '#64748b', fontWeight: 600 }}>Mulai bulan</label>
                    <input
                      id={`mulai-${j.id}`}
                      type="month"
                      value={f.iuran[j.id]?.mulai || ''}
                      min={mulaiUmum || undefined}
                      onChange={e => setJenisMulai(j, e.target.value)}
                      style={{ width: 150, padding: '4px 8px', fontSize: 12, border: '1px solid #e2e8f0', borderRadius: 6 }}
                    />
                    {f.iuran[j.id]?.mulai ? (
                      <button type="button" onClick={() => setJenisMulai(j, '')} style={{ border: 'none', background: 'none', padding: 0, fontSize: 11, color: '#e11d48', fontWeight: 700, cursor: 'pointer' }}>Kosongkan</button>
                    ) : (
                      <span style={{ fontSize: 10, color: '#94a3b8', fontWeight: 600 }}>kosong = ikut mulai warga{mulaiUmum ? ` (${fmtMonth(mulaiUmum)})` : ''}</span>
                    )}
                  </div>
                )}
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {isPenabung && (
        <>
          <div className="field"><label className="lbl">Username (boleh kosong)</label><input type="text" value={f.hp} onChange={e => setF(p => ({ ...p, hp: e.target.value }))} placeholder="Username" /></div>
          <div className="field"><label className="lbl">Alamat</label><input type="text" value={f.alamat} onChange={e => setF(p => ({ ...p, alamat: e.target.value }))} placeholder="Alamat..." /></div>
          <div className="field"><label className="lbl">Tujuan Menabung</label><input type="text" value={f.nama_tabungan} onChange={e => setF(p => ({ ...p, nama_tabungan: e.target.value }))} placeholder="Beli motor, liburan..." /></div>
          <div className="field"><label className="lbl">Target Nominal (opsional)</label><RupiahInput inputMode="numeric" value={f.target_nominal} onChange={e => setF(p => ({ ...p, target_nominal: e.target.value }))} placeholder="0" /></div>
        </>
      )}

      {canManageCommunityFields && !tanpaApp && (
        <div className="field">
          <label className="lbl">{data?.id ? 'Atur Ulang Password (opsional)' : 'Password Login'}</label>
          <input
            type="text"
            autoComplete="off"
            value={f.password}
            onChange={e => setF(p => ({ ...p, password: e.target.value }))}
            placeholder={data?.id ? 'Kosongkan jika tidak diubah' : 'Kosongkan untuk password awal 123456'}
          />
          <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 3 }}>
            {data?.id
              ? 'Password warga tidak bisa dilihat. Isi password baru (min. 6 karakter) hanya jika warga lupa password.'
              : 'Username dan password berlaku untuk semua komunitas yang diikuti akun ini.'}
          </div>
          {data?.id && f.password && (
            <div style={{ marginTop: 10 }}>
              <label className="lbl">Password Anda (admin)</label>
              <input
                type="password"
                autoComplete="current-password"
                value={f.admin_password}
                onChange={e => setF(p => ({ ...p, admin_password: e.target.value }))}
                placeholder="Konfirmasi dengan password Anda"
              />
            </div>
          )}
        </div>
      )}

      {canManageCommunityFields && !isSelf && (
        <div style={{ marginBottom: 20 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <input type="checkbox" id="aktif-cb" checked={f.aktif !== false} onChange={e => setF(p => ({ ...p, aktif: e.target.checked }))} />
            <label htmlFor="aktif-cb" style={{ fontSize: 13, cursor: 'pointer', fontWeight: 600 }}>Status Aktif</label>
          </div>
          <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 6, paddingLeft: 26, lineHeight: 1.5 }}>
            Status aktif menandakan warga masih ikut dalam proses komunitas, seperti daftar warga, iuran, simpanan, dan fitur lain yang berlaku. Nonaktifkan jika warga sudah tidak bergabung, tetapi datanya masih perlu disimpan sebagai riwayat.
          </div>
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginTop: 20 }}>
        <button className="btn-ghost" onClick={onClose} disabled={menyimpan}>Batal</button>
        {(() => {
          const hasName = f.nama.trim() !== '';
          const hasHp = isPenabung || tanpaApp || f.hp.trim() !== '';
          const canSubmit = hasName && hasHp && !menyimpan;
          return (
            <button 
              className="btn-primary" 
              onClick={submit} 
              disabled={!canSubmit}
              style={{ 
                opacity: canSubmit ? 1 : 0.5, 
                cursor: canSubmit ? 'pointer' : 'not-allowed',
                filter: canSubmit ? 'none' : 'grayscale(0.5)'
              }}
            >
              {menyimpan ? 'Menyimpan…' : 'Simpan'}
            </button>
          );
        })()}
      </div>
    </div>
  );
}
