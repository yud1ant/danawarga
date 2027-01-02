import { useLayoutEffect, useRef, useState } from 'react';
import useKembaliMenutup from '../lib/useKembaliMenutup';
import ConfirmActionModal from './ConfirmActionModal';

// Taruh sebagai anak langsung elemen dialog yang punya isian. Tombol Kembali HP:
// - ditolak selama di dalamnya ada data-sibuk="true" (sedang menyimpan);
// - bertanya dulu bila sudah ada isian (`terisi`, atau terdeteksi sendiri dari ketikan/pilihan);
// - selain itu langsung menutup. data-selesai = sudah terkirim, tidak perlu ditanya.
export default function KembaliTutupForm({ onTutup, terisi, hitungKlik = false }) {
  const ref = useRef(null);
  const berubah = useRef(false);
  const [tanya, setTanya] = useState(false);

  useLayoutEffect(() => {
    const kotak = ref.current?.parentElement;
    if (!kotak) return undefined;
    const catat = event => {
      // Dialog di dalam dialog: hanya dicatat oleh yang terdalam.
      if (event.sudahDicatat || event.target?.type === 'search' || event.target?.closest?.('[data-kembali], [data-salin], [aria-expanded]')) return;
      event.sudahDicatat = true;
      if (event.type === 'click' && !event.target?.closest?.('button, label, [role="option"]')) return;
      berubah.current = true;
    };
    const jenis = hitungKlik ? ['input', 'change', 'click'] : ['input', 'change'];
    jenis.forEach(nama => kotak.addEventListener(nama, catat));
    return () => jenis.forEach(nama => kotak.removeEventListener(nama, catat));
  }, [hitungKlik]);

  useKembaliMenutup(true, () => {
    const kotak = ref.current?.parentElement;
    if (kotak?.matches('[data-sibuk="true"]') || kotak?.querySelector('[data-sibuk="true"]')) return;
    if ((terisi ?? berubah.current) && !kotak?.querySelector('[data-selesai]')) setTanya(true);
    else onTutup?.();
  });

  return (
    <>
      <span ref={ref} hidden />
      <ConfirmActionModal
        open={tanya}
        title="Tutup tanpa menyimpan?"
        message="Isian di sini belum disimpan dan akan hilang."
        confirmLabel="Ya, Tutup"
        cancelLabel="Lanjut Isi"
        onCancel={() => setTanya(false)}
        onConfirm={() => { setTanya(false); onTutup?.(); }}
      />
    </>
  );
}
