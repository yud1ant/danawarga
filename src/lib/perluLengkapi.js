// Ada tidaknya data keluarga yang perlu dilengkapi, diingat di HP supaya pemberitahuannya langsung
// tampil di tempatnya dan layar tidak bergeser. Hanya jumlahnya; isian keluarga tidak pernah disimpan di HP.
const kunci = (tenant, akun) => `dw_data_warga_perlu_${tenant}_${akun}`;

// { isi: belum pernah mengisi, baru: jumlah kolom baru } atau null bila tidak ada yang perlu.
export const hitungPerlu = h => (h?.ok && h.aktif && h.warga_id && (!h.keluarga || h.baru > 0) ? { isi: !h.keluarga, baru: Number(h.baru) || 0 } : null);

// Nama kolom yang baru diminta dari warga setelah admin menyimpan; kosong bila tidak ada yang bertambah.
export const kolomBaruDiminta = (lama, sesudah) => {
  const dulu = new Set((lama || []).filter(k => k.aktif).map(k => k.id));
  return sesudah.filter(k => k.aktif && !dulu.has(k.id)).map(k => k.label);
};

const sebut = diminta => (diminta.length > 3 ? `${diminta.length} data baru` : diminta.join(', '));

// Isi pop-up admin dan notifikasi HP warga. Hanya nama kolomnya, tidak pernah isi data keluarga.
export const teksDiminta = ({ pertama, diminta }) => (pertama
  ? { admin: 'Pemberitahuan untuk mengisi data keluarga sudah tampil di Home aplikasi warga.', judul: '📝 Isi data keluarga', isi: 'Pengurus meminta data keluarga Anda. Ketuk untuk mengisi.' }
  : { admin: `Pemberitahuan untuk melengkapi ${sebut(diminta)} sudah tampil di Home aplikasi warga.`, judul: '📝 Lengkapi data keluarga', isi: `Pengurus meminta ${sebut(diminta)}. Ketuk untuk melengkapi.` });

// Hasil kirim notifikasi HP, dikatakan apa adanya kepada admin.
export const teksHasilHp = hp => {
  if (!hp) return 'Mengirim notifikasi HP…';
  if (hp.jumlah > 0) return `Notifikasi HP terkirim ke ${hp.jumlah} perangkat.`;
  return hp.kosong ? 'Belum ada warga yang menyalakan notifikasi HP.' : 'Notifikasi HP belum terkirim.';
};

export const bacaPerlu = (tenant, akun) => {
  try {
    const p = JSON.parse(localStorage.getItem(kunci(tenant, akun)) || 'null');
    return p && (p.isi === true || p.baru > 0) ? { isi: p.isi === true, baru: Number(p.baru) || 0 } : null;
  } catch {
    return null;
  }
};

export const simpanPerlu = (tenant, akun, perlu) => {
  if (!tenant || !akun) return;
  try {
    if (perlu) localStorage.setItem(kunci(tenant, akun), JSON.stringify(perlu));
    else localStorage.removeItem(kunci(tenant, akun));
  } catch { /* hanya tampilan */ }
};
