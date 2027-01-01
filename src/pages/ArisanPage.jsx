import { cekKasCukup } from '../lib/kasTunai';
import { useEffect, useState } from 'react';
import { useNavigate, useOutletContext } from 'react-router-dom';
import { useShallow } from 'zustand/react/shallow';
import useAppStore from '../store/appStore';
import useAuthStore from '../store/authStore';
import { findUserWarga, fmt, getArisanRoundNo, todayStr } from '../utils';
import { barisPencairan, fundIdArisan, bulanMulaiArisan, jumlahOrang } from '../lib/arisanView';
import ArisanAdmin, { DaftarArisanAdmin } from '../components/arisan/ArisanAdmin';
import ArisanCairkan from '../components/arisan/ArisanCairkan';
import BuktiCairArisan from '../components/arisan/BuktiCairArisan';
import { nomorWa } from '../lib/daftarWarga';
import ArisanKocokan from '../components/arisan/ArisanKocokan';
import ArisanLive from '../components/arisan/ArisanLive';
import { FormGrup, PilihBulan } from '../components/arisan/ArisanParts';
import { PesertaSheet } from '../components/arisan/MulaiArisan';
import { ADMIN_MULTI_PAYMENT_ENABLED } from '../config/featureFlags';
import { bagikanWa, undanganArisan } from '../lib/inviteLink';
import ArisanWarga from '../components/arisan/ArisanWarga';
import './DaftarWarga.css';
import './ArisanPage.css';

