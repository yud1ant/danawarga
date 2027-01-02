// Dipakai daftar simpanan dan pinjaman. Tidak tampil bila isinya cukup satu halaman.
export default function GantiHalaman({ halaman, total, onGanti }) {
  if (total <= 1) return null;
  return (
    <div className="sim-halaman">
      <button type="button" className="sim-garis" disabled={halaman <= 1} onClick={() => onGanti(halaman - 1)}>Sebelumnya</button>
      <span>{halaman} / {total}</span>
      <button type="button" className="sim-garis" disabled={halaman >= total} onClick={() => onGanti(halaman + 1)}>Berikutnya</button>
    </div>
  );
}
