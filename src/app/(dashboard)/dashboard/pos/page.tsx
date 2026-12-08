'use client';

import React, { useEffect, useMemo, useState, useCallback } from 'react';
import Link from 'next/link';
import {
  Store,
  Search,
  ShoppingCart,
  Plus,
  Minus,
  Trash2,
  CreditCard,
  Banknote,
  FileText,
  User,
  Phone,
  MapPin,
  Printer,
  CheckCircle2,
  Package,
  RefreshCw,
  Unlock,
  Lock,
  ChevronLeft,
  ChevronRight,
  Tag,
  PauseCircle,
  PlayCircle,
  X,
  Wifi,
  WifiOff,
  CloudUpload,
  Eye,
  Receipt,
  ExternalLink,
} from 'lucide-react';
import {
  Breadcrumb,
  Button,
  Badge,
  Modal,
  Select,
  Toast,
} from '@/components/ui';
import { DataTable, ColumnDef, FilterDropdown } from '@/components/ui/data-table';
import { fetchApi, fetchAllPaginated } from '@/lib/api';
import { formatTndCurrency } from '@/lib/utils';
import { getSafeImageUrl } from '@/lib/cart-session';
import { printPosReceiptHtml } from '@/lib/print-ticket';
import { useSystemDocumentConfig } from '@/hooks/useSystemDocumentConfig';
import { useAuthStore } from '@/stores/auth.store';
import { usePosUiStore } from '@/stores/pos-ui.store';
import { DocumentPrintHeader, DocumentPrintFooter } from '@/components/dashboard/DocumentPrintLayout';
import { useUxConfig } from '@/lib/ux-config';

interface PosShowroom {
  id: string;
  name: string;
  code: string;
  address?: string;
  warehouseId: string;
  cashRegisters?: Array<{
    id: string;
    name: string;
    isActive: boolean;
    sessions?: any[];
  }>;
}

interface CatalogProduct {
  id: string;
  name: string;
  sku: string;
  sellingPrice: number;
  discountPrice?: number | null;
  primaryImage?: string | null;
  categoryName: string;
  stockQty: number;
  variants: Array<{
    id: string;
    name: string;
    sku: string;
    imageUrl?: string | null;
    attributesJson?: Record<string, any> | null;
    priceAdjustment?: number;
    sellingPrice?: number | null;
    stockQty: number;
  }>;
}

interface CartLine {
  productId: string;
  variantId: string;
  name: string;
  sku: string;
  unitPrice: number;
  quantity: number;
  discount: number;
  image?: string | null;
}

