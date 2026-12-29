'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Banknote,
  Building2,
  CheckCircle2,
  CreditCard,
  Loader2,
  MapPin,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Tag,
  Truck,
  User,
  Wallet,
  Zap,
} from 'lucide-react';
import { Modal } from '@/components/ui';
import { useAuthStore } from '@/stores/auth.store';
import { useI18nStore } from '@/stores/i18n.store';
import { getCartHeaders, getSafeImageUrl } from '@/lib/cart-session';
import { formatTndCurrency } from '@/lib/utils';
import { getFormFields, useFormsConfig } from '@/lib/forms-config';
import { identifyMetaPixelCustomer, trackMarketingEvent } from './MarketingPixelsTracker';
import type { StorefrontProduct, StorefrontVariant } from './ProductCard';

export const TUNISIAN_GOVERNORATES = [
  'Tunis',
  'Ariana',
  'Ben Arous',
  'Manouba',
  'Nabeul',
  'Zaghouan',
  'Bizerte',
  'Béja',
  'Jendouba',
  'Le Kef',
  'Siliana',
  'Sousse',
  'Monastir',
  'Mahdia',
  'Sfax',
  'Kairouan',
  'Kasserine',
  'Sidi Bouzid',
  'Gabès',
  'Médenine',
  'Tataouine',
  'Gafsa',
  'Tozeur',
  'Kébili',
];

interface PublicGatewaysState {
  codEnabled: boolean;
  bankTransferEnabled: boolean;
  bankRib?: string;
  flouci?: { enabled: boolean; isPubliclyVisible: boolean; label: string; description: string };
  clictopay?: { enabled: boolean; isPubliclyVisible: boolean; label: string; description: string };
}

interface DeliveryQuote {
  companyId: string;
  code: string;
  name: string;
  method: 'DISTANCE' | 'WEIGHT' | 'FIXED';
  distanceKm: number;
  totalWeightKg: number;
  matchedBracketLabel: string;
  estimatedDays?: string;
  originState: string;
  available: boolean;
  feeTnd: number | null;
}

export interface QuickOrderModalProps {
  isOpen: boolean;
  onClose: () => void;
  product: StorefrontProduct;
  initialVariantId?: string;
  initialQuantity?: number;
  initialGuestInfo?: {
    firstName?: string;
    lastName?: string;
    phone?: string;
  };
}

