// Backup: lengkap atau batal (audit Astra II B06, B13). Tanpa jaringan.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ambilDataBackup, ambilSemuaBaris, hitungBaris } from '../src/lib/backupLengkap.js';

// Supabase tiruan: filter tenant, urut banyak kolom, batas baris server, dan gangguan.
function tiruan(tabel, { maksBaris = 1000, gagal = [], ganggu } = {}) {
  const panggilan = [];
  return {
    panggilan,
    from(nama) {
      const urut = [];
      let tenant, setelah = null;
      const q = {
        select(_kolom, opsi) { assert.equal(opsi.count, 'exact'); return q; },
        eq(k, v) { assert.equal(k, 'tenant_id'); tenant = v; return q; },
        order(k) { urut.push(k); return q; },
        gt(k, v) { assert.equal(k, 'id'); setelah = v; return q; },
        limit(n) { return q.range(0, n - 1); },
        async range(a, b) {
          panggilan.push([nama, a]);
          if (gagal.includes(nama)) return { data: null, count: null, error: new Error('putus') };
          const rows = (tabel[nama] || []).filter(r => r.tenant_id === tenant && (setelah === null || r.id > setelah))
            .sort((x, y) => { for (const k of urut) { if (x[k] !== y[k]) return x[k] < y[k] ? -1 : 1; } return 0; });
          const hasil = { data: rows.slice(a, Math.min(b + 1, a + maksBaris)), count: rows.length, error: null };
          ganggu?.(nama, panggilan.length, tabel);
          return hasil;
        },
      };
      return q;
    },
  };
}
const buat = (n, tenant = 'T') => Array.from({ length: n }, (_, i) => ({ id: `x${String((i * 7919) % n).padStart(5, '0')}`, tenant_id: tenant, created_at: 'sama' }));
const unik = rows => new Set(rows.map(r => r.id)).size;

// 2.965 baris bertanggal sama: tidak dobel, tidak terlewat, komunitas lain tidak ikut.
let sb = tiruan({ transaksi: [...buat(2965), ...buat(40, 'LAIN')] });
let rows = await ambilSemuaBaris(sb, 'transaksi', 'T');
assert.equal(rows.length, 2965); assert.equal(unik(rows), 2965); assert.equal(sb.panggilan.length, 3);

// Server membatasi 200 baris per permintaan: tetap lengkap.
rows = await ambilSemuaBaris(tiruan({ warga: buat(501) }, { maksBaris: 200 }), 'warga', 'T');
assert.equal(unik(rows), 501);
assert.deepEqual(await ambilSemuaBaris(tiruan({}), 'warga', 'T'), []);

// Saat halaman pertama selesai dibaca, satu baris dihapus dan satu ditambah: semua baris
// yang tidak disentuh tetap ada tepat sekali (dengan nomor urut, x01000 akan terlewat).
sb = tiruan({ loans: buat(1500) }, { ganggu: (_n, ke, t) => { if (ke === 1) t.loans = [...t.loans.filter(r => r.id !== 'x00003'), { id: 'x00004b', tenant_id: 'T' }]; } });
rows = await ambilSemuaBaris(sb, 'loans', 'T');
assert.equal(unik(rows), rows.length);
const ids = new Set(rows.map(r => r.id));
buat(1500).filter(r => r.id !== 'x00003').forEach(r => assert.ok(ids.has(r.id), r.id));

// Tabel tanpa id yang terus berubah: menyerah, bukan memberi file yang salah.
const siaran = n => Array.from({ length: n }, (_, i) => ({ tenant_id: 'T', broadcast_id: 'b', user_key: String(i).padStart(5, '0') }));
sb = tiruan({ broadcast_dismissals: siaran(1500) }, { ganggu: (_n, _ke, t) => { t.broadcast_dismissals = t.broadcast_dismissals.slice(1); } });
await assert.rejects(ambilSemuaBaris(sb, 'broadcast_dismissals', 'T'), /tidak cocok/);
assert.equal((await ambilSemuaBaris(tiruan({ broadcast_dismissals: siaran(1500) }), 'broadcast_dismissals', 'T')).length, 1500);

// Tabel tanpa kolom id.
rows = await ambilSemuaBaris(tiruan({ broadcast_dismissals: [{ tenant_id: 'T', broadcast_id: 'a', user_key: '1' }, { tenant_id: 'T', broadcast_id: 'a', user_key: '2' }] }), 'broadcast_dismissals', 'T');
assert.equal(rows.length, 2);

// Backup total.
const isi = { warga: [{ id: 'w1', tenant_id: 'T', nama: 'Budi', password: 'rahasia', pin: '1' }], settings: [{ id: 's', tenant_id: 'T', nama_komunitas: 'Tes' }], payments: buat(3) };
const bacaKeuangan = async () => ({ funds: [{ id: 'SP', saldo: 5 }], txns: buat(2) });
const data = await ambilDataBackup({ supabase: tiruan(isi), bacaKeuangan, petakan: { payments: r => ({ ...r, peta: 1 }) } }, 'T');
assert.deepEqual(data.wargaList, [{ id: 'w1', tenant_id: 'T', nama: 'Budi' }]);
assert.equal(data.settings.nama_komunitas, 'Tes');
assert.equal(data.payments[0].peta, 1);
assert.ok(!('kataSaya' in data));
const jumlah = hitungBaris(data);
assert.equal(jumlah.txns, 2); assert.equal(jumlah.payments, 3); assert.equal(jumlah.inventaris, 0);

// Satu tabel gagal: batal, dan namanya disebut.
await assert.rejects(ambilDataBackup({ supabase: tiruan(isi, { gagal: ['payments', 'arisan'] }), bacaKeuangan }, 'T'), /dibatalkan.*Angsuran, Arisan/);
await assert.rejects(ambilDataBackup({ supabase: tiruan(isi), bacaKeuangan: async () => { throw new Error('57014'); } }, 'T'), /Dana dan transaksi/);
await assert.rejects(ambilDataBackup({ supabase: tiruan(isi), bacaKeuangan: async () => ({ funds: null, txns: null }) }, 'T'), /Dana dan transaksi/);

// Fungsi yang menghapus atau menimpa data massal tidak boleh kembali.
const sumber = ['src/store/appStore.js', 'src/lib/supabaseSync.js', 'src/pages/SettingsPage.jsx', 'src/pages/SimpanPinjamPage.jsx', 'src/pages/BackupPage.jsx'].map(f => readFileSync(f, 'utf8')).join('\n');
for (const kata of ['resetFinancialData', 'importFullData', 'importSPData', 'show_sp_import_tools', 'DANAWARGA-DEV', 'Zona berbahaya', 'reset_empty_financial_funds']) {
  assert.ok(!sumber.includes(kata), `${kata} masih ada`);
}
console.log('OK test-backup-lengkap');
