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

// ── Kolom yang berubah saja ────────────────────────────────────────
// Menyimpan seluruh kolom dari salinan HP bisa mengembalikan data lama (status, peran,
// iuran) yang sudah diubah dari HP lain. Fungsi di bawah memilih kolom yang benar-benar
// diubah. Kosong (null, undefined, '') dianggap sama.
const isBlank = value => value === undefined || value === null || value === '';

export function changedColumns(before, after) {
  const patch = {};
  for (const [key, value] of Object.entries(after || {})) {
    if (value === undefined) continue;
    const old = before?.[key];
    if (isBlank(old) && isBlank(value)) continue;
    if (JSON.stringify(old) !== JSON.stringify(value)) patch[key] = value;
  }
  return patch;
}

// Gabungkan perubahan isi kolom objek (iuran, custom_values) ke isi terbaru, per kunci:
// kunci yang tidak disentuh memakai nilai terbaru, kunci yang dibuang ikut dibuang.
export function mergeObjectChange(before, after, current) {
  const next = { ...(current || {}), ...changedColumns(before, after) };
  Object.keys(before || {}).forEach(key => {
    if (!after || !(key in after) || after[key] === undefined) delete next[key];
  });
  return next;
}

// Seperti pickChangedRows, tetapi memberi kolom yang berubah: [{ row, patch }].
// patch null = baris baru (dikirim utuh).
export function pickRowPatches(slice, prevList, nextList) {
  const sentBefore = new Map(lastSentBySlice.get(slice) || []);
  const prevById = new Map();
  for (const row of Array.isArray(prevList) ? prevList : []) {
    const key = rowKey(row);
    if (key !== null) prevById.set(key, row);
  }
  return pickChangedRows(slice, prevList, nextList).map(row => {
    const key = rowKey(row);
    const prev = key === null ? undefined : prevById.get(key);
    if (!prev) return { row, patch: null };
    const base = prev === row ? JSON.parse(sentBefore.get(key)) : prev;
    return { row, patch: changedColumns(base, row) };
  }).filter(({ patch }) => patch === null || Object.keys(patch).length > 0);
}
