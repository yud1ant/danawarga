import { useEffect, useMemo, useRef, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import useAppStore from '../store/appStore';
import { useShallow } from 'zustand/react/shallow';
import useAuthStore from '../store/authStore';

const tabButton = (active) => ({
  flex: 1,
  border: 'none',
  borderRadius: 10,
  padding: '10px 12px',
  background: active ? '#1d4ed8' : '#f1f5f9',
  color: active ? '#fff' : '#475569',
  fontWeight: 800,
  cursor: 'pointer',
  position: 'relative',
});

const badgeStyle = {
  position: 'absolute',
  top: -6,
  right: -6,
  minWidth: 18,
  height: 18,
  borderRadius: 9,
  padding: '0 5px',
  background: '#dc2626',
  color: '#fff',
  fontSize: 10,
  fontWeight: 900,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
};

function formatDateTime(iso) {
  if (!iso) return '-';
  const d = new Date(iso);
  return d.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function KataWargaPage() {
  const {
    kataWarga,
    kataSaya,
    addKataWarga,
    addKataSaya,
    replyKataSaya,
    markKataSayaReadForAdmin,
    markKataSayaReplyReadForUser,
    setToast,
  } = useAppStore(useShallow(s => ({ kataWarga: s.kataWarga, kataSaya: s.kataSaya, addKataWarga: s.addKataWarga, addKataSaya: s.addKataSaya, replyKataSaya: s.replyKataSaya, markKataSayaReadForAdmin: s.markKataSayaReadForAdmin, markKataSayaReplyReadForUser: s.markKataSayaReplyReadForUser, setToast: s.setToast })));
  const { user, roles } = useAuthStore();
  const outlet = useOutletContext() || {};
  const [activeTab, setActiveTab] = useState('kata-warga');
  const [text, setText] = useState('');
  const [aspirasiText, setAspirasiText] = useState('');
  const [replyDrafts, setReplyDrafts] = useState({});
  const [editingReplyId, setEditingReplyId] = useState(null);
  const chatEndRef = useRef(null);

  const realWargaId = user?.warga_id || user?.id;
  const userRoles = roles || user?.roles || [user?.role || 'warga'];
  const canManageKataSaya =
    outlet.isAdmin ||
    outlet.isBendahara ||
    outlet.isKoordinator ||
    // Tanpa mode (di luar AppLayout): pakai peran seperti dulu.
    (!outlet.effectiveMode && (
      userRoles.includes('admin') ||
      userRoles.includes('bendahara') ||
      userRoles.includes('koordinator') ||
      userRoles.includes('kolektor')));

  const myKataSaya = useMemo(() => (
    (kataSaya || []).filter(item =>
      item.senderId === realWargaId ||
      item.warga_id === realWargaId ||
      item.user_id === realWargaId
    )
  ), [kataSaya, realWargaId]);

  const visibleKataSaya = canManageKataSaya ? (kataSaya || []) : myKataSaya;
  const unreadKataSaya = canManageKataSaya
    ? (kataSaya || []).filter(item => !item.read_by_admin_at).length
    : myKataSaya.filter(item => item.admin_reply && !item.reply_read_by_user_at).length;

  useEffect(() => {
    if (activeTab !== 'kata-warga' || !realWargaId) return undefined;

    const updateRead = () => {
      localStorage.setItem(`lastRead_kataWarga_${realWargaId}`, new Date().toISOString());
    };
    updateRead();
    return updateRead;
  }, [activeTab, kataWarga, realWargaId]);

  useEffect(() => {
    if (activeTab !== 'kata-saya') return;
    if (canManageKataSaya && unreadKataSaya > 0) markKataSayaReadForAdmin();
    if (!canManageKataSaya && realWargaId && unreadKataSaya > 0) markKataSayaReplyReadForUser(realWargaId);
  }, [activeTab, canManageKataSaya, markKataSayaReadForAdmin, markKataSayaReplyReadForUser, realWargaId, unreadKataSaya]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [kataWarga, activeTab]);

  const handleSend = (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    addKataWarga(realWargaId, user?.nama || 'Warga', text.trim());
    setText('');
  };

  const handleSubmitKataSaya = (e) => {
    e.preventDefault();
    const cleanMessage = aspirasiText.trim();
    if (!cleanMessage) return;
    if (cleanMessage.length > 2000) {
      setToast('Kata Saya maksimal 2.000 karakter.', 'error');
      return;
    }

    addKataSaya({
      senderId: realWargaId,
      senderName: user?.nama || 'Warga',
      userId: user?.id,
      wargaId: user?.warga_id || user?.id,
      message: cleanMessage,
    });
    setAspirasiText('');
    setToast('Kata Saya terkirim ke pengurus.', 'success');
  };

  const handleReply = (item) => {
    replyKataSaya(item.id, replyDrafts[item.id] ?? item.admin_reply ?? '', user);
    setEditingReplyId(null);
    setToast('Balasan tersimpan.', 'success');
  };

  return (
    <div style={{ maxWidth: 760, margin: '0 auto' }}>
      <div style={{ background: '#fff', borderRadius: 14, overflow: 'hidden', boxShadow: '0 4px 20px rgba(0,0,0,0.03)' }}>
        <div style={{ padding: '16px 20px', background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)', color: '#fff' }}>
          <div style={{ fontSize: 16, fontWeight: 800 }}>Kata Warga</div>
          <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 2 }}>Ruang komunikasi warga dan pengurus</div>
        </div>

        <div style={{ display: 'flex', gap: 8, padding: 12, borderBottom: '1px solid #e2e8f0', background: '#fff' }}>
          <button type="button" onClick={() => setActiveTab('kata-warga')} style={tabButton(activeTab === 'kata-warga')}>
            Kata Warga
          </button>
          <button type="button" onClick={() => setActiveTab('kata-saya')} style={tabButton(activeTab === 'kata-saya')}>
            Kata Saya
            {unreadKataSaya > 0 && <span style={badgeStyle}>{unreadKataSaya}</span>}
          </button>
        </div>

        {activeTab === 'kata-warga' ? (
          <div style={{ display: 'flex', flexDirection: 'column', height: 'calc(100vh - 260px)', minHeight: 460 }}>
            <div style={{ padding: '12px 20px', background: '#eff6ff', color: '#1e40af', fontSize: 12, fontWeight: 700, lineHeight: 1.5 }}>
              Ruang obrolan bersama warga. Pesan di sini dapat dilihat oleh warga dan pengurus dalam komunitas.
            </div>

            <div style={{ flex: 1, overflowY: 'auto', padding: 20, background: '#f8fafc', display: 'flex', flexDirection: 'column', gap: 16 }}>
              {kataWarga.length === 0 ? (
                <div style={{ margin: 'auto', textAlign: 'center', color: '#94a3b8', fontSize: 13 }}>
                  Belum ada obrolan.<br />Jadilah yang pertama menyapa!
                </div>
              ) : (
                kataWarga.map((msg, i) => {
                  const isMe = msg.senderId === realWargaId;
                  const showName = i === 0 || kataWarga[i - 1].senderId !== msg.senderId;

                  return (
                    <div key={msg.id} style={{ alignSelf: isMe ? 'flex-end' : 'flex-start', maxWidth: '85%' }}>
                      {!isMe && showName && (
                        <div style={{ fontSize: 11, fontWeight: 700, color: '#64748b', marginBottom: 4, marginLeft: 12 }}>
                          {msg.senderName}
                        </div>
                      )}
                      <div style={{
                        background: isMe ? '#1d4ed8' : '#fff',
                        color: isMe ? '#fff' : '#1e293b',
                        padding: '10px 14px',
                        borderRadius: isMe ? '16px 16px 4px 16px' : '16px 16px 16px 4px',
                        boxShadow: '0 2px 8px rgba(0,0,0,0.04)',
                        border: isMe ? 'none' : '1px solid #e2e8f0',
                        fontSize: 14,
                        lineHeight: 1.5,
                        wordBreak: 'break-word',
                      }}>
                        {msg.text}
                      </div>
                      <div style={{ fontSize: 10, color: '#94a3b8', marginTop: 4, textAlign: isMe ? 'right' : 'left', margin: '0 12px' }}>
                        {formatDateTime(msg.timestamp)}
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={chatEndRef} />
            </div>

            <form onSubmit={handleSend} style={{ display: 'flex', gap: 10, padding: 16, background: '#fff', borderTop: '1px solid #e2e8f0' }}>
              <input
                type="text"
                value={text}
                onChange={e => setText(e.target.value)}
                placeholder="Ketik pesan..."
                style={{ flex: 1, padding: '12px 16px', borderRadius: 24, border: '1px solid #e2e8f0', fontSize: 14, background: '#f8fafc', outline: 'none' }}
              />
              <button
                type="submit"
                disabled={!text.trim()}
                style={{
                  minWidth: 76,
                  height: 44,
                  borderRadius: 22,
                  border: 'none',
                  background: text.trim() ? '#1d4ed8' : '#cbd5e1',
                  color: '#fff',
                  cursor: text.trim() ? 'pointer' : 'not-allowed',
                  fontWeight: 800,
                }}
              >
                Kirim
              </button>
            </form>
          </div>
        ) : (
          <div style={{ padding: 18, background: '#f8fafc', minHeight: 460 }}>
            <div style={{ padding: 14, border: '1px solid #bfdbfe', background: '#eff6ff', color: '#1e40af', borderRadius: 12, fontSize: 12, fontWeight: 700, lineHeight: 1.5, marginBottom: 16 }}>
              {canManageKataSaya
                ? 'Pesan pribadi dari warga untuk pengurus. Pesan ini tidak terlihat oleh warga lain.'
                : 'Tempat sambat, curhat atau menyampaikan saran, kritik, atau masukan pribadi kepada pengurus. Hanya Anda dan pengurus yang dapat melihat pesan di sini.'}
            </div>

            {!canManageKataSaya && (
              <form onSubmit={handleSubmitKataSaya} style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 12, padding: 14, marginBottom: 16 }}>
                <div style={{ fontSize: 14, fontWeight: 900, color: '#0f172a', marginBottom: 10 }}>Tulis Kata Saya</div>
                <textarea
                  value={aspirasiText}
                  maxLength={2000}
                  onChange={e => setAspirasiText(e.target.value)}
                  placeholder="Tulis saran, kritik, masukan, atau keluhan..."
                  rows={5}
                  style={{ width: '100%', resize: 'vertical', border: '1px solid #cbd5e1', borderRadius: 10, padding: 12, fontSize: 14, lineHeight: 1.5, outline: 'none', background: '#f8fafc' }}
                />
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginTop: 10 }}>
                  <span style={{ fontSize: 11, color: '#64748b', fontWeight: 700 }}>{aspirasiText.trim().length}/2000</span>
                  <button type="submit" disabled={!aspirasiText.trim()} style={{ border: 'none', borderRadius: 10, padding: '10px 16px', background: aspirasiText.trim() ? '#1d4ed8' : '#cbd5e1', color: '#fff', fontWeight: 900, cursor: aspirasiText.trim() ? 'pointer' : 'not-allowed' }}>
                    Kirim
                  </button>
                </div>
              </form>
            )}

            <div style={{ fontSize: 14, fontWeight: 900, color: '#0f172a', marginBottom: 10 }}>
              {canManageKataSaya ? 'Kata Saya Warga' : 'Daftar Kata Saya'}
            </div>

            {visibleKataSaya.length === 0 ? (
              <div style={{ padding: 28, textAlign: 'center', color: '#94a3b8', background: '#fff', border: '1px dashed #cbd5e1', borderRadius: 12, fontSize: 13 }}>
                {canManageKataSaya ? 'Belum ada pesan masuk.' : 'Belum ada pesan.'}
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {visibleKataSaya.map(item => (
                  <div key={item.id} style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 12, padding: 14 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, marginBottom: 8 }}>
                      <div style={{ minWidth: 0 }}>
                        {canManageKataSaya && <div style={{ fontSize: 13, fontWeight: 900, color: '#0f172a' }}>{item.senderName || 'Warga'}</div>}
                        <div style={{ fontSize: 11, color: '#64748b', fontWeight: 700 }}>Dikirim: {formatDateTime(item.created_at)}</div>
                      </div>
                      {canManageKataSaya && !item.read_by_admin_at && (
                        <span style={{ alignSelf: 'flex-start', fontSize: 10, fontWeight: 900, color: '#b91c1c', background: '#fee2e2', borderRadius: 999, padding: '4px 8px' }}>BARU</span>
                      )}
                    </div>

                    <div style={{ color: '#1e293b', fontSize: 14, lineHeight: 1.55, whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
                      {item.message}
                    </div>

                    <div style={{ marginTop: 12, padding: 12, background: item.admin_reply ? '#f0fdf4' : '#f8fafc', border: `1px solid ${item.admin_reply ? '#bbf7d0' : '#e2e8f0'}`, borderRadius: 10 }}>
                      <div style={{ fontSize: 11, fontWeight: 900, color: item.admin_reply ? '#166534' : '#64748b', marginBottom: 6 }}>
                        Balasan pengurus
                      </div>
                      {canManageKataSaya ? (
                        item.admin_reply && editingReplyId !== item.id ? (
                          <>
                            <div style={{ color: '#14532d', fontSize: 13, lineHeight: 1.5, whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
                              {item.admin_reply}
                            </div>
                            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 10 }}>
                              <button
                                type="button"
                                onClick={() => {
                                  setReplyDrafts(prev => ({ ...prev, [item.id]: item.admin_reply || '' }));
                                  setEditingReplyId(item.id);
                                }}
                                style={{ border: '1px solid #bbf7d0', borderRadius: 9, padding: '8px 12px', background: '#fff', color: '#166534', fontWeight: 900, cursor: 'pointer' }}
                              >
                                Edit Balasan
                              </button>
                            </div>
                          </>
                        ) : (
                          <>
                            <textarea
                              value={replyDrafts[item.id] ?? item.admin_reply ?? ''}
                              onChange={e => setReplyDrafts(prev => ({ ...prev, [item.id]: e.target.value }))}
                              rows={3}
                              maxLength={2000}
                              placeholder="Tulis balasan..."
                              style={{ width: '100%', resize: 'vertical', border: '1px solid #cbd5e1', borderRadius: 10, padding: 10, fontSize: 13, lineHeight: 1.5, outline: 'none', background: '#fff' }}
                            />
                            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 8 }}>
                              {item.admin_reply && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setReplyDrafts(prev => ({ ...prev, [item.id]: item.admin_reply || '' }));
                                    setEditingReplyId(null);
                                  }}
                                  style={{ border: '1px solid #cbd5e1', borderRadius: 9, padding: '9px 13px', background: '#fff', color: '#475569', fontWeight: 900, cursor: 'pointer' }}
                                >
                                  Batal
                                </button>
                              )}
                              <button type="button" onClick={() => handleReply(item)} style={{ border: 'none', borderRadius: 9, padding: '9px 13px', background: '#16a34a', color: '#fff', fontWeight: 900, cursor: 'pointer' }}>
                                {item.admin_reply ? 'Simpan' : 'Balas'}
                              </button>
                            </div>
                          </>
                        )
                      ) : (
                        <div style={{ color: item.admin_reply ? '#14532d' : '#94a3b8', fontSize: 13, lineHeight: 1.5, whiteSpace: 'pre-wrap' }}>
                          {item.admin_reply || 'Belum ada balasan.'}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
