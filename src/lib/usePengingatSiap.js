import { useEffect, useState } from 'react';
import { supabase } from './supabase';

// true = kolom SQL 45 sudah ada. Sebelum itu, pengaturannya disembunyikan.
export default function usePengingatSiap() {
  const [siap, setSiap] = useState(false);
  useEffect(() => {
    let alive = true;
    supabase.from('settings').select('pengingat_tagihan').limit(1)
      .then(({ error }) => { if (alive) setSiap(!error); }, () => {});
    return () => { alive = false; };
  }, []);
  return siap;
}
