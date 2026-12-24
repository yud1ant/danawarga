import { useLayoutEffect, useRef } from 'react';
import { pasangDialog } from './penjagaPerubahan';

// Selama `aktif`, tombol Kembali HP memanggil `tutup` dan halaman di belakangnya tidak pindah.
export default function useKembaliMenutup(aktif, tutup) {
  const tutupRef = useRef(tutup);
  useLayoutEffect(() => { tutupRef.current = tutup; });
  useLayoutEffect(() => (aktif ? pasangDialog(() => tutupRef.current?.()) : undefined), [aktif]);
}
