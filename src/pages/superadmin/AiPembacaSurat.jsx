import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { clearSuperadminSession, readSuperadminSession, superadminAiSurat } from '../../lib/passwordAuth';
import { kecilkanFoto, tesPenyedia } from '../../lib/surat/suratAi';
import { KOP_KOSONG, nilaiContoh, periksaTemplate } from '../../lib/surat/template';
import { todayStr } from '../../utils';
import ProgresBaca from '../../components/surat/ProgresBaca';
import KertasSurat from '../../components/surat/KertasSurat';
import '../../components/TamuForm.css';
import '../../components/datawarga/DataWarga.css';
import '../../components/surat/Surat.css';

const KOSONG = { alamat: '', model: '', berpikir: '', kunci: '' };
const PENYEDIA = [['Google Gemini', 'https://generativelanguage.googleapis.com/v1beta/openai'], ['NVIDIA', 'https://integrate.api.nvidia.com/v1'], ['OpenAI', 'https://api.openai.com/v1']];
const PIKIR = [['', 'Ikut bawaan penyedia'], ['none', 'Tanpa berpikir'], ['minimal', 'Sangat rendah'], ['low', 'Rendah (untuk Gemini)'], ['medium', 'Sedang'], ['high', 'Tinggi (lambat)']];

// Surat karangan untuk mencoba penyedia tanpa mencari foto dulu.
const fotoContoh = () => new Promise((ok, gagal) => {
  const k = document.createElement('canvas'); k.width = 1000; k.height = 1300;
  const c = k.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, 1000, 1300); c.fillStyle = '#111';
  const tulis = (t, x, y, u = 24, rata = 'left', tebal = '') => { c.font = `${tebal} ${u}px "Times New Roman", serif`; c.textAlign = rata; c.fillText(t, x, y); };
  tulis('RUKUN TETANGGA 03 RUKUN WARGA 07', 500, 90, 30, 'center', 'bold'); tulis('KELURAHAN SUKAMAJU KECAMATAN CIPTA KARYA', 500, 130, 30, 'center', 'bold'); tulis('KOTA CONTOHREJO', 500, 170, 30, 'center', 'bold');
  c.fillRect(90, 192, 820, 3); tulis('SURAT KETERANGAN USAHA', 500, 260, 30, 'center', 'bold'); tulis('Nomor : ......... / RT.03 / ......... / 2026', 500, 298, 24, 'center');
  tulis('Yang bertanda tangan di bawah ini Ketua RT 03 RW 07, menerangkan bahwa :', 90, 370);
  ['Nama', 'NIK', 'Tempat, tanggal lahir', 'Alamat', 'Nama usaha', 'Berdiri sejak tahun'].forEach((x, i) => { tulis(x, 90, 430 + i * 46); tulis(': ..............................................................', 380, 430 + i * 46); });
  tulis('Benar warga tersebut memiliki usaha di lingkungan kami.', 90, 740); tulis('Contohrejo, ........................ 2026', 660, 850, 24, 'center'); tulis('Ketua RT 03', 660, 885, 24, 'center'); tulis('( ................................. )', 660, 1040, 24, 'center');
  k.toBlob(b => (b ? ok(b) : gagal(new Error('gambar'))), 'image/jpeg', 0.85);
});

