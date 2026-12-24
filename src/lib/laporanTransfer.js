// ── Laporan transfer milik warga: draf & kirim ─────────────────────
// Warga hanya boleh menulis laporan yang di server masih DRAFT (atau belum ada). Laporan yang
// sudah menunggu/diproses pengurus tidak pernah dikembalikan jadi draf oleh tulisan yang
// terlambat (unggahan foto lama, percobaan ulang, HP kedua).
// ──────────────────────────────────────────────────────────────────

export const BATAS_TUNGGU_LAPORAN_MS = 20000;
export const PESAN_LAPORAN_BELUM_TERKIRIM = 'Laporan BELUM terkirim ke pengurus (koneksi bermasalah). Isian dan foto masih tersimpan di sini. Periksa sinyal, lalu tekan Kirim lagi.';

// Mengembalikan { status, sudahAda }. sudahAda: server sudah punya versi yang lebih maju.
export async function tulisLaporanWarga(client, laporan) {
  const { id, tenant_id: tenantId } = laporan;
  const tabel = () => client.from('transfer_reports');
  for (let coba = 0; coba < 2; coba += 1) {
    const ubah = await tabel().update(laporan).eq('id', id).eq('tenant_id', tenantId).eq('status', 'DRAFT').select('id');
    if (ubah.error) throw ubah.error;
    if (ubah.data?.length) return { status: laporan.status, sudahAda: false };

    const cek = await tabel().select('id, status').eq('id', id).eq('tenant_id', tenantId).maybeSingle();
    if (cek.error) throw cek.error;
    if (cek.data && cek.data.status !== 'DRAFT') return { status: cek.data.status, sudahAda: true };

    if (!cek.data) {
      const baru = await tabel().insert(laporan);
      if (!baru.error) return { status: laporan.status, sudahAda: false };
      // Tulisan lain dengan id yang sama masuk lebih dulu: periksa ulang.
      if (baru.error.code !== '23505') throw baru.error;
    }
  }
  throw new Error('Laporan belum dapat disimpan');
}

export const denganBatasWaktu = (janji, ms = BATAS_TUNGGU_LAPORAN_MS) => {
  let jam;
  return Promise.race([
    janji,
    new Promise((_, tolak) => { jam = setTimeout(() => tolak(new Error('Terlalu lama menunggu server')), ms); }),
  ]).finally(() => clearTimeout(jam));
};

// Memasang satu laporan ke daftar: mengganti yang id-nya sama, atau menambah di depan.
export const pasangLaporan = (daftar, laporan) => {
  const list = Array.isArray(daftar) ? daftar : [];
  return list.some(r => r.id === laporan.id)
    ? list.map(r => (r.id === laporan.id ? { ...r, ...laporan } : r))
    : [laporan, ...list];
};

// Isian setoran tabungan dari item draf, supaya "Ubah Item" menampilkan nominal semula.
export const setoranDariItem = (items = []) => {
  const isian = {};
  (items || []).forEach(it => {
    const kunci = it?.jenis === 'tabungan_keluarga' ? 'keluarga'
      : it?.jenis === 'simpanan_goal' ? it.meta?.goal_id
        : it?.jenis === 'simpanan' ? it.meta?.target_warga_id
          : '';
    if (kunci) isian[kunci] = String(Number(it.nominal) || '');
  });
  return isian;
};
