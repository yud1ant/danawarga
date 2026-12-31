// @ts-nocheck
// DIBUAT OTOMATIS oleh scripts/build-pengingat-function.mjs. Jangan diedit langsung.
import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

const resolveIuranNominal = (warga = {}, jenisIuran = {}) => {
	const raw = warga?.iuran?.[jenisIuran.id]?.nominal;
	const wargaNominal = Number(raw);
	if (Number.isFinite(wargaNominal) && wargaNominal > 0) return wargaNominal;
	const defaultNominal = Number(jenisIuran?.nominal_default ?? jenisIuran?.nominal ?? 0);
	return Number.isFinite(defaultNominal) && defaultNominal > 0 ? defaultNominal : 0;
};
const getWargaFamilyScope = (warga = {}, familyGroups = []) => {
	const family = (familyGroups || []).find((f) => (f.anggota || []).some((a) => a.id === warga.id && a.status !== "inactive"));
	if (!family) return "standalone";
	return family.admin_id === warga.id ? "kepala" : "anggota";
};
const isIuranApplicableToWarga = (warga = {}, jenisIuran = {}, familyGroups = []) => {
	if (getWargaFamilyScope(warga, familyGroups) === "anggota") return jenisIuran?.berlaku_anggota === true;
	return jenisIuran?.berlaku_kk !== false;
};
const isIuranActiveForWarga = (warga = {}, jenisIuran = {}, familyGroups = []) => {
	if (!isIuranApplicableToWarga(warga, jenisIuran, familyGroups)) return false;
	return warga?.iuran?.[jenisIuran.id]?.aktif !== false;
};
const IURAN_MULAI_KEY = "_mulai";
const isMonthStr = (value) => /^\d{4}-(0[1-9]|1[0-2])$/.test(String(value || ""));
const getWargaIuranMulai = (warga = {}) => {
	const value = warga?.iuran?.[IURAN_MULAI_KEY];
	return isMonthStr(value) ? value : "";
};
const getJenisIuranMulai = (warga = {}, jenis = null) => {
	if (!jenis?.id) return "";
	const value = warga?.iuran?.[jenis.id]?.mulai;
	return isMonthStr(value) ? value : "";
};
const getTunggakanLama = (warga = {}, jenis = null) => {
	const value = jenis?.id ? warga?.iuran?.[jenis.id]?.lama : null;
	return Array.isArray(value) ? value.filter(isMonthStr) : [];
};
const getIuranStartMonth = (warga = {}, settings = {}, jenis = null) => {
	const komunitas = isMonthStr(settings?.iuran_mulai) ? settings.iuran_mulai : "2025-01";
	return [getWargaIuranMulai(warga), getJenisIuranMulai(warga, jenis)].filter(Boolean).reduce((latest, month) => month > latest ? month : latest, komunitas);
};

const computeTunggakanIuran = ({ warga = [], txns = [], settings = {}, jenisIuran = [], arisans = [], familyGroups = [], months = [], suggestStart = false }) => {
	const arisanById = new Map((arisans || []).map((a) => [a.id, a]));
	const arisanByFund = new Map((arisans || []).map((a) => [a.fund_id || `FUND-${a.id}`, a]));
	const komunitasMulai = settings?.iuran_mulai || "2025-01";
	const iuranFundIds = new Set((jenisIuran || []).filter((j) => !(arisanById.get(j.arisan_id) || arisanByFund.get(j.fund_id))).map((j) => j.fund_id));
	return (warga || []).map((w) => {
		const tPerJenis = (jenisIuran || []).map((j) => {
			const linkedArisan = arisanById.get(j.arisan_id) || arisanByFund.get(j.fund_id);
			if (linkedArisan?.status === "CLOSED") return {
				...j,
				tunggakan: [],
				total: 0
			};
			const arisanBillingStart = linkedArisan?.round_started_at ? String(linkedArisan.round_started_at).slice(0, 7) : "";
			if (!isIuranActiveForWarga(w, j, familyGroups)) return {
				...j,
				tunggakan: [],
				total: 0
			};
			const paid = new Set((txns || []).filter((t) => t.jenis_txn === "IURAN" && t.dana === j.fund_id && t.warga_id === w.id && t.bulan).map((t) => t.bulan));
			const nom = resolveIuranNominal(w, j);
			const startMonth = arisanBillingStart || getIuranStartMonth(w, settings, j);
			const lama = linkedArisan ? [] : getTunggakanLama(w, j);
			const tunggakan = (months || []).filter((m) => m >= startMonth || lama.includes(m)).filter((m) => !paid.has(m));
			return {
				...j,
				tunggakan,
				total: tunggakan.length * nom
			};
		});
		const total = tPerJenis.reduce((sum, jenis) => sum + jenis.total, 0);
		const bayarPertama = (txns || []).filter((t) => t.jenis_txn === "IURAN" && t.warga_id === w.id && t.bulan && iuranFundIds.has(t.dana)).reduce((min, t) => !min || t.bulan < min ? t.bulan : min, "");
		const usulanMulai = suggestStart && !getWargaIuranMulai(w) && bayarPertama && bayarPertama > komunitasMulai ? bayarPertama : "";
		return {
			...w,
			tPerJenis,
			total,
			usulanMulai
		};
	}).filter((w) => w.total > 0).sort((a, b) => b.total - a.total);
};

