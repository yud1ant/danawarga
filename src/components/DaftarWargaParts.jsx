import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { resolveImageUrl } from '../utils';
import { inisial, jabatanOf, warnaAvatar } from '../lib/daftarWarga';
import useKembaliMenutup from '../lib/useKembaliMenutup';

export function KotakCari({ value, onChange, placeholder }) {
  return (
    <div className="dw-search">
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
      <input type="search" value={value} placeholder={placeholder} aria-label={placeholder} onChange={e => onChange(e.target.value)} />
      {value && <button type="button" aria-label="Hapus pencarian" onClick={() => onChange('')}>×</button>}
    </div>
  );
}

export function PilihKoordinator({ value, onChange, options }) {
  return (
    <select value={value} aria-label="Saring koordinator" onChange={e => onChange(e.target.value)}>
      <option value="">Semua koordinator</option>
      {options.map(o => <option key={o.id} value={o.id}>{o.label}</option>)}
    </select>
  );
}

export function AvatarWarga({ warga, onZoom }) {
  if (!warga.foto) return <span className="dw-avatar" style={warnaAvatar(warga.id)} aria-hidden="true">{inisial(warga.nama)}</span>;
  return (
    <button type="button" className="dw-avatar" aria-label={`Lihat foto ${warga.nama}`} onClick={() => onZoom({ src: resolveImageUrl(warga.foto), nama: warga.nama })}>
      <img src={resolveImageUrl(warga.foto, 'thumb')} alt="" loading="lazy" />
    </button>
  );
}

export function TagWarga({ roles = [], lencana = [], keluarga = '', status = '' }) {
  if (!roles.length && !lencana.length && !keluarga && !status) return null;
  return (
    <span className="dw-tags">
      {status && <span className="dw-tag" style={{ background: '#fef3c7', color: '#92400e' }}>{status}</span>}
      {roles.map(r => {
        const { label, ...style } = jabatanOf(r);
        return <span key={r} className="dw-tag" style={style}>{label}</span>;
      })}
      {lencana.map(l => <span key={l.id} className="dw-tag" style={{ background: l.color || '#dbeafe', color: '#0f172a' }}>{l.label}</span>)}
      {keluarga && <span className="dw-tag" style={{ background: '#e0e7ff', color: '#4338ca' }}>{keluarga}</span>}
    </span>
  );
}

export function FotoPenuh({ foto, onClose }) {
  useEffect(() => {
    if (!foto) return undefined;
    const tutup = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', tutup);
    return () => window.removeEventListener('keydown', tutup);
  }, [foto, onClose]);
  useKembaliMenutup(Boolean(foto), onClose);
  if (!foto) return null;
  return createPortal(
    <button type="button" className="dw-photo" onClick={onClose} autoFocus>
      <img src={foto.src} alt={`Foto ${foto.nama}`} />
      {foto.nama}
      <small>Ketuk untuk menutup</small>
    </button>,
    document.body,
  );
}
