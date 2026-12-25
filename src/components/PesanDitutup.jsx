import { CONTACT_EMAIL } from '../lib/kontak';

// Keterangan komunitas yang dinonaktifkan; dipakai di Hub dan di layar penutup.
export default function PesanDitutup({ alasan }) {
  return (
    <>
      <span style={{ color: '#b91c1c' }}>Komunitas ini dinonaktifkan.</span>
      {alasan ? <><br />{alasan}</> : null}
      <br />Data Anda tidak dihapus. Hubungi <a href={`mailto:${CONTACT_EMAIL}`} style={{ color: '#1d4ed8', overflowWrap: 'anywhere' }}>{CONTACT_EMAIL}</a> bila ini keliru.
    </>
  );
}