const getPaymentAmount = (payment = {}) => {
	return [
		payment.jumlah_bayar,
		payment.jumlah,
		payment.total_bayar,
		payment.pokok,
		payment.nominal
	].map((v) => Number(v)).filter((v) => Number.isFinite(v) && v > 0)[0] || 0;
};

const MASA_TENGGANG_HARI = 3;
const STATUS_PINJAMAN_BERJALAN = ["AKTIF", "TERLAMBAT"];
const toAmount = (value) => {
	const amount = Number(value);
	return Number.isFinite(amount) ? amount : 0;
};
const pad = (value) => String(value).padStart(2, "0");
const dateOnly = (value) => {
	const text = String(value || "").slice(0, 10);
	return /^\d{4}-\d{2}-\d{2}$/.test(text) ? text : "";
};
const addMonths = (dateStr, months) => {
	const [y, m, d] = dateStr.split("-").map(Number);
	const target = new Date(Date.UTC(y, m - 1 + months, 1));
	const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
	return `${target.getUTCFullYear()}-${pad(target.getUTCMonth() + 1)}-${pad(Math.min(d, lastDay))}`;
};
const addDays = (dateStr, days) => {
	const [y, m, d] = dateStr.split("-").map(Number);
	const date = new Date(Date.UTC(y, m - 1, d + days));
	return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
};
const getTanggalMulaiCicilan = (loan = {}) => dateOnly(loan.tanggal_dicairkan) || dateOnly(loan.tanggal);
const getJumlahJatuhTempo = (loan = {}) => loan.jenis_pelunasan === "angsur" ? Math.max(1, Math.floor(toAmount(loan.jumlah_cicilan)) || 1) : 1;
const getJatuhTempo = (loan = {}, ke = 1) => {
	const mulai = getTanggalMulaiCicilan(loan);
	if (!mulai) return "";
	const target = loan.jenis_pelunasan === "angsur" ? "" : dateOnly(loan.tgl_lunas);
	return target && target >= mulai ? target : addMonths(mulai, ke);
};
const getJadwalCicilan = (loan = {}, payments = [], today = "") => {
	const mulai = getTanggalMulaiCicilan(loan);
	const hariIni = dateOnly(today);
	const jumlah = Math.max(0, toAmount(loan.jumlah));
	if (!mulai || !hariIni || jumlah <= 0) return [];
	const n = getJumlahJatuhTempo(loan);
	const dasar = Math.floor(jumlah / n);
	const totalDibayar = Math.max(0, jumlah - Math.max(0, toAmount(loan.sisa)));
	const loanPayments = (payments || []).filter((p) => p?.loan_id === loan.id).map((p) => ({
		tanggal: dateOnly(p.tanggal) || mulai,
		jumlah: getPaymentAmount(p),
		created_at: String(p.created_at || "")
	})).filter((p) => p.jumlah > 0).sort((a, b) => a.tanggal.localeCompare(b.tanggal) || a.created_at.localeCompare(b.created_at));
	const tercatat = loanPayments.reduce((sum, p) => sum + p.jumlah, 0);
	const aliran = [];
	if (totalDibayar > tercatat) aliran.push({
		tanggal: mulai,
		jumlah: totalDibayar - tercatat
	});
	let sisaAlokasi = totalDibayar - aliran.reduce((sum, p) => sum + p.jumlah, 0);
	loanPayments.forEach((p) => {
		const masuk = Math.min(p.jumlah, sisaAlokasi);
		sisaAlokasi -= masuk;
		if (masuk > 0) aliran.push({
			tanggal: p.tanggal,
			jumlah: masuk
		});
	});
	const dibayarSampai = (tanggal) => aliran.reduce((sum, p) => sum + (p.tanggal <= tanggal ? p.jumlah : 0), 0);
	const tanggalMencapai = (target) => {
		let total = 0;
		for (const p of aliran) {
			total += p.jumlah;
			if (total >= target) return p.tanggal;
		}
		return "";
	};
	let batasSebelumnya = "";
	let antrian = 0;
	return Array.from({ length: n }, (_, index) => {
		const ke = index + 1;
		const akhir = ke === n;
		const jatuhTempo = getJatuhTempo(loan, ke);
		const batas = addDays(jatuhTempo, 3);
		const sejak = batasSebelumnya;
		batasSebelumnya = batas;
		const item = {
			ke,
			akhir,
			jatuhTempo,
			batas,
			nominal: akhir ? jumlah - dasar * (n - 1) : dasar,
			tanggalBayar: "",
			jumlahBayar: 0,
			tertutup: false,
			tanggalLunas: "",
			kurang: 0,
			status: "mendatang"
		};
		const lewat = hariIni > item.batas;
		const sudahJatuhTempo = hariIni >= jatuhTempo;
		if (akhir) {
			const tanggalLunas = tanggalMencapai(jumlah);
			item.tanggalLunas = tanggalLunas;
			item.jumlahBayar = dibayarSampai(hariIni);
			if (tanggalLunas) item.status = tanggalLunas > batas ? "lunas_telat" : "lunas";
			else if (lewat) item.status = "belum";
			else item.status = sudahJatuhTempo ? "tenggang" : "mendatang";
			if (item.status === "belum") item.kurang = Math.max(0, jumlah - totalDibayar);
			return item;
		}
		while (antrian < aliran.length && sejak && aliran[antrian].tanggal <= sejak) antrian++;
		const berikut = antrian < aliran.length && aliran[antrian].tanggal <= hariIni ? aliran[antrian] : null;
		const pakai = () => {
			const akhirJendela = berikut.tanggal <= batas ? batas : berikut.tanggal;
			let total = 0;
			while (antrian < aliran.length && aliran[antrian].tanggal <= akhirJendela && aliran[antrian].tanggal <= hariIni) {
				total += aliran[antrian].jumlah;
				antrian++;
			}
			return total;
		};
		if (dibayarSampai(lewat ? batas : hariIni) >= dasar * ke) {
			if (berikut && berikut.tanggal <= batas) {
				item.tanggalBayar = berikut.tanggal;
				item.jumlahBayar = pakai();
			} else item.tertutup = true;
			item.status = "dibayar";
		} else if (berikut && berikut.tanggal <= batas) {
			item.tanggalBayar = berikut.tanggal;
			item.jumlahBayar = pakai();
			item.status = "dibayar";
		} else if (!lewat) item.status = sudahJatuhTempo ? "tenggang" : "mendatang";
		else if (dibayarSampai(hariIni) >= dasar * ke) {
			item.status = "telat_dibayar";
			item.tanggalLunas = tanggalMencapai(dasar * ke);
			item.jumlahBayar = berikut ? pakai() : 0;
		} else if (berikut) {
			item.status = "telat_dibayar";
			item.tanggalLunas = berikut.tanggal;
			item.jumlahBayar = pakai();
		} else {
			item.status = "belum";
			item.kurang = item.nominal;
		}
		return item;
	});
};

