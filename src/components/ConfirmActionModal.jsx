import { createPortal } from 'react-dom';
import useKembaliMenutup from '../lib/useKembaliMenutup';

export default function ConfirmActionModal({
  open,
  title = 'Konfirmasi Simpan',
  message = 'Apakah Anda sudah yakin data ini benar?',
  confirmLabel = 'Ya, Simpan',
  cancelLabel = 'Cek Lagi',
  onConfirm,
  onCancel,
  info = false, // hanya memberi tahu: satu tombol, tanpa tanda peringatan
}) {
  useKembaliMenutup(Boolean(open), onCancel);
  if (!open) return null;

  const content = (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 2200,
        background: 'rgba(15, 23, 42, 0.55)',
        backdropFilter: 'blur(6px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 18,
      }}
      onClick={onCancel}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-action-title"
        onClick={e => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: 380,
          background: '#ffffff',
          borderRadius: 20,
          overflow: 'hidden',
          boxShadow: '0 24px 70px rgba(15, 23, 42, 0.32)',
          border: '1px solid rgba(226, 232, 240, 0.9)',
        }}
      >
        <div
          style={{
            padding: '22px 22px 16px',
            background: 'linear-gradient(135deg, #fff7ed 0%, #fff1f2 48%, #eef2ff 100%)',
            borderBottom: '1px solid #e2e8f0',
          }}
        >
          <div
            style={{
              width: 46,
              height: 46,
              borderRadius: 14,
              background: '#ffffff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 10px 24px rgba(220, 38, 38, 0.18)',
              marginBottom: 14,
              color: info ? '#15803d' : '#dc2626',
              fontWeight: 900,
              fontSize: 24,
            }}
          >
            {info ? '✓' : '!'}
          </div>
          <h2 id="confirm-action-title" style={{ margin: 0, fontSize: 18, fontWeight: 900, color: '#0f172a' }}>
            {title}
          </h2>
          <p style={{ margin: '8px 0 0', fontSize: 13, lineHeight: 1.55, color: '#475569', fontWeight: 600 }}>
            {message}
          </p>
        </div>

        <div style={{ padding: 18, display: 'grid', gridTemplateColumns: info ? '1fr' : '1fr 1.15fr', gap: 10, background: '#ffffff' }}>
          {!info && (
            <button
              type="button"
              onClick={onCancel}
              style={{
                border: '1px solid #e2e8f0',
                background: '#ffffff',
                color: '#475569',
                borderRadius: 14,
                padding: '12px 10px',
                fontWeight: 900,
                cursor: 'pointer',
              }}
            >
              {cancelLabel}
            </button>
          )}
          <button
            type="button"
            onClick={onConfirm}
            style={{
              border: 'none',
              background: 'linear-gradient(135deg, #dc2626 0%, #be123c 100%)',
              color: '#ffffff',
              borderRadius: 14,
              padding: '12px 10px',
              fontWeight: 900,
              cursor: 'pointer',
              boxShadow: '0 12px 26px rgba(220, 38, 38, 0.28)',
            }}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );

  if (typeof document === 'undefined') return content;
  return createPortal(content, document.body);
}
