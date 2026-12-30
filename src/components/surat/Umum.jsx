export function Kepala({ judul, ket, onKembali }) {
  return <header className="dw-head"><div>{onKembali && <button type="button" className="dw-link" onClick={onKembali}>‹ Kembali</button>}<h1>{judul}</h1>{ket && <p>{ket}</p>}</div></header>;
}
export const Tunggu = () => <div className="dw-empty" role="status">Memuat data…</div>;
export const Gagal = ({ pesan, onUlang }) => <div className="dw-empty"><strong>Belum bisa dibuka</strong>{pesan}<div className="dw-actions"><button type="button" className="dw-btn ghost" onClick={onUlang}>Coba lagi</button></div></div>;