const HARI_SEBELUM_CICILAN = 3;
const MAKS_TANGGAL_PENGINGAT = 2;
const TANGGAL_TERAKHIR = 28;
const BULAN = [
	"Januari",
	"Februari",
	"Maret",
	"April",
	"Mei",
	"Juni",
	"Juli",
	"Agustus",
	"September",
	"Oktober",
	"November",
	"Desember"
];
const namaBulan = (month) => `${BULAN[Number(month.slice(5, 7)) - 1]} ${month.slice(0, 4)}`;
const namaTanggal = (date) => `${Number(date.slice(8, 10))} ${namaBulan(date)}`;
const normalisasiPengingat = (raw) => {
	const tanggal = [...new Set((Array.isArray(raw?.tanggal) ? raw.tanggal : []).map(Number).filter((d) => Number.isInteger(d) && d >= 1 && d <= 28))].sort((a, b) => a - b).slice(0, 2);
	return {
		iuran: raw?.iuran === true,
		tanggal: tanggal.length ? tanggal : [5],
		cicilan: raw?.cicilan === true
	};
};
const isPengingatIuranAktif = (settings) => settings?.iuran_aktif !== false && normalisasiPengingat(settings?.pengingat_tagihan).iuran;
const isPengingatCicilanAktif = (settings) => settings?.sp_aktif === true && normalisasiPengingat(settings?.pengingat_tagihan).cicilan;
const laporanMenunggu = (reports = []) => (reports || []).filter((r) => String(r?.status || "").trim().toUpperCase().replace(/\s+/g, "_") === "MENUNGGU_KONFIRMASI");
const iuranMenunggu = (reports, wargaId, fundId, month) => reports.some((r) => {
	if (!Array.isArray(r.items) || r.items.length === 0) return r.warga_id === wargaId;
	return r.items.some((it) => {
		const meta = it?.meta || {};
		if (it?.jenis !== "iuran" && it?.jenis !== "arisan") return false;
		if ((meta.target_warga_id || r.warga_id) !== wargaId) return false;
		if ((meta.dana || `FUND-${meta.arisan_id}`) !== fundId) return false;
		const bulan = [].concat(meta.bulan || []);
		return bulan.length === 0 || bulan.includes(month);
	});
});
const cicilanMenunggu = (reports, loan) => reports.some((r) => {
	if (!Array.isArray(r.items) || r.items.length === 0) return r.warga_id === loan.warga_id;
	return r.items.some((it) => it?.meta?.loan_id === loan.id);
});
const wajibIuran = (jenis, wargaId, arisans) => {
	const arisan = (arisans || []).find((a) => a.id === jenis.arisan_id || (a.fund_id || `FUND-${a.id}`) === jenis.fund_id);
	return !arisan || (arisan.participants || []).some((p) => p?.warga_id === wargaId && p.status === "ACCEPTED");
};
const adaIuranBelumBayar = ({ wargaId, month, wargaList = [], familyGroups = [], settings = {}, jenisIuran = settings?.jenis_iuran || [], arisans = [], txns = [], transferReports = [] }) => {
	const keluarga = (familyGroups || []).find((f) => f.admin_id === wargaId);
	const target = new Set([wargaId, ...(keluarga?.anggota || []).filter((a) => a?.status !== "inactive").map((a) => a?.id)]);
	const menunggu = laporanMenunggu(transferReports);
	return (wargaList || []).filter((w) => target.has(w.id) && w.aktif !== false).some((w) => computeTunggakanIuran({
		warga: [w],
		txns,
		settings,
		arisans,
		familyGroups,
		months: [month],
		jenisIuran: jenisIuran.filter((j) => wajibIuran(j, w.id, arisans))
	}).some((r) => r.tPerJenis.some((j) => j.total > 0 && !iuranMenunggu(menunggu, w.id, j.fund_id, month))));
};
const getCicilanDekat = ({ wargaId, today, loans = [], payments = [], transferReports = [] }) => {
	const menunggu = laporanMenunggu(transferReports);
	return (loans || []).filter((l) => l.warga_id === wargaId && STATUS_PINJAMAN_BERJALAN.includes(l.status) && Number(l.sisa) > 0 && !cicilanMenunggu(menunggu, l)).flatMap((l) => getJadwalCicilan(l, payments, today).filter((c) => (c.status === "mendatang" || c.status === "tenggang") && addDays(c.jatuhTempo, -3) <= today).map((c) => ({
		loanId: l.id,
		ke: c.ke,
		jatuhTempo: c.jatuhTempo
	}))).sort((a, b) => a.jatuhTempo.localeCompare(b.jatuhTempo));
};
const pesanIuran = (month) => ({
	jenis: "iuran",
	url: "/iuran",
	judul: "Pengingat iuran",
	isi: `Iuran bulan ${namaBulan(month)} belum tercatat. Kalau sudah bayar, abaikan pesan ini.`
});
const pesanCicilan = (c, today) => ({
	jenis: "cicilan",
	url: "/pinjaman",
	judul: "Pengingat cicilan",
	isi: c.jatuhTempo === today ? `Cicilan Anda jatuh tempo hari ini, ${namaTanggal(c.jatuhTempo)}. Kalau sudah bayar, abaikan pesan ini.` : `Cicilan Anda jatuh tempo ${namaTanggal(c.jatuhTempo)}. Kalau sudah bayar, abaikan pesan ini.`
});
const isJadwalIuran = (settings, today) => isPengingatIuranAktif(settings) && normalisasiPengingat(settings.pengingat_tagihan).tanggal.includes(Number(today.slice(8, 10)));
const notifikasiHariIni = (data) => {
	const { settings, today } = data;
	const hasil = [];
	if (isJadwalIuran(settings, today) && adaIuranBelumBayar({
		...data,
		month: today.slice(0, 7)
	})) hasil.push({
		...pesanIuran(today.slice(0, 7)),
		kunci: today
	});
	if (isPengingatCicilanAktif(settings)) {
		const c = getCicilanDekat(data).find((x) => x.jatuhTempo === today || addDays(x.jatuhTempo, -3) === today);
		if (c) hasil.push({
			...pesanCicilan(c, today),
			kunci: today
		});
	}
	return hasil;
};

