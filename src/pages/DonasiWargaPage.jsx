import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import useAppStore from '../store/appStore';
import { useShallow } from 'zustand/react/shallow';
import useAuthStore from '../store/authStore';
import { fmt, uid, resolveImageUrl } from '../utils';
import useUnggahBukti from '../lib/useUnggahBukti';
import RupiahInput from '../components/RupiahInput';
import BelumAdaRekening from '../components/BelumAdaRekening';
import { adaTujuanBayar } from '../lib/tujuanBayar';
import { lupakanKurban } from '../lib/kurbanRpc';
import { lupakanLelang } from '../lib/lelangRpc';
import { contohInfaq, danaInfaq, isMasjid, judulInfaq, susunInfaqJamaah } from '../lib/masjid';

export default function DonasiWargaPage() {
  const { settings, funds, txns, transferReports, kirimLaporanTransfer, deleteTransferReport } = useAppStore(useShallow(s => ({ settings: s.settings, funds: s.funds, txns: s.txns, transferReports: s.transferReports, kirimLaporanTransfer: s.kirimLaporanTransfer, deleteTransferReport: s.deleteTransferReport })));
  const { user } = useAuthStore();

  // Dari Lelang Amal atau Patungan Kurban masjid ({ judul, items, nama, kembali }): rincian dan nilainya sudah pasti, jadi langsung ke rekening.
  const navigate = useNavigate();
  const kiriman = useLocation().state?.lelang;
  const [lelang] = useState(() => (isMasjid(settings) && kiriman?.items?.length ? kiriman : null));
  const namaAsal = lelang?.nama || 'Lelang Amal';
  const alamatAsal = lelang?.kembali || '/lelang';
  const [step, setStep] = useState(lelang ? 'qris' : 'input'); // input → qris → upload → done
  const [nominalIsi, setNominal] = useState('');
  const [isian, setIsian] = useState({}); // masjid: { [id dana]: nominal }
  const [keterangan, setKeterangan] = useState('');
  const { bukti, mengunggah, galatUnggah, pilihFoto, pasangBukti, batalkanUnggah } = useUnggahBukti('danawarga/donations');
  const [mengirim, setMengirim] = useState(false);
  const [galatKirim, setGalatKirim] = useState('');
  const [reportId, setReportId] = useState(() => uid());

  const realWargaId = user?.warga_id || user?.id;
  const namaKomunitas = settings?.nama_komunitas || 'Komunitas';
  // Masjid: jamaah mengisi nilai per tujuan infaq, boleh beberapa sekaligus. Komunitas lain memakai dompet Donasi.
  const masjid = isMasjid(settings);
  const kata = masjid ? 'infaq' : 'donasi';
  const Kata = masjid ? 'Infaq' : 'Donasi';
  const pilihanDana = danaInfaq({ funds, txns, settings });
  const infaq = lelang ? { items: lelang.items, total: lelang.items.reduce((s, i) => s + i.nominal, 0) } : masjid ? susunInfaqJamaah({ isian, dana: pilihanDana, keterangan }) : null;
  const nominal = infaq ? String(infaq.total || '') : nominalIsi;
  const belumLengkap = !nominal || +nominal <= 0;
  const rincianInfaq = infaq && infaq.items.length > 0 && (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13 }}>
      {infaq.items.map(it => (
        <div key={it.meta.lelang_ikut_id || it.meta.kurban_peserta_id || it.meta.fund_id} style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
          <span style={{ color: '#475569', minWidth: 0, overflowWrap: 'anywhere', textAlign: 'left' }}>{lelang ? it.label : judulInfaq({ id: it.meta.fund_id, nama: it.meta.dana_nama })}</span>
          <span style={{ fontWeight: 800, color: '#1e293b', whiteSpace: 'nowrap' }}>{fmt(it.nominal)}</span>
        </div>
      ))}
    </div>
  );

  // Cek apakah sudah ada laporan donasi pending dari warga ini
  const pendingDonasi = (transferReports || []).filter(
    r => r.warga_id === realWargaId &&
    (r.status === 'MENUNGGU_KONFIRMASI' || r.status === 'DRAFT') &&
    (r.items || []).some(it => it.jenis === 'donasi')
  );

  const submitDonasi = async () => {
    if (mengirim || mengunggah) return;
    if (!bukti) return alert('Upload foto bukti transfer terlebih dahulu');
    if (!nominal || +nominal <= 0) return alert(`Masukkan nominal ${kata}`);

    const label = keterangan.trim() || `Donasi ${namaKomunitas}`;
    const item = {
      jenis: 'donasi',
      label,
      nominal: +nominal,
      meta: {}
    };

    const rec = {
      id: reportId,
      warga_id: realWargaId,
      nama: user?.nama || 'Warga',
      items: infaq ? infaq.items : [item],
      bukti,
      total: +nominal,
      status: 'MENUNGGU_KONFIRMASI',
      submitted_at: new Date().toISOString(),
      created_at: new Date().toISOString(),
    };

    setGalatKirim('');
    setMengirim(true);
    const hasil = await kirimLaporanTransfer(rec);
    setMengirim(false);
    if (!hasil.success) return setGalatKirim(hasil.msg);
    if (lelang) { lupakanLelang(); lupakanKurban(); navigate('.', { replace: true, state: null }); }
    setStep('done');
  };

  const hapusPending = (id) => {
    if (!window.confirm(`Hapus laporan ${kata} yang belum dikonfirmasi ini?`)) return;
    deleteTransferReport(id);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>

      {/* Header */}
      <div style={{
        background: 'linear-gradient(135deg, #f59e0b 0%, #d97706 50%, #b45309 100%)',
        borderRadius: 24, padding: '28px 24px', color: '#fff',
        position: 'relative', overflow: 'hidden',
        boxShadow: '0 20px 40px -10px rgba(245,158,11,0.4)',
        border: '1px solid rgba(255,255,255,0.2)'
      }}>
        <div style={{ position: 'absolute', top: -30, right: -20, width: 120, height: 120, background: 'rgba(255,255,255,0.15)', borderRadius: '50%', filter: 'blur(40px)' }} />
        <div style={{ position: 'absolute', bottom: -30, left: -10, width: 100, height: 100, background: 'rgba(255,255,255,0.1)', borderRadius: '50%', filter: 'blur(30px)' }} />
        <div style={{ position: 'relative', zIndex: 1 }}>
          <div style={{ fontSize: 36, marginBottom: 10 }}>🤲</div>
          <div style={{ fontSize: 20, fontWeight: 900, marginBottom: 6 }}>{lelang ? namaAsal : masjid ? 'Infaq / Donasi' : 'Donasi / Sumbangan'}</div>
          <div style={{ fontSize: 13, color: 'rgba(255,255,255,0.9)', lineHeight: 1.6 }}>
            {lelang ? 'Pembayaran Anda untuk' : masjid ? 'Salurkan infaq atau donasi Anda untuk' : 'Salurkan donasi atau sedekah Anda untuk kebaikan bersama di'} <strong>{namaKomunitas}</strong>.
          </div>
        </div>
      </div>

      {/* Pending Reports */}
      {pendingDonasi.length > 0 && !lelang && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {pendingDonasi.map(r => (
            <div key={r.id} className="card" style={{ padding: 16, border: r.catatan_admin ? '2px solid #fee2e2' : '1px solid #fde68a', background: r.catatan_admin ? '#fff8f8' : '#fffbeb', borderRadius: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10 }}>
                <div>
                  <div style={{ fontSize: 11, fontWeight: 900, color: '#92400e', textTransform: 'uppercase', marginBottom: 4 }}>Laporan {Kata} Aktif</div>
                  <div style={{ fontSize: 20, fontWeight: 900, color: '#1e293b' }}>{fmt(r.total)}</div>
                  <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>{(r.items || []).map((it, i) => <div key={i}>{it.label}{masjid && r.items.length > 1 ? ` · ${fmt(it.nominal)}` : ''}</div>)}</div>
                </div>
                <span style={{
                  padding: '4px 12px', borderRadius: 100, fontSize: 10, fontWeight: 900,
                  textTransform: 'uppercase',
                  background: r.status === 'DRAFT' ? '#fef9c3' : '#e0f2fe',
                  color: r.status === 'DRAFT' ? '#854d0e' : '#0369a1',
                }}>
                  {r.status === 'MENUNGGU_KONFIRMASI' ? 'Menunggu' : 'Draft'}
                </span>
              </div>

              {r.catatan_admin && (
                <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 10, padding: '10px 12px', marginBottom: 10, fontSize: 12, color: '#dc2626' }}>
                  ⚠️ <strong>Ditolak Admin:</strong> {r.catatan_admin}
                </div>
              )}

              {r.status === 'MENUNGGU_KONFIRMASI' && !r.catatan_admin && (
                <div style={{ fontSize: 12, color: '#0369a1', background: '#e0f2fe', padding: '8px 12px', borderRadius: 8, marginBottom: 10 }}>
                  ⏳ Laporan sedang menunggu konfirmasi Admin. Terima kasih!
                </div>
              )}

              <button
                onClick={() => hapusPending(r.id)}
                style={{ width: '100%', padding: '10px', background: r.catatan_admin ? '#dc2626' : '#f1f5f9', color: r.catatan_admin ? '#fff' : '#ef4444', border: r.catatan_admin ? 'none' : '1px solid #fee2e2', borderRadius: 10, fontWeight: 700, fontSize: 13, cursor: 'pointer' }}
              >
                {r.catatan_admin ? `Hapus & Buat ${Kata} Baru` : 'Batalkan Laporan'}
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Form Donasi — hanya tampil jika tidak ada pending */}
      {(pendingDonasi.length === 0 || lelang) && (
        <>
          {step === 'input' && (
            <div className="card" style={{ padding: masjid ? '24px 16px' : 24 }}>
              {masjid ? (
                <div style={{ marginBottom: 20 }}>
                  <div style={{ fontSize: 15, fontWeight: 800, color: '#1e293b' }}>Mau infaq untuk apa?</div>
                  <div style={{ fontSize: 13, color: '#64748b', lineHeight: 1.5, margin: '4px 0 6px' }}>Isi yang ingin Anda bayar. Boleh lebih dari satu, cukup sekali transfer.</div>
                  {pilihanDana.map(d => {
                    const terisi = Number(isian[d.id]) > 0;
                    return (
                      <div key={d.id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '12px 0', borderBottom: '1px solid #f1f5f9' }}>
                        <label htmlFor={`infaq-${d.id}`} style={{ flex: 1, minWidth: 0, cursor: 'pointer' }}>
                          <span style={{ display: 'block', fontSize: 14, fontWeight: 800, color: terisi ? '#92400e' : '#1e293b', lineHeight: 1.3, overflowWrap: 'anywhere' }}>{judulInfaq(d)}</span>
                          {contohInfaq(d) && <span style={{ display: 'block', fontSize: 12, color: '#64748b', lineHeight: 1.4, marginTop: 2 }}>{contohInfaq(d)}</span>}
                        </label>
                        <div style={{ position: 'relative', width: 'clamp(128px, 40vw, 160px)', flexShrink: 0 }}>
                          <span aria-hidden="true" style={{ position: 'absolute', left: 9, top: '50%', transform: 'translateY(-50%)', fontWeight: 800, color: '#92400e', fontSize: 13 }}>Rp</span>
                          <RupiahInput id={`infaq-${d.id}`} inputMode="numeric" value={isian[d.id] || ''} placeholder="0"
                            onChange={e => { const isi = e.target.value; setIsian(p => ({ ...p, [d.id]: isi })); }}
                            style={{ width: '100%', padding: '12px 8px 12px 27px', fontSize: 16, fontWeight: 700, textAlign: 'right', borderRadius: 12, border: `2px solid ${terisi ? '#f59e0b' : '#e2e8f0'}`, background: terisi ? '#fffbeb' : '#fff', boxSizing: 'border-box' }} />
                        </div>
                      </div>
                    );
                  })}
                  <div aria-live="polite" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', paddingTop: 14 }}>
                    <span style={{ fontSize: 14, fontWeight: 800, color: '#475569' }}>Total</span>
                    <span style={{ fontSize: 20, fontWeight: 900, color: '#b45309' }}>{fmt(+nominal || 0)}</span>
                  </div>
                </div>
              ) : (
              <>
              {/* Nominal */}
              <div style={{ marginBottom: 20 }}>
                <div style={{ fontSize: 13, fontWeight: 800, color: '#1e293b', marginBottom: 10 }}>Pilih Nominal {Kata}</div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 12 }}>
                  {[10000, 25000, 50000, 100000].map(n => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setNominal(String(n))}
                      style={{
                        padding: '12px 0', fontSize: 14, fontWeight: 800, borderRadius: 14, cursor: 'pointer',
                        background: nominal === String(n) ? 'linear-gradient(135deg, #f59e0b, #b45309)' : '#f8fafc',
                        border: `2px solid ${nominal === String(n) ? '#f59e0b' : '#e2e8f0'}`,
                        color: nominal === String(n) ? '#fff' : '#64748b',
                        transition: 'all 0.2s'
                      }}
                    >
                      {fmt(n)}
                    </button>
                  ))}
                </div>
                <div style={{ position: 'relative' }}>
                  <span style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', fontWeight: 800, color: '#92400e', fontSize: 13 }}>Rp</span>
                  <RupiahInput
                    inputMode="numeric"
                    value={nominal}
                    onChange={e => setNominal(e.target.value)}
                    placeholder="Nominal lainnya..."
                    style={{ width: '100%', padding: '12px 14px 12px 44px', fontSize: 15, fontWeight: 700, borderRadius: 14, border: '2px solid #e2e8f0', boxSizing: 'border-box', outline: 'none' }}
                  />
                </div>
              </div>
              </>
              )}

              {/* Keterangan */}
              <div style={{ marginBottom: 24 }}>
                <div style={{ fontSize: 13, fontWeight: 800, color: '#1e293b', marginBottom: 8 }}>
                  Keterangan / Peruntukan <span style={{ color: '#94a3b8', fontWeight: 600 }}>(Opsional)</span>
                </div>
                <textarea
                  value={keterangan}
                  onChange={e => setKeterangan(e.target.value)}
                  placeholder={masjid ? 'Contoh: untuk beli semen, atas nama almarhum ayah' : 'Contoh: Sedekah Jumat, Donasi Kerja Bakti 17 Agustus, dll...'}
                  rows={3}
                  style={{ width: '100%', padding: '12px 14px', fontSize: 13, borderRadius: 14, border: '2px solid #e2e8f0', boxSizing: 'border-box', resize: 'vertical', fontFamily: 'inherit', outline: 'none', lineHeight: 1.6 }}
                />
              </div>

              <button
                className="btn-primary btn-block"
                disabled={belumLengkap}
                style={{
                  padding: '16px', borderRadius: 16, fontSize: 15, fontWeight: 800,
                  background: 'linear-gradient(135deg, #f59e0b, #d97706)',
                  opacity: belumLengkap ? 0.5 : 1,
                  cursor: belumLengkap ? 'not-allowed' : 'pointer',
                  border: 'none', color: '#fff',
                  boxShadow: belumLengkap ? 'none' : '0 8px 20px -4px rgba(245,158,11,0.4)'
                }}
                onClick={() => setStep('qris')}
              >
                {belumLengkap ? 'Masukkan Nominal Terlebih Dahulu' : `Lanjutkan → ${fmt(+nominal)}`}
              </button>
            </div>
          )}

          {step === 'qris' && (
            <div className="card" style={{ padding: 24 }}>
              <div style={{ textAlign: 'center', marginBottom: 20 }}>
                <div style={{ fontSize: 13, fontWeight: 800, color: '#64748b', textTransform: 'uppercase', marginBottom: 4 }}>Total {lelang ? 'pembayaran' : Kata}</div>
                <div style={{ fontSize: 32, fontWeight: 900, color: '#d97706' }}>{fmt(+nominal)}</div>
                {keterangan && (
                  <div style={{ marginTop: 6, fontSize: 12, color: '#92400e', background: '#fef3c7', padding: '6px 14px', borderRadius: 100, display: 'inline-block', fontWeight: 700 }}>
                    📝 {keterangan}
                  </div>
                )}
              </div>

              {rincianInfaq && <div style={{ marginBottom: 16, padding: '12px 14px', background: '#f8fafc', borderRadius: 12 }}>{rincianInfaq}</div>}

              {/* QRIS */}
              {settings?.qris_image && (
                <div style={{ textAlign: 'center', marginBottom: 16 }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: '#64748b', marginBottom: 8 }}>Scan QRIS</div>
                  <img
                    src={resolveImageUrl(settings.qris_image)}
                    style={{ width: '100%', maxWidth: 220, height: 'auto', margin: '0 auto', display: 'block', borderRadius: 16, border: '3px solid #fde68a', boxShadow: '0 8px 20px rgba(0,0,0,0.08)' }}
                    alt="QRIS"
                  />
                </div>
              )}

              {/* Rekening */}
              {settings?.rek_aktif && settings?.rek_nomor && (
                <div style={{ background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 14, padding: '14px 16px', marginBottom: 16 }}>
                  <div style={{ fontSize: 11, fontWeight: 800, color: '#92400e', marginBottom: 6, textTransform: 'uppercase' }}>🏦 Transfer Rekening</div>
                  <div style={{ fontSize: 14, fontWeight: 900, color: '#1e293b' }}>{settings.rek_bank}</div>
                  <div style={{ fontSize: 20, fontWeight: 900, color: '#1e293b', letterSpacing: '1px', margin: '3px 0' }}>{settings.rek_nomor}</div>
                  <div style={{ fontSize: 12, color: '#64748b' }}>a.n. {settings.rek_nama}</div>
                </div>
              )}

              {adaTujuanBayar(settings) ? (
                <div style={{ fontSize: 12, color: '#64748b', textAlign: 'center', marginBottom: 16 }}>
                  Transfer tepat <strong style={{ color: '#d97706' }}>{fmt(+nominal)}</strong> sesuai nominal di atas
                </div>
              ) : <BelumAdaRekening kerangka />}

              <button className="btn-primary btn-block" style={{ background: 'linear-gradient(135deg, #f59e0b, #d97706)', border: 'none', borderRadius: 14, padding: '14px', fontWeight: 800, color: '#fff', marginBottom: 8, ...(adaTujuanBayar(settings) ? {} : { opacity: 0.45, cursor: 'not-allowed', filter: 'grayscale(1)' }) }} disabled={!adaTujuanBayar(settings)}
                onClick={() => setStep('upload')}>
                Sudah Transfer → Upload Bukti
              </button>
              <button className="btn-ghost btn-block" onClick={() => (lelang ? navigate(alamatAsal) : setStep('input'))}>{lelang ? `← Kembali ke ${namaAsal}` : '← Ubah Nominal'}</button>
            </div>
          )}

          {step === 'upload' && (
            <div className="card" style={{ padding: 24 }}>
              <div style={{ fontSize: 15, fontWeight: 800, marginBottom: 6 }}>📎 Upload Bukti Transfer</div>
              <div style={{ fontSize: 13, color: '#64748b', marginBottom: 20 }}>
                Upload foto bukti transfer agar Admin dapat memverifikasi {kata} Anda sebesar <strong style={{ color: '#d97706' }}>{fmt(+nominal)}</strong>.
              </div>

              {bukti && !mengunggah && (
                <div style={{ marginBottom: 16, borderRadius: 14, overflow: 'hidden', border: '2px solid #fde68a' }}>
                  <img src={resolveImageUrl(bukti, 'thumb')} style={{ width: '100%', display: 'block' }} alt="Bukti" />
                </div>
              )}

              <label style={{
                display: 'block', border: '2px dashed #fde68a', borderRadius: 16,
                padding: '30px', textAlign: 'center', cursor: 'pointer', marginBottom: 20,
                background: bukti ? '#fffbeb' : '#f8fafc', transition: 'all 0.2s'
              }}>
                <div style={{ fontSize: 36, marginBottom: 8 }}>📷</div>
                <div style={{ fontSize: 14, fontWeight: 700, color: '#475569' }}>{mengunggah ? 'Mengunggah foto...' : (bukti ? 'Ganti Foto Bukti' : 'Pilih Foto Bukti Transfer')}</div>
                <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 4 }}>JPG, PNG, maks. 2MB</div>
                <input type="file" accept="image/*" style={{ display: 'none' }} disabled={mengirim} onChange={e => {
                  if (e.target.files[0]?.size > 2 * 1024 * 1024) { e.target.value = ''; return alert('Foto terlalu besar, maks 2MB'); }
                  pilihFoto(e);
                }} />
              </label>

              {(galatUnggah || galatKirim) && (
                <div className="alert-w" role="alert" style={{ fontSize: 12, lineHeight: 1.5, marginBottom: 12 }}>{galatUnggah || galatKirim}</div>
              )}
              <button
                className="btn-primary btn-block"
                disabled={!bukti || mengunggah || mengirim}
                style={{
                  padding: '16px', borderRadius: 16, fontWeight: 800,
                  background: bukti ? 'linear-gradient(135deg, #f59e0b, #d97706)' : '#e2e8f0',
                  color: bukti ? '#fff' : '#94a3b8', border: 'none',
                  cursor: bukti ? 'pointer' : 'not-allowed',
                  marginBottom: 8,
                  boxShadow: bukti ? '0 8px 20px -4px rgba(245,158,11,0.4)' : 'none'
                }}
                onClick={submitDonasi}
              >
                {mengirim ? 'Mengirim...' : mengunggah ? 'Tunggu foto selesai...' : bukti ? `🤲 Kirim Laporan ${Kata}` : 'Silakan Upload Bukti Dulu'}
              </button>
              <button className="btn-ghost btn-block" disabled={mengirim} onClick={() => { batalkanUnggah(); setGalatKirim(''); setStep('qris'); }}>← Kembali</button>
            </div>
          )}
        </>
      )}

      {/* Done */}
      {step === 'done' && (
        <div className="card" style={{ textAlign: 'center', padding: '40px 24px' }}>
          <div style={{ fontSize: 64, marginBottom: 16 }}>🌟</div>
          <div style={{ fontSize: 22, fontWeight: 900, color: '#d97706', marginBottom: 12 }}>
            Terima Kasih Banyak!
          </div>
          <div style={{ fontSize: 14, color: '#64748b', lineHeight: 1.7, marginBottom: 28 }}>
            Laporan {kata} Anda telah dikirim dan sedang menunggu konfirmasi Admin.
            Semoga kebaikan Anda membawa berkah bagi seluruh {masjid ? 'jamaah' : 'warga'} <strong>{namaKomunitas}</strong>. 🤲
          </div>
          <div style={{
            background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 16, padding: '16px',
            marginBottom: 24, textAlign: 'left'
          }}>
            <div style={{ fontSize: 11, color: '#92400e', fontWeight: 800, textTransform: 'uppercase', marginBottom: 8 }}>Rincian {Kata}</div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 4 }}>
              <span style={{ color: '#64748b' }}>Nominal</span>
              <span style={{ fontWeight: 800, color: '#d97706' }}>{fmt(+nominal)}</span>
            </div>
            {rincianInfaq && <div style={{ margin: '8px 0', paddingTop: 8, borderTop: '1px solid #fde68a' }}>{rincianInfaq}</div>}
            {keterangan && (
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
                <span style={{ color: '#64748b' }}>Keterangan</span>
                <span style={{ fontWeight: 700, color: '#1e293b', textAlign: 'right', maxWidth: '60%' }}>{keterangan}</span>
              </div>
            )}
          </div>
          <button
            className="btn-primary"
            style={{
              padding: '12px 30px', borderRadius: 14, fontWeight: 800,
              background: 'linear-gradient(135deg, #f59e0b, #d97706)', border: 'none', color: '#fff'
            }}
            onClick={() => { if (lelang) return navigate(alamatAsal); setStep('input'); setReportId(uid()); pasangBukti(''); setNominal(''); setKeterangan(''); setIsian({}); }}
          >
            {lelang ? `Kembali ke ${namaAsal}` : `Kembali ke Halaman ${Kata}`}
          </button>
        </div>
      )}
    </div>
  );
}
