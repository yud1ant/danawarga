import { useState } from 'react';
import HalamanForm, { Centang, Kolom, Salah } from './HalamanForm';

const ISIAN = [['old', 'Password lama', 'Password yang dipakai sekarang', 'current-password'], ['password', 'Password baru', 'Paling sedikit 6 karakter', 'new-password'], ['confirm', 'Ulangi password baru', 'Ketik sekali lagi', 'new-password']];

export default function GantiPasswordForm({ onSuccess }) {
  const [form, setForm] = useState({ old: '', password: '', confirm: '' });
  const [lihat, setLihat] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const lengkap = Boolean(form.old && form.password.trim() && form.confirm.trim());

  const submit = async (e) => {
    e.preventDefault();
    if (saving || !lengkap) return;
    const password = form.password.trim();
    if (password.length < 6) return setError('Password baru paling sedikit 6 karakter.');
    if (password !== form.confirm.trim()) return setError('Password baru dan ulangannya belum sama.');

    setSaving(true);
    try {
      const result = await onSuccess?.(password, form.old);
      if (result?.error) setError(result.error);
    } catch {
      setError('Password belum tersimpan. Periksa sinyal, lalu coba lagi.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="hf-bungkus" data-sibuk={saving} onSubmit={submit}>
      <HalamanForm judul="Ganti password" ket="Untuk akun Anda sendiri" kaki={<button type="submit" className="hd-buat" disabled={saving || !lengkap}>{saving ? 'Menyimpan...' : lengkap ? 'Simpan password' : 'Lengkapi data'}</button>}>
        <section className="hf-kartu">
          {ISIAN.map(([kunci, label, contoh, auto]) => (
            <Kolom key={kunci} label={label}>{id => <input id={id} type={lihat ? 'text' : 'password'} autoComplete={auto} autoCapitalize="none" value={form[kunci]} placeholder={contoh} onChange={e => { setError(''); setForm(p => ({ ...p, [kunci]: e.target.value })); }} />}</Kolom>
          ))}
          <Centang polos nilai={lihat} onUbah={setLihat}>Tampilkan password</Centang>
        </section>
        <Salah>{error}</Salah>
      </HalamanForm>
    </form>
  );
}
