import './KasTunai.css';

const NAMA = { cash: 'Tunai', transfer: 'Transfer' };

// Ditanyakan ke bendahara saat menyerahkan uang. Sengaja tidak terisi dari permintaan pemohon,
// karena yang dicatat adalah cara uangnya benar-benar keluar.
export default function PilihCaraCair({ value = '', onChange, diminta = 'cash', wajibTransfer = false }) {
  return (
    <div className="field" role="group" aria-label="Uang diserahkan lewat">
      <span className="lbl">Uang diserahkan lewat</span>
      <div className="kb-pilih dua">
        {Object.entries(NAMA).map(([id, nama]) => (
          <button key={id} type="button" aria-pressed={value === id} disabled={id === 'cash' && wajibTransfer} onClick={() => onChange(id)}>
            {nama}<small>{id === 'cash' ? 'Dari uang di bendahara' : 'Dari rekening bank'}</small>
          </button>
        ))}
      </div>
      <p className="kb-ket">
        {wajibTransfer ? 'Pinjaman sebesar ini wajib lewat Transfer.' : `Permintaan pemohon: ${NAMA[diminta === 'transfer' ? 'transfer' : 'cash']}. Pilih sesuai cara uangnya benar-benar diserahkan.`}
      </p>
    </div>
  );
}
