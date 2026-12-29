// Pemberitahuan untuk warga saat admin belum mengisi rekening atau QRIS (lihat lib/tujuanBayar.js).
// `kerangka`: tampilkan juga gambar QRIS dan rekening kosong di tempat keduanya biasanya berada.
const SUDUT = [[8, 8], [68, 8], [8, 68]];
const TITIK = [[44, 10], [54, 18], [44, 28], [10, 44], [22, 50], [34, 44], [46, 46], [58, 42], [70, 48], [84, 44], [44, 60], [56, 58], [70, 64], [84, 60], [46, 74], [58, 82], [72, 78], [84, 86], [44, 88]];

export default function BelumAdaRekening({ kerangka = false }) {
  return (
    <>
      {kerangka && (
        <div style={{ marginBottom: 12, padding: 14, borderRadius: 12, border: '2px dashed #cbd5e1', background: '#f8fafc' }}>
          <svg viewBox="0 0 100 100" width="132" fill="#e2e8f0" aria-hidden="true" style={{ display: 'block', margin: '0 auto' }}>
            {SUDUT.map(([x, y]) => <path key={`${x}-${y}`} fillRule="evenodd" d={`M${x} ${y}h24v24h-24zM${x + 5} ${y + 5}v14h14v-14zM${x + 9} ${y + 9}h6v6h-6z`} />)}
            {TITIK.map(([x, y]) => <rect key={`${x}-${y}`} x={x} y={y} width="7" height="7" rx="1" />)}
          </svg>
          <div aria-hidden="true" style={{ display: 'flex', alignItems: 'center', gap: 12, margin: '12px 0', padding: 12, borderRadius: 10, background: '#fff', border: '1px solid #e2e8f0' }}>
            <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="#cbd5e1" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M3 10l9-6 9 6M5 10v8M10 10v8M14 10v8M19 10v8M3 20h18" /></svg>
            <span style={{ flex: 1, display: 'grid', gap: 7 }}>
              {['34%', '78%', '52%'].map((lebar, i) => <span key={lebar} style={{ width: lebar, height: i === 1 ? 13 : 9, borderRadius: 5, background: '#e2e8f0' }} />)}
            </span>
          </div>
          <div style={{ fontSize: 13, fontWeight: 800, color: '#64748b', textAlign: 'center' }}>QRIS atau rekening tujuan belum tersedia</div>
        </div>
      )}
      <div className="alert-w" role="note" style={{ fontSize: 13, lineHeight: 1.55, marginBottom: 12 }}>
        <b>Pembayaran belum diatur admin.</b> Beri tahu admin untuk mengisi rekening atau QRIS supaya Anda bisa membayar lewat aplikasi.
      </div>
    </>
  );
}