const waktuWib = (now = /* @__PURE__ */ new Date()) => {
	const wib = new Date(now.getTime() + 7 * 3600 * 1e3).toISOString();
	return {
		today: wib.slice(0, 10),
		jam: Number(wib.slice(11, 13))
	};
};
async function jalankanPengingat({ db, kirim, today, uji = false }) {
	const ringkas = {
		tanggal: today,
		uji,
		komunitas: 0,
		calon: 0,
		terkirim: 0,
		gagal: 0,
		galat: 0
	};
	const pengaturan = (await db.ambil("settings", "tenant_id,nama_komunitas,iuran_aktif,sp_aktif,iuran_mulai,jenis_iuran,pengingat_tagihan", [[
		"not",
		"pengingat_tagihan",
		null
	]])).filter((s) => isJadwalIuran(s, today) || isPengingatCicilanAktif(s));
	for (const settings of pengaturan) try {
		await kirimKomunitas({
			db,
			kirim,
			today,
			uji,
			settings,
			ringkas
		});
		ringkas.komunitas += 1;
	} catch (err) {
		ringkas.galat += 1;
		console.error("[pengingat]", settings.tenant_id, err?.message || err);
	}
	return ringkas;
}
async function kirimKomunitas({ db, kirim, today, uji, settings, ringkas }) {
	const t = [
		"eq",
		"tenant_id",
		settings.tenant_id
	];
	const langganan = await db.ambil("push_subscriptions", "id,user_id,endpoint,subscription", [t, [
		"eq",
		"aktif",
		true
	]]);
	const penerima = [...new Set(langganan.map((s) => s.user_id).filter(Boolean))];
	if (!penerima.length) return;
	const iuran = isJadwalIuran(settings, today);
	const cicilan = isPengingatCicilanAktif(settings);
	const [wargaList, transferReports, familyGroups, arisans, txns, loans] = await Promise.all([
		db.ambil("warga", "id,aktif,status,iuran", [t]),
		db.ambil("transfer_reports", "id,warga_id,status,items", [t]),
		iuran ? db.ambil("family_groups", "id,admin_id,anggota", [t]) : [],
		iuran ? db.ambil("arisan", "id,status,fund_id,round_started_at,participants", [t]) : [],
		iuran ? db.ambil("transaksi", "id,warga_id,jenis_txn,dana,bulan", [
			t,
			[
				"eq",
				"jenis_txn",
				"IURAN"
			],
			[
				"eq",
				"bulan",
				today.slice(0, 7)
			]
		]) : [],
		cicilan ? db.ambil("loans", "id,warga_id,status,jumlah,sisa,tanggal,tgl_lunas,tanggal_dicairkan,jenis_pelunasan,jumlah_cicilan", [t, [
			"in",
			"status",
			["AKTIF", "TERLAMBAT"]
		]]) : []
	]);
	const payments = loans.length ? await db.ambil("payments", "id,loan_id,tanggal,jumlah,jumlah_bayar,total_bayar,created_at", [t, [
		"in",
		"loan_id",
		loans.map((l) => l.id)
	]]) : [];
	const aktif = new Set(wargaList.filter((w) => w.aktif !== false && w.status !== "pending_join" && w.status !== "rejected").map((w) => w.id));
	const tugas = penerima.filter((id) => aktif.has(id)).flatMap((wargaId) => notifikasiHariIni({
		wargaId,
		today,
		settings,
		wargaList,
		familyGroups,
		arisans,
		txns,
		transferReports,
		loans,
		payments
	}).map((n) => ({
		...n,
		wargaId
	})));
	ringkas.calon += tugas.length;
	if (uji || !tugas.length) return;
	const baru = new Set((await db.klaim(tugas.map((n) => ({
		tenant_id: settings.tenant_id,
		user_id: n.wargaId,
		jenis: n.jenis,
		kunci: n.kunci
	})))).map((k) => `${k.user_id}|${k.jenis}`));
	for (const n of tugas.filter((x) => baru.has(`${x.wargaId}|${x.jenis}`))) for (const sub of langganan.filter((s) => s.user_id === n.wargaId)) {
		const hasil = await kirim(sub.subscription, {
			title: settings.nama_komunitas ? `${n.judul} · ${settings.nama_komunitas}` : n.judul,
			body: n.isi,
			url: n.url,
			type: `pengingat_${n.jenis}`,
			badgeCount: 1
		});
		if (hasil.ok) ringkas.terkirim += 1;
		else {
			ringkas.gagal += 1;
			if (hasil.status === 404 || hasil.status === 410) await db.matikan(sub.id);
		}
	}
}