export default function ArisanPage() {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const s = useAppStore(useShallow(x => ({
    setArisans: x.setArisans, settings: x.settings, arisans: x.arisans, createArisan: x.createArisan, inviteToArisan: x.inviteToArisan,
    respondToArisan: x.respondToArisan, drawWinner: x.drawWinner, checkArisanExpiries: x.checkArisanExpiries, wargaList: x.wargaList,
    setModal: x.setModal, setToast: x.setToast, txns: x.txns, updateArisan: x.updateArisan, deleteArisan: x.deleteArisan,
    transferReports: x.transferReports, funds: x.funds, addTxn: x.addTxn, activeCommunityId: x.activeCommunityId,
  })));
  const { isAdmin, isBendahara } = useOutletContext() || {};
  const pengurus = isAdmin || isBendahara;
  const today = todayStr();
  const bulanIni = today.slice(0, 7);

  const [bukaId, setBukaId] = useState(null);
  const [bulanDipilih, setMonth] = useState(null);
  const [kocok, setKocok] = useState(null); // null | 'asli' | 'simulasi'
  const [form, setForm] = useState(null); // null | 'baru' | 'edit'
  const [cairkanKey, setCairkanKey] = useState(null);

  const { checkArisanExpiries } = s;
  useEffect(() => { checkArisanExpiries(); }, [checkArisanExpiries]);

  const arisans = s.arisans || [];
  const wargaList = s.wargaList || [];
  const data = { txns: s.txns, transferReports: s.transferReports, wargaList };

  if (s.settings?.arisan_aktif !== true) {
    return (
      <div className="dw">
        <div className="dw-empty">
          <strong>Arisan belum aktif</strong>
          {isAdmin ? 'Aktifkan di Pengaturan untuk membuat grup, mencatat setoran, dan mengocok pemenang.' : 'Hubungi admin bila komunitas Anda ingin memakai fitur arisan.'}
          {isAdmin && <button type="button" className="dw-btn main ar-full" onClick={() => navigate('/settings')}>Buka Pengaturan</button>}
        </div>
      </div>
    );
  }

  const wargaId = findUserWarga(user, wargaList, s.activeCommunityId)?.id || user?.warga_id || user?.id;
  if (!pengurus) {
    const ikut = arisans.filter(a => (a.participants || []).some(p => p.warga_id === wargaId && p.status === 'ACCEPTED'));
    return (
      <>
      <ArisanLive tenantId={s.activeCommunityId} arisans={ikut} wargaId={wargaId} />
      <ArisanWarga
        arisans={arisans}
        wargaId={wargaId}
        today={today}
        {...data}
        onJawab={(id, status) => s.respondToArisan(id, wargaId, status)}
        onBayar={() => navigate('/iuran')}
      />
      </>
    );
  }

  const dibuka = arisans.find(a => a.id === bukaId) || (arisans.length === 1 ? arisans[0] : null);
  // Arisan yang baru mulai bulan depan langsung dibuka di bulan itu, supaya setorannya tidak terlihat hilang.
  const mulai = dibuka ? bulanMulaiArisan(dibuka) : '';
  const month = bulanDipilih || (mulai > bulanIni ? mulai : bulanIni);
  const fund = dibuka ? (s.funds || []).find(f => f.id === fundIdArisan(dibuka)) : null;
  const saldo = Math.max(0, Number(fund?.saldo || 0));
  const baris = dibuka ? barisPencairan({ arisan: dibuka, ...data }) : [];

  if (dibuka && kocok) {
    return (
      <ArisanKocokan
        tenantId={s.activeCommunityId}
        arisan={dibuka}
        month={month}
        simulasi={kocok === 'simulasi'}
        wargaList={wargaList}
        drawWinner={s.drawWinner}
        setToast={s.setToast}
        onClose={() => setKocok(null)}
      />
    );
  }

  const cairkan = async (d) => {
    const fundId = fundIdArisan(dibuka);
    if (!fund) return alert('Kas arisan belum ditemukan.');
    if (!d.warga_id || !(d.jumlah > 0)) return alert('Pilih pemenang dan isi nominal pencairan.');
    if (d.jumlah > saldo) return alert(`Saldo arisan tidak cukup. Saldo tersedia ${fmt(saldo)}.`);
    if (d.jumlah > d.payout_remaining_before) return alert(`Nominal melebihi sisa jatah pemenang. Sisa jatah ${fmt(d.payout_remaining_before)}.`);
    // Dicek sebelum dicatat: bila ditolak server, tanda "sudah dibayar" di pemenang tidak boleh terlanjur ada.
    const kurang = await cekKasCukup(s.settings, s.activeCommunityId, d.metode, d.jumlah);
    if (kurang) return alert(kurang);
    const roundNo = getArisanRoundNo(dibuka);
    const txn = s.addTxn('PENGELUARAN', fundId, d.jumlah, d.ket || `Pencairan Arisan ${dibuka.nama} - Pemenang: ${d.nama}`, d.tanggal, d.warga_id, 'reguler', null, d.bukti || '', {
      ...(d.metode ? { metode: d.metode } : {}),
      arisan_id: dibuka.id,
      round_no: roundNo,
      metadata: {
        arisan: {
          arisan_id: dibuka.id,
          arisan_nama: dibuka.nama || '',
          round_no: roundNo,
          fund_id: fundId,
          payout_to: d.warga_id,
          payout_to_name: d.nama || '',
          history_id: d.history_id || '',
          payout_due: d.payout_due || null,
        },
      },
    });
    if (!txn?.id) return undefined;
    if (d.history_id) {
      s.setArisans(list => list.map(item => (item.id !== dibuka.id ? item : {
        ...item,
        history: (item.history || []).map(h => {
          if (h.id !== d.history_id) return h;
          // Jumlah sebelumnya diambil dari transaksi supaya catatan yang tertinggal ikut benar.
          const paid = Math.max(Number(h.payout_paid || 0), d.payout_paid_before) + d.jumlah;
          const sisa = Math.max(0, Number(h.payout_due || d.payout_due || h.amount || 0) - paid);
          return {
            ...h,
            payout_paid: paid,
            payout_remaining: sisa,
            payout_status: sisa <= 0 ? 'PAID' : 'PARTIAL',
            payout_txn_ids: [...(h.payout_txn_ids || []), txn.id],
          };
        }),
        updated_at: new Date().toISOString(),
      })));
    }
    setCairkanKey(null);
    const cair = {
      tenantId: s.activeCommunityId, txnId: txn.id, nama: d.nama, arisan: dibuka.nama || '', jumlah: d.jumlah, tanggal: d.tanggal, metode: d.metode, adaFoto: !!d.bukti,
      sisa: Math.max(0, d.payout_remaining_before - d.jumlah), pencatat: user?.nama || '', komunitas: s.settings?.nama_komunitas || s.settings?.nama_rt || '',
    };
    return s.setModal({
      type: 'bukti_cair_arisan',
      content: <BuktiCairArisan cair={cair} nomor={nomorWa(wargaList.find(w => w.id === d.warga_id))} onClose={() => useAppStore.getState().closeModal()} />,
    });
  };

  const simpanGrup = (isi) => {
    if (form === 'edit') {
      s.updateArisan(dibuka.id, isi);
    } else {
      const hasil = s.createArisan(isi);
      if (hasil?.success) setBukaId(hasil.arisan.id);
    }
    setForm(null);
  };

  return (
    <>
      <ArisanLive tenantId={s.activeCommunityId} arisans={arisans} wargaId={wargaId} />
      {dibuka ? (
        <ArisanAdmin
          key={dibuka.id}
          arisan={dibuka}
          saldo={saldo}
          month={month}
          bulanIni={bulanIni}
          jumlah={jumlahOrang(s.settings, dibuka)}
          isAdmin={isAdmin}
          {...data}
          setToast={s.setToast}
          onBulan={setMonth}
          onKembali={arisans.length > 1 ? () => setBukaId(null) : null}
          onGrupBaru={() => setForm('baru')}
          onEdit={() => setForm('edit')}
          onPeserta={() => s.setModal({ type: 'arisan_participants', arisan: dibuka })}
          onTempelNama={() => s.setModal({ type: 'mulai_arisan', content: <PesertaSheet arisanId={dibuka.id} /> })}
          onUndangWa={async () => {
            if (await bagikanWa(undanganArisan({ user, tenantId: s.activeCommunityId, arisan: dibuka }).pesan)) s.setToast('Pilih grup WhatsApp-nya. Pesannya juga sudah disalin.');
          }}
          onCatat={() => s.setModal({ type: ADMIN_MULTI_PAYMENT_ENABLED ? 'multi_admin' : 'masuk_pilih' })}
          onUndangSemua={(ids) => { s.inviteToArisan(dibuka.id, ids); s.setToast(`${ids.length} warga diundang.`); }}
          onHapus={() => { setBukaId(null); s.deleteArisan(dibuka.id); }}
          onKocok={() => setKocok('asli')}
          onCoba={() => setKocok('simulasi')}
          onCairkan={setCairkanKey}
          onPutaranBaru={() => s.setModal({ type: 'arisan_round_confirm', arisanId: dibuka.id })}
        />
      ) : (
        <div className="dw">
          <header className="dw-head">
            <div><h1>Arisan</h1></div>
            {arisans.length > 0 && <button type="button" className="dw-btn main" onClick={() => setForm('baru')}>Buat grup</button>}
          </header>
          {arisans.length === 0 ? (
            <div className="dw-empty">
              <strong>Belum ada grup arisan</strong>
              Caranya hanya tiga langkah:
              <ol className="ar-langkah"><li>Buat grup dan isi nominal setorannya</li><li>Tambahkan siapa saja yang ikut</li><li>Catat setoran, lalu kocok pemenangnya</li></ol>
              <button type="button" className="dw-btn main ar-full" onClick={() => setForm('baru')}>Buat grup pertama</button>
            </div>
          ) : (
            <>
              <PilihBulan month={month} bulanIni={bulanIni} onChange={setMonth} />
              <DaftarArisanAdmin arisans={arisans} month={month} {...data} onBuka={setBukaId} />
            </>
          )}
        </div>
      )}
      {form && (
        <FormGrup
          awal={form === 'edit' ? dibuka : null}
          jumlah={form === 'edit' ? jumlahOrang(s.settings, dibuka) : 0}
          adaSetoran={form === 'edit' && (s.txns || []).some(t => t.jenis_txn === 'IURAN' && t.dana === fundIdArisan(dibuka))}
          onSimpan={simpanGrup}
          onClose={() => setForm(null)}
        />
      )}
      {dibuka && cairkanKey !== null && (
        <ArisanCairkan arisan={dibuka} baris={baris} saldo={saldo} keyAwal={cairkanKey} onSubmit={cairkan} onClose={() => setCairkanKey(null)} />
      )}
    </>
  );
}
