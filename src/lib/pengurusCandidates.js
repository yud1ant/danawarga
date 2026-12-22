// Daftar warga yang bisa dipilih di menu Pengurus (tanpa jaringan, bisa dites di Node).
const NOT_ACTIVE = ['pending', 'pending_join', 'rejected', 'ditolak'];

// Warga yang bisa dipilih: aktif, disetujui, punya akun, bukan diri sendiri, bukan demo.
export function pengurusCandidates(wargaList, { selfIds = [], aksi }) {
  const self = new Set(selfIds.filter(Boolean));
  return (wargaList || [])
    .filter(w => w && w.aktif !== false && !NOT_ACTIVE.includes(w.status || 'approved'))
    .filter(w => !!w.account_id && !self.has(w.id) && !self.has(w.account_id))
    .filter(w => String(w.hp || '').trim().toLowerCase() !== 'demo')
    .filter(w => {
      const isAdmin = (w.roles || []).includes('admin');
      return aksi === 'cabut' ? isAdmin : !isAdmin;
    })
    .sort((a, b) => String(a.nama || '').localeCompare(String(b.nama || ''), 'id'));
}