export function QuickOrderModal({
  isOpen,
  onClose,
  product,
  initialVariantId,
  initialQuantity = 1,
  initialGuestInfo,
}: QuickOrderModalProps) {
  const router = useRouter();
  const { user } = useAuthStore();
  const { t } = useI18nStore();
  const formsConfig = useFormsConfig();
  const quickOrderFields = getFormFields(formsConfig, 'quickOrder');
  const isFieldRequired = (key: string, fallback = false) => {
    const f = quickOrderFields.find((x) => x.key === key);
    return f ? Boolean(f.visible && f.required) : fallback;
  };

  const [variants, setVariants] = useState<StorefrontVariant[]>(product.variants || []);
  const [selectedVariantId, setSelectedVariantId] = useState<string>(
    initialVariantId || product.variants?.[0]?.id || '',
  );
  const [quantity, setQuantity] = useState<number>(Math.max(1, initialQuantity || 1));

  const [vatRate, setVatRate] = useState<number>(19);
  const [deliveryQuotes, setDeliveryQuotes] = useState<DeliveryQuote[]>([]);
  const [selectedDeliveryCompanyId, setSelectedDeliveryCompanyId] = useState('');
  const [loadingDeliveryQuote, setLoadingDeliveryQuote] = useState(false);
  const [publicGateways, setPublicGateways] = useState<PublicGatewaysState>({
    codEnabled: true,
    bankTransferEnabled: false,
  });
  const [selectedGatewayCode, setSelectedGatewayCode] = useState<
    'CASH_ON_DELIVERY' | 'FLOUCI' | 'CLICTOPAY' | 'BANK_TRANSFER'
  >('CASH_ON_DELIVERY');

  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    phone: '+216 ',
    email: '',
    state: 'Mahdia',
    city: '',
    street: '',
    postalCode: '',
    notes: '',
  });
  const [prefilledFromProfile, setPrefilledFromProfile] = useState(false);

  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<{
    code: string;
    discountAmount: number;
    type?: string;
    freeShipping?: boolean;
  } | null>(null);
  const [couponError, setCouponError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  useEffect(() => {
    if (!isOpen || !initialGuestInfo) return;
    setFormData((previous) => ({
      ...previous,
      firstName: initialGuestInfo.firstName || previous.firstName,
      lastName: initialGuestInfo.lastName || previous.lastName,
      phone: initialGuestInfo.phone || previous.phone,
    }));
  }, [isOpen, initialGuestInfo?.firstName, initialGuestInfo?.lastName, initialGuestInfo?.phone]);

  // Sync variant & initial quantity when opened on a product
  useEffect(() => {
    if (!isOpen) return;
    setSubmitError('');
    setCouponError('');
    setAppliedCoupon(null);
    setQuantity(Math.max(1, initialQuantity || 1));
    const initVars = product.variants || [];
    setVariants(initVars);
    setSelectedVariantId(initialVariantId || initVars[0]?.id || '');

    // Ensure full variants exist if lightweight card object omitted variants
    if (initVars.length === 0 && product.slug) {
      fetch(`/api/v1/products/slug/${encodeURIComponent(product.slug)}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((res) => {
          const full = res?.data || res;
          if (full?.variants && Array.isArray(full.variants) && full.variants.length > 0) {
            setVariants(full.variants);
            setSelectedVariantId(initialVariantId || full.variants[0].id);
          }
        })
        .catch(() => null);
    }

    // Fetch storefront tax settings & active gateways
    Promise.all([
      fetch('/api/v1/storefront-cms/config').then((r) => (r.ok ? r.json() : null)).catch(() => null),
      fetch('/api/v1/storefront-cms/public-payment-gateways').then((r) => (r.ok ? r.json() : null)).catch(() => null),
    ]).then(([cfgJson, gwJson]) => {
      const cfg = cfgJson?.data || cfgJson;
      if (cfg?.vatStandard !== undefined) {
        setVatRate(Number(cfg.vatStandard));
      }
      const gw = gwJson?.data || gwJson;
      if (gw) setPublicGateways(gw);
    });
  }, [isOpen, product.id, product.slug, product.variants, initialVariantId, initialQuantity]);

  // Prefill from authenticated customer profile when available
  useEffect(() => {
    if (!isOpen || !user) return;
    setFormData((prev) => ({
      ...prev,
      email: prev.email || user.email || '',
      firstName: prev.firstName || user.firstName || '',
      lastName: prev.lastName || user.lastName || '',
      phone:
        (prev.phone === '+216 ' || !prev.phone.trim()) && user.phone
          ? user.phone
          : prev.phone,
    }));

    let cancelled = false;
    fetch('/api/v1/storefront-cms/my-profile', {
      headers: getCartHeaders(true),
      credentials: 'include',
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (cancelled || !json) return;
        const p = json?.data || json;
        if (!p) return;
        const ship = p.shippingAddress;
        const matchedGov = ship?.state
          ? TUNISIAN_GOVERNORATES.find(
              (g) => g.toLowerCase() === String(ship.state).trim().toLowerCase(),
            ) || ship.state
          : null;
        setFormData((prev) => ({
          ...prev,
          email: p.email || prev.email || user.email || '',
          firstName: prev.firstName || ship?.firstName || p.firstName || user.firstName || '',
          lastName: prev.lastName || ship?.lastName || p.lastName || user.lastName || '',
          phone:
            prev.phone === '+216 ' || !prev.phone.trim()
              ? ship?.phone || p.phone || user.phone || prev.phone
              : prev.phone,
          street: prev.street || ship?.street || '',
          city: prev.city || ship?.city || '',
          state: matchedGov || prev.state,
          postalCode: prev.postalCode || ship?.postalCode || '',
        }));
        setPrefilledFromProfile(true);
      })
      .catch(() => null);

    return () => {
      cancelled = true;
    };
  }, [isOpen, user]);

  const activeVariant = useMemo(
    () => variants.find((v) => v.id === selectedVariantId) || variants[0] || null,
    [variants, selectedVariantId],
  );

  const hasPromo =
    product.discountPrice !== null &&
    product.discountPrice !== undefined &&
    Number(product.discountPrice) > 0 &&
    Number(product.discountPrice) < Number(product.sellingPrice);

  const baseUnitPrice = hasPromo
    ? Number(product.discountPrice)
    : Number(product.sellingPrice || 0);

  const unitPrice = useMemo(() => {
    const adjRaw = Number(
      activeVariant?.priceAdjustment ?? activeVariant?.attributesJson?.priceAdjustment ?? 0,
    );
    const adj = Number.isFinite(adjRaw) ? adjRaw : 0;
    if (adj !== 0) {
      return Math.max(0, baseUnitPrice + adj);
    }
    if (activeVariant?.sellingPrice && Number(activeVariant.sellingPrice) > 0) {
      return Number(activeVariant.sellingPrice);
    }
    return baseUnitPrice;
  }, [activeVariant, baseUnitPrice]);

  const subtotal = Number((unitPrice * quantity).toFixed(3));
  const discount = appliedCoupon ? appliedCoupon.discountAmount : 0;
  const subtotalAfterDiscount = Math.max(0, subtotal - discount);
  const isFreeShippingCoupon = Boolean(appliedCoupon?.freeShipping || appliedCoupon?.type === 'FREE_SHIPPING');
  const selectedDeliveryQuote = deliveryQuotes.find(
    (quote) => quote.companyId === selectedDeliveryCompanyId,
  );
  const shippingCost =
    selectedDeliveryQuote?.available && selectedDeliveryQuote.feeTnd !== null
      ? Number(selectedDeliveryQuote.feeTnd)
      : 0;
  const taxAmount = Number(
    (subtotalAfterDiscount * (vatRate / (100 + vatRate))).toFixed(3),
  );
  const finalTotal = Number((subtotalAfterDiscount + shippingCost).toFixed(3));

  useEffect(() => {
    if (!isOpen || !activeVariant?.id) return;

    let cancelled = false;
    setLoadingDeliveryQuote(true);
    fetch('/api/v1/deliveries/calculate-quote', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        destinationCountry: 'TN',
        destinationState: formData.state,
        items: [{ variantId: activeVariant.id, quantity }],
        subtotalTnd: subtotalAfterDiscount,
        freeShippingCoupon: isFreeShippingCoupon,
      }),
    })
      .then((response) => {
        if (!response.ok) throw new Error(`Delivery quote request failed: ${response.status}`);
        return response.json();
      })
      .then((json) => {
        if (cancelled) return;
        const data = json?.data || json;
        const quotes = Array.isArray(data?.quotes) ? data.quotes : [];
        setDeliveryQuotes(quotes);
        setSelectedDeliveryCompanyId((previous) => {
          const available = quotes.filter(
            (quote: DeliveryQuote) => quote.available && quote.feeTnd !== null,
          );
          if (previous && available.some((quote: DeliveryQuote) => quote.companyId === previous)) {
            return previous;
          }
          return available[0]?.companyId || '';
        });
      })
      .catch((error) => {
        if (cancelled) return;
        console.error('Failed to calculate quick-order delivery quotes', error);
        setDeliveryQuotes([]);
        setSelectedDeliveryCompanyId('');
      })
      .finally(() => {
        if (!cancelled) setLoadingDeliveryQuote(false);
      });

    return () => {
      cancelled = true;
    };
  }, [
    isOpen,
    activeVariant?.id,
    quantity,
    formData.state,
    subtotalAfterDiscount,
    isFreeShippingCoupon,
  ]);

  const handleApplyCoupon = async () => {
    if (!couponInput.trim()) return;
    setCouponError('');
    try {
      const res = await fetch('/api/v1/coupons/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: couponInput.trim().toUpperCase(),
          orderAmount: subtotal,
          customerEmail: formData.email.trim() || undefined,
          items: [
            {
              productId: product.id,
              variantId: activeVariant?.id,
              quantity,
              unitPrice,
            },
          ],
        }),
      });
      const data = await res.json();
      if (res.ok && data.data?.valid) {
        setAppliedCoupon({
          code: data.data.coupon.code,
          discountAmount: data.data.discountAmount,
          type: data.data.coupon?.type,
          freeShipping: Boolean(data.data.freeShipping || data.data.coupon?.type === 'FREE_SHIPPING'),
        });
        setCouponInput(data.data.coupon.code);
      } else {
        setAppliedCoupon(null);
        setCouponError(data.message || 'Code promo invalide.');
      }
    } catch {
      setCouponError('Erreur de validation du code promo.');
    }
  };

  const handleSubmitQuickOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeVariant?.id) {
      setSubmitError('Aucune variante disponible pour cet article.');
      return;
    }
    for (const f of quickOrderFields) {
      if (!f.visible || !f.required) continue;
      const val = String((formData as any)[f.key] ?? '').trim();
      const emptyPhone = f.key === 'phone' && val === '+216';
      if (!val || emptyPhone) {
        setSubmitError(`Le champ "${f.label}" est obligatoire.`);
        return;
      }
    }
    if (loadingDeliveryQuote || !selectedDeliveryQuote?.available) {
      setSubmitError(t('checkout.err_carrier_unavailable'));
      return;
    }

    setSubmitting(true);
    setSubmitError('');

    try {
      const payload = {
        items: [{ variantId: activeVariant.id, quantity }],
        guestInfo: {
          ...(formData.email.trim() ? { email: formData.email.trim() } : {}),
          firstName: formData.firstName.trim() || 'Client',
          lastName: formData.lastName.trim() || '',
          phone: formData.phone.trim(),
        },
        shippingAddress: {
          firstName: formData.firstName.trim() || 'Client',
          lastName: formData.lastName.trim() || '',
          phone: formData.phone.trim(),
          street: formData.street.trim(),
          city: formData.city.trim(),
          state: formData.state,
          ...(formData.postalCode.trim() ? { postalCode: formData.postalCode.trim() } : {}),
          country: 'TN',
        },
        paymentMethod:
          selectedGatewayCode === 'FLOUCI' || selectedGatewayCode === 'CLICTOPAY'
            ? 'CARD_ONLINE'
            : selectedGatewayCode === 'BANK_TRANSFER'
            ? 'BANK_TRANSFER'
            : 'CASH_ON_DELIVERY',
        deliveryCompanyId: selectedDeliveryCompanyId,
        deliveryMethod: selectedDeliveryQuote.code,
        couponCode: appliedCoupon?.code || undefined,
        notes:
          [
            '[Commande Rapide]',
            formData.notes,
            selectedGatewayCode === 'FLOUCI'
              ? '[Passerelle Flouci TND]'
              : selectedGatewayCode === 'CLICTOPAY'
              ? '[Passerelle ClicToPay SMT]'
              : '',
          ]
            .filter(Boolean)
            .join(' ') || undefined,
        marketingConsent: window.__royalConsent?.categories?.marketing === true,
      };

      identifyMetaPixelCustomer({
        firstName: formData.firstName,
        lastName: formData.lastName,
        phone: formData.phone,
        email: formData.email,
        city: formData.city,
        state: formData.state,
      });
      trackMarketingEvent('InitiateCheckout', {
        value: subtotalAfterDiscount,
        currency: 'TND',
        content_name: product.name,
        content_ids: [product.id],
        contents: [{ id: product.id, quantity, item_price: unitPrice }],
        num_items: quantity,
      });

      const res = await fetch('/api/v1/orders', {
        method: 'POST',
        headers: getCartHeaders(true),
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (res.ok && data.data?.reference) {
        const proofToken = data.data?.confirmationToken || '';
        if (proofToken && typeof window !== 'undefined') {
          try {
            sessionStorage.setItem(`royal_order_token_${data.data.reference}`, proofToken);
          } catch {
            // ignore storage errors
          }
        }
        trackMarketingEvent('Purchase', {
          value: subtotalAfterDiscount,
          transaction_id: data.data.reference,
          content_ids: [product.id],
          contents: [{ id: product.id, quantity, item_price: unitPrice }],
          num_items: quantity,
        });

        if (selectedGatewayCode === 'FLOUCI') {
          try {
            const initRes = await fetch('/api/v1/storefront-cms/payments/flouci/init', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                orderReference: data.data.reference,
                orderToken: proofToken,
                amountTnd: finalTotal,
              }),
            });
            const initJson = await initRes.json();
            const paymentUrl = initJson?.data?.paymentUrl || initJson?.paymentUrl;
            if (initRes.ok && paymentUrl) {
              const paymentId = initJson?.data?.paymentId || initJson?.paymentId;
              if (paymentId) {
                try {
                  sessionStorage.setItem(
                    `royal_flouci_payment_${data.data.reference}`,
                    String(paymentId),
                  );
                } catch {
                  // The provider may also return the configured payment ID query parameter.
                }
              }
              onClose();
              window.location.href = paymentUrl;
              return;
            }
          } catch {
            // fallback cleanly to confirmation page
          }
        }

        onClose();
        const confirmQuery = proofToken ? `?token=${encodeURIComponent(proofToken)}` : '';
        router.push(`/order-confirmation/${data.data.reference}${confirmQuery}`);
      } else {
        setSubmitError(
          data.message || 'Impossible de valider cette commande rapide. Vérifiez vos champs.',
        );
      }
    } catch {
      setSubmitError('Erreur réseau lors de la soumission de la commande.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={t('actions.quick_order')}
      subtitle={`${product.name} • SKU ${activeVariant?.sku || product.sku}`}
      size="4xl"
      type="custom"
      footer={
        <div className="flex flex-wrap items-center justify-between gap-3 w-full">
          <div className="text-xs text-slate-600 flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-[var(--royal-primary)] shrink-0" />
            <span>{t('checkout.quick_direct_note')}</span>
          </div>
          <div className="flex items-center gap-2 ms-auto">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-full border border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50 text-xs font-semibold cursor-pointer"
            >
              {t('actions.cancel')}
            </button>
            <button
              type="submit"
              form="royal-quick-order-form"
              disabled={
                submitting ||
                loadingDeliveryQuote ||
                !activeVariant?.id ||
                !selectedDeliveryQuote?.available
              }
              className="px-5 py-2.5 rounded-full bg-[var(--royal-primary)] hover:bg-[var(--royal-primary-hover)] text-[var(--royal-primary-text)] text-xs font-bold uppercase tracking-wider shadow-md flex items-center gap-2 disabled:opacity-50 cursor-pointer"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{t('checkout.processing')}</span>
                </>
              ) : (
                <>
                  <Zap className="w-4 h-4" />
                  <span>
                    {t('checkout.confirm_order')} • {formatTndCurrency(finalTotal)}
                  </span>
                </>
              )}
            </button>
          </div>
        </div>
      }
    >
      <form
        id="royal-quick-order-form"
        onSubmit={handleSubmitQuickOrder}
        className="p-4 sm:p-6 overflow-x-hidden"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Variant + Qty + Shipping Form + Payment */}
          <div className="lg:col-span-7 space-y-5 min-w-0">
            {/* Article Snapshot, Variants & Quantity */}
            <div className="p-4 rounded-2xl bg-[#FBF9F5] border border-[#EFECE6] space-y-4">
              <div className="flex items-center gap-3.5">
                <div className="w-16 h-16 rounded-2xl bg-white border border-[#EFECE6] overflow-hidden shrink-0">
                  <img
                    src={getSafeImageUrl(activeVariant?.imageUrl || product.primaryImage)}
                    alt={product.name}
                    className="w-full h-full object-contain"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--royal-primary)] block">
                    {product.brand?.name || 'Royal'} • {activeVariant?.sku || product.sku}
                  </span>
                  <h4 className="font-heading font-bold text-sm text-neutral-950 line-clamp-2">
                    {product.name}
                  </h4>
                  <div className="flex items-baseline gap-2 mt-1">
                    <span className="font-black text-sm text-neutral-950 font-mono">
                      {formatTndCurrency(unitPrice)}
                    </span>
                    {hasPromo && (
                      <span className="text-xs text-neutral-400 line-through font-mono">
                        {formatTndCurrency(product.sellingPrice)}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {variants.length > 0 && (
                <div className="space-y-1.5 pt-2 border-t border-[#EFECE6]">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-700 block">
                    {t('storefront.variant_finish')}
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {variants.map((v) => {
                      const isSel = activeVariant?.id === v.id;
                      const colHex = v.attributesJson?.colorHex;
                      return (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() => setSelectedVariantId(v.id)}
                          className={`p-2.5 rounded-xl border text-start text-xs flex items-center justify-between gap-2 transition cursor-pointer ${
                            isSel
                              ? 'border-[var(--royal-primary)] bg-[var(--royal-primary)] text-[var(--royal-primary-text)] font-bold shadow-xs'
                              : 'border-[#EFECE6] bg-white text-neutral-800 hover:border-[var(--royal-primary)]/50'
                          }`}
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            {colHex && (
                              <span
                                className="w-3.5 h-3.5 rounded-full border border-black/20 shrink-0"
                                style={{ backgroundColor: colHex }}
                              />
                            )}
                            <span className="truncate">{v.name}</span>
                          </span>
                          <span className="font-mono text-[10px] opacity-80 shrink-0">
                            {typeof v.stockQuantity === 'number'
                              ? `${v.stockQuantity} disp.`
                              : v.priceAdjustment && Number(v.priceAdjustment) !== 0
                              ? `${Number(v.priceAdjustment) > 0 ? '+' : ''}${Number(v.priceAdjustment).toFixed(3)} DT`
                              : ''}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between pt-2 border-t border-[#EFECE6]">
                <span className="text-xs font-bold uppercase tracking-wider text-neutral-700">
                  {t('common.qty')}
                </span>
                <div className="flex items-center gap-3 bg-white rounded-full px-3 py-1.5 border border-[#EFECE6]">
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    className="p-1 rounded-full hover:bg-neutral-100 text-neutral-700 cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="w-7 text-center text-sm font-black text-neutral-950 font-mono">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => q + 1)}
                    className="p-1 rounded-full hover:bg-neutral-100 text-neutral-700 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {/* Client Contact & Delivery Address */}
            <div className="p-4 rounded-2xl bg-white border border-[#EFECE6] space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h5 className="text-xs font-bold uppercase tracking-wider text-[#0C1A14] flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-[var(--royal-primary)]" />
                  <span>{t('checkout.contact_and_address')}</span>
                </h5>
                {prefilledFromProfile && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">
                    <CheckCircle2 className="w-3 h-3" />
                    <span>{t('checkout.prefilled')}</span>
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-neutral-700 mb-1">
                    {t('checkout.first_name')}
                  </label>
                  <input
                    type="text"
                    required={isFieldRequired('firstName', false)}
                    value={formData.firstName}
                    onChange={(e) => setFormData({ ...formData, firstName: e.target.value })}
                    placeholder="Ex: Mehdi"
                    className="w-full min-w-0 px-3.5 py-2 rounded-xl border border-[#EFECE6] bg-[#FBF9F5] text-xs focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-neutral-700 mb-1">
                    {t('checkout.last_name')}
                  </label>
                  <input
                    type="text"
                    required={isFieldRequired('lastName', false)}
                    value={formData.lastName}
                    onChange={(e) => setFormData({ ...formData, lastName: e.target.value })}
                    placeholder="Ex: Trabelsi"
                    className="w-full min-w-0 px-3.5 py-2 rounded-xl border border-[#EFECE6] bg-[#FBF9F5] text-xs focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-neutral-700 mb-1">
                    {t('checkout.phone')}
                  </label>
                  <input
                    type="tel"
                    required={isFieldRequired('phone', false)}
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    placeholder="+216 XX XXX XXX"
                    className="w-full min-w-0 px-3.5 py-2 rounded-xl border border-[#EFECE6] bg-[#FBF9F5] text-xs focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-neutral-700 mb-1">
                    {t('checkout.email')}
                  </label>
                  <input
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    placeholder="client@exemple.tn"
                    className="w-full min-w-0 px-3.5 py-2 rounded-xl border border-[#EFECE6] bg-[#FBF9F5] text-xs focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-neutral-700 mb-1">
                    {t('checkout.governorate')}
                  </label>
                  <select
                    required={isFieldRequired('state', false)}
                    value={formData.state}
                    onChange={(e) => setFormData({ ...formData, state: e.target.value })}
                    className="w-full min-w-0 px-3 py-2 rounded-xl border border-[#EFECE6] bg-[#FBF9F5] text-xs focus:outline-none focus:border-[#D4AF37]"
                  >
                    {TUNISIAN_GOVERNORATES.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-neutral-700 mb-1">
                    {t('checkout.city')}
                  </label>
                  <input
                    type="text"
                    required={isFieldRequired('city', false)}
                    value={formData.city}
                    onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                    placeholder="Ex: Mahdia"
                    className="w-full min-w-0 px-3.5 py-2 rounded-xl border border-[#EFECE6] bg-[#FBF9F5] text-xs focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-neutral-700 mb-1">
                    {t('checkout.postal_code')}
                  </label>
                  <input
                    type="text"
                    value={formData.postalCode}
                    onChange={(e) => setFormData({ ...formData, postalCode: e.target.value })}
                    placeholder="5100"
                    className="w-full min-w-0 px-3.5 py-2 rounded-xl border border-[#EFECE6] bg-[#FBF9F5] text-xs focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-neutral-700 mb-1">
                  <MapPin className="w-3 h-3 inline me-1 text-[var(--royal-primary)]" />
                  {t('checkout.street')}
                </label>
                <input
                  type="text"
                  required={isFieldRequired('street', false)}
                  value={formData.street}
                  onChange={(e) => setFormData({ ...formData, street: e.target.value })}
                  placeholder="Ex: Avenue Habib Bourguiba, Résidence El Amen Apt 4"
                  className="w-full min-w-0 px-3.5 py-2 rounded-xl border border-[#EFECE6] bg-[#FBF9F5] text-xs focus:outline-none focus:border-[#D4AF37]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-neutral-700 mb-1">
                  {t('checkout.notes_delivery')}
                </label>
                <input
                  type="text"
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  placeholder={t('checkout.notes_ph')}
                  className="w-full min-w-0 px-3.5 py-2 rounded-xl border border-[#EFECE6] bg-[#FBF9F5] text-xs focus:outline-none focus:border-[#D4AF37]"
                />
              </div>
            </div>

            {/* Payment Gateways */}
            <div className="p-4 rounded-2xl bg-white border border-[#EFECE6] space-y-2.5">
              <h5 className="text-xs font-bold uppercase tracking-wider text-[#0C1A14]">
                {t('checkout.step4')}
              </h5>
              <div className="grid grid-cols-1 gap-2">
                <label
                  className={`p-3 rounded-xl border cursor-pointer flex items-center gap-3 transition ${
                    selectedGatewayCode === 'CASH_ON_DELIVERY'
                      ? 'border-[#D4AF37] bg-[#FBF9F5]'
                      : 'border-[#EFECE6] bg-white'
                  }`}
                >
                  <input
                    type="radio"
                    name="quickOrderPayment"
                    checked={selectedGatewayCode === 'CASH_ON_DELIVERY'}
                    onChange={() => setSelectedGatewayCode('CASH_ON_DELIVERY')}
                    className="accent-[var(--royal-primary)]"
                  />
                  <Banknote className="w-4 h-4 text-emerald-700 shrink-0" />
                  <span className="text-xs font-semibold text-[#0C1A14]">
                    {t('checkout.cod')}
                  </span>
                </label>

                {publicGateways.flouci?.isPubliclyVisible && (
                  <label
                    className={`p-3 rounded-xl border cursor-pointer flex items-center gap-3 transition ${
                      selectedGatewayCode === 'FLOUCI'
                        ? 'border-[#D4AF37] bg-[#FBF9F5]'
                        : 'border-[#EFECE6] bg-white'
                    }`}
                  >
                    <input
                      type="radio"
                      name="quickOrderPayment"
                      checked={selectedGatewayCode === 'FLOUCI'}
                      onChange={() => setSelectedGatewayCode('FLOUCI')}
                      className="accent-[var(--royal-primary)]"
                    />
                    <Wallet className="w-4 h-4 text-[#C59B27] shrink-0" />
                    <span className="text-xs font-semibold text-[#0C1A14]">
                      {publicGateways.flouci.label}
                    </span>
                  </label>
                )}

                {publicGateways.clictopay?.isPubliclyVisible && (
                  <label
                    className={`p-3 rounded-xl border cursor-pointer flex items-center gap-3 transition ${
                      selectedGatewayCode === 'CLICTOPAY'
                        ? 'border-[#D4AF37] bg-[#FBF9F5]'
                        : 'border-[#EFECE6] bg-white'
                    }`}
                  >
                    <input
                      type="radio"
                      name="quickOrderPayment"
                      checked={selectedGatewayCode === 'CLICTOPAY'}
                      onChange={() => setSelectedGatewayCode('CLICTOPAY')}
                      className="accent-[var(--royal-primary)]"
                    />
                    <CreditCard className="w-4 h-4 text-[#C59B27] shrink-0" />
                    <span className="text-xs font-semibold text-[#0C1A14]">
                      {publicGateways.clictopay.label}
                    </span>
                  </label>
                )}

                {publicGateways.bankTransferEnabled && (
                  <label
                    className={`p-3 rounded-xl border cursor-pointer flex items-center gap-3 transition ${
                      selectedGatewayCode === 'BANK_TRANSFER'
                        ? 'border-[#D4AF37] bg-[#FBF9F5]'
                        : 'border-[#EFECE6] bg-white'
                    }`}
                  >
                    <input
                      type="radio"
                      name="quickOrderPayment"
                      checked={selectedGatewayCode === 'BANK_TRANSFER'}
                      onChange={() => setSelectedGatewayCode('BANK_TRANSFER')}
                      className="accent-[var(--royal-primary)]"
                    />
                    <Building2 className="w-4 h-4 text-slate-700 shrink-0" />
                    <span className="text-xs font-semibold text-[#0C1A14]">
                      {t('checkout.bank_transfer')}
                    </span>
                  </label>
                )}
              </div>
            </div>
          </div>

          {/* Right Column: Coupon, Delivery & Financial Summary */}
          <div className="lg:col-span-5 space-y-4 min-w-0">
            <div className="p-5 rounded-2xl bg-[#FBF9F5] border border-[#EFECE6] space-y-4">
              <div className="flex items-center justify-between border-b border-[#EFECE6] pb-3">
                <span className="text-sm font-bold text-[#0C1A14] flex items-center gap-2">
                  <ShoppingBag className="w-4 h-4 text-[var(--royal-primary)]" />
                  {t('cart.summary_title')}
                </span>
                <span className="text-[11px] font-mono text-neutral-500">
                  {quantity} × {unitPrice.toFixed(3)} {t('common.currency')}
                </span>
              </div>

              {/* Coupon Input */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold text-neutral-700 flex items-center gap-1">
                  <Tag className="w-3 h-3 text-[var(--royal-primary)]" />
                  <span>{t('cart.coupon_label')}</span>
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                    placeholder={t('cart.coupon_placeholder')}
                    className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-[#EFECE6] bg-white text-xs font-mono uppercase focus:outline-none focus:border-[#D4AF37]"
                  />
                  <button
                    type="button"
                    onClick={handleApplyCoupon}
                    className="px-3.5 py-2 rounded-xl bg-[var(--royal-primary)] text-[var(--royal-primary-text)] text-xs font-bold hover:bg-[var(--royal-primary-hover)] transition shrink-0 cursor-pointer"
                  >
                    {t('auth.validate')}
                  </button>
                </div>
                {appliedCoupon && (
                  <p className="text-[11px] text-emerald-700 font-semibold flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>
                      {isFreeShippingCoupon && discount <= 0
                        ? `${appliedCoupon.code} (${t('checkout.free_shipping_badge')})`
                        : `${appliedCoupon.code} (-${appliedCoupon.discountAmount.toFixed(3)} ${t('common.currency')})`}
                    </span>
                  </p>
                )}
                {couponError && <p className="text-[11px] text-rose-600">{couponError}</p>}
              </div>

              <div className="space-y-2">
                <h4 className="text-xs font-bold text-[#0C1A14] flex items-center gap-2">
                  <Truck className="w-4 h-4 text-[var(--royal-primary)]" />
                  {t('checkout.carrier_delivery')}
                </h4>
                {deliveryQuotes.map((quote) => {
                  const selected = quote.companyId === selectedDeliveryCompanyId;
                  return (
                    <label
                      key={quote.companyId}
                      className={`p-3 rounded-xl border flex items-center justify-between gap-3 text-xs ${
                        !quote.available
                          ? 'border-rose-200 bg-rose-50/40 opacity-70'
                          : selected
                            ? 'border-[#D4AF37] bg-[#FBF9F5] ring-1 ring-[#D4AF37]/20 cursor-pointer'
                            : 'border-[#EFECE6] bg-white hover:border-[#D4AF37]/60 cursor-pointer'
                      }`}
                    >
                      <span className="flex items-start gap-2 min-w-0">
                        <input
                          type="radio"
                          name="quickOrderDeliveryCompany"
                          checked={selected}
                          disabled={!quote.available}
                          onChange={() =>
                            quote.available && setSelectedDeliveryCompanyId(quote.companyId)
                          }
                          className="accent-[var(--royal-primary)] mt-0.5"
                        />
                        <span className="min-w-0">
                          <span className="block font-bold text-[#0C1A14]">{quote.name}</span>
                          <span className="block text-[10px] text-neutral-500">
                            {quote.method === 'DISTANCE'
                              ? `${t('checkout.distance_prefix')} ${quote.distanceKm} km`
                              : quote.method === 'WEIGHT'
                                ? `${t('checkout.weight_prefix')} ${quote.totalWeightKg} kg`
                                : t('checkout.fixed_rate')}
                            {quote.estimatedDays ? ` · ${quote.estimatedDays}` : ''}
                          </span>
                        </span>
                      </span>
                      <span
                        className={`font-bold font-mono shrink-0 ${
                          quote.feeTnd === 0 ? 'text-emerald-700' : 'text-[#0C1A14]'
                        }`}
                      >
                        {!quote.available || quote.feeTnd === null
                          ? t('checkout.out_of_range')
                          : quote.feeTnd === 0
                            ? t('cart.free')
                            : `${Number(quote.feeTnd).toFixed(3)} ${t('common.currency')}`}
                      </span>
                    </label>
                  );
                })}
                {loadingDeliveryQuote && deliveryQuotes.length === 0 && (
                  <p className="text-[10px] text-neutral-500">{t('checkout.calculating_delivery')}</p>
                )}
                {!loadingDeliveryQuote && deliveryQuotes.length === 0 && (
                  <p className="text-[10px] text-amber-800">
                    {t('checkout.no_active_delivery_company')}
                  </p>
                )}
              </div>

              {/* Financial Breakdown */}
              <div className="space-y-2 pt-2 border-t border-[#EFECE6] text-xs text-neutral-700">
                <div className="flex justify-between">
                  <span>{t('cart.subtotal')}</span>
                  <span className="font-mono font-semibold">
                    {(subtotalAfterDiscount / (1 + vatRate / 100)).toFixed(3)} {t('common.currency')}
                  </span>
                </div>
                {appliedCoupon && (
                  <div className="flex justify-between text-emerald-700 font-semibold">
                    <span>{isFreeShippingCoupon && discount <= 0 ? t('checkout.shipping_advantage') : t('cart.discount')}</span>
                    <span className="font-mono">
                      {isFreeShippingCoupon && discount <= 0
                        ? t('checkout.free_shipping_badge')
                        : `-${discount.toFixed(3)} ${t('common.currency')}`}
                    </span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span>{t('cart.tax')}</span>
                  <span className="font-mono font-semibold">
                    {taxAmount.toFixed(3)} {t('common.currency')}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>{t('cart.shipping')}</span>
                  <span className="font-mono font-semibold">
                    {!selectedDeliveryQuote && loadingDeliveryQuote
                      ? t('checkout.calculating_delivery')
                      : !selectedDeliveryQuote
                        ? '—'
                        : shippingCost === 0
                      ? t('cart.free')
                      : `${shippingCost.toFixed(3)} ${t('common.currency')}`}
                  </span>
                </div>
                <div className="pt-2.5 border-t border-[#EFECE6] flex justify-between items-baseline text-sm font-black text-[#0C1A14]">
                  <span>{t('cart.total')}</span>
                  <span className="font-mono text-lg text-[var(--royal-gold-dark)]">
                    {finalTotal.toFixed(3)} {t('common.currency')}
                  </span>
                </div>
              </div>

              {submitError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-semibold">
                  {submitError}
                </div>
              )}
            </div>
          </div>
        </div>
      </form>
    </Modal>
  );
}