const HALAMAN = 1e3;
const json = (body, status = 200) => new Response(JSON.stringify(body), {
	status,
	headers: { "Content-Type": "application/json" }
});
Deno.serve(async (req) => {
	if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
	try {
		const env = (name) => Deno.env.get(name) || "";
		const supabase = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false } });
		const kunci = req.headers.get("x-pengingat-kunci") || "";
		const klaim = async (baris) => {
			const { data, error } = await supabase.rpc("dw_pengingat_klaim", {
				p_kunci: kunci,
				p_baris: baris
			});
			if (error) throw new Error(error.message);
			return data;
		};
		if (!kunci || await klaim([]) === null) return json({ error: "Tidak diizinkan" }, 401);
		const { uji = false } = await req.json().catch(() => ({}));
		const { today, jam } = waktuWib();
		if (!uji && (jam < 7 || jam >= 20)) return json({ dilewati: "di luar jam 07-20 WIB" });
		webpush.setVapidDetails(env("VAPID_SUBJECT"), env("VAPID_PUBLIC_KEY"), env("VAPID_PRIVATE_KEY"));
		const db = {
			klaim,
			async ambil(tabel, kolom, filter) {
				const semua = [];
				for (let mulai = 0;; mulai += HALAMAN) {
					let q = supabase.from(tabel).select(kolom);
					for (const [op, k, v] of filter) q = op === "eq" ? q.eq(k, v) : op === "in" ? q.in(k, v) : q.not(k, "is", v);
					const { data, error } = await q.order(tabel === "settings" ? "tenant_id" : "id").range(mulai, mulai + HALAMAN - 1);
					if (error) throw new Error(`${tabel}: ${error.message}`);
					semua.push(...data);
					if (data.length < HALAMAN) return semua;
				}
			},
			async matikan(id) {
				await supabase.from("push_subscriptions").update({ aktif: false }).eq("id", id);
			}
		};
		const kirim = async (subscription, isi) => {
			try {
				await webpush.sendNotification(subscription, JSON.stringify(isi), { TTL: 12 * 3600 });
				return { ok: true };
			} catch (err) {
				return {
					ok: false,
					status: Number(err?.statusCode || 0)
				};
			}
		};
		return json(await jalankanPengingat({
			db,
			kirim,
			today,
			uji: uji === true
		}));
	} catch (err) {
		console.error("[pengingat]", err?.message || err);
		return json({ error: "Gagal menjalankan pengingat" }, 500);
	}
});

//#endregion