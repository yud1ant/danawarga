import { useEffect, useRef, useState } from 'react';
import { uploadImage } from './mediaUpload';

// Foto bukti: selama foto baru diunggah, `mengunggah` bernilai true supaya tombol Kirim terkunci.
// Hanya pilihan terakhir yang dipakai; unggahan lama yang selesai belakangan diabaikan.
export default function useUnggahBukti(folder) {
  const [bukti, setBukti] = useState('');
  const [mengunggah, setMengunggah] = useState(false);
  const [galatUnggah, setGalatUnggah] = useState('');
  const nomor = useRef(0);

  useEffect(() => () => { nomor.current += 1; }, []);

  const pasangBukti = (nilai = '') => {
    nomor.current += 1;
    setMengunggah(false);
    setGalatUnggah('');
    setBukti(nilai);
  };

  const batalkanUnggah = () => {
    nomor.current += 1;
    setMengunggah(false);
  };

  const pilihFoto = async (event, selesai) => {
    const input = event.target;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    nomor.current += 1;
    const milikSaya = nomor.current;
    setMengunggah(true);
    setGalatUnggah('');
    try {
      const media = await uploadImage(file, { folder, maxW: 1000, maxH: 1000 });
      if (milikSaya !== nomor.current) return;
      setBukti(media);
      setMengunggah(false);
      selesai?.(media);
    } catch {
      if (milikSaya !== nomor.current) return;
      setMengunggah(false);
      setGalatUnggah(bukti
        ? 'Foto baru gagal diunggah. Yang terpasang masih foto sebelumnya.'
        : 'Foto gagal diunggah. Periksa sinyal, lalu pilih fotonya lagi.');
    }
  };

  return { bukti, mengunggah, galatUnggah, pilihFoto, pasangBukti, batalkanUnggah };
}