function Penyedia({ urutan, lama, onAtur, onHabis }) {
  const [f, setF] = useState({ ...KOSONG, ...(lama && { alamat: lama.alamat, model: lama.model, berpikir: lama.berpikir }) });
  const [pesan, setPesan] = useState(null); // { ok, teks, rinci }
  const [hasil, setHasil] = useState(null);
  const [sibuk, setSibuk] = useState('');
  const id = n => `ai-${urutan}-${n}`;
  const isi = x => { setPesan(null); setF(s => ({ ...s, ...x })); };
  const berubah = f.kunci !== '' || ['alamat', 'model', 'berpikir'].some(k => f[k] !== (lama?.[k] ?? ''));
  const nilai = useMemo(() => hasil && nilaiContoh(hasil.template, hasil.kopTes, todayStr()), [hasil]);

  const simpan = async data => {
    setSibuk('simpan'); setPesan(null);
    const h = await onAtur({ urutan, ...data });
    setSibuk('');
    if (!h) return;
    setPesan({ ok: h.ok, teks: h.ok ? (data.hapus ? 'Penyedia dihapus.' : 'Tersimpan. Tekan Tes untuk mencobanya.') : h.error });
    if (h.ok) setF(data.hapus ? KOSONG : { ...KOSONG, ...h.penyedia[urutan], kunci: '' });
  };
  const tes = async berkas => {
    setSibuk('tes'); setPesan(null); setHasil(null);
    let foto;
    try { foto = berkas ? await kecilkanFoto(berkas) : await fotoContoh(); } catch { setSibuk(''); setPesan({ ok: false, teks: 'Foto itu tidak bisa dibuka.' }); return; }
    const h = await tesPenyedia(readSuperadminSession()?.token || '', urutan, foto);
    setSibuk('');
    if (h.unauthorized) { onHabis(); return; }
    const detik = h.ms ? ` dalam ${(h.ms / 1000).toFixed(1)} detik` : '';
    if (!h.ok) { setPesan({ ok: false, teks: h.pesan, rinci: h.rinci }); return; }
    const ingat = periksaTemplate(h.template).ingat;
    setPesan({ ok: true, teks: `Berhasil dibaca${detik}. Bandingkan hasil di bawah dengan fotonya.`, rinci: ingat.join(' ') });
    setHasil({ template: h.template, kopTes: { ...KOP_KOSONG, ...h.kop, ketua_rt: '', ketua_rw: '', logo: '' }, url: URL.createObjectURL(foto) });
  };
  return (
    <section className="dw-panel tm-form" style={{ marginTop: 14 }}>
      <div className="sr-blok"><h3>{urutan === 'utama' ? 'Penyedia utama' : 'Cadangan'}</h3><span className={`dw-tag${lama?.ada_kunci ? ' tm-ok' : ''}`}>{lama?.ada_kunci ? 'Terpasang' : 'Belum diisi'}</span></div>
      <div className="tm-isian"><label htmlFor={id('alamat')}>Alamat API</label><input id={id('alamat')} type="url" autoComplete="off" spellCheck="false" maxLength={300} placeholder="https://..." value={f.alamat} onChange={e => isi({ alamat: e.target.value.trim() })} />
        <span className="sr-cepat">{PENYEDIA.map(([n, a]) => <button key={n} type="button" onClick={() => isi({ alamat: a })}>{n}</button>)}</span></div>
      <div className="tm-isian"><label htmlFor={id('model')}>Nama model <small>(harus bisa membaca gambar)</small></label><input id={id('model')} autoComplete="off" autoCapitalize="none" spellCheck="false" maxLength={150} value={f.model} onChange={e => isi({ model: e.target.value.trim() })} /></div>
      <div className="tm-isian"><label htmlFor={id('pikir')}>Tingkat berpikir</label><select id={id('pikir')} value={f.berpikir} onChange={e => isi({ berpikir: e.target.value })}>{PIKIR.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>
      <div className="tm-isian"><label htmlFor={id('kunci')}>Kunci API {lama?.ada_kunci && <small>(kosongkan bila tidak diganti)</small>}</label><input id={id('kunci')} type="password" autoComplete="new-password" maxLength={4000} placeholder={lama?.ada_kunci ? 'Sudah tersimpan' : 'Tempel kunci di sini'} value={f.kunci} onChange={e => isi({ kunci: e.target.value.trim() })} /></div>
      {pesan && <div className={pesan.ok ? 'dw-info' : 'tm-galat'} role={pesan.ok ? 'status' : 'alert'}>{pesan.teks}{pesan.rinci && <small style={{ display: 'block', marginTop: 6, overflowWrap: 'anywhere' }}>{pesan.rinci}</small>}</div>}
      {sibuk === 'tes' && <ProgresBaca />}
      <button type="button" className="dw-btn main" disabled={Boolean(sibuk) || !berubah} onClick={() => simpan(f)}>{sibuk === 'simpan' ? 'Menyimpan...' : 'Simpan'}</button>
      {lama?.ada_kunci && !berubah && <div className="dt-dua"><button type="button" className="dw-btn ghost" disabled={Boolean(sibuk)} onClick={() => tes()}>Tes surat contoh</button><label className="dw-btn ghost sr-pilih-foto" aria-disabled={Boolean(sibuk)}>Tes foto sendiri<input type="file" accept="image/*" disabled={Boolean(sibuk)} onChange={e => { const b = e.target.files?.[0]; e.target.value = ''; if (b) tes(b); }} /></label></div>}
      {hasil && <><img className="sr-foto" src={hasil.url} alt="Foto yang dites" /><KertasSurat template={hasil.template} kop={hasil.kopTes} nilai={nilai} tandai /></>}
      {lama && <button type="button" className="dt-tautan buang" disabled={Boolean(sibuk)} onClick={() => { if (window.confirm('Hapus penyedia ini beserta kuncinya?')) simpan({ hapus: true }); }}>Hapus penyedia ini</button>}
    </section>
  );
}

// Penyedia AI untuk membaca foto surat (SQL 66). Kunci disimpan di Vault dan tidak pernah dikirim balik ke halaman ini.
export default function AiPembacaSurat() {
  const navigate = useNavigate();
  const [d, setD] = useState(null);
  const habis = () => { clearSuperadminSession(); navigate('/superadmin/login', { replace: true }); };
  const panggil = async data => {
    const h = await superadminAiSurat(readSuperadminSession()?.token || '', data);
    if (h?.unauthorized) { habis(); return null; }
    if (h?.ok || !data) setD(h);
    return h;
  };
  useEffect(() => {
    let batal = false;
    superadminAiSurat(readSuperadminSession()?.token || '').then(h => { if (batal) return; if (h?.unauthorized) habis(); else setD(h); });
    return () => { batal = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div style={{ background: '#fff', color: '#0f172a', borderRadius: 24, padding: '24px 16px', border: '1px solid rgba(0,0,0,.05)' }}>
      <h3 style={{ fontSize: 18, fontWeight: 800, margin: '0 0 8px', color: '#1e293b' }}>AI Pembaca Surat</h3>
      <p style={{ fontSize: 13, color: '#64748b', lineHeight: 1.6, margin: 0 }}>
        Dipakai admin komunitas sekali saja saat membuat template dari foto surat kosong. Bila penyedia utama gagal, cadangan yang dipakai. Tanpa penyedia, pilihan foto tidak tampil di admin.
      </p>
      {!d ? <p className="dw-info" role="status" style={{ marginTop: 14 }}>Memuat...</p> : !d.ok ? <p className="tm-galat" role="alert" style={{ marginTop: 14 }}>{d.missingRpc ? 'SQL 66 belum dijalankan di Supabase.' : d.error}</p> : (
        <>
          {d.pakai && d.pakai.berhasil + d.pakai.gagal > 0 && <p className="dw-info" style={{ marginTop: 14 }}>30 hari terakhir: {d.pakai.berhasil} foto terbaca, {d.pakai.gagal} gagal.</p>}
          {['utama', 'cadangan'].map(u => <Penyedia key={u} urutan={u} lama={d.penyedia[u]} onAtur={panggil} onHabis={habis} />)}
        </>
      )}
    </div>
  );
}
