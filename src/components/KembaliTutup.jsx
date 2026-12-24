import useKembaliMenutup from '../lib/useKembaliMenutup';

// Taruh di dalam dialog tanpa isian: tombol Kembali HP menutup dialog itu.
export default function KembaliTutup({ onTutup }) {
  useKembaliMenutup(true, onTutup);
  return null;
}
