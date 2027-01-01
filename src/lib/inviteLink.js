import { isMasjid } from './masjid.js';
// Link dan pesan undangan warga (dipakai halaman Undang dan kartu "Mulai di sini").
export const buildInvite = ({ user, settings, tenantId }) => {
  const refId = user?.warga_id || user?.id;
  const communityName = settings?.nama_komunitas || 'komunitas';
  const joinUrl = `${window.location.origin}/join?tenant=${tenantId}&ref=${refId}`;
  const whatsappText = `Halo! *${user?.nama || 'Pengurus'}* mengundang Anda untuk bergabung sebagai ${isMasjid(settings) ? (settings?.sebutan_anggota || 'jamaah').toLowerCase() : 'warga'} di komunitas *${communityName}* melalui DANAWARGA.\n\nSilakan daftar melalui link resmi ini:\n${joinUrl}`;
  return { joinUrl, whatsappText, communityName };
};

// Undangan milik satu arisan (SQL 69). Pesannya sengaja hanya undangan: tanpa nominal dan jadwal.
export const undanganArisan = ({ user, tenantId, arisan }) => {
  const url = `${window.location.origin}/join?tenant=${tenantId}&ref=${user?.warga_id || user?.id}&arisan=${encodeURIComponent(arisan.id)}`;
  return { url, pesan: `Anda diundang oleh *${user?.nama || 'Pengurus'}* untuk bergabung dalam grup arisan *${arisan.nama}*.\n${url}` };
};

// Kabar untuk pendaftar yang baru disetujui. Password tidak ditulis: admin tidak pernah melihatnya.
export const pesanDisetujui = ({ nama, username, komunitas }) => [
  `Halo ${nama}, pendaftaran Anda di *${komunitas || 'komunitas'}* sudah disetujui.`, '',
  'Silakan masuk di sini:', 'https://danawarga.id/login', '',
  ...(username ? [`Username: ${username}`] : []), 'Password: yang Anda buat saat mendaftar',
].join('\n');

// Membuka WhatsApp dengan pesan siap kirim. Pesannya juga disalin, untuk HP yang tidak membuka WhatsApp.
// nomor (62...) kosong = pengirim memilih kontaknya sendiri di WhatsApp.
export const bagikanWa = async (pesan, nomor = '') => {
  const salin = copyText(pesan); // dimulai sebelum layar berpindah ke WhatsApp
  window.open(`https://wa.me/${nomor}?text=${encodeURIComponent(pesan)}`, '_blank', 'noopener');
  return salin;
};

export const copyText = async text => {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const area = document.createElement('textarea');
      area.value = text;
      area.setAttribute('readonly', '');
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(area);
      return ok;
    } catch {
      return false;
    }
  }
};
