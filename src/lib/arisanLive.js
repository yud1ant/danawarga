// Kocokan arisan live (SQL 61). Ruang sementara: pemenang resmi tetap hanya disimpan lewat drawWinner.
import { panggil } from './linkBukti';

export const PUTAR_MS = 7000;
export const PUTARAN_LIVE = 14; // jumlah putaran botol yang sama di semua HP

const PESAN = {
  ditolak: 'Live belum bisa dipakai di HP ini. Keluar lalu login lagi. Kocokan tetap bisa dilakukan tanpa live.',
  dipakai: 'Pengurus lain sedang membuka kocokan arisan ini. Tunggu sampai selesai, lalu tekan tombol di bawah bila perlu mengocok dari HP ini.',
  berakhir: 'Kocokan arisan ini sudah dibuka di HP lain. Cukup satu HP yang mengocok.',
  berjalan: 'Kocokan sebelumnya masih tampil di HP peserta. Tunggu beberapa detik, lalu coba lagi.',
  hilang: 'Grup arisan ini belum tersimpan di server. Kocokan tetap bisa dilakukan tanpa live.',
  belum_siap: 'Live belum aktif di server. Kocokan tetap bisa dilakukan tanpa live.',
  gagal: 'Live tidak tersambung. Kocokan tetap bisa dilakukan tanpa live.',
};

// Waktu mulai dihitung dari sisa waktu di server, jadi jam HP yang salah tidak berpengaruh.
export const terapkanWaktu = (live, dikirim, diterima) => (live ? {
  ...live,
  mulaiPada: live.mulai_ms == null ? null : diterima - (diterima - dikirim) / 2 + Number(live.mulai_ms),
} : null);

const jalankan = async (fungsi, isi) => {
  const dikirim = Date.now();
  try {
    const data = await panggil(fungsi, isi);
    const diterima = Date.now();
    if (!data?.ok) return { ok: false, alasan: data?.alasan || 'gagal', pesan: PESAN[data?.alasan] || PESAN.gagal };
    const waktu = l => terapkanWaktu(l, dikirim, diterima);
    return { ok: true, live: Array.isArray(data.live) ? data.live.map(waktu) : waktu(data.live) };
  } catch (error) {
    console.warn('[Kocokan live]', fungsi, error?.message || error);
    const alasan = error?.code === 'PGRST202' ? 'belum_siap' : 'gagal';
    return { ok: false, alasan, pesan: PESAN[alasan] };
  }
};

export const aturLive = (tenant, arisan, sesi, aksi, data = {}) => jalankan('dw_arisan_live_atur', { p_tenant: tenant, p_arisan: arisan, p_sesi: sesi, p_aksi: aksi, p_data: data });
export const lihatLive = tenant => jalankan('dw_arisan_live_lihat', { p_tenant: tenant });

// siap | mundur | putar | tunggu (menunggu pengesahan) | sah | ulang
export const tahapLive = (live, kini) => {
  if (!live) return null;
  if (live.status !== 'putar') return live.status;
  if (kini < live.mulaiPada) return 'mundur';
  return kini < live.mulaiPada + PUTAR_MS ? 'putar' : 'tunggu';
};

// Jeda sebelum HP peserta bertanya lagi ke server.
export const jedaLive = (daftar, kini) => Math.min(10000, ...(daftar || []).map(l => {
  const tahap = tahapLive(l, kini);
  if (tahap === 'sah') return 10000;
  if (tahap === 'mundur') return Math.max(200, Math.min(3000, l.mulaiPada - kini + 150));
  if (tahap === 'putar' && !l.tiket) return 300;
  return 3000;
}));

// Alasan yang berarti ada HP lain yang memegang kocokan ini, jadi HP ini tidak boleh ikut mengocok.
export const kocokanDipegangLain = r => !!r && !r.ok && ['dipakai', 'berakhir'].includes(r.alasan);

export const kunciLive = l => `${l.sesi}-${l.putaran}`;

// Memilih satu kocokan bila beberapa grup tayang bersamaan. Yang berputar didahulukan;
// hasil sah hanya untuk yang tadi menonton dan tidak menutupi kocokan lain.
export const pilihLive = (daftar, idArisan, kini, { ditonton = [], ditutup = [] } = {}) => {
  const nilai = l => {
    const kunci = kunciLive(l), tahap = tahapLive(l, kini);
    if (tahap === 'sah') return ditonton.includes(kunci) && !ditutup.includes(kunci) ? 2 : null;
    if (ditutup.includes(kunci)) return 4;
    return { mundur: 0, putar: 0, tunggu: 1 }[tahap] ?? 3;
  };
  return (daftar || []).filter(l => idArisan.includes(l.arisan_id))
    .map(l => ({ l, n: nilai(l), lama: ditonton.includes(kunciLive(l)) ? 0 : 1 }))
    .filter(x => x.n !== null)
    .sort((a, b) => a.n - b.n || a.lama - b.lama)[0]?.l || null;
};

export const pemenangLive = live => (live?.tiket ? (live.peserta || []).find(p => p.id === live.tiket) || null : null);
