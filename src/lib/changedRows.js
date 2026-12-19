// ── Simpan hanya baris yang berubah (Fase B Tahap 2B) ──────────────
// Dulu setter daftar (warga, laporan transfer, polling, dst.) mengirim ULANG
// seluruh daftar ke server setiap ada satu perubahan. Setelah aturan per orang
// berlaku (Tahap 3), warga tidak boleh menulis baris milik orang lain, sehingga
// penyimpanan seluruh daftar akan ditolak. Modul ini memilih baris yang benar-benar
// berubah.
//
// Sebuah baris dianggap berubah bila:
//   1. baru (id belum ada di daftar lama), atau tidak punya id;
//   2. isinya (JSON) berbeda dengan baris lama di daftar sebelum perubahan;
//   3. objeknya SAMA dengan objek lama (diubah langsung di tempat), tetapi isinya
//      berbeda dengan yang terakhir kali dikirim. Ini menjaga perubahan "mutasi
//      langsung" tetap terkirim.
// Baris yang diganti dari server (realtime/muat ulang) adalah objek baru dengan isi
// sama, sehingga tidak dikirim ulang.
// ──────────────────────────────────────────────────────────────

const lastSentBySlice = new Map();

const rowKey = (row) => (row && row.id !== undefined && row.id !== null && row.id !== '' ? String(row.id) : null);

const toJson = (row) => {
  try {
    return JSON.stringify(row);
  } catch {
    return null;
  }
};

export function pickChangedRows(slice, prevList, nextList) {
  const lastSent = lastSentBySlice.get(slice) || new Map();
  const prevById = new Map();
  for (const row of Array.isArray(prevList) ? prevList : []) {
    const key = rowKey(row);
    if (key !== null) prevById.set(key, row);
  }

  const changed = [];
  for (const row of Array.isArray(nextList) ? nextList : []) {
    const key = rowKey(row);
    const nextJson = toJson(row);
    if (key === null || nextJson === null) {
      changed.push(row);
      continue;
    }
    if (!prevById.has(key)) {
      changed.push(row);
    } else {
      const prev = prevById.get(key);
      const prevJson = prev === row ? nextJson : toJson(prev);
      if (prevJson !== nextJson) {
        changed.push(row);
      } else if (prev === row && lastSent.has(key) && lastSent.get(key) !== nextJson) {
        changed.push(row);
      }
    }
    lastSent.set(key, nextJson);
  }
  lastSentBySlice.set(slice, lastSent);
  return changed;
}

// Untuk uji otomatis.
export function resetChangedRowsMemory() {
  lastSentBySlice.clear();
}
