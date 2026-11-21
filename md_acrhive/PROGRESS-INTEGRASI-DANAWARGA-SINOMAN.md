# Progress Integrasi DANAWARGA ↔ SINOMAN

## ✅ SELESAI

### DANAWARGA Side

| # | Perubahan | File | Status |
|---|-----------|------|--------|
| 1 | **Custom field "Nomor Anggota Sinoman"** | Dibuat oleh user via Settings > Anggota > Custom Fields | ✅ |
| 2 | **Card "Integrasi SINOMAN" di Settings > Finansial** — toggle enable, pilih jenis iuran SINOMAN, opsi per-family-member, require-sinoman-member-no | `src/pages/SettingsPage.jsx` | ✅ |
| 3 | **Auto-hitung iuran per anggota keluarga** — `getSinomanFamilyAllocations()` di utils.js, auto-detect custom field, hitung total dari anggota keluarga yang punya nomor SINOMAN | `src/utils.js` | ✅ |
| 4 | **IuranForm breakdown** — saat iuran linked SINOMAN: nominal otomatis dikunci, tampilkan nama+nomor anggota, metadata `sinoman_linked` + `allocations[]` tersimpan di transaksi | `src/components/IuranForm.jsx` | ✅ |
| 5 | **Save sinoman_integration** — setting tersimpan ke `settings.sinoman_integration` via `setSettings()` | `src/pages/SettingsPage.jsx` | ✅ |

### SINOMAN Side

| # | Perubahan | File | Status |
|---|-----------|------|--------|
| 6 | **Import page per-RT koordinator** — muncul di Buku Kas untuk koordinator dengan `rtScope`, filter otomatis per RT | `src/pages/sinoman/SinomanApp.jsx` | ✅ |
| 7 | **Konfigurasi DANAWARGA per RT** — tenant_id + iuran_id (fund_id) disimpan per koordinator RT di `sinomanState.settings.auditMetadata.danawargaByRt[rtScope]`, tersimpan ke Supabase `sinoman_settings.audit_metadata` | `src/pages/sinoman/SinomanApp.jsx` | ✅ |
| 8 | **Auto-detect field SINOMAN** — scan `custom_values` warga DANAWARGA untuk key `cf_xxx` dengan value format `SR-xxx`, tanpa perlu baca settings | `src/pages/sinoman/SinomanDanawargaImport.jsx` | ✅ |
| 9 | **Tampilan "Data DANAWARGA"** — tabel: No SINOMAN, Nama, RT, Status Lunas/Belum, Nominal, Di SINOMAN. Pilih bulan → "Ambil Data" → hanya yang sudah bayar di DANAWARGA | `src/pages/sinoman/SinomanDanawargaImport.jsx` | ✅ |
| 10 | **Import ke Kas Koordinator** — batch + dues dibuat dengan `memberNumber` (nomor SINOMAN), `memberName` (nama SINOMAN), nominal dari transaksi DANAWARGA. Simpan ke localStorage + Supabase | `src/pages/sinoman/SinomanApp.jsx` | ✅ |
| 11 | **Public portal SINOMAN** — landing page modern di `/sinoman` | `src/pages/sinoman/SinomanPublicPortal.jsx` | ✅ |
| 12 | **Login pengurus terpisah** — `/sinoman/login`, role Anggota dihapus dari login | `src/pages/sinoman/SinomanApp.jsx`, `src/App.jsx` | ✅ |

---

## ❌ BELUM BERES

### Bug: "undefined" di tampilan Kas Koordinator

**Gejala:** Setelah import, item di Kas Koordinator menampilkan `undefined - Nama Anggota` dan `Iuran 2026-06 | Rp XXX`

**Penyebab:** SINOMAN merender `${item.memberNumber} - ${item.memberName}` (line 5197 StandaloneSinoman.jsx). Field `memberNumber` sudah diset di batch items (`memberNumber: item.no_anggota_sinoman`), tapi setelah realtime sync dari Supabase, data di-overwrite dengan snapshot yang tidak memiliki field `memberNumber` di items array.

**Akar masalah:** 
- `serializeDuesCollection()` di `sinomanSerializers.js` line 193: `items: Array.isArray(batch.items) ? batch.items : []` — items dikirim mentah ke JSONB, field `memberNumber` harusnya survive
- `mapDuesCollectionRow()` di `sinomanAdapters.js` line 180: `items: Array.isArray(row.items) ? row.items : []` — items dibaca mentah
- Tapi realtime subscription `subscribeSinomanImportantRealtime` memicu `loadSinomanSnapshot()` yang me-load seluruh data dari Supabase dan meng-overwrite local state
- Perlu investigasi lebih lanjut: apakah data items di Supabase benar-benar memiliki `memberNumber` setelah upsert?

**Fix yang sudah dicoba:**
1. ✅ Menambahkan `memberNumber` ke batch items
2. ✅ Memastikan serializer tidak menghapus field
3. ❌ Skip Supabase save (gak ideal, user ingin data di Supabase)

**Next step:** Cek langsung isi kolom `items` di tabel `sinoman_dues_collections` via Supabase Dashboard untuk verifikasi apakah `memberNumber` tersimpan atau tidak.

### Belum Dikerjakan

| # | Task | Prioritas |
|---|------|-----------|
| 1 | Warga self-service: TransferPaymentPage auto-hitung iuran SINOMAN per anggota keluarga | Medium |
| 2 | Pendaftaran anggota baru SINOMAN dari portal publik | Low |
| 3 | Approval pendaftaran oleh pengurus SINOMAN | Low |
| 4 | Rekonsiliasi nominal: bandingkan total DANAWARGA vs total masuk kas koordinator | Low |

---

## Cara Tes

1. **DANAWARGA**: Settings > Finansial > Integrasi SINOMAN → aktifkan → pilih jenis iuran → Simpan
2. **DANAWARGA**: Isi custom field nomor anggota SINOMAN di data warga
3. **DANAWARGA**: Input iuran via admin → otomatis hitung per anggota keluarga → metadata tersimpan
4. **SINOMAN**: Login koordinator RT → Buku Kas → "Ambil Iuran RT XX dari DANAWARGA"
5. **SINOMAN**: Isi Tenant ID + ID Dompet (fund_id) → Simpan
6. **SINOMAN**: Pilih bulan → Ambil Data → Import yang sudah bayar
