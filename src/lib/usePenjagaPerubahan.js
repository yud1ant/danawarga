import { useContext, useEffect, useRef } from 'react';
import { UNSAFE_NavigationContext } from 'react-router-dom';
import { pasangPenjaga } from './penjagaPerubahan';

// aktif: ada perubahan belum disimpan. tanya(lanjut): tampilkan pilihan ke pengguna.
export default function usePenjagaPerubahan(aktif, tanya) {
  const { navigator } = useContext(UNSAFE_NavigationContext);
  const tanyaRef = useRef(tanya);
  useEffect(() => { tanyaRef.current = tanya; });
  useEffect(() => {
    if (!aktif) return undefined;
    const lepas = pasangPenjaga(navigator, lanjut => tanyaRef.current(lanjut));
    // Muat ulang / tutup tab: peringatan bawaan browser.
    const warn = event => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => { lepas(); window.removeEventListener('beforeunload', warn); };
  }, [aktif, navigator]);
}
