// Urutan kartu di halaman pilih komunitas. Hanya tampilan; catatan "terakhir dibuka" tersimpan di HP ini, per akun.
const kunci = akun => `dw_komunitas_terakhir_${akun}`;
export const bacaTerakhir = akun => { try { return (akun && localStorage.getItem(kunci(akun))) || ''; } catch { return ''; } };
export const catatTerakhir = (akun, id) => { try { if (akun && id) localStorage.setItem(kunci(akun), id); } catch { /* urutannya saja yang tidak diingat */ } };

// Kartu besar: yang terakhir dibuka, atau yang pertama bila belum ada catatan. Yang dinonaktifkan tidak pernah jadi kartu besar.
export const susunHub = (komunitas = [], terakhir = '', ditutup = {}) => {
  const buka = komunitas.filter(c => !Object.hasOwn(ditutup, c.id));
  const diingat = buka.find(c => c.id === terakhir);
  const utama = diingat || buka[0] || null;
  return {
    utama,
    lain: komunitas.filter(c => c !== utama),
    label: diingat && komunitas.length > 1 ? 'Terakhir dibuka' : '',
  };
};

export const namaPeran = peran => { const p = String(peran || 'warga').replace(/_/g, ' '); return p[0].toUpperCase() + p.slice(1); };
