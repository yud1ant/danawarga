import useAppStore from '../store/appStore';

// true = angka saldo di layar boleh tampil. Tampilan penggantinya ada di components/StatusKas.jsx.
export const useKasSiap = () => useAppStore(s => s.kasStatus === 'siap');
