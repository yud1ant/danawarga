const Stub = ({ icon, title, desc }) => (
  <div style={{display:'flex',flexDirection:'column',gap:12}}>
    <div className="card" style={{padding:32,textAlign:'center'}}>
      <div style={{fontSize:48,marginBottom:12}}>{icon}</div>
      <div style={{fontWeight:700,fontSize:16,marginBottom:8}}>{title}</div>
      <div style={{fontSize:13,color:'#64748b'}}>{desc}</div>
    </div>
  </div>
);

export function TransaksiPage() { return <Stub icon="💸" title="Transaksi" desc="Halaman transaksi sedang dikembangkan" />; }
export function PinjamanPage() { return <Stub icon="🤝" title="Pinjaman" desc="Halaman pinjaman sedang dikembangkan" />; }
export function SimpananPage() { return <Stub icon="💰" title="Simpanan" desc="Halaman simpanan sedang dikembangkan" />; }
export function IuranWargaPage() { return <Stub icon="📋" title="Iuran" desc="Halaman iuran sedang dikembangkan" />; }
export function WargaPage() { return <Stub icon="👥" title="Warga" desc="Halaman warga sedang dikembangkan" />; }
export function LaporanPage() { return <Stub icon="📄" title="Laporan" desc="Halaman laporan sedang dikembangkan" />; }
export function LaporanRTPage() { return <Stub icon="📊" title="Laporan" desc="Laporan keuangan komunitas" />; }
export function TunggakanPage() { return <Stub icon="⚠️" title="Tunggakan" desc="Halaman tunggakan sedang dikembangkan" />; }
export function DirektoriPage() { return <Stub icon="👥" title="Direktori" desc="Direktori anggota komunitas" />; }
export function FAQPage() { return <Stub icon="❓" title="FAQ" desc="Pertanyaan yang sering ditanyakan" />; }
