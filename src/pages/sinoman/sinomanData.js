export const rupiah = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
});

export const today = () => new Date().toISOString().slice(0, 10);
export const uid = (prefix) => `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
export const yearPeriods = (year = new Date().getFullYear()) => Array.from({ length: 12 }, (_, index) => `${year}-${String(index + 1).padStart(2, '0')}`);
export const currentYear = () => new Date().getFullYear();
export const cardTerms = [
  'Kartu ini adalah identitas anggota Yayasan Sinoman Rajawali RW 04 Bangkingan.',
  'Anggota berhak dimakamkan di Makam Islam RW 04 Bangkingan.',
  'Santunan duka diberikan kepada pembayar iuran rutin.',
  'Hak dan kewajiban anggota mengikuti ketentuan yayasan yang berlaku.',
  'Jika kartu hilang atau data berubah, segera lapor ke pengurus.',
];

export function normalizeRt(value) {
  const digits = String(value ?? '').replace(/\D/g, '').replace(/^0+/, '');
  if (!digits) return '';
  return digits.slice(0, 2).padStart(2, '0');
}

export function normalizeRtList(rtList) {
  const values = typeof rtList === 'string' ? rtList.split(/[,\s]+/) : rtList || [];
  return [...new Set(values.map(normalizeRt).filter(Boolean))];
}

export function coordinatorUserId(rt) {
  return `usr_koordinator_rt_${normalizeRt(rt)}`;
}

export function buildCoordinatorUser(rt, sourceUser = {}) {
  const normalizedRt = normalizeRt(rt);
  return {
    id: coordinatorUserId(normalizedRt),
    name: sourceUser.name || `Koordinator RT ${normalizedRt}`,
    role: 'koordinator',
    rtScope: normalizedRt,
    pin: sourceUser.pin || '333333',
  };
}

export function ensureSinomanUsers(users = [], rtList = []) {
  const normalizedRtList = normalizeRtList(rtList);
  const fallbackCoordinator = users.find((user) => user.role === 'koordinator' && !user.rtScope);
  const nonCoordinatorUsers = users.filter((user) => user.role !== 'koordinator');
  const baseUsers = [
    { id: 'usr_pengurus', name: 'Pengurus', role: 'pengurus', pin: '222222' },
    { id: 'usr_bendahara', name: 'Bendahara', role: 'bendahara', pin: '111111' },
  ].map((defaultUser) => ({
    ...defaultUser,
    ...(nonCoordinatorUsers.find((user) => user.id === defaultUser.id || user.role === defaultUser.role) || {}),
  }));

  const extraUsers = nonCoordinatorUsers.filter((user) => !baseUsers.some((baseUser) => baseUser.id === user.id));
  const coordinatorUsers = normalizedRtList.map((rt) => {
    const existing = users.find((user) => user.role === 'koordinator' && normalizeRt(user.rtScope || user.rt) === rt);
    return buildCoordinatorUser(rt, existing || fallbackCoordinator || {});
  });

  return [...baseUsers, ...coordinatorUsers, ...extraUsers];
}

export function emptyAddress() {
  return {
    street: '',
    rt: '',
    rw: '',
    village: '',
    district: '',
    city: '',
  };
}

export function normalizeAddress(address) {
  return address ? { ...emptyAddress(), ...address, rt: normalizeRt(address.rt) } : emptyAddress();
}

export function formatAddress(address) {
  if (!address) return '-';
  const parts = [
    address.street,
    address.rt || address.rw ? `RT ${address.rt || '-'} / RW ${address.rw || '-'}` : '',
    address.village,
    address.district,
    address.city,
  ].filter(Boolean);
  return parts.length ? parts.join(', ') : '-';
}

export function isMemberIncomplete(member) {
  const address = formatAddress(member?.ktpAddress);
  return !member?.birthDate || !member?.phone || !member?.photo || !address || address === '-';
}

export function graveUsedYears(grave) {
  const usedDate = grave?.burialDate || grave?.deathDate;
  if (!usedDate) return 0;
  const start = new Date(usedDate);
  if (Number.isNaN(start.getTime())) return 0;
  const diffMs = new Date() - start;
  return Math.max(0, diffMs / (1000 * 60 * 60 * 24 * 365.25));
}

export function canStackGrave(grave) {
  return grave?.status === 'terpakai' && graveUsedYears(grave) >= 3;
}

export const sinomanInitialState = {
  settings: {
    nama: 'Yayasan Sinoman Rajawali',
    periode: 'Administrasi Makam dan Iuran',
    pin: '123456',
    iuranBulanan: 25000,
    monthlyDuesStartPeriod: today().slice(0, 7),
    iuranPemeliharaan: 150000,
    maintenanceStartYear: currentYear(),
    hargaLahan: 3500000,
    developerMode: false,
    rtList: ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10'],
    users: [
      { id: 'usr_pengurus', name: 'Pengurus', role: 'pengurus', pin: '222222' },
      { id: 'usr_bendahara', name: 'Bendahara', role: 'bendahara', pin: '111111' },
      ...['01', '02', '03', '04', '05', '06', '07', '08', '09', '10'].map((rt) => buildCoordinatorUser(rt)),
    ],
  },
  officers: [{ id: 'off_admin', name: 'Admin Sinoman', role: 'Admin' }],
  members: [
    {
      id: 'ang_001',
      number: 'SR-001',
      name: 'H. Sumarno',
      phone: '081234567890',
      birthDate: '1968-05-08',
      photo: '',
      address: 'Rajawali',
      ktpAddress: { street: 'Rajawali', rt: '01', rw: '002', village: 'Rajawali', district: 'Rajawali', city: 'Kota Contoh' },
      domicileSameAsKtp: true,
      domicileAddress: { street: 'Rajawali', rt: '01', rw: '002', village: 'Rajawali', district: 'Rajawali', city: 'Kota Contoh' },
      status: 'aktif',
      wajibIuran: true,
      joinedAt: today(),
      heirName: 'Budi Santoso',
      heirPhone: '081298765432',
      notes: 'Anggota awal yayasan',
    },
    {
      id: 'ang_002',
      number: 'SR-002',
      name: 'Ibu Kartini',
      phone: '081222333444',
      birthDate: '1972-05-08',
      photo: '',
      address: 'Rajawali',
      ktpAddress: { street: 'Rajawali', rt: '01', rw: '002', village: 'Rajawali', district: 'Rajawali', city: 'Kota Contoh' },
      domicileSameAsKtp: true,
      domicileAddress: { street: 'Rajawali', rt: '01', rw: '002', village: 'Rajawali', district: 'Rajawali', city: 'Kota Contoh' },
      status: 'meninggal',
      wajibIuran: false,
      deathDate: today(),
      joinedAt: today(),
      heirName: 'Siti Aminah',
      heirPhone: '081255566677',
      notes: 'Iuran pemeliharaan ditanggung ahli waris',
    },
    {
      id: 'ang_003',
      number: 'SR-003',
      name: 'M. Abdul Karim',
      phone: '',
      birthDate: '1956-02-09',
      photo: '',
      address: 'Bangkingan',
      ktpAddress: { street: 'Wisma Lidah Kulon XY 52-A', rt: '11', rw: '04', village: 'Bangkingan', district: 'Lakarsantri', city: 'Surabaya' },
      domicileSameAsKtp: true,
      domicileAddress: { street: 'Wisma Lidah Kulon XY 52-A', rt: '11', rw: '04', village: 'Bangkingan', district: 'Lakarsantri', city: 'Surabaya' },
      status: 'aktif',
      wajibIuran: true,
      joinedAt: today(),
      notes: 'Perlu lengkapi HP dan foto',
    },
  ],
  blocks: [
    { id: 'blok_a', code: 'A', name: 'Blok A', rows: 4, cols: 6 },
    { id: 'blok_b', code: 'B', name: 'Blok B', rows: 3, cols: 5 },
  ],
  graves: [
    {
      id: 'mk_a01',
      blockId: 'blok_a',
      number: 'A-01',
      status: 'terpakai',
      memberId: 'ang_002',
      deceasedName: 'Ibu Kartini',
      deathDate: today(),
      heirName: 'Siti Aminah',
      maintenanceRequired: true,
      notes: 'Makam keluarga anggota SR-002',
    },
    {
      id: 'mk_a02',
      blockId: 'blok_a',
      number: 'A-02',
      status: 'tersedia',
      memberId: '',
      deceasedName: '',
      deathDate: '',
      heirName: '',
      maintenanceRequired: false,
      notes: '',
    },
    {
      id: 'mk_a03',
      blockId: 'blok_a',
      number: 'A-03',
      status: 'terpakai',
      memberId: '',
      deceasedName: 'Bpk. Ahmad',
      deathDate: '2022-04-17',
      heirName: '',
      maintenanceRequired: true,
      notes: 'Pendataan lapangan, belum ada PJ.',
    },
  ],
  burialRecords: [
    {
      id: 'kubur_001',
      graveId: 'mk_a01',
      occupantType: 'anggota',
      memberId: 'ang_002',
      deceasedName: 'Ibu Kartini',
      burialDate: today(),
      responsibleName: 'Siti Aminah',
      responsibleMemberId: 'ang_001',
      responsiblePhone: '081255566677',
      responsibleAddress: 'Rajawali',
      maintenanceRequired: true,
      source: 'Data awal',
      notes: 'Makam keluarga anggota SR-002',
    },
    {
      id: 'kubur_002',
      graveId: 'mk_a03',
      occupantType: 'non_anggota',
      deceasedName: 'Bpk. Ahmad',
      burialDate: '2022-04-17',
      responsibleName: '',
      responsibleMemberId: '',
      responsiblePhone: '',
      responsibleAddress: '',
      maintenanceRequired: true,
      source: 'Pendataan lapangan',
      notes: 'Nama sesuai nisan, ahli waris belum ditemukan.',
    },
  ],
  maintenanceBills: [
    {
      id: 'tagih_001',
      graveId: 'mk_a01',
      burialRecordId: 'kubur_001',
      period: String(currentYear()),
      amount: 150000,
      status: 'paid',
      responsibleMemberId: 'ang_001',
      payerName: 'Siti Aminah',
      responsiblePhone: '081255566677',
      notes: 'Tagihan awal pemeliharaan makam',
      paidAt: today(),
      officer: 'Bendahara',
      transactionId: 'kas_002',
    },
    {
      id: 'tagih_002',
      graveId: 'mk_a03',
      burialRecordId: 'kubur_002',
      period: String(currentYear()),
      amount: 150000,
      status: 'pending',
      responsibleMemberId: '',
      payerName: '',
      responsiblePhone: '',
      notes: 'Belum ada penanggung jawab.',
      paidAt: '',
      officer: '',
      transactionId: '',
    },
  ],
  dues: [
    {
      id: 'iur_001',
      date: today(),
      memberId: 'ang_001',
      type: 'bulanan',
      period: String(currentYear()),
      amount: 25000,
      payer: 'H. Sumarno',
      officer: 'Bendahara',
      notes: 'Iuran rutin',
    },
    {
      id: 'iur_002',
      date: today(),
      memberId: 'ang_002',
      graveId: 'mk_a01',
      type: 'pemeliharaan',
      period: String(currentYear()),
      amount: 150000,
      payer: 'Siti Aminah',
      officer: 'Bendahara',
      notes: 'Pemeliharaan makam',
    },
  ],
  purchases: [
    {
      id: 'beli_001',
      memberId: 'ang_001',
      date: today(),
      graveId: 'mk_a02',
      total: 3500000,
      paid: 3500000,
      paymentMode: 'cash',
      installments: 1,
      officer: 'Bendahara',
      notes: 'Pembelian lahan makam anggota awal',
    },
  ],
  transactions: [
    { id: 'kas_001', date: today(), type: 'in', category: 'Iuran Bulanan', description: 'Iuran rutin anggota SR-001', amount: 25000, officer: 'Bendahara' },
    { id: 'kas_002', date: today(), type: 'in', category: 'Pemeliharaan Makam', description: 'Pemeliharaan makam A-01', amount: 150000, officer: 'Bendahara' },
  ],
  duesCollections: [],
  memberChangeRequests: [],
  inventory: [],
  inventoryUsageLogs: [],
  workPlans: [],
  archives: [],
};

export function normalizeState(state = sinomanInitialState) {
  const settings = { ...sinomanInitialState.settings, ...(state?.settings || {}) };
  settings.rtList = normalizeRtList(settings.rtList?.length ? settings.rtList : sinomanInitialState.settings.rtList);
  settings.monthlyDuesStartPeriod = String(
    settings.monthlyDuesStartPeriod || sinomanInitialState.settings.monthlyDuesStartPeriod,
  ).slice(0, 7);

  if (!settings.rtList.length) {
    settings.rtList = sinomanInitialState.settings.rtList;
  }
  settings.users = ensureSinomanUsers(settings.users?.length ? settings.users : sinomanInitialState.settings.users, settings.rtList);

  return {
    ...sinomanInitialState,
    ...state,
    settings,
    officers: state?.officers || sinomanInitialState.officers,
    members: (state?.members || sinomanInitialState.members).map((member) => ({
      ...member,
      photo: member.photo || '',
      ktpAddress: normalizeAddress(member.ktpAddress),
      domicileAddress: normalizeAddress(member.domicileAddress),
      domicileSameAsKtp: member.domicileSameAsKtp ?? true,
      wajibIuran: member.wajibIuran ?? member.status === 'aktif',
      santunanEligible: member.santunanEligible ?? (member.status === 'meninggal' ? member.previousStatus !== 'pasif' : member.status === 'aktif'),
      heirs: Array.isArray(member.heirs) ? member.heirs : [],
      verificationStatus: member.verificationStatus || 'approved',
    })),
    blocks: state?.blocks || sinomanInitialState.blocks,
    graves: (state?.graves || sinomanInitialState.graves).map((grave) => ({
      occupantType: grave.memberId ? 'anggota' : (grave.status === 'terpakai' ? 'belum_jelas' : ''),
      maintenanceRequired: grave.status === 'terpakai',
      needsVerification: false,
      ...grave,
    })),
    burialRecords: state?.burialRecords || sinomanInitialState.burialRecords,
    maintenanceBills: state?.maintenanceBills || sinomanInitialState.maintenanceBills,
    dues: state?.dues || sinomanInitialState.dues,
    purchases: state?.purchases || sinomanInitialState.purchases,
    transactions: state?.transactions || sinomanInitialState.transactions,
    duesCollections: state?.duesCollections || sinomanInitialState.duesCollections,
    memberChangeRequests: state?.memberChangeRequests || sinomanInitialState.memberChangeRequests,
    inventory: state?.inventory || sinomanInitialState.inventory,
    inventoryUsageLogs: state?.inventoryUsageLogs || sinomanInitialState.inventoryUsageLogs,
    workPlans: state?.workPlans || sinomanInitialState.workPlans,
    archives: state?.archives || sinomanInitialState.archives,
  };
}

export function getSinomanSummary(state = sinomanInitialState) {
  const normalized = normalizeState(state);
  const totalMembers = normalized.members.length;
  const activeMembers = normalized.members.filter((member) => member.status === 'aktif').length;
  const incompleteMembers = normalized.members.filter(isMemberIncomplete).length;
  const usedGraves = normalized.graves.filter((grave) => grave.status === 'terpakai').length;
  const noResponsibleGraves = normalized.burialRecords.filter((record) => {
    if (record.maintenanceRequired === false) return false;
    const grave = normalized.graves.find((item) => item.id === record.graveId);
    return !String(record.responsibleName || record.responsibleMemberId || grave?.heirName || grave?.responsibleMemberId || '').trim();
  }).length;
  const pendingMaintenanceBills = normalized.maintenanceBills.filter((bill) => bill.status !== 'paid').length;
  const kasBalance = normalized.transactions.reduce((sum, trx) => sum + (trx.type === 'in' ? Number(trx.amount) : -Number(trx.amount)), 0);

  return {
    totalMembers,
    activeMembers,
    incompleteMembers,
    usedGraves,
    noResponsibleGraves,
    pendingMaintenanceBills,
    kasBalance,
  };
}
