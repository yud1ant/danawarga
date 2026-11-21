import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { loadSinomanPublicSettings, loadSinomanSnapshot, saveSinomanMemberChangeRequest } from './lib/sinomanDb';
import { normalizeRt, uid } from './sinomanData';
import './sinoman.css';

const HERO_PHOTO = '/sinoman_images/hero.jpeg';
const FOTO_KEGIATAN = '/sinoman_images/WhatsApp Image 2026-06-05 at 15.19.37.jpeg';
const FOTO_PENGURUS = '/sinoman_images/WhatsApp Image 2026-06-05 at 15.19.37 (1).jpeg';
const FOTO_PELAYANAN = '/sinoman_images/WhatsApp Image 2026-06-05 at 15.19.37 (3).jpeg';
const FOTO_ADMIN = '/sinoman_images/WhatsApp Image 2026-06-05 at 15.19.38 (2).jpeg';
const FOTO_PETA_MAKAM = '/sinoman_images/peta-makam.png';
const HERO_TYPE_LINES = ['Menjaga Amanat.', 'Mempersiapkan Masa Depan Umat.'];
const HERO_TYPE_TEXT = HERO_TYPE_LINES.join('\n');
const SINOMAN_LYRICS = [
  'Bismillah kita melangkah',
  'Menata niat, menjaga arah',
  'Untuk umat dan masa depan',
  'Kita rawat sebuah amanah',
  '',
  'Hidup hanyalah jalan pulang',
  'Setiap insan pasti berpulang',
  'Menuju sunyi rumah abadi',
  'Dengan doa yang mengiringi',
  '',
  'Saat duka mengetuk pintu',
  'Kita hadir saling membantu',
  'Bukan sekedar mengantar pergi',
  'Tapi menjaga yang ditinggali',
  '',
  'Gotong royong menjadi tanda',
  'Bahwa iman hidup dalam rasa',
  'Ringan beban bila bersama',
  'Kuat hati karena saudara',
  '',
  'Rajawali, Rajawali',
  'Terbang dalam doa dan bakti',
  'Rajawali, Rajawali',
  'Menjaga amanah sepenuh hati',
  '',
  'Dari warga untuk sesama',
  'Dari amanah menjadi karya',
  'Sinoman Rajawali teguh berdiri',
  'Mengabdi lintas generasi',
].join('\n');
const moneyFormat = new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 });

function resolvePortalSlideUrl(media) {
  if (!media) return '';
  if (typeof media === 'string') return media;
  return media.url || media.secure_url || media.secureUrl || media.publicUrl || media.thumb_url || '';
}

const emptyRegistrationForm = {
  isMuslim: '',
  isRw4Resident: '',
  name: '',
  nik: '',
  gender: '',
  birthDate: '',
  phone: '',
  rt: '',
  houseBlock: '',
  photo: '',
  photoName: '',
  paymentPlan: 'cash',
  notes: '',
  agreement: false,
};

function normalizeCitizenName(value) {
  return String(value || '')
    .normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .replace(/\b(alm|almarhum|almarhumah|bapak|ibu|pak|bu|h|hj)\b\.?/gi, ' ')
    .replace(/[^a-z0-9]+/gi, ' ').trim().replace(/\s+/g, ' ')
    .toUpperCase();
}

function normalizeHouseBlock(value) {
  return String(value || '').trim()
    .replace(/^wisma\s+lidah\s+kulon\s*/i, '')
    .replace(/[^a-z0-9]/gi, '').replace(/\d+/g, (d) => String(Number(d)))
    .toUpperCase();
}

function boundedNameDistance(left, right, maxDistance) {
  if (Math.abs(left.length - right.length) > maxDistance) return maxDistance + 1;
  let prev = Array.from({ length: right.length + 1 }, (_, i) => i);
  for (let i = 1; i <= left.length; i++) {
    const cur = [i]; let rowMin = cur[0];
    for (let j = 1; j <= right.length; j++) {
      const cost = left[i - 1] === right[j - 1] ? 0 : 1;
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      rowMin = Math.min(rowMin, cur[j]);
    }
    if (rowMin > maxDistance) return maxDistance + 1;
    prev = cur;
  }
  return prev[right.length];
}

function isCitizenNameMatch(memberName, inputName) {
  const c = normalizeCitizenName(memberName);
  const q = normalizeCitizenName(inputName);
  const qc = q.replace(/\s/g, '');
  if (qc.length < 4 || !c) return false;
  if (c.replace(/\s/g, '').includes(qc)) return true;
  const ct = c.split(' ').filter((t) => t.length >= 3);
  const qt = q.split(' ').filter((t) => t.length >= 3);
  if (!qt.length) return false;
  return qt.every((qtok) => ct.some((ctok) => {
    if (ctok.includes(qtok) || qtok.includes(ctok)) return true;
    return boundedNameDistance(ctok, qtok, qtok.length >= 7 ? 2 : 1) <= 1;
  }));
}

function getMemberHouseBlock(member = {}) {
  return normalizeHouseBlock(
    member.houseBlock || member.block
    || String(member.ktpAddress?.street || member.address || '').replace(/^Wisma Lidah Kulon\s*/i, ''),
  );
}

function useScrollHeader() {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 60);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  return scrolled;
}

function useScrollReveal() {
  const ref = useRef(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      ([entry]) => { if (entry.isIntersecting) { setVisible(true); obs.disconnect(); } },
      { threshold: 0.08 },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);
  return [ref, visible];
}

function AccordionSection({ title, defaultOpen, children, thumbnail }) {
  const [open, setOpen] = useState(defaultOpen);
  const contentRef = useRef(null);
  return (
    <div className={`spp-accordion ${open ? 'is-open' : ''}`}>
      <button className="spp-accordion-trigger" onClick={() => setOpen(!open)} type="button">
        <span>{title}</span>
        <svg className="spp-chevron" width="20" height="20" viewBox="0 0 20 20" fill="none">
          <path d="M6 8L10 12L14 8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      <div className="spp-accordion-content" style={{ maxHeight: open ? 9999 : 0 }}>
        <div ref={contentRef} className="spp-accordion-body">
          {thumbnail && <img src={thumbnail} alt="" className="spp-accordion-thumb" loading="lazy" />}
          {children}
        </div>
      </div>
    </div>
  );
}

function FaqItem({ question, children }) {
  const [open, setOpen] = useState(false);
  const contentRef = useRef(null);
  return (
    <article className={`spp-faq-item ${open ? 'is-open' : ''}`}>
      <button className="spp-faq-question" type="button" onClick={() => setOpen(!open)}>
        <span>{question}</span>
        <svg className="spp-faq-chevron" width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
          <path d="M6 8L10 12L14 8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      <div className="spp-faq-answer-wrap" style={{ maxHeight: open ? contentRef.current?.scrollHeight : 0 }}>
        <div ref={contentRef} className="spp-faq-answer">
          {children}
        </div>
      </div>
    </article>
  );
}

function ScrollRevealSection({ children, className = '' }) {
  const [ref, visible] = useScrollReveal();
  return (
    <section ref={ref} className={`spp-reveal ${visible ? 'is-visible' : ''} ${className}`}>
      {children}
    </section>
  );
}