export default function PosTerminalPage() {
  const { user } = useAuthStore();
  const isHighRanked = Boolean(
    Array.isArray(user?.roles) && (user.roles.includes('ROOT') || user.roles.includes('SUPER_ADMIN')),
  );
  const sysDoc = useSystemDocumentConfig();
  const [showrooms, setShowrooms] = useState<PosShowroom[]>([]);
  const [selectedPosId, setSelectedPosId] = useState('');
  const [selectedRegisterId, setSelectedRegisterId] = useState('');
  const [activeSession, setActiveSession] = useState<any>(null);

  const [products, setProducts] = useState<CatalogProduct[]>([]);
  const [customers, setCustomers] = useState<Array<{ id: string; label: string; name: string; phone?: string; email?: string }>>([]);
  const [loading, setLoading] = useState(true);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [rowsPerPage, setRowsPerPage] = useState<number>(12);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [cart, setCart] = useState<CartLine[]>([]);

  const POS_PAGE_SIZE_OPTIONS = [6, 12, 24, 48, 96];

  // Order & Customer fields
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [customerName, setCustomerName] = useState('Client Showroom');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [fulfillmentMode, setFulfillmentMode] = useState<'IN_STORE_PICKUP' | 'PENDING_PICKUP' | 'DELIVERY'>('IN_STORE_PICKUP');
  const [deliveryAddress, setDeliveryAddress] = useState('');

  // Payment fields
  const [paymentMethod, setPaymentMethod] = useState<'CASH' | 'CARD' | 'CHECK'>('CASH');
  const [paymentReference, setPaymentReference] = useState('');
  const [amountTendered, setAmountTendered] = useState('');
  const [notes, setNotes] = useState('');

  // Session, Promo & Receipt modals
  const [isSessionModalOpen, setIsSessionModalOpen] = useState(false);
  const [isCloseSessionModalOpen, setIsCloseSessionModalOpen] = useState(false);
  const [openingBalance, setOpeningBalance] = useState('200');
  const [closingBalance, setClosingBalance] = useState('0.000');
  const [closingNotes, setClosingNotes] = useState('');
  const [closingSessionSubmitting, setClosingSessionSubmitting] = useState(false);
  const [couponCodeInput, setCouponCodeInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; discountAmount: number } | null>(null);
  const [validatingCoupon, setValidatingCoupon] = useState(false);
  const [isCheckoutModalOpen, setIsCheckoutModalOpen] = useState(false);
  const [variantPickerProduct, setVariantPickerProduct] = useState<CatalogProduct | null>(null);
  const [isPrePrintOpen, setIsPrePrintOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [receipt, setReceipt] = useState<any>(null);
  const [toastMsg, setToastMsg] = useState<{ text: string; type: 'success' | 'error' | 'info' } | null>(null);
  const [isOnline, setIsOnline] = useState(true);
  const [offlineQueue, setOfflineQueue] = useState<any[]>([]);
  const [syncingQueue, setSyncingQueue] = useState(false);
  const [printers, setPrinters] = useState<any[]>([]);
  const [selectedPrinterId, setSelectedPrinterId] = useState('');
  const [warehouses, setWarehouses] = useState<Array<{ id: string; name: string; code: string }>>([]);
  const [defaultOpeningBalance, setDefaultOpeningBalance] = useState<number>(200);
  const [isShiftOrdersOpen, setIsShiftOrdersOpen] = useState(false);
  const [shiftStatusFilter, setShiftStatusFilter] = useState('ALL');
  const [isPosSalesOpen, setIsPosSalesOpen] = useState(false);
  const [salesStatusFilter, setSalesStatusFilter] = useState('ALL');
  const [posSalesList, setPosSalesList] = useState<any[]>([]);
  const [loadingPosSales, setLoadingPosSales] = useState(false);
  const [pausingSession, setPausingSession] = useState(false);
  const [stockConfirmations, setStockConfirmations] = useState<
    Array<{ variantId?: string; productName: string; sku?: string; quantity: number; warehouseId: string }>
  >([]);
  const ux = useUxConfig();

  useEffect(() => {
    if (!ux.quickPrintShortcuts?.enabled || !ux.quickPrintShortcuts?.enableCtrlP) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'p') {
        e.preventDefault();
        if (receipt) {
          window.print();
        } else {
          setIsPrePrintOpen(true);
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [ux.quickPrintShortcuts?.enabled, ux.quickPrintShortcuts?.enableCtrlP, receipt]);

  const OFFLINE_QUEUE_KEY = 'royal_pos_offline_queue_v1';
  const OFFLINE_SNAPSHOT_KEY = 'royal_pos_catalog_snapshot_v1';

  const activePrinter = useMemo(
    () => printers.find((p) => p.id === selectedPrinterId) || printers.find((p) => p.isDefaultPos) || printers[0] || null,
    [printers, selectedPrinterId],
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    setIsOnline(navigator.onLine);
    try {
      const savedQ = JSON.parse(localStorage.getItem(OFFLINE_QUEUE_KEY) || '[]');
      if (Array.isArray(savedQ)) setOfflineQueue(savedQ);
    } catch {
      // ignore
    }
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const loadPosData = useCallback(async () => {
    setLoading(true);
    try {
      const [posRes, rawProdsList, rawCustsList, prtRes, whRes, genRes] = await Promise.all([
        fetchApi('/pos').catch(() => null),
        fetchAllPaginated<any>('/products?status=ACTIVE', 200).then((r) => r.items).catch(() => []),
        fetchAllPaginated<any>('/customers', 200).then((r) => r.items).catch(() => []),
        fetchApi('/storefront-cms/pos-printers').catch(() => []),
        fetchApi('/warehouses').catch(() => []),
        fetchApi('/storefront-cms/sys-config/generalSettings').catch(() => null),
      ]);
      const whList = Array.isArray(whRes) ? whRes : whRes?.data || [];
      setWarehouses(whList);
      const genVal = genRes?.value || genRes?.data?.value || {};
      if (genVal?.posDefaultOpeningBalance !== undefined) {
        const dynOpen = Number(genVal.posDefaultOpeningBalance);
        if (Number.isFinite(dynOpen) && dynOpen >= 0) {
          setDefaultOpeningBalance(dynOpen);
          setOpeningBalance(String(dynOpen));
        }
      }
      const prodRes = rawProdsList.length > 0 ? { data: rawProdsList } : null;
      const custRes = rawCustsList.length > 0 ? { data: rawCustsList } : null;

      if (!posRes && !prodRes && typeof window !== 'undefined') {
        const snap = JSON.parse(localStorage.getItem(OFFLINE_SNAPSHOT_KEY) || 'null');
        if (snap) {
          setShowrooms(snap.showrooms || []);
          setProducts(snap.products || []);
          setCustomers(snap.customers || []);
          setPrinters(snap.printers || []);
          if (snap.showrooms?.[0] && !selectedPosId) {
            setSelectedPosId(snap.showrooms[0].id);
            const regs = snap.showrooms[0].cashRegisters || [];
            if (regs[0]) setSelectedRegisterId(regs[0].id);
          }
          return;
        }
      }

      const prtList = Array.isArray(prtRes) ? prtRes : prtRes?.data || [];
      setPrinters(prtList);
      if (prtList.length > 0 && !selectedPrinterId) {
        const defPrt = prtList.find((p: any) => p.isDefaultPos) || prtList[0];
        if (defPrt?.id) setSelectedPrinterId(defPrt.id);
      }

      const posList: PosShowroom[] = Array.isArray(posRes) ? posRes : posRes?.data || [];
      setShowrooms(posList);
      const activeShowroom =
        posList.find((p) => p.id === selectedPosId) || posList[0] || null;
      const targetWarehouseId = activeShowroom?.warehouseId;

      if (posList.length > 0 && !selectedPosId) {
        setSelectedPosId(posList[0].id);
        const regs = posList[0].cashRegisters || [];
        if (regs.length > 0) setSelectedRegisterId(regs[0].id);
      }

      const rawProds = rawProdsList;
      const normalized: CatalogProduct[] = (Array.isArray(rawProds) ? rawProds : [])
        .map((p: any) => {
          const variants = (p.variants || []).map((v: any) => {
            const stockRows = Array.isArray(v.stock)
              ? v.stock
              : Array.isArray(v.stocks)
                ? v.stocks
                : [];
            const whFiltered =
              targetWarehouseId && stockRows.some((st: any) => st.warehouseId === targetWarehouseId)
                ? stockRows.filter((st: any) => st.warehouseId === targetWarehouseId)
                : stockRows;
            const computedQty = whFiltered.reduce(
              (s: number, st: any) => s + Math.max(0, (st.physicalQty || 0) - (st.reservedQty || 0)),
              0
            );
            const baseSell = Number(p.discountPrice && Number(p.discountPrice) > 0 ? p.discountPrice : p.sellingPrice || 0);
            const adj = Number(v.priceAdjustment ?? v.attributesJson?.priceAdjustment ?? 0);
            const resolvedPrice =
              v.sellingPrice !== null && v.sellingPrice !== undefined && Number(v.sellingPrice) > 0
                ? Number(v.sellingPrice)
                : Math.max(0, baseSell + (Number.isFinite(adj) ? adj : 0));
            return {
              id: v.id,
              name: v.name || 'Standard',
              sku: v.sku || p.sku,
              imageUrl: v.imageUrl || p.primaryImage || p.images?.[0]?.url || null,
              attributesJson: v.attributesJson || null,
              priceAdjustment: Number.isFinite(adj) ? adj : 0,
              sellingPrice: resolvedPrice,
              stockQty: computedQty,
            };
          });
          const totalStock = variants.length > 0
            ? variants.reduce((s: number, v: any) => s + v.stockQty, 0)
            : Number(p.availableStock ?? p.stockQuantity ?? p.totalStock ?? 0);

          return {
            id: p.id,
            name: p.name,
            sku: p.sku,
            sellingPrice: Number(p.sellingPrice || 0),
            discountPrice: p.discountPrice ? Number(p.discountPrice) : null,
            primaryImage: p.primaryImage || p.images?.[0]?.url || null,
            categoryName: p.category?.name || 'Catalogue',
            stockQty: totalStock,
            variants,
          };
        })
        .filter((p) => p.variants.length > 0 && p.stockQty > 0);
      setProducts(normalized);

      const rawCusts = rawCustsList;
      const mappedCusts = (Array.isArray(rawCusts) ? rawCusts : []).map((c: any) => ({
        id: c.id,
        label: `${c.firstName} ${c.lastName}${c.phone ? ` (${c.phone})` : ''}`,
        name: `${c.firstName} ${c.lastName}`,
        phone: c.phone || '',
        email: c.email || '',
      }));
      setCustomers(mappedCusts);

      if (typeof window !== 'undefined' && normalized.length > 0) {
        try {
          localStorage.setItem(
            OFFLINE_SNAPSHOT_KEY,
            JSON.stringify({
              showrooms: posList,
              products: normalized,
              customers: mappedCusts,
              printers: prtList,
              savedAt: new Date().toISOString(),
            }),
          );
        } catch {
          // QuotaExceeded safely ignored
        }
      }
    } finally {
      setLoading(false);
    }
  }, [selectedPosId, selectedPrinterId]);

  useEffect(() => {
    loadPosData();
  }, [loadPosData]);

  const currentShowroom = useMemo(
    () => showrooms.find((s) => s.id === selectedPosId) || showrooms[0] || null,
    [showrooms, selectedPosId]
  );

  const currentRegisters = currentShowroom?.cashRegisters || [];

  const refreshSession = useCallback(async () => {
    if (!selectedRegisterId) {
      setActiveSession(null);
      return;
    }
    try {
      const res = await fetchApi(`/pos/registers/${selectedRegisterId}/session`);
      setActiveSession(res?.data ?? res ?? null);
    } catch {
      setActiveSession(null);
    }
  }, [selectedRegisterId]);

  useEffect(() => {
    refreshSession();
  }, [refreshSession]);

  const openPosSalesModal = async () => {
    setIsPosSalesOpen(true);
    setLoadingPosSales(true);
    try {
      const res = await fetchApi('/pos/sales?limit=50');
      const list = Array.isArray(res) ? res : res?.data || [];
      setPosSalesList(list);
    } catch {
      setPosSalesList([]);
    } finally {
      setLoadingPosSales(false);
    }
  };

  const handleTogglePauseSession = async () => {
    if (!activeSession?.id) return;
    setPausingSession(true);
    try {
      const action = activeSession.isPaused ? 'resume' : 'pause';
      const res = await fetchApi(`/pos/sessions/${activeSession.id}/${action}`, { method: 'POST' });
      const updated = res?.data ?? res;
      setActiveSession(updated);
      setToastMsg({
        text: activeSession.isPaused
          ? `Session reprise — Solde conservé : ${formatTndCurrency(Number(updated?.currentExpectedCash ?? 0))}`
          : `Caisse mise en pause — Solde conservé : ${formatTndCurrency(Number(updated?.currentExpectedCash ?? 0))}`,
        type: 'info',
      });
    } catch (err: any) {
      setToastMsg({ text: err?.message || 'Erreur lors de la pause/reprise de caisse.', type: 'error' });
    } finally {
      setPausingSession(false);
    }
  };

  const buildOrderToReceiptPayload = (ord: any) => {
    const gd = (ord?.guestData || {}) as Record<string, any>;
    return {
      orderId: ord.id,
      receiptNumber: ord.reference,
      ticketToken: ord.ticketToken,
      status: ord.status || 'DELIVERED',
      dateTime: ord.createdAt,
      pos: { name: gd.showroomName || currentShowroom?.name || 'Showroom Royal' },
      customer: { name: ord.guestName || 'Client Showroom', phone: ord.guestPhone },
      cashier: { name: gd.cashierName || `${user?.firstName || ''} ${user?.lastName || ''}`.trim() || 'Caissier' },
      items: (ord.items || []).map((it: any) => ({
        name: it.productName || it.name,
        sku: it.sku,
        quantity: it.quantity,
        unitPrice: Number(it.unitPrice || 0),
        lineTotal: Number(it.totalPrice ?? it.lineTotal ?? 0),
      })),
      totals: {
        discount: Number(ord.discountAmount || 0),
        vatAmount: Number(ord.taxAmount || 0),
        netPayable: Number(ord.totalAmount || 0),
      },
      payments: ord.payments || gd.payments || [],
      amountTendered: gd.amountTendered,
      changeGiven: gd.changeGiven,
    };
  };

  const triggerPosTicketPrint = (targetReceipt: any, isProforma = false) => {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://royalelectro.tn';
    const ref = targetReceipt?.receiptNumber || 'APERCU-PROFORMA';
    const token = targetReceipt?.ticketToken || '';
    const ticketUrl = !isProforma
      ? `${origin}/ticket/${encodeURIComponent(ref)}${token ? `?token=${encodeURIComponent(token)}` : ''}`
      : undefined;

    void printPosReceiptHtml({
      paperSize: activePrinter?.paperSize || '80mm',
      isProforma,
      showQr: !isProforma,
      reference: ref,
      dateTime: targetReceipt?.dateTime || targetReceipt?.createdAt || new Date().toISOString(),
      status: targetReceipt?.status || (isProforma ? 'PROFORMA' : 'PAYÉ'),
      companyName: sysDoc.generalSettings.companyName || sysDoc.identity.companyName || 'ROYAL LUXURY LIVING SARL',
      companyAddress: sysDoc.identity.address,
      companyPhone: sysDoc.identity.phone,
      taxId: sysDoc.generalSettings.taxId,
      rcNumber: sysDoc.generalSettings.rcNumber,
      logoUrl: sysDoc.identity.logoUrl,
      showroomName: targetReceipt?.pos?.name || currentShowroom?.name,
      cashierName: targetReceipt?.cashier?.name || `${user?.firstName || ''} ${user?.lastName || ''}`.trim(),
      customerName: targetReceipt?.customer?.name || customerName,
      customerPhone: targetReceipt?.customer?.phone || customerPhone,
      paymentMethod: targetReceipt?.payments?.[0]?.method || paymentMethod,
      items: (targetReceipt?.items || []).map((it: any) => ({
        name: it.name || it.productName,
        sku: it.sku,
        quantity: it.quantity,
        unitPrice: Number(it.unitPrice || 0),
        discount: Number(it.discount || 0),
        lineTotal: Number(it.lineTotal ?? it.totalPrice ?? 0),
      })),
      discountTotal: Number(targetReceipt?.totals?.discount || 0),
      vatRate: sysDoc.defaultVatRate,
      vatAmount: targetReceipt?.totals?.vatAmount !== undefined ? Number(targetReceipt.totals.vatAmount) : undefined,
      fiscalStamp: Number(sysDoc.generalSettings.fiscalStamp ?? 1),
      netPayable: Number(targetReceipt?.totals?.netPayable ?? netTotal ?? 0),
      amountTendered: targetReceipt?.amountTendered,
      changeGiven: targetReceipt?.changeGiven,
      ticketUrl,
    });
  };

  const openCloseSessionModal = useCallback(() => {
    if (!activeSession) return;
    setClosingBalance(
      Number(activeSession?.currentExpectedCash ?? activeSession?.openingBalance ?? 0).toFixed(3),
    );
    setClosingNotes('');
    const itemMap = new Map<
      string,
      { variantId?: string; productName: string; sku?: string; quantity: number; warehouseId: string }
    >();
    for (const ord of activeSession?.shiftOrders || []) {
      for (const it of ord.items || []) {
        const key = it.variantId || it.sku || it.productName;
        const prev = itemMap.get(key);
        if (prev) {
          prev.quantity += Number(it.quantity || 1);
        } else {
          itemMap.set(key, {
            variantId: it.variantId || undefined,
            productName: it.productName || it.name,
            sku: it.sku,
            quantity: Number(it.quantity || 1),
            warehouseId: currentShowroom?.warehouseId || warehouses[0]?.id || '',
          });
        }
      }
    }
    setStockConfirmations(Array.from(itemMap.values()));
    setIsCloseSessionModalOpen(true);
  }, [activeSession, currentShowroom?.warehouseId, warehouses]);

  useEffect(() => {
    usePosUiStore.getState().setPosUi({
      mounted: true,
      showrooms,
      selectedPosId,
      selectedRegisterId,
      activeSession,
      loading,
      pausingSession,
      onSelectPos: (id: string) => {
        setSelectedPosId(id);
        setCurrentPage(1);
        const sh = showrooms.find((s) => s.id === id);
        const firstReg = sh?.cashRegisters?.[0];
        setSelectedRegisterId(firstReg?.id || '');
      },
      onSelectRegister: (id: string) => setSelectedRegisterId(id),
      onOpenSession: () => {
        setOpeningBalance(String(defaultOpeningBalance));
        setIsSessionModalOpen(true);
      },
      onPauseResume: handleTogglePauseSession,
      onCloseSession: openCloseSessionModal,
      onOpenShiftOrders: () => setIsShiftOrdersOpen(true),
      onOpenPosSales: openPosSalesModal,
      onRefresh: loadPosData,
    });
  }, [
    showrooms,
    selectedPosId,
    selectedRegisterId,
    activeSession,
    loading,
    pausingSession,
    defaultOpeningBalance,
    openCloseSessionModal,
    loadPosData,
  ]);

  useEffect(() => {
    return () => {
      usePosUiStore.getState().resetPosUi();
    };
  }, []);

  const categories = useMemo(() => {
    const set = new Set<string>(products.map((p) => p.categoryName));
    return ['ALL', ...Array.from(set)];
  }, [products]);

  const categoryOptions = useMemo(
    () =>
      categories
        .filter((c) => c !== 'ALL')
        .sort((a, b) => a.localeCompare(b, 'fr'))
        .map((c) => ({ value: c, label: c })),
    [categories]
  );

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (selectedCategory !== 'ALL' && p.categoryName !== selectedCategory) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.categoryName.toLowerCase().includes(q)
      );
    });
  }, [products, searchQuery, selectedCategory]);

  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / rowsPerPage));
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const paginatedProducts = useMemo(
    () =>
      filteredProducts.slice(
        (safeCurrentPage - 1) * rowsPerPage,
        safeCurrentPage * rowsPerPage
      ),
    [filteredProducts, safeCurrentPage, rowsPerPage]
  );

  const addVariantToCart = (p: CatalogProduct, chosenVariant: CatalogProduct['variants'][number]) => {
    if (!chosenVariant) return;
    const price = Number(chosenVariant.sellingPrice || p.discountPrice || p.sellingPrice || 0);
    setCart((prev) => {
      const idx = prev.findIndex((l) => l.variantId === chosenVariant.id);
      if (idx >= 0) {
        return prev.map((l, i) => (i === idx ? { ...l, quantity: l.quantity + 1 } : l));
      }
      return [
        ...prev,
        {
          productId: p.id,
          variantId: chosenVariant.id,
          name: `${p.name}${chosenVariant.name && chosenVariant.name !== 'Standard' ? ` — ${chosenVariant.name}` : ''}`,
          sku: chosenVariant.sku || p.sku,
          unitPrice: price,
          quantity: 1,
          discount: 0,
          image: chosenVariant.imageUrl || p.primaryImage,
        },
      ];
    });
  };

  const addToCart = (p: CatalogProduct) => {
    if (p.variants.length > 1) {
      setVariantPickerProduct(p);
      return;
    }
    const chosenVariant = p.variants.find((v) => v.stockQty > 0) || p.variants[0];
    if (chosenVariant) addVariantToCart(p, chosenVariant);
  };

  const updateQty = (variantId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((l) => (l.variantId === variantId ? { ...l, quantity: Math.max(0, l.quantity + delta) } : l))
        .filter((l) => l.quantity > 0)
    );
  };

  const subtotalAfterLineDiscounts = cart.reduce((acc, l) => acc + l.unitPrice * l.quantity - l.discount, 0);
  const couponDiscount = cart.length > 0 ? Math.min(subtotalAfterLineDiscounts, appliedCoupon?.discountAmount || 0) : 0;
  const netTotal = Math.max(0, Number((subtotalAfterLineDiscounts - couponDiscount).toFixed(3)));
  const tenderedVal = Number(amountTendered || 0);
  const changeDue = paymentMethod === 'CASH' && tenderedVal > netTotal ? tenderedVal - netTotal : 0;

  useEffect(() => {
    if (cart.length === 0 && appliedCoupon) {
      setAppliedCoupon(null);
    }
  }, [cart.length, appliedCoupon]);

  const handleApplyCoupon = async () => {
    const code = couponCodeInput.trim().toUpperCase();
    if (!code) return;
    if (cart.length === 0) {
      setToastMsg({ text: 'Ajoutez au moins un article avant d’appliquer un code promo.', type: 'info' });
      return;
    }
    setValidatingCoupon(true);
    try {
      const res = await fetchApi('/coupons/validate', {
        method: 'POST',
        body: JSON.stringify({
          code,
          orderAmount: subtotalAfterLineDiscounts,
          customerEmail: customerEmail.trim() || undefined,
          items: cart.map((c) => ({
            productId: c.productId,
            variantId: c.variantId,
            quantity: c.quantity,
            unitPrice: c.unitPrice,
          })),
        }),
      });
      const payload = res?.data ?? res;
      if (payload?.valid && Number(payload?.discountAmount || 0) > 0) {
        setAppliedCoupon({
          code: payload.coupon?.code || code,
          discountAmount: Number(payload.discountAmount),
        });
        setToastMsg({
          text: `Code promo ${payload.coupon?.code || code} appliqué (-${formatTndCurrency(Number(payload.discountAmount))}).`,
          type: 'success',
        });
      } else {
        setAppliedCoupon(null);
        setToastMsg({ text: payload?.message || 'Code promo invalide ou expiré.', type: 'error' });
      }
    } catch (err: any) {
      setAppliedCoupon(null);
      setToastMsg({ text: err?.message || 'Impossible de valider ce code promo.', type: 'error' });
    } finally {
      setValidatingCoupon(false);
    }
  };

  const handleCloseSession = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSession?.id) return;
    setClosingSessionSubmitting(true);
    try {
      await fetchApi(`/pos/sessions/${activeSession.id}/close`, {
        method: 'POST',
        body: JSON.stringify({
          closingBalance: Number(closingBalance || 0),
          notes: closingNotes.trim() || undefined,
          stockConfirmations: stockConfirmations.length > 0 ? stockConfirmations : undefined,
        }),
      });
      setIsCloseSessionModalOpen(false);
      setToastMsg({ text: 'Session de caisse clôturée et stock confirmé avec succès.', type: 'success' });
      await refreshSession();
      loadPosData();
    } catch (err: any) {
      setToastMsg({ text: err?.message || 'Erreur lors de la clôture de caisse.', type: 'error' });
    } finally {
      setClosingSessionSubmitting(false);
    }
  };

  const handleOpenSession = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRegisterId) return;
    try {
      const res = await fetchApi(`/pos/registers/${selectedRegisterId}/session/open`, {
        method: 'POST',
        body: JSON.stringify({ openingBalance: Number(openingBalance || 0), notes: 'Ouverture POS' }),
      });
      setActiveSession(res?.data ?? res);
      setIsSessionModalOpen(false);
      setToastMsg({ text: 'Session de caisse ouverte avec succès.', type: 'success' });
    } catch (err: any) {
      setToastMsg({ text: err?.message || 'Impossible d’ouvrir la session.', type: 'error' });
    }
  };

  const syncOfflineQueue = useCallback(async () => {
    if (syncingQueue || offlineQueue.length === 0) return;
    setSyncingQueue(true);
    const remaining: any[] = [];
    let syncedCount = 0;

    for (const queued of offlineQueue) {
      try {
        await fetchApi('/pos/checkout', {
          method: 'POST',
          body: JSON.stringify(queued.requestBody),
        });
        syncedCount += 1;
      } catch {
        remaining.push(queued);
      }
    }

    setOfflineQueue(remaining);
    if (typeof window !== 'undefined') {
      localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(remaining));
    }
    setSyncingQueue(false);
    if (syncedCount > 0) {
      setToastMsg({
        text: `${syncedCount} vente(s) hors-ligne synchronisée(s) vers PostgreSQL !`,
        type: 'success',
      });
      loadPosData();
    } else if (remaining.length > 0) {
      setToastMsg({
        text: `Synchronisation impossible pour le moment (${remaining.length} en file d'attente).`,
        type: 'error',
      });
    }
  }, [offlineQueue, syncingQueue, loadPosData]);

  useEffect(() => {
    if (isOnline && offlineQueue.length > 0) {
      syncOfflineQueue();
    }
  }, [isOnline]);

  const handleCheckout = async () => {
    if (!selectedRegisterId) {
      setToastMsg({ text: 'Veuillez sélectionner une caisse showroom.', type: 'error' });
      return;
    }
    if (cart.length === 0) {
      setToastMsg({ text: 'Ajoutez au moins un article au ticket.', type: 'error' });
      return;
    }

    setSubmitting(true);
    const checkoutItems = cart.map((c) => ({
        variantId: c.variantId,
        quantity: c.quantity,
        unitPrice: c.unitPrice,
        discount: 0,
      }));

    const requestBody = {
      registerId: selectedRegisterId,
      customerId: selectedCustomerId || undefined,
      customerName: customerName.trim() || 'Client Showroom',
      customerPhone: customerPhone.trim() || undefined,
      customerEmail: customerEmail.trim() || undefined,
      deliveryAddress: fulfillmentMode === 'DELIVERY' ? deliveryAddress.trim() : undefined,
      fulfillmentMode,
      items: checkoutItems,
      couponCode: appliedCoupon?.code || undefined,
      payments: [
        {
          method: paymentMethod,
          amount: netTotal,
          reference: paymentReference.trim() || undefined,
        },
      ],
      amountTendered: paymentMethod === 'CASH' && tenderedVal >= netTotal ? tenderedVal : netTotal,
      notes: notes.trim() || undefined,
    };

    const enqueueOffline = () => {
      const localRef = `OFF-${Date.now().toString().slice(-6)}`;
      const offlineTicket = {
        id: localRef,
        requestBody,
        createdAt: new Date().toISOString(),
        previewPayload: {
          receiptNumber: localRef,
          status: 'HORS-LIGNE (EN FILE)',
          createdAt: new Date().toISOString(),
          pos: { name: currentShowroom?.name || 'Showroom Royal' },
          customer: { name: customerName.trim() || 'Client Showroom' },
          cashier: { name: `${user?.firstName || ''} ${user?.lastName || ''}`.trim() || 'Caissier' },
          items: cart.map((c) => ({
            name: c.name,
            quantity: c.quantity,
            lineTotal: c.unitPrice * c.quantity - c.discount,
          })),
          totals: { netPayable: netTotal },
        },
      };
      const nextQ = [...offlineQueue, offlineTicket];
      setOfflineQueue(nextQ);
      if (typeof window !== 'undefined') {
        localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(nextQ));
      }
      setReceipt(offlineTicket.previewPayload);
      setIsCheckoutModalOpen(false);
      setCart([]);
      setAmountTendered('');
      setPaymentReference('');
      setNotes('');
      setToastMsg({
        text: `Mode Hors-Ligne : Ticket ${localRef} sauvegardé localement et prêt à synchroniser.`,
        type: 'info',
      });
    };

    try {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        enqueueOffline();
        return;
      }
      const res = await fetchApi('/pos/checkout', {
        method: 'POST',
        body: JSON.stringify(requestBody),
      });

      const payload = res?.data ?? res;
      setReceipt(payload);
      setIsCheckoutModalOpen(false);
      setCart([]);
      setAmountTendered('');
      setPaymentReference('');
      setNotes('');
      setToastMsg({
        text: `Commande Showroom ${payload.receiptNumber || ''} enregistrée en base !`,
        type: 'success',
      });
      await refreshSession();
      loadPosData();
    } catch (err: any) {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        enqueueOffline();
      } else {
        setToastMsg({ text: err?.message || 'Erreur lors de la validation POS.', type: 'error' });
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4 max-w-[1600px] mx-auto">
      {/* Offline / Queue / Multi-Showroom Live Banner (only when needed) */}
      {(!isOnline || offlineQueue.length > 0 || (isHighRanked && showrooms.length > 1)) && (
        <div className="bg-white px-4 py-3 rounded-2xl border border-[#E6E1D6] shadow-2xs flex flex-wrap items-center justify-between gap-3">
          {isHighRanked && showrooms.length > 1 ? (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-extrabold text-[#1D232E]">Showrooms en direct :</span>
              {showrooms.map((sh) => {
                const reg = sh.cashRegisters?.[0];
                const isSelected = sh.id === selectedPosId;
                return (
                  <button
                    key={sh.id}
                    type="button"
                    onClick={() => {
                      setSelectedPosId(sh.id);
                      setCurrentPage(1);
                      setSelectedRegisterId(reg?.id || '');
                    }}
                    className={`px-3 py-1 rounded-full border font-bold transition cursor-pointer ${
                      isSelected
                        ? 'bg-[var(--royal-primary,#C59B27)] text-white border-[var(--royal-primary,#C59B27)]'
                        : 'bg-[#FBF9F4] text-[#1D232E] border-[#E6E1D6] hover:border-[var(--royal-primary,#C59B27)]'
                    }`}
                  >
                    {sh.name}
                  </button>
                );
              })}
            </div>
          ) : (
            <div />
          )}

          <div className="flex items-center gap-2 text-[11px] font-semibold">
            {!isOnline && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border bg-rose-50 text-rose-700 border-rose-200">
                <WifiOff className="w-3 h-3" />
                <span>Mode Hors-Ligne PWA</span>
              </span>
            )}
            {offlineQueue.length > 0 && (
              <Button
                variant="gold"
                size="sm"
                onClick={syncOfflineQueue}
                isLoading={syncingQueue}
                className="h-6 px-2.5 text-[10px]"
              >
                <CloudUpload className="w-3 h-3" />
                <span>Synchroniser ({offlineQueue.length})</span>
              </Button>
            )}
          </div>
        </div>
      )}

      {/* Role-Aware Session Gate for Non-High-Ranked Cashiers */}
      {!isHighRanked && !activeSession ? (
        <div className="max-w-md mx-auto mt-12 bg-white p-8 rounded-3xl border border-[#E6E1D6] shadow-sm text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-[#FBF6E8] text-[#C59B27] border border-[#E6D6A6] mx-auto flex items-center justify-center">
            <Lock className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-heading font-black text-[#1D232E]">Session de Caisse Fermée</h2>
          <p className="text-xs text-slate-500">
            Ouvrez votre session de caisse ({currentShowroom?.name || 'Showroom'}) pour accéder aux articles et enregistrer des ventes.
          </p>
          <Button
            variant="gold"
            size="md"
            onClick={() => {
              setOpeningBalance(String(defaultOpeningBalance));
              setIsSessionModalOpen(true);
            }}
            className="w-full"
          >
            <Unlock className="w-4 h-4" />
            <span>Ouvrir ma Caisse</span>
          </Button>
        </div>
      ) : !isHighRanked && activeSession?.isPaused ? (
        <div className="max-w-md mx-auto mt-12 bg-white p-8 rounded-3xl border border-amber-300 shadow-sm text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-amber-50 text-amber-700 border border-amber-200 mx-auto flex items-center justify-center">
            <PauseCircle className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-heading font-black text-[#1D232E]">Session en Pause</h2>
          <p className="text-xs text-slate-500">
            Votre fond de caisse actuel est conservé :{' '}
            <strong className="font-mono text-[#9A7414]">
              {formatTndCurrency(Number(activeSession?.currentExpectedCash ?? activeSession?.openingBalance ?? 0))}
            </strong>
          </p>
          <Button
            variant="gold"
            size="md"
            onClick={handleTogglePauseSession}
            disabled={pausingSession}
            className="w-full"
          >
            <PlayCircle className="w-4 h-4" />
            <span>{pausingSession ? 'Reprise...' : 'Reprendre la Session'}</span>
          </Button>
        </div>
      ) : (
      /* Main Split Workspace: Articles scroll naturally with page, Right Ticket stays sticky */
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Real Stock Catalog Grid (Natural Page Scroll) */}
        <div className="lg:col-span-7 mt-0 self-start bg-white p-6 rounded-3xl border border-[#E6E1D6] shadow-sm space-y-5">
          <div className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center">
            <div className="relative flex-1 min-w-0">
              <Search className="w-4 h-4 text-[#C59B27] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
                placeholder="Rechercher un article, SKU..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#E6E1D6] bg-[#FBF9F4] text-xs text-[#1D232E] focus:bg-white focus:outline-none focus:border-[#C59B27]"
              />
            </div>
            <div className="flex items-center justify-between sm:justify-end gap-2.5 shrink-0">
              <FilterDropdown
                label="Rayon"
                value={selectedCategory}
                onChange={(val) => {
                  setSelectedCategory(val);
                  setCurrentPage(1);
                }}
                options={categoryOptions}
                allLabel="Tous les rayons"
              />
              <span className="text-xs font-bold text-slate-500 whitespace-nowrap shrink-0">
                {filteredProducts.length} article(s)
              </span>
            </div>
          </div>

          {loading ? (
            <div className="py-12 text-center text-xs text-slate-400">
              Chargement du catalogue showroom...
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-400">
              Aucun article actif en stock trouvé pour ce filtre.
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {paginatedProducts.map((p) => {
                  const price = p.discountPrice || p.sellingPrice;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => addToCart(p)}
                      className="text-left p-3 rounded-2xl bg-[#FBF9F4] border border-[#E6E1D6] hover:border-[#C59B27] hover:bg-[#FBF6E8] transition flex flex-col justify-between gap-2.5 cursor-pointer group"
                    >
                      <div className="aspect-[4/3] w-full rounded-xl bg-white border border-slate-100 overflow-hidden">
                        <img
                          src={getSafeImageUrl(p.primaryImage)}
                          alt={p.name}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                        />
                      </div>
                      <div className="space-y-1">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-[#9A7414] truncate">
                          {p.categoryName}
                        </div>
                        <div className="text-xs font-bold text-[#1D232E] line-clamp-2 leading-snug">
                          {p.name}
                        </div>
                        {p.variants.length > 1 && (
                          <div className="flex items-center gap-1 pt-0.5 flex-wrap">
                            {p.variants.slice(0, 5).map((v) => (
                              <span
                                key={v.id}
                                title={`${v.name} (${v.stockQty})`}
                                className="w-3.5 h-3.5 rounded-full border border-black/20 shrink-0"
                                style={{ backgroundColor: v.attributesJson?.colorHex || '#E5E7EB' }}
                              />
                            ))}
                            {p.variants.length > 5 && (
                              <span className="text-[9px] font-bold text-slate-400">+{p.variants.length - 5}</span>
                            )}
                          </div>
                        )}
                        <div className="flex items-center justify-between pt-1">
                          <span className="text-xs font-black font-mono text-[#1D232E]">
                            {formatTndCurrency(price)}
                          </span>
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                            Stock: {p.stockQty}
                          </span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Pagination Bar (6, 12 default, 24, 48, 96) */}
              <div className="pt-4 border-t border-neutral-100 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-neutral-500 no-print">
                <div className="flex items-center gap-2">
                  <span>Afficher</span>
                  <select
                    value={rowsPerPage}
                    onChange={(e) => {
                      setRowsPerPage(Number(e.target.value));
                      setCurrentPage(1);
                    }}
                    aria-label="Articles par page"
                    className="py-1 px-2 border border-[#E6E1D6] rounded-lg text-xs font-semibold bg-white text-[#1D232E] focus:outline-none focus:border-[#C59B27] cursor-pointer"
                  >
                    {POS_PAGE_SIZE_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                  <span>sur {filteredProducts.length} au total</span>
                </div>

                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] text-neutral-400 mr-2">
                    Page {safeCurrentPage} sur {totalPages}
                  </span>
                  <button
                    type="button"
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    disabled={safeCurrentPage === 1}
                    aria-label="Page précédente"
                    className="p-1.5 rounded-lg border border-neutral-200 hover:bg-neutral-50 disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    disabled={safeCurrentPage === totalPages}
                    aria-label="Page suivante"
                    className="p-1.5 rounded-lg border border-neutral-200 hover:bg-neutral-50 disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right: Ticket, Payment Method, Promo & Validate CTA (Sticky, only selected items list scrolls) */}
        <div className="lg:col-span-5 mt-0 bg-white p-6 rounded-3xl border border-[#E6E1D6] shadow-sm space-y-5 lg:sticky lg:top-20 self-start">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="text-sm font-heading font-extrabold text-[#1D232E] uppercase tracking-wider flex items-center gap-2">
              <ShoppingCart className="w-4 h-4 text-[#C59B27]" />
              <span>Ticket Showroom ({cart.length})</span>
            </h2>
            {cart.length > 0 && (
              <button
                type="button"
                onClick={() => setCart([])}
                className="text-xs font-bold text-rose-600 hover:underline cursor-pointer"
              >
                Vider
              </button>
            )}
          </div>

          {/* Cart Items (Scrollable only when tall) */}
          {cart.length === 0 ? (
            <div className="p-8 text-center rounded-2xl bg-[#FBF9F4] border border-dashed border-[#E6D6A6] text-xs text-slate-500">
              <Package className="w-7 h-7 text-[#C59B27] mx-auto mb-2" />
              Cliquez sur un article à gauche pour l&apos;ajouter à la vente showroom.
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[52vh] overflow-y-auto pr-1">
              {cart.map((line) => (
                <div
                  key={line.variantId}
                  className="p-3 rounded-2xl bg-[#FBF9F4] border border-[#E6E1D6] flex items-center justify-between gap-2.5"
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div className="w-12 h-12 rounded-xl bg-white border border-[#E6E1D6] shrink-0 flex items-center justify-center p-1 overflow-hidden">
                      <img
                        src={getSafeImageUrl(line.image)}
                        alt={line.name}
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-[#1D232E] truncate">{line.name}</div>
                      <div className="text-[11px] font-mono text-slate-500">
                        {line.sku} • {formatTndCurrency(line.unitPrice)}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => updateQty(line.variantId, -1)}
                      className="w-7 h-7 rounded-lg bg-white border border-slate-200 flex items-center justify-center hover:bg-slate-100 cursor-pointer"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <span className="w-6 text-center text-xs font-black font-mono">{line.quantity}</span>
                    <button
                      type="button"
                      onClick={() => updateQty(line.variantId, 1)}
                      className="w-7 h-7 rounded-lg bg-white border border-slate-200 flex items-center justify-center hover:bg-slate-100 cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setCart((prev) => prev.filter((c) => c.variantId !== line.variantId))}
                      className="w-7 h-7 rounded-lg text-rose-600 hover:bg-rose-50 flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Total & Validate CTA */}
          <div className="pt-4 border-t border-slate-100 space-y-3">
            {couponDiscount > 0 && (
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>Sous-total articles</span>
                <span className="font-mono line-through">{formatTndCurrency(subtotalAfterLineDiscounts)}</span>
              </div>
            )}
            <div className="flex items-baseline justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Total TTC à Encaisser</span>
              <span className="text-2xl font-heading font-black font-mono text-[#9A7414]">
                {formatTndCurrency(netTotal)}
              </span>
            </div>

            <Button
              variant="gold"
              type="button"
              className="w-full py-3.5 rounded-2xl text-xs uppercase tracking-widest font-bold"
              onClick={() => setIsCheckoutModalOpen(true)}
              disabled={cart.length === 0}
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Valider la Commande</span>
            </Button>
          </div>
        </div>
      </div>
      )}

      {/* Open Session Modal */}
      <Modal
        isOpen={isSessionModalOpen}
        onClose={() => setIsSessionModalOpen(false)}
        title="Ouverture Session de Caisse"
        type="create"
        size="md"
        footer={
          <div className="flex justify-end gap-2 w-full">
            <Button variant="outline" size="sm" type="button" onClick={() => setIsSessionModalOpen(false)}>
              Annuler
            </Button>
            <Button variant="gold" size="sm" type="submit" form="pos-session-form">
              Ouvrir la Caisse
            </Button>
          </div>
        }
      >
        <form id="pos-session-form" onSubmit={handleOpenSession} className="p-6 space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Fond de Caisse Initial (TND)</label>
            <input
              type="number"
              step="0.001"
              value={openingBalance}
              onChange={(e) => setOpeningBalance(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#E6E1D6] font-mono text-xs"
            />
          </div>
        </form>
      </Modal>

      {/* Close Session Modal (Cash + Stock Confirmation) */}
      <Modal
        isOpen={isCloseSessionModalOpen}
        onClose={() => setIsCloseSessionModalOpen(false)}
        title="Fermer la Caisse & Confirmer le Stock"
        type="edit"
        size="lg"
        footer={
          <div className="flex justify-end gap-2 w-full">
            <Button variant="outline" size="sm" type="button" onClick={() => setIsCloseSessionModalOpen(false)}>
              Annuler
            </Button>
            <Button
              variant="gold"
              size="sm"
              type="submit"
              form="pos-close-session-form"
              disabled={closingSessionSubmitting}
            >
              <Lock className="w-3.5 h-3.5" />
              <span>{closingSessionSubmitting ? 'Clôture...' : 'Confirmer Clôture & Stock'}</span>
            </Button>
          </div>
        }
      >
        <form id="pos-close-session-form" onSubmit={handleCloseSession} className="p-6 space-y-4">
          <div className="p-4 rounded-2xl bg-[#FBF9F4] border border-[#E6E1D6] space-y-1.5 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-500 font-semibold">Caisse Active</span>
              <span className="font-bold text-[#1D232E]">{activeSession?.registerName || 'Caisse Principale'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500 font-semibold">Fond d'ouverture</span>
              <span className="font-mono font-bold text-[#1D232E]">
                {formatTndCurrency(Number(activeSession?.openingBalance || 0))}
              </span>
            </div>
            <div className="flex justify-between pt-1 border-t border-[#E6E1D6]">
              <span className="text-slate-600 font-bold">Solde théorique attendu</span>
              <span className="font-mono font-black text-[#9A7414]">
                {formatTndCurrency(Number(activeSession?.currentExpectedCash ?? activeSession?.openingBalance ?? 0))}
              </span>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Solde de Clôture Compté (TND)</label>
              <input
                type="number"
                step="0.001"
                required
                value={closingBalance}
                onChange={(e) => setClosingBalance(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#E6E1D6] bg-white font-mono text-xs text-[#1D232E]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Motif / Passation de poste (Optionnel)
              </label>
              <input
                type="text"
                value={closingNotes}
                onChange={(e) => setClosingNotes(e.target.value)}
                placeholder="Ex: Fin de service..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#E6E1D6] bg-white text-xs text-[#1D232E]"
              />
            </div>
          </div>

          {stockConfirmations.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-[#E6E1D6]">
              <div className="text-xs font-extrabold text-[#1D232E] flex items-center justify-between">
                <span>Confirmation des mouvements de stock ({stockConfirmations.length} article(s))</span>
                <span className="text-[10px] font-semibold text-slate-500">Dépôt par défaut : Showroom</span>
              </div>
              <div className="space-y-2">
                {stockConfirmations.map((sc, idx) => (
                  <div
                    key={`${sc.variantId || sc.sku}-${idx}`}
                    className="p-2.5 rounded-xl bg-[#FBF9F4] border border-[#E6E1D6] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-[#1D232E] truncate">
                        {sc.quantity} × {sc.productName}
                      </div>
                      {sc.sku && <div className="text-[10px] font-mono text-slate-500">{sc.sku}</div>}
                    </div>
                    <select
                      value={sc.warehouseId}
                      onChange={(e) => {
                        const whId = e.target.value;
                        setStockConfirmations((prev) =>
                          prev.map((row, i) => (i === idx ? { ...row, warehouseId: whId } : row)),
                        );
                      }}
                      className="px-2.5 py-1.5 rounded-lg border border-[#E6E1D6] bg-white text-xs font-semibold text-[#1D232E] shrink-0"
                    >
                      {warehouses.map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.name} ({w.code})
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            </div>
          )}
        </form>
      </Modal>

      {/* Variant Picker Modal for Multi-Variant POS Products */}
      <Modal
        isOpen={!!variantPickerProduct}
        onClose={() => setVariantPickerProduct(null)}
        title="Choisir une Variante Showroom"
        subtitle={variantPickerProduct?.name}
        size="md"
      >
        <div className="p-5 space-y-2.5">
          {(variantPickerProduct?.variants || []).map((v) => {
            const hex = v.attributesJson?.colorHex;
            const outOfStock = v.stockQty <= 0;
            return (
              <button
                key={v.id}
                type="button"
                disabled={outOfStock}
                onClick={() => {
                  if (variantPickerProduct) {
                    addVariantToCart(variantPickerProduct, v);
                    setVariantPickerProduct(null);
                  }
                }}
                className={`w-full p-3 rounded-2xl border flex items-center justify-between gap-3 text-left transition ${
                  outOfStock
                    ? 'bg-slate-50 border-slate-200 opacity-50 cursor-not-allowed'
                    : 'bg-[#FBF9F4] border-[#E6E1D6] hover:border-[#C59B27] hover:bg-[#FBF6E8] cursor-pointer'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-12 h-12 rounded-xl bg-white border border-[#E6E1D6] shrink-0 overflow-hidden flex items-center justify-center p-1">
                    <img
                      src={getSafeImageUrl(v.imageUrl || variantPickerProduct?.primaryImage)}
                      alt={v.name}
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      {hex && (
                        <span
                          className="w-3.5 h-3.5 rounded-full border border-black/20 shrink-0"
                          style={{ backgroundColor: hex }}
                        />
                      )}
                      <span className="text-xs font-extrabold text-[#1D232E] truncate">{v.name}</span>
                    </div>
                    <div className="text-[11px] font-mono text-slate-500 mt-0.5">SKU : {v.sku}</div>
                  </div>
                </div>
                <div className="text-right shrink-0 space-y-1">
                  <div className="text-xs font-black font-mono text-[#9A7414]">
                    {formatTndCurrency(Number(v.sellingPrice || 0))}
                  </div>
                  <div
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full border inline-block ${
                      outOfStock
                        ? 'bg-rose-50 text-rose-700 border-rose-200'
                        : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    }`}
                  >
                    {outOfStock ? 'Rupture' : `${v.stockQty} en stock`}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </Modal>

      {/* Validation Commande & Informations Client Modal */}
      <Modal
        isOpen={isCheckoutModalOpen}
        onClose={() => !submitting && setIsCheckoutModalOpen(false)}
        title="Validation Commande & Informations Client"
        type="create"
        size="lg"
        footer={
          <div className="flex flex-wrap items-center justify-end gap-2 w-full">
            <Button
              variant="outline"
              size="sm"
              type="button"
              onClick={() => setIsCheckoutModalOpen(false)}
              disabled={submitting}
            >
              Annuler
            </Button>
            <Button
              variant="outline"
              size="sm"
              type="button"
              onClick={() => setIsPrePrintOpen(true)}
              disabled={cart.length === 0 || submitting}
            >
              <Printer className="w-3.5 h-3.5 text-[#C59B27]" />
              <span>Aperçu Ticket</span>
            </Button>
            <Button
              variant="gold"
              size="sm"
              type="button"
              onClick={handleCheckout}
              disabled={submitting || cart.length === 0}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{submitting ? 'Validation...' : 'Valider & Imprimer Ticket'}</span>
            </Button>
          </div>
        }
      >
        <div className="p-6 space-y-5">
          {/* Compact Summary Bar */}
          <div className="p-3.5 rounded-2xl bg-[#FBF9F4] border border-[#E6E1D6] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs font-bold text-[#1D232E]">
              <ShoppingCart className="w-4 h-4 text-[#C59B27]" />
              <span>{cart.length} article(s) sélectionné(s)</span>
              {appliedCoupon && (
                <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-mono">
                  -{formatTndCurrency(couponDiscount)} ({appliedCoupon.code})
                </span>
              )}
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Total TTC :</span>
              <span className="text-lg font-heading font-black font-mono text-[#9A7414]">
                {formatTndCurrency(netTotal)}
              </span>
            </div>
          </div>

          {/* Client Section */}
          <div className="space-y-3">
            <label className="text-xs font-extrabold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
              <User className="w-3.5 h-3.5 text-[#C59B27]" />
              <span>Informations Client Showroom</span>
            </label>
            <FilterDropdown
              label="Client"
              value={selectedCustomerId || 'ALL'}
              allLabel="Passant / Saisie manuelle"
              className="w-full"
              buttonClassName="w-full justify-between !py-2.5 !rounded-xl"
              menuClassName="w-full min-w-[260px]"
              onChange={(val) => {
                const id = val === 'ALL' ? '' : val;
                setSelectedCustomerId(id);
                const found = customers.find((c) => c.id === id);
                if (found) {
                  setCustomerName(found.name);
                  setCustomerPhone(found.phone || '');
                  setCustomerEmail(found.email || '');
                } else {
                  setCustomerName('Client Showroom');
                  setCustomerPhone('');
                  setCustomerEmail('');
                }
              }}
              options={customers.map((c) => ({ value: c.id, label: c.label }))}
              icon={<User className="w-3.5 h-3.5 text-[#C59B27]" />}
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="relative">
                <User className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Nom client *"
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-[#E6E1D6] bg-white text-[#1D232E] text-xs focus:outline-none focus:border-[#C59B27]"
                />
              </div>
              <div className="relative">
                <Phone className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="Téléphone (Optionnel)"
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-[#E6E1D6] bg-white text-[#1D232E] text-xs focus:outline-none focus:border-[#C59B27]"
                />
              </div>
            </div>
          </div>

          {/* Fulfillment & Payment */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100">
            <div>
              <label className="text-[11px] font-bold text-slate-600 mb-1 block">Statut / Remise</label>
              <Select
                value={fulfillmentMode}
                onChange={(e) => setFulfillmentMode(e.target.value as any)}
                options={[
                  { value: 'IN_STORE_PICKUP', label: 'Retiré sur place (Livré)' },
                  { value: 'PENDING_PICKUP', label: 'En attente de retrait' },
                  { value: 'DELIVERY', label: 'Livraison à domicile' },
                ]}
              />
            </div>
            <div>
              <label className="text-[11px] font-bold text-slate-600 mb-1 block">Mode de Règlement</label>
              <Select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as 'CASH' | 'CARD' | 'CHECK')}
                options={[
                  { value: 'CASH', label: 'Espèces (Comptant)' },
                  { value: 'CARD', label: 'Carte Bancaire / TPE' },
                  { value: 'CHECK', label: 'Chèque' },
                ]}
              />
            </div>
          </div>

          {fulfillmentMode === 'DELIVERY' && (
            <div className="relative">
              <MapPin className="w-3.5 h-3.5 text-[#C59B27] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={deliveryAddress}
                onChange={(e) => setDeliveryAddress(e.target.value)}
                placeholder="Adresse complète de livraison en Tunisie..."
                className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-[#E6E1D6] bg-white text-[#1D232E] text-xs focus:outline-none focus:border-[#C59B27]"
              />
            </div>
          )}

          {paymentMethod === 'CASH' ? (
            <div className="grid grid-cols-2 gap-3 p-3.5 rounded-2xl bg-[#FBF9F4] border border-[#E6E1D6]">
              <div>
                <label className="text-[10px] font-bold uppercase text-slate-500 block mb-1">Montant Remis (TND)</label>
                <input
                  type="number"
                  step="0.001"
                  value={amountTendered}
                  onChange={(e) => setAmountTendered(e.target.value)}
                  placeholder={netTotal.toFixed(3)}
                  className="w-full px-3 py-2 rounded-lg border border-[#E6E1D6] bg-white font-mono text-xs"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold uppercase text-slate-500 block mb-1">Monnaie à Rendre</label>
                <div className="text-base font-black font-mono text-emerald-700 pt-1.5">
                  {formatTndCurrency(changeDue)}
                </div>
              </div>
            </div>
          ) : (
            <input
              type="text"
              value={paymentReference}
              onChange={(e) => setPaymentReference(e.target.value)}
              placeholder={paymentMethod === 'CHECK' ? 'Numéro chèque & banque...' : 'Référence transaction TPE...'}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#E6E1D6] bg-white text-[#1D232E] text-xs focus:outline-none focus:border-[#C59B27]"
            />
          )}

          {/* Code Promo / Remise Coupon */}
          <div className="pt-3 border-t border-slate-100 space-y-2">
            <label className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
              <Tag className="w-3.5 h-3.5 text-[#C59B27]" />
              <span>Code Promo / Remise Coupon</span>
            </label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={couponCodeInput}
                onChange={(e) => setCouponCodeInput(e.target.value.toUpperCase())}
                placeholder="Ex: ROYAL10"
                className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-[#E6E1D6] bg-white text-xs font-mono font-bold text-[#1D232E] focus:outline-none focus:border-[#C59B27]"
              />
              {appliedCoupon ? (
                <Button
                  variant="outline"
                  size="sm"
                  type="button"
                  onClick={() => {
                    setAppliedCoupon(null);
                    setCouponCodeInput('');
                  }}
                  title="Retirer le code promo"
                >
                  <X className="w-3.5 h-3.5 text-rose-500" />
                  <span>Retirer</span>
                </Button>
              ) : (
                <Button
                  variant="outline"
                  size="sm"
                  type="button"
                  onClick={handleApplyCoupon}
                  disabled={validatingCoupon || !couponCodeInput.trim() || cart.length === 0}
                >
                  <span>{validatingCoupon ? '...' : 'Appliquer'}</span>
                </Button>
              )}
            </div>
            {appliedCoupon && (
              <div className="flex items-center justify-between text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-xl">
                <span>Coupon actif : {appliedCoupon.code}</span>
                <span className="font-mono">-{formatTndCurrency(couponDiscount)}</span>
              </div>
            )}
          </div>
        </div>
      </Modal>

      {/* Pre-Validation Ticket Print Modal */}
      <Modal
        isOpen={isPrePrintOpen}
        onClose={() => setIsPrePrintOpen(false)}
        title="Aperçu Ticket Proforma — Avant Validation"
        type="details"
        size="lg"
        footer={
          <div className="flex justify-end gap-2 w-full">
            <Button variant="outline" size="sm" type="button" onClick={() => setIsPrePrintOpen(false)}>
              Fermer
            </Button>
            <Button
              variant="gold"
              size="sm"
              type="button"
              onClick={() =>
                triggerPosTicketPrint(
                  {
                    receiptNumber: 'APERCU-PROFORMA',
                    status: 'PROFORMA',
                    customer: { name: customerName.trim() || 'Client Showroom', phone: customerPhone.trim() },
                    items: cart.map((it) => ({
                      name: it.name,
                      sku: it.sku,
                      quantity: it.quantity,
                      unitPrice: it.unitPrice,
                      discount: it.discount,
                      lineTotal: it.unitPrice * it.quantity - it.discount,
                    })),
                    totals: { discount: couponDiscount, netPayable: netTotal },
                  },
                  true,
                )
              }
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Imprimer l'Aperçu</span>
            </Button>
          </div>
        }
      >
        <div className="p-5 space-y-3 text-xs">
          {printers.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200 no-print">
              <span className="font-bold text-[#1D232E]">Imprimante &amp; Format :</span>
              <select
                value={activePrinter?.id || ''}
                onChange={(e) => setSelectedPrinterId(e.target.value)}
                className="px-2.5 py-1 rounded-lg border border-[#E6E1D6] bg-white text-xs font-semibold"
              >
                {printers.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.paperSize})
                  </option>
                ))}
              </select>
            </div>
          )}
          <div
            id="royal-print-bon"
            className="mx-auto space-y-3 transition-all"
            style={{
              maxWidth:
                activePrinter?.paperSize === '58mm'
                  ? '240px'
                  : activePrinter?.paperSize === '80mm'
                  ? '340px'
                  : '100%',
            }}
          >
          <DocumentPrintHeader
            docCode="TK"
            docTitle="TICKET PROFORMA SHOWROOM"
            reference="APERCU-PROFORMA"
            date={new Date().toISOString()}
            status="AVANT VALIDATION"
            paperFormatOverride={activePrinter?.paperSize}
          />
          <div className="p-4 rounded-2xl bg-[#FBF9F4] border border-[#E6E1D6] space-y-1">
            <div className="font-black text-sm text-[#1D232E]">
              Client : {customerName.trim() || 'Client Showroom'}
            </div>
            {customerPhone.trim() && <div className="text-slate-500">Téléphone : {customerPhone.trim()}</div>}
            <div className="text-slate-500">
              Mode : {fulfillmentMode === 'DELIVERY' ? 'Livraison à domicile' : 'Retrait Comptoir'} • Paiement : {paymentMethod}
            </div>
          </div>
          <div className="divide-y divide-slate-100">
            {cart.map((it) => (
              <div key={it.variantId} className="py-2 flex justify-between gap-3">
                <div>
                  <div className="font-bold text-[#1D232E]">{it.quantity} × {it.name}</div>
                  {it.discount > 0 && (
                    <div className="text-[11px] text-emerald-700">Remise ligne : -{formatTndCurrency(it.discount)}</div>
                  )}
                </div>
                <span className="font-mono font-bold shrink-0">
                  {formatTndCurrency(it.unitPrice * it.quantity - it.discount)}
                </span>
              </div>
            ))}
          </div>
          {couponDiscount > 0 && appliedCoupon && (
            <div className="flex justify-between text-emerald-700 font-bold bg-emerald-50 px-3 py-2 rounded-xl border border-emerald-200">
              <span>Code Promo ({appliedCoupon.code})</span>
              <span className="font-mono">-{formatTndCurrency(couponDiscount)}</span>
            </div>
          )}
          <div className="pt-3 border-t border-slate-200 flex justify-between font-black text-sm text-[#9A7414]">
            <span>NET À PAYER (PROFORMA)</span>
            <span className="font-mono">{formatTndCurrency(netTotal)}</span>
          </div>
          <DocumentPrintFooter
            docCode="TK"
            reference="APERCU-PROFORMA"
            paperFormatOverride={activePrinter?.paperSize}
            hideQr={true}
          />
          </div>
        </div>
      </Modal>

      {/* Shift Orders Modal (Opened by clicking live Caisse balance) */}
      <Modal
        isOpen={isShiftOrdersOpen}
        onClose={() => setIsShiftOrdersOpen(false)}
        title={`Ventes de la Session — ${activeSession?.registerName || 'Caisse'}`}
        type="details"
        size="5xl"
        className="max-w-[92vw]"
      >
        <div className="p-5">
          <DataTable
            data={(activeSession?.shiftOrders || []).filter((r: any) =>
              shiftStatusFilter === 'ALL' ? true : r.status === shiftStatusFilter,
            )}
            keyExtractor={(row: any) => row.id}
            searchPlaceholder="Rechercher ticket, client, téléphone..."
            searchKeys={['reference', 'guestName', 'guestPhone']}
            customFilters={[
              {
                key: 'status',
                label: 'Statut',
                value: shiftStatusFilter,
                onChange: setShiftStatusFilter,
                allLabel: 'Tous statuts',
                options: [
                  { value: 'DELIVERED', label: 'DELIVERED (Payé / Retiré)' },
                  { value: 'CONFIRMED', label: 'CONFIRMED (Livraison)' },
                  { value: 'READY_FOR_SHIPMENT', label: 'READY_FOR_SHIPMENT (À retirer)' },
                ],
              },
            ]}
            columns={[
              {
                key: 'reference',
                header: 'Ticket',
                sortable: true,
                sortValue: (row: any) => row.reference,
                render: (row: any) => <span className="font-mono font-bold text-[#1D232E]">{row.reference}</span>,
              },
              {
                key: 'guestName',
                header: 'Client',
                render: (row: any) => (
                  <div>
                    <div className="text-xs font-semibold text-[#1D232E]">{row.guestName || 'Client Showroom'}</div>
                    {row.guestPhone && <div className="text-[10px] font-mono text-slate-400">{row.guestPhone}</div>}
                  </div>
                ),
              },
              {
                key: 'items',
                header: 'Articles',
                render: (row: any) => (
                  <span className="text-xs font-semibold text-slate-600">
                    {(row.items || []).reduce((s: number, it: any) => s + Number(it.quantity || 1), 0)} pc(s)
                  </span>
                ),
              },
              {
                key: 'status',
                header: 'Statut',
                render: (row: any) => <Badge variant="success" size="sm">{row.status}</Badge>,
              },
              {
                key: 'totalAmount',
                header: 'Total TTC',
                sortable: true,
                sortValue: (row: any) => Number(row.totalAmount || 0),
                render: (row: any) => (
                  <span className="font-mono font-bold text-[#9A7414]">{formatTndCurrency(Number(row.totalAmount || 0))}</span>
                ),
              },
              {
                key: 'createdAt',
                header: 'Heure',
                sortable: true,
                sortValue: (row: any) => row.createdAt,
                render: (row: any) => (
                  <span className="text-xs text-slate-500">{new Date(row.createdAt).toLocaleTimeString('fr-FR')}</span>
                ),
              },
              {
                key: 'actions',
                header: 'Actions',
                className: 'text-right',
                render: (row: any) => (
                  <div className="flex items-center justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => setReceipt(buildOrderToReceiptPayload(row))}
                      title="Aperçu Ticket (conserve la liste ouverte)"
                      className="h-8 w-8 rounded-lg border border-[#E6E1D6] bg-white hover:bg-[#FBF6E8] text-[#1D232E] inline-flex items-center justify-center transition cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => triggerPosTicketPrint(buildOrderToReceiptPayload(row), false)}
                      title="Imprimer le Ticket"
                      className="h-8 w-8 rounded-lg border border-[#E6D6A6] bg-[#FBF6E8] hover:bg-[#C59B27] text-[#9A7414] hover:text-white inline-flex items-center justify-center transition cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" />
                    </button>
                    <Link
                      href={`/dashboard/orders/${row.id}`}
                      title="Ouvrir la fiche commande"
                      className="h-8 w-8 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 inline-flex items-center justify-center transition"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                ),
              },
            ]}
          />
        </div>
      </Modal>

      {/* Global POS Sales Modal (ROOT / SUPER_ADMIN) */}
      <Modal
        isOpen={isPosSalesOpen}
        onClose={() => setIsPosSalesOpen(false)}
        title="Historique des Ventes POS (Showroom)"
        type="details"
        size="5xl"
        className="max-w-[92vw]"
      >
        <div className="p-5">
          <DataTable
            data={posSalesList.filter((r: any) =>
              salesStatusFilter === 'ALL' ? true : r.status === salesStatusFilter,
            )}
            keyExtractor={(row: any) => row.id}
            isLoading={loadingPosSales}
            searchPlaceholder="Rechercher ticket POS, client, téléphone..."
            searchKeys={['reference', 'guestName', 'guestPhone']}
            customFilters={[
              {
                key: 'status',
                label: 'Statut',
                value: salesStatusFilter,
                onChange: setSalesStatusFilter,
                allLabel: 'Tous statuts',
                options: [
                  { value: 'DELIVERED', label: 'DELIVERED (Payé / Retiré)' },
                  { value: 'CONFIRMED', label: 'CONFIRMED (Livraison)' },
                  { value: 'READY_FOR_SHIPMENT', label: 'READY_FOR_SHIPMENT (À retirer)' },
                ],
              },
            ]}
            columns={[
              {
                key: 'reference',
                header: 'Référence',
                sortable: true,
                sortValue: (row: any) => row.reference,
                render: (row: any) => <span className="font-mono font-bold text-[#1D232E]">{row.reference}</span>,
              },
              {
                key: 'guestName',
                header: 'Client',
                render: (row: any) => (
                  <div>
                    <div className="text-xs font-semibold text-[#1D232E]">{row.guestName || 'Client Showroom'}</div>
                    {row.guestPhone && <div className="text-[10px] font-mono text-slate-400">{row.guestPhone}</div>}
                  </div>
                ),
              },
              {
                key: 'status',
                header: 'Statut',
                render: (row: any) => <Badge variant="success" size="sm">{row.status}</Badge>,
              },
              {
                key: 'totalAmount',
                header: 'Total TTC',
                sortable: true,
                sortValue: (row: any) => Number(row.totalAmount || 0),
                render: (row: any) => (
                  <span className="font-mono font-bold text-[#9A7414]">{formatTndCurrency(Number(row.totalAmount || 0))}</span>
                ),
              },
              {
                key: 'createdAt',
                header: 'Date',
                sortable: true,
                sortValue: (row: any) => row.createdAt,
                render: (row: any) => (
                  <span className="text-xs text-slate-500">{new Date(row.createdAt).toLocaleString('fr-FR')}</span>
                ),
              },
              {
                key: 'actions',
                header: 'Actions',
                className: 'text-right',
                render: (row: any) => (
                  <div className="flex items-center justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => setReceipt(buildOrderToReceiptPayload(row))}
                      title="Aperçu Ticket (conserve la liste ouverte)"
                      className="h-8 w-8 rounded-lg border border-[#E6E1D6] bg-white hover:bg-[#FBF6E8] text-[#1D232E] inline-flex items-center justify-center transition cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => triggerPosTicketPrint(buildOrderToReceiptPayload(row), false)}
                      title="Imprimer le Ticket"
                      className="h-8 w-8 rounded-lg border border-[#E6D6A6] bg-[#FBF6E8] hover:bg-[#C59B27] text-[#9A7414] hover:text-white inline-flex items-center justify-center transition cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" />
                    </button>
                    <Link
                      href={`/dashboard/orders/${row.id}`}
                      title="Ouvrir la fiche commande"
                      className="h-8 w-8 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 inline-flex items-center justify-center transition"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                ),
              },
            ]}
          />
        </div>
      </Modal>

      {/* Receipt Print Modal (Stacked ABOVE Shift Orders / POS Sales Modals) */}
      <Modal
        isOpen={!!receipt}
        onClose={() => setReceipt(null)}
        title={`Ticket Showroom — ${receipt?.receiptNumber || ''}`}
        type="details"
        size="md"
        footer={
          receipt && (
            <div className="flex justify-end gap-2 w-full">
              <Button variant="outline" size="sm" onClick={() => setReceipt(null)}>
                Fermer
              </Button>
              <Button variant="gold" size="sm" onClick={() => triggerPosTicketPrint(receipt, false)}>
                <Printer className="w-3.5 h-3.5" />
                <span>Imprimer Ticket</span>
              </Button>
            </div>
          )
        }
      >
        {receipt && (
          <div className="p-6 space-y-4 text-xs">
            {printers.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200 no-print">
                <span className="font-bold text-[#1D232E]">Aperçu calibré avant impression :</span>
                <select
                  value={activePrinter?.id || ''}
                  onChange={(e) => setSelectedPrinterId(e.target.value)}
                  className="px-2.5 py-1 rounded-lg border border-[#E6E1D6] bg-white text-xs font-semibold"
                >
                  {printers.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.paperSize})
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div
              id="royal-print-bon"
              className="mx-auto space-y-3 transition-all"
              style={{
                maxWidth:
                  activePrinter?.paperSize === '58mm'
                    ? '240px'
                    : activePrinter?.paperSize === '80mm'
                    ? '340px'
                    : '100%',
              }}
            >
            <DocumentPrintHeader
              docCode="TK"
              docTitle="TICKET DE CAISSE SHOWROOM"
              reference={receipt.receiptNumber || 'TK-SHOWROOM'}
              date={receipt.dateTime || receipt.createdAt}
              status={receipt.status || 'PAYÉ'}
              paperFormatOverride={activePrinter?.paperSize}
            />
            <div className="p-3 rounded-xl bg-[var(--royal-bg,#FBF9F4)] border border-[var(--royal-border,#E6E1D6)] space-y-1 text-[11px]">
              <div className="font-black text-xs text-[var(--royal-ink,#1D232E)]">{receipt.pos?.name}</div>
              <div className="text-slate-500">Client : {receipt.customer?.name}</div>
              <div className="text-slate-500">Opérateur : {receipt.cashier?.name}</div>
            </div>
            <div className="divide-y divide-slate-100">
              {(receipt.items || []).map((it: any, i: number) => (
                <div key={i} className="py-2 flex justify-between gap-2 text-xs">
                  <span>{it.quantity} × {it.name}</span>
                  <span className="font-mono font-bold shrink-0">{formatTndCurrency(it.lineTotal)}</span>
                </div>
              ))}
            </div>
            <div className="pt-3 border-t border-slate-200 flex justify-between font-black text-sm text-[var(--royal-primary,#C59B27)]">
              <span className="text-[var(--royal-ink,#1D232E)]">TOTAL TTC</span>
              <span className="font-mono">{formatTndCurrency(receipt.totals?.netPayable || 0)}</span>
            </div>
            <DocumentPrintFooter
              docCode="TK"
              reference={receipt.receiptNumber || 'TK-SHOWROOM'}
              paperFormatOverride={activePrinter?.paperSize}
              ticketToken={receipt.ticketToken}
            />
            </div>
          </div>
        )}
      </Modal>

      <Toast
        isOpen={!!toastMsg}
        message={toastMsg?.text || ''}
        type={toastMsg?.type || 'success'}
        onClose={() => setToastMsg(null)}
      />
    </div>
  );
}
