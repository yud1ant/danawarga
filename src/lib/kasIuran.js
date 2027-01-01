// Kas (dompet) tempat uang tiap iuran masuk. Admin cukup mengisi nama iuran; kasnya dibuat otomatis.
// Status bayar dihitung per kas (transaksi.dana), jadi satu kas untuk dua iuran membuat keduanya
// dianggap lunas saat salah satunya dibayar. Karena itu satu iuran memakai satu kas.
const arsip = f => String(f?.nama || '').trim().toLowerCase().startsWith('arsip -');
const rapi = nama => String(nama || '').trim().toLowerCase().replace(/\s+/g, ' ');
const polos = nama => rapi(nama).replace(/^(dana|kas) /, '');

export const namaDompetAda = (nama, funds = []) => (funds || []).some(f => !arsip(f) && polos(f?.nama) === polos(nama));

let urut = 0;
export const buatIdKas = () => `DANA_${Date.now().toString(36).toUpperCase()}${(urut++).toString(36).toUpperCase()}`;

// "Iuran Sampah" -> "Kas Sampah". Bila namanya sudah dipakai kas lain: "Kas Iuran Sampah".
export const namaKasIuran = (nama, funds = []) => {
  const inti = String(nama || '').trim().replace(/\s+/g, ' ').replace(/^(iuran|dana|kas)\s+/i, '');
  if (!inti) return 'Kas Iuran';
  const usul = `Kas ${inti}`;
  return namaDompetAda(usul, funds) ? `Kas Iuran ${inti}` : usul;
};

// Kas yang perlu dibuat (saldo 0) untuk iuran yang kasnya belum ada.
export const kasIuranBaru = (jenisIuran = [], funds = []) => {
  const semua = [...(funds || [])];
  const baru = [];
  (jenisIuran || []).forEach(j => {
    if (!j?.fund_id || semua.some(f => f.id === j.fund_id)) return;
    const kas = { id: j.fund_id, nama: namaKasIuran(j.nama, semua), saldo: 0 };
    semua.push(kas);
    baru.push(kas);
  });
  return baru;
};

// Iuran lain yang uangnya masuk ke kas yang sama.
export const iuranSekas = (iuran, jenisIuran = []) => (jenisIuran || []).filter(j => j?.id !== iuran?.id && j?.fund_id && j.fund_id === iuran?.fund_id);

export const sudahAdaPembayaran = (iuran, txns = []) => (txns || []).some(t => t?.jenis_txn === 'IURAN' && t.dana === iuran?.fund_id);

// Kas yang boleh dipilih: bukan kas sistem/arisan dan belum dipakai iuran lain.
export const pilihanKasIuran = (iuran, jenisIuran = [], funds = []) => {
  const dipakai = new Set((jenisIuran || []).filter(j => j?.id !== iuran?.id).map(j => j?.fund_id));
  return (funds || []).filter(f => f?.id && !arsip(f) && !f.arisan_id && !String(f.id).startsWith('FUND-')
    && !['SP', 'LL', 'DONASI', 'JASA_ADMIN', 'BUNGA', 'SAWERAN'].includes(f.id) && !dipakai.has(f.id));
};