export default function SinomanPublicPortal() {
  const navigate = useNavigate();
  const scrolled = useScrollHeader();
  const audioRef = useRef(null);
  const musicPlayAttemptRef = useRef(false);
  const [state, setState] = useState(null);
  const [publicSettings, setPublicSettings] = useState(null);
  const portalDataPromiseRef = useRef(null);
  const [activeNav, setActiveNav] = useState('');
  const [verifyMode, setVerifyMode] = useState(null);
  const [verifyRt, setVerifyRt] = useState('');
  const [verifyBlock, setVerifyBlock] = useState('');
  const [verifyName, setVerifyName] = useState('');
  const [verifyError, setVerifyError] = useState('');
  const [verifyResult, setVerifyResult] = useState(null);
  const [openingMemberPortal, setOpeningMemberPortal] = useState(false);
  const [claimFailures, setClaimFailures] = useState(0);
  const [claimLockedUntil, setClaimLockedUntil] = useState(0);
  const [typedHeroLength, setTypedHeroLength] = useState(0);
  const [activitySlide, setActivitySlide] = useState(0);
  const [registrationForm, setRegistrationForm] = useState(emptyRegistrationForm);
  const [registrationError, setRegistrationError] = useState('');
  const [registrationSuccess, setRegistrationSuccess] = useState('');
  const [registrationSubmitting, setRegistrationSubmitting] = useState(false);
  const [portalDataLoading, setPortalDataLoading] = useState(false);
  const [musicNeedsTap, setMusicNeedsTap] = useState(false);
  const [musicPlaying, setMusicPlaying] = useState(false);
  const [showLyrics, setShowLyrics] = useState(false);

  useEffect(() => { document.title = 'Yayasan Sinoman Rajawali RW 4'; return () => { document.title = 'DANAWARGA'; }; }, []);

  useEffect(() => {
    setTypedHeroLength(0);
    let cancelled = false;
    let timeout = null;

    const runTypeLoop = (length, mode) => {
      if (cancelled) return;
      setTypedHeroLength(length);

      if (mode === 'typing') {
        if (length >= HERO_TYPE_TEXT.length) {
          timeout = setTimeout(() => runTypeLoop(length, 'deleting'), 2600);
          return;
        }
        timeout = setTimeout(() => runTypeLoop(length + 1, 'typing'), 95);
        return;
      }

      if (length <= 0) {
        timeout = setTimeout(() => runTypeLoop(1, 'typing'), 1000);
        return;
      }
      timeout = setTimeout(() => runTypeLoop(length - 1, 'deleting'), 55);
    };

    timeout = setTimeout(() => runTypeLoop(1, 'typing'), 700);
    return () => {
      cancelled = true;
      if (timeout) clearTimeout(timeout);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    loadSinomanPublicSettings().then((settings) => {
      if (!cancelled) setPublicSettings(settings);
    });
    return () => { cancelled = true; };
  }, []);

  const rtList = useMemo(() => {
    const raw = state?.settings?.rtList || publicSettings?.rtList;
    return Array.isArray(raw) && raw.length ? raw : ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10'];
  }, [state, publicSettings]);

  const ensurePortalData = useCallback(async () => {
    if (state) return state;
    if (!portalDataPromiseRef.current) {
      setPortalDataLoading(true);
      portalDataPromiseRef.current = loadSinomanSnapshot()
        .then((snapshot) => {
          setState(snapshot.state);
          return snapshot.state;
        })
        .catch((error) => {
          portalDataPromiseRef.current = null;
          throw error;
        })
        .finally(() => {
          setPortalDataLoading(false);
        });
    }
    return portalDataPromiseRef.current;
  }, [state]);

  const scrollToSection = useCallback((id) => {
    setActiveNav(id);
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  const handleVerify = useCallback(async (e) => {
    e.preventDefault();
    let portalState = state;
    if (!portalState) {
      setVerifyError('Memuat data anggota...');
      try {
        portalState = await ensurePortalData();
      } catch (error) {
        setVerifyError(error?.message || 'Data anggota belum bisa dimuat. Coba lagi sebentar.');
        return;
      }
    }
    const normalizedRt = normalizeRt(verifyRt);
    const normalizedBlock = normalizeHouseBlock(verifyBlock);
    const normalizedName = normalizeCitizenName(verifyName);
    const lockedRemaining = Math.ceil((claimLockedUntil - Date.now()) / 1000);
    if (lockedRemaining > 0) {
      setVerifyError(`Percobaan terlalu banyak. Coba lagi sekitar ${Math.ceil(lockedRemaining / 60)} menit.`);
      return;
    }
    if (!normalizedRt || !normalizedBlock || !normalizedName) {
      setVerifyError('RT, blok rumah, dan nama anggota wajib diisi.');
      return;
    }
    if (normalizedName.replace(/\s/g, '').length < 4) {
      setVerifyError('Nama anggota minimal 4 huruf.');
      return;
    }
    const matches = (portalState?.members || []).filter((m) =>
      normalizeRt(m.ktpAddress?.rt || m.domicileAddress?.rt) === normalizedRt
      && getMemberHouseBlock(m) === normalizedBlock,
    );
    if (!matches.length) {
      const nf = claimFailures + 1;
      setClaimFailures(nf);
      if (nf >= 5) setClaimLockedUntil(Date.now() + 5 * 60 * 1000);
      setVerifyError(`Data anggota untuk RT ${normalizedRt} blok ${normalizedBlock} belum ditemukan.`);
      return;
    }
    const matched = matches.find((m) => isCitizenNameMatch(m.name, verifyName));
    if (!matched) {
      const nf = claimFailures + 1;
      setClaimFailures(nf);
      if (nf >= 5) setClaimLockedUntil(Date.now() + 5 * 60 * 1000);
      setVerifyError('Nama anggota belum cocok dengan data di alamat tersebut.');
      return;
    }
    setVerifyError('');
    setClaimFailures(0);
    setClaimLockedUntil(0);
    const nextSession = {
      id: 'usr_anggota',
      name: 'Anggota',
      role: 'anggota',
      rtScope: null,
      citizenRt: normalizedRt,
      citizenHouseBlock: normalizedBlock,
      citizenSelectedMemberId: matched.id || matches[0]?.id || '',
      citizenActiveMenu: 'keanggotaan',
    };
    setOpeningMemberPortal(true);
    await new Promise((resolve) => {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => setTimeout(resolve, 550));
      });
    });
    navigate('/sinoman/anggota', { state: { citizenSession: nextSession } });
  }, [verifyRt, verifyBlock, verifyName, state, ensurePortalData, claimFailures, claimLockedUntil, navigate]);

  const resetVerify = useCallback(() => {
    setVerifyMode(null);
    setVerifyRt('');
    setVerifyBlock('');
    setVerifyName('');
    setVerifyError('');
    setVerifyResult(null);
  }, []);

  const closeMembershipModal = useCallback(() => {
    if (openingMemberPortal) return;
    setVerifyMode(null);
    setVerifyError('');
    setVerifyResult(null);
    setRegistrationError('');
  }, [openingMemberPortal]);

  const settings = state?.settings || publicSettings || {};
  const nama = settings.nama || 'Sinoman Rajawali RW 4';
  const landPrice = Number(settings.hargaLahan || 3500000);
  const musicUrl = resolvePortalSlideUrl(settings.auditMetadata?.publicMusic);
  const activitySlides = useMemo(() => {
    const configuredSlides = Array.isArray(settings.auditMetadata?.publicSlides)
      ? settings.auditMetadata.publicSlides
          .map((slide) => ({
            ...slide,
            src: resolvePortalSlideUrl(slide.media || slide.src || slide.url || slide),
          }))
          .filter((slide) => slide.src)
      : [];
    return configuredSlides;
  }, [settings.auditMetadata?.publicSlides]);
  const playMusic = useCallback(async () => {
    const audio = audioRef.current;
    if (!audio || !musicUrl) return;
    if (!audio.paused || musicPlayAttemptRef.current) return;
    musicPlayAttemptRef.current = true;
    try {
      await audio.play();
      setMusicPlaying(true);
      setMusicNeedsTap(false);
    } catch {
      setMusicPlaying(false);
      setMusicNeedsTap(true);
    } finally {
      musicPlayAttemptRef.current = false;
    }
  }, [musicUrl]);
  const toggleMusic = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !musicUrl) return;
    if (audio.paused) {
      playMusic();
      return;
    }
    audio.pause();
    setMusicPlaying(false);
  }, [musicUrl, playMusic]);
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !musicUrl) return undefined;

    const handlePlay = () => {
      setMusicPlaying(true);
      setMusicNeedsTap(false);
    };
    const handlePause = () => setMusicPlaying(false);
    const tryPlay = () => {
      if (!audio.paused || musicPlayAttemptRef.current) return;
      musicPlayAttemptRef.current = true;
      audio.play().then(() => {
        setMusicPlaying(true);
        setMusicNeedsTap(false);
      }).catch(() => {
        setMusicPlaying(false);
        setMusicNeedsTap(true);
      }).finally(() => {
        musicPlayAttemptRef.current = false;
      });
    };
    audio.addEventListener('play', handlePlay);
    audio.addEventListener('pause', handlePause);
    audio.addEventListener('loadedmetadata', tryPlay);
    audio.addEventListener('canplay', tryPlay);
    audio.volume = 0.55;
    audio.load();
    tryPlay();

    const unlockOnInteraction = () => {
      if (!audio.paused) return;
      tryPlay();
    };
    const removeInteractionListeners = () => {
      window.removeEventListener('click', unlockOnInteraction);
      window.removeEventListener('pointerup', unlockOnInteraction);
      window.removeEventListener('touchend', unlockOnInteraction);
      window.removeEventListener('wheel', unlockOnInteraction);
      window.removeEventListener('scroll', unlockOnInteraction);
      window.removeEventListener('keydown', unlockOnInteraction);
    };
    audio.addEventListener('play', removeInteractionListeners);
    window.addEventListener('click', unlockOnInteraction, { passive: true });
    window.addEventListener('pointerup', unlockOnInteraction, { passive: true });
    window.addEventListener('touchend', unlockOnInteraction, { passive: true });
    window.addEventListener('wheel', unlockOnInteraction, { passive: true });
    window.addEventListener('scroll', unlockOnInteraction, { passive: true });
    window.addEventListener('keydown', unlockOnInteraction);

    return () => {
      musicPlayAttemptRef.current = false;
      audio.removeEventListener('play', handlePlay);
      audio.removeEventListener('play', removeInteractionListeners);
      audio.removeEventListener('pause', handlePause);
      audio.removeEventListener('loadedmetadata', tryPlay);
      audio.removeEventListener('canplay', tryPlay);
      removeInteractionListeners();
      audio.pause();
      audio.currentTime = 0;
    };
  }, [musicUrl]);
  useEffect(() => {
    setActivitySlide((current) => Math.min(current, Math.max(0, activitySlides.length - 1)));
    if (activitySlides.length <= 1) return undefined;
    const interval = setInterval(() => {
      setActivitySlide((current) => (current + 1) % activitySlides.length);
    }, 4500);
    return () => clearInterval(interval);
  }, [activitySlides.length]);
  const typedHeroText = HERO_TYPE_TEXT.slice(0, typedHeroLength).split('\n');
  const isHeroTypingDone = typedHeroLength >= HERO_TYPE_TEXT.length;
  const activeHeroTypeLine = typedHeroLength <= HERO_TYPE_LINES[0].length ? 0 : 1;
  const registrationBlocked = registrationForm.isMuslim === 'no' || registrationForm.isRw4Resident === 'no';
  const registrationEligible = registrationForm.isMuslim === 'yes' && registrationForm.isRw4Resident === 'yes';

  const updateRegistrationForm = useCallback((key, value) => {
    setRegistrationForm((current) => ({ ...current, [key]: value }));
    setRegistrationError('');
  }, []);

  const handleRegistrationPhoto = useCallback((event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setRegistrationError('File foto harus berupa gambar.');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setRegistrationError('Ukuran foto maksimal 2 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setRegistrationForm((current) => ({
        ...current,
        photo: String(reader.result || ''),
        photoName: file.name,
      }));
      setRegistrationError('');
    };
    reader.onerror = () => setRegistrationError('Foto gagal dibaca. Coba pilih file lain.');
    reader.readAsDataURL(file);
  }, []);

  const handleRegistrationSubmit = useCallback(async (event) => {
    event.preventDefault();
    if (registrationForm.isMuslim !== 'yes' || registrationForm.isRw4Resident !== 'yes') {
      setRegistrationError('Pendaftaran hanya dapat dilanjutkan untuk warga muslim yang berdomisili/KTP di RW 4.');
      return;
    }
    const normalizedRt = normalizeRt(registrationForm.rt);
    const normalizedBlock = normalizeHouseBlock(registrationForm.houseBlock);
    if (!registrationForm.name.trim() || !registrationForm.birthDate || !normalizedRt || !normalizedBlock) {
      setRegistrationError('Nama, tanggal lahir, RT, serta blok dan no rumah wajib diisi.');
      return;
    }
    if (!registrationForm.phone.trim()) {
      setRegistrationError('Nomor HP wajib diisi agar pengurus bisa menghubungi Anda.');
      return;
    }
    const normalizedNik = registrationForm.nik.replace(/\D/g, '');
    if (normalizedNik.length !== 16) {
      setRegistrationError('NIK wajib diisi dengan angka 16 digit.');
      return;
    }
    if (!registrationForm.agreement) {
      setRegistrationError('Centang persetujuan untuk mematuhi aturan yang berlaku.');
      return;
    }

    let portalState = state;
    if (!portalState) {
      setRegistrationError('Memuat data anggota...');
      try {
        portalState = await ensurePortalData();
      } catch (error) {
        setRegistrationError(error?.message || 'Data anggota belum bisa dimuat. Coba kirim lagi sebentar.');
        return;
      }
    }

    const hasDuplicatePending = (portalState?.memberChangeRequests || []).some((request) => (
      request.type === 'member_registration'
      && request.status === 'pending'
      && normalizeRt(request.submittedByRt || request.proposedData?.ktpAddress?.rt) === normalizedRt
      && normalizeHouseBlock(request.proposedData?.houseBlock || request.proposedData?.ktpAddress?.street) === normalizedBlock
      && isCitizenNameMatch(request.memberName || request.proposedData?.name, registrationForm.name)
    ));
    if (hasDuplicatePending) {
      setRegistrationError('Pengajuan dengan nama dan alamat yang sama masih menunggu persetujuan pengurus.');
      return;
    }
    const hasDuplicateNikPending = (portalState?.memberChangeRequests || []).some((request) => (
      request.type === 'member_registration'
      && request.status === 'pending'
      && String(request.proposedData?.nik || '').replace(/\D/g, '') === normalizedNik
    ));
    if (hasDuplicateNikPending) {
      setRegistrationError('NIK ini sudah dipakai pada pengajuan pendaftaran yang masih menunggu persetujuan.');
      return;
    }
    const alreadyRegistered = (portalState?.members || []).some((member) => (
      normalizeRt(member.ktpAddress?.rt || member.domicileAddress?.rt) === normalizedRt
      && getMemberHouseBlock(member) === normalizedBlock
      && isCitizenNameMatch(member.name, registrationForm.name)
      && member.verificationStatus !== 'rejected'
    ));
    if (alreadyRegistered) {
      setRegistrationError('Data dengan nama dan alamat tersebut sudah tercatat. Silakan gunakan menu Keanggotaanku.');
      return;
    }
    const nikAlreadyRegistered = (portalState?.members || []).some((member) => (
      member.verificationStatus !== 'rejected'
      && String(member.nik || '').replace(/\D/g, '') === normalizedNik
    ));
    if (nikAlreadyRegistered) {
      setRegistrationError('NIK ini sudah tercatat sebagai anggota Sinoman.');
      return;
    }

    const address = {
      street: `Wisma Lidah Kulon ${normalizedBlock}`,
      rt: normalizedRt,
      rw: '04',
      village: 'Bangkingan',
      district: 'Lakarsantri',
      city: 'Surabaya',
    };
    const now = new Date().toISOString();
    const request = {
      id: uid('req'),
      type: 'member_registration',
      status: 'pending',
      memberId: '',
      memberNumber: '',
      memberName: registrationForm.name.trim(),
      beforeData: {},
      proposedData: {
        name: registrationForm.name.trim(),
        nik: normalizedNik,
        gender: registrationForm.gender,
        birthPlace: '',
        birthDate: registrationForm.birthDate,
        phone: registrationForm.phone.trim(),
        job: '',
        ktpAddress: address,
        domicileSameAsKtp: true,
        domicileAddress: address,
        houseBlock: normalizedBlock,
        address: address.street,
        photo: registrationForm.photo,
        photoName: registrationForm.photoName,
        notes: registrationForm.notes.trim(),
        status: 'aktif',
        wajibIuran: true,
        landTotal: landPrice,
        paymentPlan: registrationForm.paymentPlan,
      },
      submittedByRole: 'anggota',
      submittedByRt: normalizedRt,
      submittedByName: registrationForm.name.trim(),
      createdAt: now,
      updatedAt: now,
      auditMetadata: {
        source: 'portal_pendaftaran_anggota',
        eligibility: {
          isMuslim: registrationForm.isMuslim === 'yes',
          isRw4Resident: registrationForm.isRw4Resident === 'yes',
        },
      },
    };

    setRegistrationSubmitting(true);
    setRegistrationError('');
    try {
      await saveSinomanMemberChangeRequest(request);
      setState((current) => current ? ({
        ...current,
        memberChangeRequests: [request, ...(current.memberChangeRequests || [])],
      }) : current);
      setRegistrationSuccess('Pengajuan menunggu persetujuan pengurus, dan pengurus akan menghubungi Anda. Setelah disetujui, silakan cek status, download kartu, dan informasi pembayaran melalui menu Keanggotaanku.');
      setRegistrationForm(emptyRegistrationForm);
    } catch (error) {
      setRegistrationError(error?.message || 'Pengajuan belum berhasil dikirim. Coba ulangi beberapa saat lagi.');
    } finally {
      setRegistrationSubmitting(false);
    }
  }, [registrationForm, landPrice, state, ensurePortalData]);

  const goActivitySlide = useCallback((direction) => {
    setActivitySlide((current) => (
      (current + direction + activitySlides.length) % activitySlides.length
    ));
  }, [activitySlides.length]);

  return (
    <div className="sinoman-standalone-scope spp-wrapper">
      {musicUrl && <audio ref={audioRef} src={musicUrl} loop preload="auto" autoPlay />}
      {/* ── HEADER ── */}
      <header className={`spp-header ${scrolled ? 'is-scrolled' : ''}`}>
        <div className="spp-header-inner">
          <div className="spp-brand" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
            <img src="/logo-sinoman.png" alt="" className="spp-logo" onError={(e) => { e.target.style.display = 'none'; }} />
            <div className="spp-brand-text">
              <strong>Sinoman Rajawali</strong>
              <span>RW 4 Bangkingan</span>
            </div>
          </div>
        </div>
      </header>

      {/* ── HERO ── */}
      <section className="spp-hero" id="hero">
        <div className="spp-hero-overlay" />
        <div className="spp-hero-rain" aria-hidden="true" />
        <div className="spp-hero-bg" style={{ backgroundImage: HERO_PHOTO ? `url(${HERO_PHOTO})` : undefined }} />
        <div className="spp-hero-content">
          <div className="spp-hero-emblem">
            <img src="/logo-sinoman.png" alt="" onError={(e) => { e.target.style.display = 'none'; }} />
          </div>
          <p className={`spp-hero-sub spp-typewriter ${isHeroTypingDone ? 'is-done' : ''}`} aria-label={HERO_TYPE_LINES.join(' ')}>
            <span>
              {typedHeroText[0] || ''}
              {activeHeroTypeLine === 0 && <i className="spp-type-caret" aria-hidden="true" />}
            </span>
            <span>
              {typedHeroText[1] || ''}
              {activeHeroTypeLine === 1 && <i className="spp-type-caret" aria-hidden="true" />}
            </span>
          </p>
          <div className="spp-hero-ctas">
            <button type="button" className="spp-btn-primary spp-hero-action" onClick={() => scrollToSection('cek-keanggotaan')}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
              Keanggotaanku
            </button>
            <button type="button" className="spp-btn-secondary spp-hero-action" onClick={() => scrollToSection('daftar-anggota')}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
              Daftar Anggota
            </button>
          </div>
        </div>
        <div className="spp-hero-scroll" onClick={() => scrollToSection('yayasan')}>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M6 9l6 6 6-6"/></svg>
          <span className="spp-hero-scroll-text">
            <span>Profil</span>
            <span>Keanggotaan</span>
            <span>Pendaftaran</span>
          </span>
        </div>
        <button
          type="button"
          className="spp-lyrics-toggle"
          onClick={() => setShowLyrics(true)}
          aria-label="Lihat lirik Langkah Rajawali"
          title="Lirik Langkah Rajawali"
        >
          ♪
        </button>
        {musicUrl && (
          <button
            type="button"
            className={`spp-music-toggle ${musicNeedsTap ? 'needs-tap' : ''}`}
            onClick={toggleMusic}
            aria-label={musicPlaying ? 'Jeda musik Sinoman' : 'Putar musik Sinoman'}
            title={musicPlaying ? 'Jeda musik Sinoman' : 'Putar musik Sinoman'}
          >
            {musicPlaying ? '||' : '>'}
          </button>
        )}
      </section>

      {/* ── SECTION YAYASAN ── */}
      <ScrollRevealSection className="spp-section" id="yayasan">
        <div className="spp-section-label">Tentang Yayasan</div>
        <h2 className="spp-section-title">Yayasan Sinoman Rajawali</h2>
        <p className="spp-section-desc">
          Profil yayasan, aset, program kerja, hak dan kewajiban anggota, serta informasi penting layanan Sinoman.
        </p>

        <div className="spp-accordion-group">
          <AccordionSection title="Prakata" thumbnail={FOTO_KEGIATAN}>
            <div className="spp-prakata">
              <p>Bismillahirrahmanirrahim.</p>
              <p>
                Setiap insan akan menempuh perjalanan yang sama pada waktunya. Karena itulah,
                kepedulian terhadap sesama tidak hanya diwujudkan dalam kehidupan, tetapi juga
                dalam penghormatan terhadap mereka yang telah berpulang.
              </p>
              <p>
                Yayasan Sinoman Rajawali RW 4 hadir sebagai amanah kebersamaan warga untuk
                mengelola pemakaman, keanggotaan, dan dana sosial secara transparan dan berkelanjutan.
                Dengan semangat gotong royong, kami berupaya memastikan setiap anggota mendapatkan
                pelayanan yang layak, sehingga keluarga yang ditinggalkan dapat lebih fokus pada
                doa dan penguatan satu sama lain.
              </p>
              <p>
                Bersama, kita menjaga kepedulian, mempersiapkan kebutuhan umat, dan melanjutkan
                tradisi saling membantu lintas generasi.
              </p>
            </div>
          </AccordionSection>

          <AccordionSection title="Pengurus dan Perangkat" thumbnail={FOTO_PENGURUS}>
            <div className="spp-officer-table">
              {[
                ['Ketua', 'Drs. Kasno'],
                ['Sekretaris', 'Sapuan'],
                ['Bendahara', 'Yoeniarti, SE'],
                ['Pembina 1', 'Drs. Ec. Purnomo'],
                ['Pembina 2', 'H. Sumantri'],
                ['Pengawas', 'Ketua RT 01 s/d RT 10'],
                ['Modin', 'Achmad Hasan'],
                ['Penanggungjawab Ambulan', 'Totok (085203567111)'],
              ].map(([role, name]) => (
                <div className="spp-officer-row" key={role}>
                  <span>{role}</span>
                  <strong>{name}</strong>
                </div>
              ))}
            </div>
          </AccordionSection>

          <AccordionSection title="Aset" thumbnail={FOTO_PETA_MAKAM}>
            <p>
              Yayasan Sinoman Rajawali RW 04 mengelola tanah Makam Islam seluas kurang lebih
              1.700 m2 di Kelurahan Bangkingan, Kecamatan Lakarsantri, Kota Surabaya.
            </p>
            <a className="spp-map-link" href="https://maps.app.goo.gl/ewYjDvZTyj9Jq92U8" target="_blank" rel="noreferrer">
              Lihat lokasi makam
            </a>
            <p>
              Tanah makam ini merupakan amanah bersama warga RW 04 yang diperoleh melalui iuran
              dan partisipasi warga pada masa awal pendirian Sinoman. Pengelolaannya dilakukan
              secara tertib agar manfaatnya tetap berkelanjutan.
            </p>
            <p>
              Selain tanah makam, yayasan juga mengelola satu unit ambulans bantuan/hibah serta
              peralatan pengurusan jenazah dan pemakaman untuk mendukung pelayanan kepada anggota,
              keluarga, dan warga sesuai ketentuan yang berlaku.
            </p>
          </AccordionSection>

          <AccordionSection title="Keuangan dan Program Kerja" thumbnail={FOTO_ADMIN}>
            <p>
              Keberlangsungan pelayanan Yayasan Sinoman Rajawali ditopang oleh iuran dan partisipasi
              seluruh anggota. Dana yang terkumpul dikelola secara bertanggung jawab untuk mendukung
              operasional yayasan, pemeliharaan area pemakaman, penyediaan sarana dan prasarana,
              pemberian santunan, serta kebutuhan pelayanan kepada anggota.
            </p>
            <p>
              Pengurus juga menyusun program kerja agar yayasan bergerak lebih tertib, transparan,
              dan berkelanjutan. Digitalisasi kelembagaan, pencatatan keuangan, manajemen makam,
              penataan blok/petak, dan perbaikan sarana telah berjalan serta terus dikembangkan
              secara bertahap.
            </p>
            <div className="spp-program-table">
              {[
                ['Digitalisasi data keanggotaan', 'Berjalan'],
                ['Digitalisasi pencatatan dan transparansi keuangan', 'Berjalan'],
                ['Digitalisasi manajemen data makam dan petak makam', 'Berjalan'],
                ['Penataan blok/petak makam', 'Bertahap'],
                ['Perbaikan sarana pemakaman', 'Bertahap'],
                ['Perluasan lahan makam', 'Rencana'],
              ].map(([program, status]) => (
                <div className="spp-program-row" key={program}>
                  <span>{program}</span>
                  <strong>{status}</strong>
                </div>
              ))}
            </div>
            <p>
              Ke depan, yayasan mulai mempersiapkan rencana perluasan lahan makam sebagai bagian
              dari ikhtiar menjaga ketersediaan layanan pemakaman bagi warga dan anggota lintas
              generasi.
            </p>
          </AccordionSection>

          <AccordionSection title="Hak dan Kewajiban" thumbnail={FOTO_PELAYANAN}>
            <p>
              Keanggotaan Yayasan Sinoman Rajawali RW 04 memberikan hak atas berbagai layanan dan
              manfaat yang diselenggarakan yayasan sesuai ketentuan yang berlaku. Sebagai bagian
              dari komunitas yang saling peduli, setiap anggota juga memiliki tanggung jawab untuk
              menjaga keberlangsungan program melalui kepatuhan terhadap aturan dan pembayaran
              iuran secara tertib.
            </p>
            <p>
              Karena pada dasarnya, manfaat yang diterima hari ini berasal dari kepedulian bersama,
              dan manfaat yang akan diterima di masa depan bergantung pada partisipasi kita semua.
            </p>
          </AccordionSection>

          <AccordionSection title="Ketentuan Perlu Diketahui">
            <div className="spp-faq-list">
              <FaqItem question="Apa itu Yayasan Sinoman Rajawali RW 04?">
                <p>
                  Yayasan Sinoman Rajawali RW 04 adalah yayasan sosial warga RW 04 Bangkingan
                  yang bergerak dalam pelayanan sosial kemanusiaan, khususnya pengurusan
                  pemakaman, pengelolaan makam, ambulans, santunan kematian, dan dana sosial
                  secara transparan.
                </p>
              </FaqItem>

              <FaqItem question="Apa tujuan Yayasan Sinoman Rajawali RW 04?">
                <p>
                  Yayasan bertujuan membantu meringankan beban keluarga warga yang meninggal
                  dunia, baik secara moril maupun materil, melalui pelayanan sosial, pemakaman,
                  dan pengelolaan dana bersama.
                </p>
              </FaqItem>

              <FaqItem question="Siapa yang bisa menjadi anggota?">
                <p>
                  Anggota adalah warga Muslim RW 04 Bangkingan yang terdaftar secara administrasi
                  KTP/KK atau berdomisili di wilayah RW 04, mendaftarkan diri, bersedia menaati
                  aturan yayasan, dan memenuhi kewajiban iuran.
                </p>
              </FaqItem>

              <FaqItem question="Apa perbedaan anggota aktif dan pasif?">
                <p>
                  Anggota aktif adalah anggota yang rutin membayar iuran bulanan, sedangkan anggota
                  pasif adalah anggota yang tidak membayar iuran bulanan. Baik anggota aktif maupun
                  pasif sama-sama berhak dimakamkan di Makam Islam RW 04 Bangkingan sesuai ketentuan
                  yayasan. Perbedaannya, anggota aktif berhak atas santunan kematian dan biaya
                  pemakaman ditanggung yayasan, sedangkan anggota pasif tidak mendapatkan hak
                  santunan dan biaya pemakaman dari yayasan.
                </p>
              </FaqItem>

              <FaqItem question="Apa saja kewajiban anggota?">
                <p>
                  Anggota wajib membayar iuran pokok saat pendaftaran, membayar iuran bulanan
                  secara rutin, serta menaati AD/ART dan ketentuan yayasan.
                </p>
              </FaqItem>

              <FaqItem question="Bagaimana cara mendapatkan Kartu Anggota Sinoman?">
                <p>
                  Saat ini Yayasan menerapkan kartu anggota elektronik/non-fisik untuk anggota
                  lama maupun anggota baru. Anggota dapat mengakses kartu melalui halaman Portal
                  Warga Sinoman pada menu Keanggotaan.
                </p>
              </FaqItem>

              <FaqItem question="Bagaimana cara melihat data keanggotaan saya?">
                <p>
                  Data keanggotaan dapat dilihat melalui halaman Portal Warga Sinoman pada menu
                  Keanggotaan.
                </p>
              </FaqItem>

              <FaqItem question="Kapan keanggotaan berakhir?">
                <p>
                  Keanggotaan berakhir apabila anggota meninggal dunia, menyatakan berhenti setelah
                  memenuhi kewajibannya, atau gugur karena berubah status menjadi non-Muslim.
                </p>
              </FaqItem>

              <FaqItem question="Berapa iuran rutin bulanan anggota?">
                <p>Iuran rutin bulanan anggota adalah Rp3.000 per bulan.</p>
              </FaqItem>

              <FaqItem question="Bagaimana cara membayar iuran bulanan dan pemeliharaan makam?">
                <p>
                  Pembayaran iuran bulanan anggota dan iuran pemeliharaan makam dilakukan melalui
                  koordinator/dawis masing-masing RT.
                </p>
              </FaqItem>

              <FaqItem question="Bagaimana cara melihat riwayat pembayaran iuran?">
                <p>
                  Riwayat pembayaran iuran dapat dilihat melalui halaman Portal Warga Sinoman pada
                  menu Keanggotaan.
                </p>
              </FaqItem>

              <FaqItem question="Berapa biaya petak makam untuk anggota baru?">
                <p>
                  Biaya petak makam untuk anggota baru adalah Rp600.000. Pembayaran dapat dilakukan
                  sekaligus atau diangsur.
                </p>
              </FaqItem>

              <FaqItem question="Berapa iuran pemeliharaan makam dan siapa yang menanggung?">
                <p>
                  Iuran pemeliharaan makam adalah Rp25.000 per tahun, ditanggung oleh ahli waris
                  atau penanggung jawab makam.
                </p>
              </FaqItem>

              <FaqItem question="Apa akibat jika iuran pemeliharaan makam tidak dibayar?">
                <p>
                  Jika iuran perawatan makam tidak dibayar selama 3 tahun berturut-turut dan sudah
                  diberikan pemberitahuan atau teguran, makam tersebut dapat ditumpangi jenazah
                  lain tanpa persetujuan keluarga atau ahli waris.
                </p>
              </FaqItem>

              <FaqItem question="Apakah non-anggota bisa dimakamkan di Makam Islam RW 04?">
                <p>
                  Warga RW 04 yang meninggal dunia dan belum menjadi anggota dapat dimakamkan di
                  Makam Islam RW 04 dengan izin pengurus dan dikenai biaya pemakaman non-anggota
                  sesuai ketentuan.
                </p>
              </FaqItem>

              <FaqItem question="Apakah boleh memesan petak makam untuk persediaan?">
                <p>
                  Tidak boleh. Petak makam hanya diperuntukkan bagi jenazah atau kerangka, bukan
                  untuk pesanan persediaan bagi orang yang belum meninggal dunia.
                </p>
              </FaqItem>

              <FaqItem question="Siapa yang menentukan letak makam?">
                <p>Letak makam yang akan digunakan ditentukan oleh pengurus yayasan.</p>
              </FaqItem>

              <FaqItem question="Bagaimana aturan pemakaman tumpangan?">
                <p>
                  Pemakaman tumpangan dapat dilakukan jika kondisi tanah memungkinkan, paling singkat
                  3 tahun setelah jenazah lama dimakamkan, dan harus memenuhi ketentuan serta
                  izin/persetujuan ahli waris bila bukan makam keluarga.
                </p>
              </FaqItem>

              <FaqItem question="Apa aturan penggunaan ambulans?">
                <p>
                  Ambulans digunakan untuk tujuan sosial kemanusiaan. Pengantaran jenazah dari rumah
                  duka ke TPI Bangkingan tidak dikenakan biaya. Penggunaan di luar ketentuan tersebut
                  dapat dikenakan biaya sesuai keputusan bersama.
                </p>
              </FaqItem>

              <FaqItem question="Apa saja larangan di area makam?">
                <p>
                  Dilarang memakamkan jenazah tanpa izin pengurus, membangun kijing atau bangunan
                  makam, memasang benda yang memisahkan makam, menggunakan peti jenazah yang tidak
                  mudah hancur, dan memanfaatkan area makam di luar fungsinya.
                </p>
              </FaqItem>
            </div>
          </AccordionSection>
        </div>
      </ScrollRevealSection>

      {/* ── FOTO STRIP ── */}
      {!!activitySlides.length && (
      <div className="spp-photo-slider" aria-label="Foto kegiatan Yayasan Sinoman">
        <div className="spp-photo-slider-frame">
          {activitySlides.map((slide, index) => (
            <img
              key={slide.src}
              src={slide.src}
              alt=""
              loading={index === 0 ? 'eager' : 'lazy'}
              className={`spp-photo-slide ${index === activitySlide ? 'is-active' : ''}`}
            />
          ))}
          {activitySlides.length > 1 && (
          <div className="spp-photo-slider-actions">
            <button type="button" onClick={() => goActivitySlide(-1)} aria-label="Foto sebelumnya">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M15 18l-6-6 6-6" /></svg>
            </button>
            <button type="button" onClick={() => goActivitySlide(1)} aria-label="Foto berikutnya">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M9 18l6-6-6-6" /></svg>
            </button>
          </div>
          )}
        </div>
        {activitySlides.length > 1 && (
        <div className="spp-photo-slider-dots" aria-hidden="true">
          {activitySlides.map((slide, index) => (
            <button
              key={slide.src}
              type="button"
              className={index === activitySlide ? 'is-active' : ''}
              onClick={() => setActivitySlide(index)}
              tabIndex={-1}
            />
          ))}
        </div>
        )}
      </div>
      )}

      {/* ── SECTION KEANGGOTAAN ── */}
      <ScrollRevealSection className="spp-section" id="keanggotaan">
        <div className="spp-section-label">Layanan Anggota</div>
        <h2 className="spp-section-title">Keanggotaan</h2>
        <p className="spp-section-desc">
          Cek status keanggotaan atau daftar menjadi anggota baru Yayasan Sinoman Rajawali RW 4.
        </p>

        <div className="spp-card-grid">
          {/* ── CEK KEANGGOTAAN ── */}
          <div className="spp-card spp-member-action-card" id="cek-keanggotaan" onClick={() => { setVerifyError(''); setVerifyMode('cek'); }} role="button" tabIndex={0} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { setVerifyError(''); setVerifyMode('cek'); } }}>
            <h3>{verifyResult ? 'Hasil Pencarian' : 'Keanggotaanku'}</h3>
            <p>
              {verifyResult
                ? `Ditemukan anggota di RT ${verifyResult.rt} Blok ${verifyResult.block}`
                : 'Ketahui status keanggotaan, download kartu tanda anggota, dan cek riwayat pembayaran iuran.'}
            </p>
            <button type="button" className="spp-card-cta" onClick={(event) => { event.stopPropagation(); setVerifyError(''); setVerifyMode('cek'); }}>
              <span>Cek Sekarang</span>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14"/><path d="M13 6l6 6-6 6"/></svg>
            </button>

            {!verifyResult ? (
              <form className="spp-form" onSubmit={handleVerify}>
                <fieldset className="spp-rt-picker">
                  <legend>Pilih RT</legend>
                  <div className="spp-rt-grid">
                    {rtList.map((r) => {
                      const rt = normalizeRt(r);
                      return (
                        <button
                          key={rt}
                          type="button"
                          className={`spp-rt-option ${normalizeRt(verifyRt) === rt ? 'is-selected' : ''}`}
                          onClick={() => setVerifyRt(rt)}
                        >
                          {rt}
                        </button>
                      );
                    })}
                  </div>
                </fieldset>
                <label>
                  <span>Blok dan No Rumah</span>
                  <input value={verifyBlock} onChange={(e) => setVerifyBlock(e.target.value)} required />
                </label>
                <label>
                  <span>Nama Salah Satu Anggota</span>
                  <input value={verifyName} onChange={(e) => setVerifyName(e.target.value)} required />
                </label>
                {verifyError && <div className="spp-form-error">{verifyError}</div>}
                <button type="submit" className="spp-btn-primary" style={{ width: '100%', justifyContent: 'center' }}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
                  Cari Anggota
                </button>
              </form>
            ) : (
              <div className="spp-verify-result">
                <div className="spp-verify-list">
                  {verifyResult.matches.map((m) => (
                    <div key={m.id} className={`spp-verify-item ${m.id === verifyResult.member.id ? 'is-highlight' : ''}`}>
                      <strong>{m.name}</strong>
                      <span>{m.number || '-'} — {m.status || '-'}</span>
                      {m.birthDate && <span>Lahir: {m.birthDate}</span>}
                    </div>
                  ))}
                </div>
                <button type="button" className="spp-btn-ghost" onClick={resetVerify}>← Cari Lainnya</button>
              </div>
            )}
          </div>

          {/* ── DAFTAR ANGGOTA ── */}
          <div className="spp-card spp-member-action-card" id="daftar-anggota" onClick={() => { setVerifyError(''); setRegistrationError(''); setRegistrationSuccess(''); setVerifyMode('daftar'); }} role="button" tabIndex={0} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { setVerifyError(''); setRegistrationError(''); setRegistrationSuccess(''); setVerifyMode('daftar'); } }}>
            <h3>Daftar Anggota Baru</h3>
            <p>
              Warga RW 4 Bangkingan yang belum terdaftar sebagai anggota Sinoman dapat mendaftar
              melalui form online. Data pendaftaran akan diverifikasi oleh pengurus yayasan.
            </p>
            <button type="button" className="spp-card-cta" onClick={(event) => { event.stopPropagation(); setVerifyError(''); setRegistrationError(''); setRegistrationSuccess(''); setVerifyMode('daftar'); }}>
              <span>Daftar Sekarang</span>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14"/><path d="M13 6l6 6-6 6"/></svg>
            </button>
          </div>
        </div>
      </ScrollRevealSection>

      {/* ── CALL TO ACTION ── */}
      {showLyrics && (
        <div className="spp-modal-backdrop" onClick={() => setShowLyrics(false)}>
          <div className="spp-modal spp-lyrics-modal" role="dialog" aria-modal="true" aria-labelledby="spp-lyrics-title" onClick={(event) => event.stopPropagation()}>
            <button type="button" className="spp-modal-close" onClick={() => setShowLyrics(false)} aria-label="Tutup">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M18 6L6 18"/><path d="M6 6l12 12"/></svg>
            </button>
            <div className="spp-lyrics-heading">
              <div>
                <h3 id="spp-lyrics-title">Langkah Rajawali</h3>
                <p>Himne Yayasan Sinoman</p>
              </div>
              {musicUrl && (
                <button
                  type="button"
                  className={`spp-lyrics-play ${musicNeedsTap ? 'needs-tap' : ''}`}
                  onClick={toggleMusic}
                  aria-label={musicPlaying ? 'Jeda musik Sinoman' : 'Putar musik Sinoman'}
                  title={musicPlaying ? 'Jeda musik Sinoman' : 'Putar musik Sinoman'}
                >
                  {musicPlaying ? '||' : '>'}
                </button>
              )}
            </div>
            {activitySlides.length ? (
              <div className="spp-lyrics-slider" aria-label="Foto kegiatan Yayasan Sinoman">
                {activitySlides.map((slide, index) => (
                  <img
                    key={slide.src}
                    src={slide.src}
                    alt=""
                    loading={index === activitySlide ? 'eager' : 'lazy'}
                    className={index === activitySlide ? 'is-active' : ''}
                  />
                ))}
              </div>
            ) : (
              <small className="spp-lyrics-audio-note">
                Untuk menikmati aransemen musik dengan lebih utuh, gunakan headphone atau speaker yang baik.
              </small>
            )}
            <pre>{SINOMAN_LYRICS}</pre>
          </div>
        </div>
      )}

      {verifyMode && (
        <div
          className="spp-modal-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeMembershipModal();
          }}
        >
          <div className="spp-modal" role="dialog" aria-modal="true" aria-labelledby="spp-modal-title">
            <button type="button" className="spp-modal-close" onClick={closeMembershipModal} aria-label="Tutup" disabled={openingMemberPortal}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M18 6L6 18M6 6l12 12" /></svg>
            </button>

            {verifyMode === 'cek' ? (
              <>
                <div className="spp-card-icon">
                  <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
                </div>
                <h3 id="spp-modal-title">Keanggotaanku</h3>
                <p>Pilih RT, masukkan nomor rumah, dan nama salah satu anggota untuk mengecek data keanggotaan.</p>
                <form className="spp-form" onSubmit={handleVerify}>
                  <fieldset className="spp-rt-picker">
                    <legend>Pilih RT</legend>
                    <div className="spp-rt-grid">
                      {rtList.map((r) => {
                        const rt = normalizeRt(r);
                        return (
                          <button
                            key={rt}
                            type="button"
                            className={`spp-rt-option ${normalizeRt(verifyRt) === rt ? 'is-selected' : ''}`}
                            onClick={() => setVerifyRt(rt)}
                          >
                            {rt}
                          </button>
                        );
                      })}
                    </div>
                  </fieldset>
                  <label>
                    <span>Blok dan No Rumah</span>
                    <input value={verifyBlock} onChange={(e) => setVerifyBlock(e.target.value)} required />
                  </label>
                  <label>
                    <span>Nama Salah Satu Anggota</span>
                    <input value={verifyName} onChange={(e) => setVerifyName(e.target.value)} required />
                  </label>
                  {verifyError && <div className="spp-form-error">{verifyError}</div>}
                  {openingMemberPortal && (
                    <div className="spp-form-success spp-loading-inline">
                      <strong>Membuka portal keanggotaan...</strong>
                      <span>Mohon tunggu, data keluarga sedang disiapkan.</span>
                    </div>
                  )}
                  <button type="submit" className="spp-btn-primary" disabled={portalDataLoading || openingMemberPortal} style={{ width: '100%', justifyContent: 'center' }}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
                    {openingMemberPortal ? 'Membuka Portal...' : portalDataLoading ? 'Memuat Data...' : 'Cari Anggota'}
                  </button>
                </form>
              </>
            ) : (
              <>
                <div className="spp-card-icon">
                  <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                </div>
                {registrationSuccess ? (
                  <div className="spp-form-success">
                    <strong>Pengajuan terkirim</strong>
                    <span>{registrationSuccess}</span>
                    <button type="button" className="spp-btn-primary" onClick={closeMembershipModal}>Mengerti</button>
                  </div>
                ) : (
                  <>
                    <h3 id="spp-modal-title">Pendaftaran Anggota</h3>
                    <p>Lengkapi data berikut. Pengajuan akan masuk ke pengurus untuk diverifikasi.</p>
                    <form className="spp-form spp-registration-form" onSubmit={handleRegistrationSubmit}>
                      <div className="spp-eligibility-grid">
                      <div className="spp-choice-group">
                        <strong>Apakah Anda beragama Islam?</strong>
                        <div>
                          <button type="button" className={registrationForm.isMuslim === 'yes' ? 'is-selected' : ''} onClick={() => updateRegistrationForm('isMuslim', 'yes')}>Ya</button>
                          <button type="button" className={registrationForm.isMuslim === 'no' ? 'is-selected is-no' : ''} onClick={() => updateRegistrationForm('isMuslim', 'no')}>Tidak</button>
                        </div>
                      </div>
                      <div className="spp-choice-group">
                        <strong>Apakah Anda berdomisili/KTP di RW 4?</strong>
                        <div>
                          <button type="button" className={registrationForm.isRw4Resident === 'yes' ? 'is-selected' : ''} onClick={() => updateRegistrationForm('isRw4Resident', 'yes')}>Ya</button>
                          <button type="button" className={registrationForm.isRw4Resident === 'no' ? 'is-selected is-no' : ''} onClick={() => updateRegistrationForm('isRw4Resident', 'no')}>Tidak</button>
                        </div>
                      </div>
                    </div>
                    {registrationBlocked && (
                      <div className="spp-form-error">Maaf, pendaftaran anggota Sinoman saat ini khusus warga muslim yang berdomisili/KTP di RW 4.</div>
                    )}
                    <fieldset className="spp-registration-fields" disabled={!registrationEligible}>
                    <div className="spp-form-grid">
                      <label>
                        <span>Nama Lengkap</span>
                        <input value={registrationForm.name} onChange={(e) => updateRegistrationForm('name', e.target.value)} required />
                      </label>
                      <label>
                        <span>NIK</span>
                        <input value={registrationForm.nik} onChange={(e) => updateRegistrationForm('nik', e.target.value.replace(/\D/g, '').slice(0, 16))} inputMode="numeric" placeholder="16 digit" />
                      </label>
                      <label>
                        <span>Jenis Kelamin</span>
                        <select value={registrationForm.gender} onChange={(e) => updateRegistrationForm('gender', e.target.value)}>
                          <option value="">Pilih</option>
                          <option value="Laki-laki">Laki-laki</option>
                          <option value="Perempuan">Perempuan</option>
                        </select>
                      </label>
                      <label>
                        <span>Tanggal Lahir</span>
                        <input type="date" value={registrationForm.birthDate} onChange={(e) => updateRegistrationForm('birthDate', e.target.value)} required />
                      </label>
                      <label>
                        <span>No HP Aktif</span>
                        <input value={registrationForm.phone} onChange={(e) => updateRegistrationForm('phone', e.target.value)} inputMode="tel" required />
                      </label>
                    </div>
                    <fieldset className="spp-rt-picker">
                      <legend>Pilih RT</legend>
                      <div className="spp-rt-grid">
                        {rtList.map((r) => {
                          const rt = normalizeRt(r);
                          return (
                            <button
                              key={rt}
                              type="button"
                              className={`spp-rt-option ${normalizeRt(registrationForm.rt) === rt ? 'is-selected' : ''}`}
                              onClick={() => updateRegistrationForm('rt', rt)}
                            >
                              {rt}
                            </button>
                          );
                        })}
                      </div>
                    </fieldset>
                    <label>
                      <span>Blok dan No Rumah</span>
                      <input value={registrationForm.houseBlock} onChange={(e) => updateRegistrationForm('houseBlock', e.target.value)} placeholder="Contoh: XX-99" required />
                    </label>
                    <div className="spp-address-note">Alamat default: Wisma Lidah Kulon, Kelurahan Bangkingan, Kecamatan Lakarsantri, Kota Surabaya.</div>
                    <label>
                      <span>Foto Anggota</span>
                      <input type="file" accept="image/*" onChange={handleRegistrationPhoto} />
                    </label>
                    {registrationForm.photoName && <div className="spp-file-note">Foto dipilih: {registrationForm.photoName}</div>}
                    <div className="spp-payment-box">
                      <strong>Pembayaran Lahan</strong>
                      <span>Nominal harga petak makam: {moneyFormat.format(landPrice)}</span>
                      <div className="spp-payment-options">
                        <button type="button" className={registrationForm.paymentPlan === 'cash' ? 'is-selected' : ''} onClick={() => updateRegistrationForm('paymentPlan', 'cash')}>Sekaligus</button>
                        <button type="button" className={registrationForm.paymentPlan === 'installment' ? 'is-selected' : ''} onClick={() => updateRegistrationForm('paymentPlan', 'installment')}>Cicilan</button>
                      </div>
                    </div>
                    <label>
                      <span>Keterangan Tambahan</span>
                      <input value={registrationForm.notes} onChange={(e) => updateRegistrationForm('notes', e.target.value)} placeholder="Opsional" />
                    </label>
                    <label className="spp-agreement-row">
                      <input type="checkbox" checked={registrationForm.agreement} onChange={(e) => updateRegistrationForm('agreement', e.target.checked)} />
                      <span>Saya telah membaca dan mengetahui ketentuan dan bersedia mematuhi aturan yang berlaku.</span>
                    </label>
                    </fieldset>
                    {registrationError && <div className="spp-form-error">{registrationError}</div>}
                    <button type="submit" className="spp-btn-primary" disabled={registrationSubmitting || portalDataLoading || !registrationEligible} style={{ width: '100%', justifyContent: 'center' }}>
                      {portalDataLoading ? 'Memuat Data...' : registrationSubmitting ? 'Mengirim...' : 'Kirim Pengajuan'}
                    </button>
                    </form>
                  </>
                )}
              </>
            )}
          </div>
        </div>
      )}

      <ScrollRevealSection className="spp-cta-section">
        <div className="spp-cta-glass">
          <h2>Pengurus Yayasan?</h2>
          <p>Kelola data anggota, iuran, pemakaman, dan keuangan yayasan melalui portal pengurus.</p>
          <button type="button" className="spp-btn-primary" onClick={() => navigate('/sinoman/login')}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/><polyline points="10 17 15 12 10 7"/><line x1="15" y1="12" x2="3" y2="12"/></svg>
            Login Pengurus
          </button>
        </div>
      </ScrollRevealSection>

      {/* ── FOOTER ── */}
      <footer className="spp-footer">
        <div className="spp-footer-inner">
          <div className="spp-footer-brand">
            <img src="/logo-sinoman.png" alt="" width="32" height="32" onError={(e) => { e.target.style.display = 'none'; }} />
            <div>
              <strong>{nama}</strong>
              <span>RW 4 Bangkingan, Lakarsantri, Surabaya</span>
            </div>
          </div>
          <div className="spp-footer-powered">
            <a href="https://danawarga.id" target="_blank" rel="noreferrer">
              Powered by <strong>danawarga.id</strong>
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
