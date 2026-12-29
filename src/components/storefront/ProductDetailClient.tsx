'use client';

import React, { useEffect, useState, useMemo } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { useCompareStore } from '@/stores/compare.store';
import { useWishlistStore } from '@/stores/wishlist.store';
import { useCartStore } from '@/stores/cart.store';
import { useAuthStore } from '@/stores/auth.store';
import { useReactionStore } from '@/stores/reaction.store';
import { getSafeImageUrl, getCartHeaders } from '@/lib/cart-session';
import { formatCurrency, formatPriceAdjustment } from '@/lib/utils';
import { fetchApi } from '@/lib/api';
import { ProductMediaViewer } from '@/components/storefront/ProductMediaViewer';
import { ProductCard, StorefrontProduct } from '@/components/storefront/ProductCard';
import { TUNISIAN_GOVERNORATES } from '@/components/storefront/QuickOrderModal';
import { ShareProductModal } from '@/components/storefront/ShareProductModal';
import { identifyMetaPixelCustomer, trackMarketingEvent } from '@/components/storefront/MarketingPixelsTracker';
import { useCmsConfig } from '@/providers/CmsConfigProvider';
import { useI18nStore } from '@/stores/i18n.store';
import { CmsElementWrapper, CmsCustomBlockRenderer, CmsViewCodeInjector } from '@/components/storefront/CmsElementRuntime';
import { buildCmsInlineStyle } from '@/lib/cms-builder';
import { getFormFields, useFormsConfig } from '@/lib/forms-config';
import { fetchPublicGrowthExperiences, recordRecentlyViewed, useUxConfig } from '@/lib/ux-config';
import { DeliveryEstimatorWidget } from '@/components/storefront/DeliveryEstimatorWidget';
import { BackInStockAlertBox } from '@/components/storefront/BackInStockAlertBox';
import {
  Star,
  Layers,
  Heart,
  ShoppingCart,
  ShoppingBag,
  Check,
  ChevronRight,
  Share2,
  CheckCircle2,
  ArrowRight,
  Plus,
  Minus,
  ThumbsUp,
  ThumbsDown,
  Zap,
} from 'lucide-react';

interface ProductVariantData {
  id: string;
  sku: string;
  name: string;
  priceAdjustment?: number | null;
  sellingPrice?: number | null;
  stockQuantity?: number | null;
  attributes?: Record<string, any>;
  attributesJson?: Record<string, any>;
  imageUrl?: string | null;
}

interface ProductDetailData {
  id: string;
  sku: string;
  name: string;
  nameAr?: string | null;
  slug: string;
  shortDescription?: string;
  shortDescAr?: string | null;
  description?: string;
  descriptionAr?: string | null;
  basePrice?: number;
  sellingPrice: number;
  discountPrice?: number | null;
  discountPercentage?: number | null;
  weightGrams?: number | null;
  dimensions?: any;
  dimensionsJson?: Record<string, any> | null;
  category?: { id?: string; name: string; nameAr?: string | null; slug: string };
  brand?: { id?: string; name: string; slug: string; logoUrl?: string };
  images: Array<{ id: string; url: string; alt?: string; isPrimary: boolean }>;
  variants: ProductVariantData[];
  stockStatus?: string;
  availableStock?: number;
  rating?: number;
  reviewCount?: number;
  likeCount?: number;
  dislikeCount?: number;
  favoriteCount?: number;
}

const CHAR_LABELS: Record<string, string> = {
  puissance: 'Puissance Électrique',
  capacite: 'Capacité / Volume',
  couleur: 'Couleur Principale',
  garantie: 'Garantie Constructeur',
  alimentation: 'Alimentation & Tension',
  materiau: 'Matériau & Revêtement',
  vitesses: 'Vitesses & Niveaux',
  temperature: 'Plage de Température',
  fonctions: 'Fonctions & Programmes',
  securite: 'Sécurité & Protection',
  affichage: 'Affichage & Commandes',
  accessoires: 'Accessoires Inclus',
  entretien: 'Entretien & Nettoyage',
  dimensions: 'Dimensions / Diamètre',
  poids: 'Poids',
  cordon: "Cordon d'Alimentation",
  moteur: 'Motorisation',
  batterie: 'Batterie & Autonomie',
  pression: 'Pression',
  niveau_sonore: 'Niveau Sonore',
  lames: 'Lames & Coupe',
  usage: 'Usage Recommandé',
  type_appareil: "Type d'Appareil",
  modele: 'Référence Modèle',
};

export function ProductDetailClient({
  initialProduct = null,
  initialRelated = [],
}: {
  initialProduct?: ProductDetailData | null;
  initialRelated?: StorefrontProduct[];
} = {}) {
  const params = useParams();
  const router = useRouter();
  const slug = (params?.slug as string) || initialProduct?.slug || '';
  const { config } = useCmsConfig();
  const { locale, t } = useI18nStore();
  const formsConfig = useFormsConfig();
  const ux = useUxConfig();
  const quickOrderFields = getFormFields(formsConfig, 'quickOrder').filter((f) => f.visible);
  const savedDetailCfg = config.views.productDetail;
  const activeDesign = savedDetailCfg.designVersions?.find(
    (version) => version.id === savedDetailCfg.activeDesignVersionId,
  );
  const detailCfg = { ...savedDetailCfg, ...(activeDesign?.config || {}) };
  const activePreset = (detailCfg.layoutPreset || 'classic') as 'classic' | 'sidebar-structured' | 'editorial-luxe';

  const [product, setProduct] = useState<ProductDetailData | null>(initialProduct);
  const [loading, setLoading] = useState<boolean>(!initialProduct);
  const [selectedImage, setSelectedImage] = useState<string>(() => {
    if (!initialProduct) return '';
    const primaryImg = getSafeImageUrl(
      initialProduct.images?.find((img) => img.isPrimary)?.url || initialProduct.images?.[0]?.url,
    );
    const firstVar = initialProduct.variants?.[0];
    return firstVar?.imageUrl ? getSafeImageUrl(firstVar.imageUrl) : primaryImg;
  });
  const [selectedVariantId, setSelectedVariantId] = useState<string>(
    () => initialProduct?.variants?.[0]?.id || '',
  );
  const [quantity, setQuantity] = useState(1);
  const [activeTab, setActiveTab] = useState<'desc' | 'specs' | 'reviews'>(
    detailCfg.defaultTab === 'specs' || detailCfg.defaultTab === 'reviews'
      ? detailCfg.defaultTab
      : 'desc',
  );
  const [candidateRecommended, setCandidateRecommended] = useState<StorefrontProduct[]>(initialRelated);
  const [growthMarketing, setGrowthMarketing] = useState<any>(null);
  const [quickOrderDetails, setQuickOrderDetails] = useState<Record<string, string>>({ firstName: '', lastName: '', phone: '' });
  const [quickOrderFormError, setQuickOrderFormError] = useState('');
  const [submittingQuickOrder, setSubmittingQuickOrder] = useState(false);
  const [directDeliveryQuote, setDirectDeliveryQuote] = useState<{
    companyId: string;
    code: string;
    name: string;
    available: boolean;
    feeTnd: number | null;
    matchedBracketLabel?: string;
  } | null>(null);

  useEffect(() => {
    fetchPublicGrowthExperiences()
      .then((res: any) => {
        const m = res?.data?.marketing ?? res?.marketing;
        if (m) setGrowthMarketing(m);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (
      detailCfg.defaultTab === 'desc' ||
      detailCfg.defaultTab === 'specs' ||
      detailCfg.defaultTab === 'reviews'
    ) {
      setActiveTab(detailCfg.defaultTab);
    }
  }, [detailCfg.defaultTab]);

  useEffect(() => {
    const allowed: Array<'desc' | 'specs' | 'reviews'> = [];
    if (detailCfg.showDescription !== false) allowed.push('desc');
    if (detailCfg.showSpecs !== false) allowed.push('specs');
    if (detailCfg.showReviews !== false) allowed.push('reviews');
    if (allowed.length > 0 && !allowed.includes(activeTab)) {
      setActiveTab(allowed[0]);
    }
  }, [detailCfg.showDescription, detailCfg.showSpecs, detailCfg.showReviews, activeTab]);

  useEffect(() => {
    if (!product?.id) return;
    const hasExtraBlocks = Array.isArray(detailCfg.extraRecommendedBlocks) && detailCfg.extraRecommendedBlocks.length > 0;
    if (detailCfg.showRelatedProducts === false && !hasExtraBlocks) {
      return;
    }
    if (initialRelated.length > 0 && !hasExtraBlocks && candidateRecommended.length > 0) {
      return;
    }
    let cancelled = false;
    const catParam = !hasExtraBlocks && product.category?.slug
      ? `&category=${encodeURIComponent(product.category.slug)}`
      : '';
    fetchApi(`/products/storefront?limit=24&compact=true${catParam}`)
      .then((res: any) => {
        const list = res?.data?.data || res?.data || res?.products || [];
        if (!cancelled && Array.isArray(list)) {
          setCandidateRecommended(
            list.map((p: any) => ({ ...p, primaryImage: getSafeImageUrl(p.primaryImage) })),
          );
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [product?.id, product?.category?.slug, detailCfg.showRelatedProducts, detailCfg.extraRecommendedBlocks, initialRelated.length, candidateRecommended.length]);
  const [addedToCartToast, setAddedToCartToast] = useState(false);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);

  const [reviewsData, setReviewsData] = useState<{
    averageRating: number;
    totalReviews: number;
    myReview?: { id: string; rating: number; body: string } | null;
    reviews: Array<{
      id: string;
      rating: number;
      title?: string | null;
      body: string;
      authorName: string;
      isVerifiedPurchase?: boolean;
      createdAt: string;
    }>;
  }>({ averageRating: 0, totalReviews: 0, myReview: null, reviews: [] });
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewAuthor, setReviewAuthor] = useState('');
  const [reviewComment, setReviewComment] = useState('');
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [reviewNotice, setReviewNotice] = useState<string | null>(null);

  const { user } = useAuthStore();
  const { addToCompare, isInCompare, removeFromCompare } = useCompareStore();
  const { addItem: addToWishlist, removeItem: removeFromWishlist, isInWishlist } = useWishlistStore();
  const cart = useCartStore((state) => state.cart);
  const addToCart = useCartStore((state) => state.addItem);
  const {
    reactions,
    loaded: reactionsLoaded,
    fetchMyReactions,
    getCounts,
    toggleReaction,
    authPromptProductId,
  } = useReactionStore();

  useEffect(() => {
    if (!reactionsLoaded && typeof window !== 'undefined' && localStorage.getItem('royal_token')) {
      fetchMyReactions();
    }
  }, [reactionsLoaded, fetchMyReactions]);

  useEffect(() => {
    if (!user) return;
    setQuickOrderDetails((prev) => ({
      ...prev,
      firstName: prev.firstName || user.firstName || '',
      lastName: prev.lastName || user.lastName || '',
      phone: prev.phone || user.phone || '',
      email: prev.email || user.email || '',
    }));
    identifyMetaPixelCustomer({
      firstName: user.firstName,
      lastName: user.lastName,
      phone: user.phone,
      email: user.email,
    });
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
        setQuickOrderDetails((prev) => ({
          ...prev,
          firstName: prev.firstName || ship?.firstName || p.firstName || '',
          lastName: prev.lastName || ship?.lastName || p.lastName || '',
          phone: prev.phone || ship?.phone || p.phone || '',
          email: prev.email || p.email || '',
          state: prev.state || ship?.state || '',
          city: prev.city || ship?.city || '',
          street: prev.street || ship?.street || '',
        }));
      })
      .catch(() => null);
    return () => {
      cancelled = true;
    };
  }, [user]);

  useEffect(() => {
    const hydrateLoadedProduct = (data: ProductDetailData) => {
      recordRecentlyViewed({
        id: data.id,
        slug: data.slug,
        sku: data.sku,
        name: data.name,
        price: Number(data.discountPrice || data.sellingPrice || 0),
        image: data.images?.find((img) => img.isPrimary)?.url || data.images?.[0]?.url || '',
      });
      const viewPrice = Number(data.discountPrice || data.sellingPrice || 0);
      trackMarketingEvent('ViewContent', {
        value: viewPrice,
        content_name: data.name,
        content_ids: [data.id],
        contents: [{ id: data.id, quantity: 1, item_price: viewPrice }],
        num_items: 1,
      });
      const primaryImg = getSafeImageUrl(
        data.images?.find((img) => img.isPrimary)?.url || data.images?.[0]?.url,
      );
      const firstVar = data.variants?.[0];
      setSelectedImage(firstVar?.imageUrl ? getSafeImageUrl(firstVar.imageUrl) : primaryImg);
      if (firstVar) {
        setSelectedVariantId(firstVar.id);
      }
      fetch(`/api/v1/storefront-cms/reviews/${data.id}`, { headers: getCartHeaders() })
        .then((r) => (r.ok ? r.json() : null))
        .then((rv) => {
          const payload = rv?.data || rv;
          if (payload && Array.isArray(payload.reviews)) {
            setReviewsData(payload);
            if (payload.myReview) {
              setReviewRating(Number(payload.myReview.rating) || 5);
              setReviewComment(payload.myReview.body || '');
            }
          }
        })
        .catch(() => null);
    };

    if (initialProduct && initialProduct.slug === slug) {
      setProduct(initialProduct);
      setLoading(false);
      hydrateLoadedProduct(initialProduct);
      return;
    }

    async function fetchProduct() {
      if (!slug) return;
      setLoading(true);
      try {
        const res = await fetch(`/api/v1/products/slug/${slug}`);
        if (res.ok) {
          const resJson = await res.json();
          const data: ProductDetailData = resJson?.data || resJson;
          setProduct(data);
          hydrateLoadedProduct(data);
        }
      } catch (err) {
        console.error('Error fetching article detail', err);
      } finally {
        setLoading(false);
      }
    }

    fetchProduct();
  }, [slug, initialProduct]);

  const selectedVariant = useMemo(() => {
    if (!product || !product.variants) return null;
    return product.variants.find((v) => v.id === selectedVariantId) || product.variants[0] || null;
  }, [product, selectedVariantId]);

  useEffect(() => {
    if (!product) return;
    if (selectedVariant?.imageUrl) {
      setSelectedImage(getSafeImageUrl(selectedVariant.imageUrl));
    } else {
      const primaryImg = getSafeImageUrl(
        product.images?.find((img) => img.isPrimary)?.url || product.images?.[0]?.url,
      );
      setSelectedImage(primaryImg);
    }
  }, [product, selectedVariant]);

  const sameCategoryRecommendations = useMemo(() => {
    if (!product?.category?.slug) return [];
    return candidateRecommended.filter(
      (candidate) =>
        candidate.id !== product.id &&
        candidate.category?.slug === product.category?.slug,
    );
  }, [candidateRecommended, product]);

  const { activePrice, hasPromo, originalPrice } = useMemo(() => {
    if (!product) return { activePrice: 0, hasPromo: false, originalPrice: 0 };

    const baseSelling = Number(product.sellingPrice || 0);
    const discount = product.discountPrice ? Number(product.discountPrice) : null;
    const isPromo = discount !== null && discount > 0 && discount < baseSelling;
    const effectiveBase = isPromo ? discount : baseSelling;

    const variantAdjRaw = Number(
      selectedVariant?.priceAdjustment ??
        (selectedVariant as any)?.attributesJson?.priceAdjustment ??
        0,
    );
    const variantAdj = Number.isFinite(variantAdjRaw) ? variantAdjRaw : 0;
    const computedPrice =
      variantAdj !== 0
        ? Math.max(0, effectiveBase + variantAdj)
        : selectedVariant?.sellingPrice && Number(selectedVariant.sellingPrice) > 0
        ? Number(selectedVariant.sellingPrice)
        : effectiveBase;

    return {
      activePrice: computedPrice,
      hasPromo: isPromo,
      originalPrice: baseSelling,
    };
  }, [product, selectedVariant]);

  useEffect(() => {
    if (!selectedVariant?.id) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      const destState = String(quickOrderDetails.state || '').trim() || 'Tunis';
      const subtotalTnd = Number((activePrice * quantity).toFixed(3));
      fetch('/api/v1/deliveries/calculate-quote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          destinationCountry: 'TN',
          destinationState: destState,
          items: [{ variantId: selectedVariant.id, quantity }],
          subtotalTnd,
        }),
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((json) => {
          if (cancelled) return;
          const data = json?.data || json;
          const quotes = Array.isArray(data?.quotes) ? data.quotes : [];
          const availableQuote = quotes.find((q: any) => q.available && q.feeTnd !== null) || null;
          setDirectDeliveryQuote(availableQuote);
        })
        .catch(() => null);
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [selectedVariant?.id, quantity, activePrice, quickOrderDetails.state]);

  if (loading) {
    return (
      <div className="py-24 w-full max-w-[1720px] mx-auto px-4 sm:px-8 lg:px-12 xl:px-16 2xl:px-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 animate-pulse">
          <div className="lg:col-span-7 h-[540px] rounded-3xl bg-neutral-100" />
          <div className="lg:col-span-5 space-y-6">
            <div className="h-6 w-32 bg-neutral-100 rounded-full" />
            <div className="h-10 w-3/4 bg-neutral-100 rounded-xl" />
            <div className="h-8 w-40 bg-neutral-100 rounded-xl" />
            <div className="h-28 w-full bg-neutral-100 rounded-2xl" />
          </div>
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="py-24 max-w-2xl mx-auto text-center px-4">
        <h1 className="font-heading text-3xl font-black text-neutral-900">
          Article introuvable
        </h1>
        <p className="mt-3 text-sm text-neutral-500">
          Cette référence n’est plus disponible ou a été déplacée dans notre catalogue.
        </p>
        <Link
          href="/articles"
          className="mt-6 inline-flex items-center gap-2 px-8 py-3.5 rounded-full bg-[var(--royal-primary)] text-[var(--royal-primary-text)] text-xs uppercase tracking-wider font-bold hover:bg-[var(--royal-primary-hover)] transition"
        >
          <span>Retour au catalogue</span>
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    );
  }

  const inWishlist = isInWishlist(product.id);
  const inCompare = isInCompare(product.id);

  const myReaction = reactions[product.id] || null;
  const reactionCounts = getCounts(product.id, product.likeCount || 0, product.dislikeCount || 0);

  const handleAddToCart = async () => {
    await addToCart({
      productId: product.id,
      ...(selectedVariant?.id ? { variantId: selectedVariant.id } : {}),
      quantity,
      name: selectedVariant ? `${product.name} — ${selectedVariant.name}` : product.name,
      price: activePrice,
      sku: selectedVariant?.sku || product.sku,
      productName: product.name,
      image: selectedImage,
    });
    trackMarketingEvent('AddToCart', {
      value: activePrice * quantity,
      content_name: product.name,
      content_ids: [product.id],
      contents: [{ id: product.id, quantity, item_price: activePrice }],
      num_items: quantity,
    });
    setAddedToCartToast(true);
    setTimeout(() => setAddedToCartToast(false), 3800);
  };

  const submitDirectQuickOrder = async () => {
    if (submittingQuickOrder) return;
    if (!selectedVariant?.id) {
      setQuickOrderFormError('Veuillez sélectionner une variante.');
      return;
    }
    for (const f of quickOrderFields) {
      const val = String(quickOrderDetails[f.key] || '').trim();
      const emptyPhone = f.key === 'phone' && val === '+216';
      if (f.required && (!val || emptyPhone)) {
        setQuickOrderFormError(`Le champ "${f.label}" est obligatoire.`);
        return;
      }
      if (f.type === 'email' && val && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val)) {
        setQuickOrderFormError(`Veuillez saisir une adresse e-mail valide pour "${f.label}".`);
        return;
      }
    }

    setSubmittingQuickOrder(true);
    setQuickOrderFormError('');

    try {
      let chosenQuote = directDeliveryQuote;
      const destState = String(quickOrderDetails.state || '').trim() || 'Tunis';
      const subtotalTnd = Number((activePrice * quantity).toFixed(3));
      if (!chosenQuote?.available || !chosenQuote.companyId) {
        const qRes = await fetch('/api/v1/deliveries/calculate-quote', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            destinationCountry: 'TN',
            destinationState: destState,
            items: [{ variantId: selectedVariant.id, quantity }],
            subtotalTnd,
          }),
        });
        const qJson = await qRes.json().catch(() => null);
        const qData = qJson?.data || qJson;
        const quotes = Array.isArray(qData?.quotes) ? qData.quotes : [];
        chosenQuote = quotes.find((q: any) => q.available && q.feeTnd !== null) || null;
      }

      if (!chosenQuote?.available || !chosenQuote.companyId) {
        setQuickOrderFormError(
          t('checkout.err_carrier_unavailable') ||
            'Aucune société de livraison active disponible pour le moment.',
        );
        return;
      }

      const standardKeys = new Set([
        'firstName',
        'lastName',
        'phone',
        'email',
        'state',
        'city',
        'street',
        'postalCode',
        'notes',
      ]);
      const extraFields: Record<string, string> = {};
      for (const f of quickOrderFields) {
        if (!standardKeys.has(f.key)) {
          const v = String(quickOrderDetails[f.key] || '').trim();
          if (v) extraFields[f.key] = v;
        }
      }

      const firstName = String(quickOrderDetails.firstName || '').trim() || 'Client';
      const lastName = String(quickOrderDetails.lastName || '').trim();
      const phone = String(quickOrderDetails.phone || '').trim();
      const email = String(quickOrderDetails.email || '').trim();
      const street = String(quickOrderDetails.street || '').trim();
      const city = String(quickOrderDetails.city || '').trim();
      const notes = String(quickOrderDetails.notes || '').trim();

      const payload = {
        items: [{ variantId: selectedVariant.id, quantity }],
        guestInfo: {
          ...(email ? { email } : {}),
          firstName,
          lastName,
          phone,
          ...(Object.keys(extraFields).length > 0 ? { extraFields } : {}),
        },
        shippingAddress: {
          firstName,
          lastName,
          phone,
          street,
          city,
          state: destState,
          country: 'TN',
        },
        paymentMethod: 'CASH_ON_DELIVERY',
        deliveryCompanyId: chosenQuote.companyId,
        deliveryMethod: chosenQuote.code,
        notes: ['[Commande Directe Article]', notes].filter(Boolean).join(' ') || undefined,
        marketingConsent:
          typeof window !== 'undefined' && (window as any).__royalConsent?.categories?.marketing === true,
      };

      identifyMetaPixelCustomer({
        firstName,
        lastName,
        phone,
        email,
        city,
        state: destState,
      });
      trackMarketingEvent('InitiateCheckout', {
        value: subtotalTnd,
        currency: 'TND',
        content_name: product.name,
        content_ids: [product.id],
        contents: [{ id: product.id, quantity, item_price: activePrice }],
        num_items: quantity,
      });

      const res = await fetch('/api/v1/orders', {
        method: 'POST',
        headers: getCartHeaders(true),
        credentials: 'include',
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));

      if (res.ok && data?.data?.reference) {
        const proofToken = data.data?.confirmationToken || '';
        if (proofToken && typeof window !== 'undefined') {
          try {
            sessionStorage.setItem(`royal_order_token_${data.data.reference}`, proofToken);
          } catch {
            // ignore storage errors
          }
        }
        trackMarketingEvent('Purchase', {
          value: subtotalTnd,
          transaction_id: data.data.reference,
          content_ids: [product.id],
          contents: [{ id: product.id, quantity, item_price: activePrice }],
          num_items: quantity,
        });
        const confirmQuery = proofToken ? `?token=${encodeURIComponent(proofToken)}` : '';
        router.push(`/order-confirmation/${data.data.reference}${confirmQuery}`);
      } else {
        const msg = Array.isArray(data?.message)
          ? data.message.join(', ')
          : data?.message || 'Impossible de valider votre commande pour le moment.';
        setQuickOrderFormError(msg);
      }
    } catch {
      setQuickOrderFormError('Erreur réseau lors de la validation de votre commande.');
    } finally {
      setSubmittingQuickOrder(false);
    }
  };

  const handleStartQuickOrder = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    await submitDirectQuickOrder();
  };

  const handleMobileStickyBuyClick = () => {
    const missingRequired = quickOrderFields.some((f) => {
      if (!f.required) return false;
      const val = String(quickOrderDetails[f.key] || '').trim();
      return !val || (f.key === 'phone' && val === '+216');
    });
    if (!missingRequired && selectedVariant?.id) {
      void submitDirectQuickOrder();
      return;
    }
    const formEl = document.getElementById('article-quick-order-form');
    if (formEl) {
      formEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      const firstInput = formEl.querySelector('input, select, textarea') as HTMLElement | null;
      if (firstInput) firstInput.focus({ preventScroll: true });
    }
  };

  const renderQuickOrderFieldControl = (
    field: (typeof quickOrderFields)[number],
    inputBgClass: string,
    compact = false,
  ) => {
    const labelText = locale === 'ar' && field.labelAr ? field.labelAr : field.label;
    const val = quickOrderDetails[field.key] || '';
    const onChangeVal = (nextVal: string) =>
      setQuickOrderDetails((previous) => ({ ...previous, [field.key]: nextVal }));

    if (field.type === 'textarea') {
      return (
        <textarea
          rows={2}
          required={field.required}
          placeholder={compact ? `${labelText}${field.required ? ' *' : ''}` : field.placeholder || ''}
          value={val}
          onChange={(e) => onChangeVal(e.target.value)}
          className={`w-full rounded-lg border border-[#E6E1D6] ${inputBgClass} px-2.5 py-2 text-xs text-[#1D232E] outline-none focus:border-[var(--royal-primary)]`}
        />
      );
    }

    if (field.type === 'select' || field.key === 'state') {
      const optionsList =
        Array.isArray(field.options) && field.options.length > 0
          ? field.options
          : TUNISIAN_GOVERNORATES;
      return (
        <select
          required={field.required}
          value={val}
          onChange={(e) => onChangeVal(e.target.value)}
          className={`h-9 w-full rounded-lg border border-[#E6E1D6] ${inputBgClass} px-2.5 text-xs text-[#1D232E] outline-none focus:border-[var(--royal-primary)]`}
        >
          <option value="">{field.placeholder || 'Sélectionnez votre gouvernorat'}</option>
          {optionsList.map((opt) => (
            <option key={opt} value={opt}>
              {opt}
            </option>
          ))}
        </select>
      );
    }

    return (
      <input
        type={
          field.type === 'number'
            ? 'number'
            : field.type === 'email'
            ? 'email'
            : field.type === 'tel'
            ? 'tel'
            : 'text'
        }
        required={field.required}
        placeholder={compact ? `${labelText}${field.required ? ' *' : ''}` : field.placeholder || ''}
        value={val}
        onChange={(e) => onChangeVal(e.target.value)}
        className={`h-9 w-full rounded-lg border border-[#E6E1D6] ${inputBgClass} px-2.5 text-xs text-[#1D232E] outline-none focus:border-[var(--royal-primary)]`}
      />
    );
  };

  const handleToggleWishlist = () => {
    if (!product) return;
    const nextAction = inWishlist ? 'REMOVE' : 'ADD';
    if (inWishlist) removeFromWishlist(product.id);
    else {
      addToWishlist({
        id: product.id,
        name: product.name,
        slug: product.slug,
        price: activePrice,
        image: selectedImage,
        category: product.category?.name,
        sku: product.sku,
        inStock: true,
      });
      trackMarketingEvent('AddToWishlist', {
        value: activePrice,
        content_name: product.name,
        content_ids: [product.id],
      });
    }
    if (typeof window !== 'undefined' && localStorage.getItem('royal_token')) {
      fetch('/api/v1/storefront-cms/wishlist/toggle', {
        method: 'POST',
        headers: getCartHeaders(true),
        credentials: 'include',
        keepalive: true,
        body: JSON.stringify({ productId: product.id, variantId: selectedVariant?.id, action: nextAction }),
      }).catch(() => null);
    }
  };

  const handleToggleCompare = () => {
    if (inCompare) removeFromCompare(product.id);
    else {
      addToCompare({
        id: product.id,
        sku: product.sku,
        name: product.name,
        slug: product.slug,
        sellingPrice: product.sellingPrice,
        discountPrice: product.discountPrice,
        primaryImage: selectedImage,
        category: product.category,
        brand: product.brand,
        specs: product.dimensionsJson || {},
      });
    }
  };

  const warrantyText =
    product.dimensionsJson?.garantie
      ? `Garantie constructeur : ${product.dimensionsJson.garantie}`
      : 'Garantie constructeur officielle selon fiche article';

  const displayedRating =
    reviewsData.totalReviews > 0
      ? Number(reviewsData.averageRating || 0)
      : Number(product.rating || 0);
  const roundedDisplayedRating = Math.round(displayedRating);

  const NON_AXIS_ATTR_KEYS = new Set([
    'colorhex',
    'priceadjustment',
    'stock',
    'stockquantity',
    'imageurl',
    'sku',
    'id',
  ]);
  const AXIS_LABELS_FR: Record<string, string> = {
    color: 'Couleurs',
    couleur: 'Couleurs',
    size: 'Taille / Format',
    capacite: 'Capacité / Format',
    power: 'Puissances',
    configuration: 'Configuration',
    modele: 'Modèle',
    materiau: 'Matériau',
  };

  const parsedVariants = product.variants.map((variant) => {
    const rawAttrs = (variant.attributesJson || variant.attributes || {}) as Record<string, any>;
    const normalizedAttrs: Record<string, string> = {};
    let color = '';
    let colorHex = String(rawAttrs.colorHex || '').trim();

    for (const [rawKey, rawVal] of Object.entries(rawAttrs)) {
      const kLower = rawKey.toLowerCase();
      if (NON_AXIS_ATTR_KEYS.has(kLower)) continue;
      const valStr = String(rawVal ?? '').trim();
      if (!valStr || valStr.toLowerCase() === 'standard') continue;
      if (kLower === 'color' || kLower === 'couleur') {
        color = valStr;
        normalizedAttrs.color = valStr;
      } else if (kLower === 'size' || kLower === 'capacite') {
        normalizedAttrs.size = valStr;
      } else if (kLower === 'power' || kLower === 'configuration') {
        normalizedAttrs.power = valStr;
      } else {
        normalizedAttrs[rawKey] = valStr;
      }
    }

    let title = variant.name;
    if (color) {
      title = title.replace(new RegExp(color.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'), '');
    }
    title = title.replace(/[•|,]+/g, ' ').replace(/\s+/g, ' ').trim() || variant.sku;

    return {
      variant,
      color,
      colorHex,
      attrs: normalizedAttrs,
      title,
      stock: Number(variant.stockQuantity ?? (variant as any).stock ?? 0),
    };
  });

  const uniqueColors = Array.from(
    parsedVariants
      .filter((item) => item.color)
      .reduce((map, item) => {
        if (!map.has(item.color)) map.set(item.color, { color: item.color, colorHex: item.colorHex });
        return map;
      }, new Map<string, { color: string; colorHex: string }>())
      .values(),
  );

  // Collect all non-color axes dynamically in order (size, power, plus any custom keys)
  const otherAxisKeys: string[] = [];
  for (const pv of parsedVariants) {
    for (const k of Object.keys(pv.attrs)) {
      if (k !== 'color' && !otherAxisKeys.includes(k)) {
        otherAxisKeys.push(k);
      }
    }
  }
  const hasNamedAxes = uniqueColors.length > 0 || otherAxisKeys.length > 0;
  const selectedParsed = parsedVariants.find((p) => p.variant.id === selectedVariant?.id) || parsedVariants[0];

  const selectVariantByAxis = (axisKey: string, value: string) => {
    const desired: Record<string, string> = { ...(selectedParsed?.attrs || {}), [axisKey]: value };
    const exact = parsedVariants.find((p) =>
      Object.entries(desired).every(([k, v]) => !v || p.attrs[k] === v),
    );
    const partial = exact || parsedVariants.find((p) => p.attrs[axisKey] === value);
    if (partial) {
      setSelectedVariantId(partial.variant.id);
    }
  };

  const selectedAdjustment = Number(
    selectedVariant?.priceAdjustment ?? selectedVariant?.attributesJson?.priceAdjustment ?? 0,
  );
  const selectedVariantStock = selectedParsed?.stock ?? 0;

  const variantSelector = (
    <div className="space-y-3">
      {uniqueColors.length > 0 && (
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 shrink-0 min-w-[82px]">
            {locale === 'ar' ? 'الألوان :' : 'Couleurs :'}
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {uniqueColors.map(({ color, colorHex }) => {
              const isSelected = selectedParsed?.color === color;
              return (
                <button
                  key={color}
                  type="button"
                  onClick={() => selectVariantByAxis('color', color)}
                  title={color}
                  aria-label={`Couleur ${color}`}
                  aria-pressed={isSelected}
                  style={{ backgroundColor: colorHex || '#D1D5DB' }}
                  className={`w-6 h-6 rounded-full border transition-all cursor-pointer ${
                    isSelected
                      ? 'ring-2 ring-offset-2 ring-[var(--royal-primary)] border-[#1D232E]/40 scale-105'
                      : 'border-black/15 hover:scale-105'
                  }`}
                />
              );
            })}
          </div>
        </div>
      )}

      {otherAxisKeys.map((axisKey) => {
        const axisValues = Array.from(
          new Set(parsedVariants.map((p) => p.attrs[axisKey]).filter(Boolean)),
        );
        if (axisValues.length === 0) return null;
        const axisLabel =
          AXIS_LABELS_FR[axisKey.toLowerCase()] ||
          axisKey.charAt(0).toUpperCase() + axisKey.slice(1);
        return (
          <div key={axisKey} className="flex flex-wrap items-center gap-2.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 shrink-0 min-w-[82px]">
              {axisLabel} :
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {axisValues.map((val) => {
                const isSelected = selectedParsed?.attrs[axisKey] === val;
                return (
                  <button
                    key={val}
                    type="button"
                    onClick={() => selectVariantByAxis(axisKey, val)}
                    aria-pressed={isSelected}
                    className={`px-3 py-1 rounded-lg border text-[11px] font-semibold transition cursor-pointer ${
                      isSelected
                        ? 'border-[var(--royal-primary)] bg-[#FBF6E8] text-[#1D232E] shadow-2xs'
                        : 'border-[#ECE8E0] bg-white text-slate-700 hover:border-[var(--royal-primary)]'
                    }`}
                  >
                    {val}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}

      {!hasNamedAxes && parsedVariants.length > 1 && (
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs font-extrabold uppercase tracking-wider text-[#1D232E] shrink-0">
            {locale === 'ar' ? 'النسخة :' : 'Variante :'}
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {parsedVariants.map(({ variant, title, stock }) => {
              const isSelected = selectedVariantId === variant.id;
              return (
                <button
                  key={variant.id}
                  type="button"
                  onClick={() => setSelectedVariantId(variant.id)}
                  aria-pressed={isSelected}
                  className={`px-3.5 py-1.5 rounded-full border text-xs font-bold transition cursor-pointer ${
                    isSelected
                      ? 'border-[var(--royal-primary)] bg-[var(--royal-primary)] text-[var(--royal-primary-text)] shadow-sm'
                      : 'border-[#E6E1D6] bg-white text-[#1D232E] hover:border-[var(--royal-primary)]'
                  } ${stock === 0 ? 'opacity-60' : ''}`}
                >
                  {title}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {selectedVariant && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#E6E1D6] bg-[#FBF9F4] px-3.5 py-2.5 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            {selectedParsed?.color && (
              <span
                className="w-3.5 h-3.5 rounded-full border border-black/20 shrink-0"
                style={{ backgroundColor: selectedParsed.colorHex || '#D1D5DB' }}
              />
            )}
            <span className="font-bold text-[#1D232E] truncate">{selectedVariant.name}</span>
            <span className="font-mono text-[11px] text-neutral-500">({selectedVariant.sku})</span>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <span className={`font-semibold ${selectedVariantStock > 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
              {selectedVariantStock === 0
                ? 'Rupture'
                : selectedVariantStock < 10
                ? `Plus que ${selectedVariantStock} pièce(s)`
                : 'En stock'}
            </span>
            {Number.isFinite(selectedAdjustment) && selectedAdjustment !== 0 && (
              <span className="font-mono font-bold text-[var(--royal-primary)]">
                {formatPriceAdjustment(selectedAdjustment, 'TND')}
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div
      id={detailCfg.viewStyle?.domId?.trim() || 'royal-view-productDetail'}
      style={buildCmsInlineStyle(detailCfg.viewStyle)}
      className="bg-[var(--royal-bg)] min-h-screen py-8 md:py-12 pb-28 lg:pb-12"
    >
      <CmsViewCodeInjector viewKey="productDetail" viewStyle={detailCfg.viewStyle} />
      <div className="w-full max-w-[1720px] mx-auto px-4 sm:px-8 lg:px-12 xl:px-16 2xl:px-24 flex flex-col">
        {/* Breadcrumb */}
        {detailCfg.showBreadcrumb !== false && (
          <CmsElementWrapper
            viewKey="productDetail"
            elemId="breadcrumb"
            styleCfg={detailCfg.elementStyles?.breadcrumb}
          >
            <nav
              className="flex items-center gap-2 text-xs text-neutral-400 mb-6 sm:mb-8 overflow-x-auto whitespace-nowrap"
            >
              <Link href="/" className="hover:text-neutral-900 transition">{t('nav.home')}</Link>
              <ChevronRight className="w-3.5 h-3.5 text-neutral-300 shrink-0 rtl:rotate-180" />
              <Link href="/articles" className="hover:text-neutral-900 transition">{t('nav.articles')}</Link>
              {product.category && (
                <>
                  <ChevronRight className="w-3.5 h-3.5 text-neutral-300 shrink-0 rtl:rotate-180" />
                  <Link
                    href={`/articles?category=${product.category.slug}`}
                    className="hover:text-neutral-900 transition"
                  >
                    {locale === 'ar' && product.category.nameAr ? product.category.nameAr : product.category.name}
                  </Link>
                </>
              )}
              <ChevronRight className="w-3.5 h-3.5 text-neutral-300 shrink-0 rtl:rotate-180" />
              <span className="font-semibold text-neutral-900 truncate max-w-xs">
                {locale === 'ar' && product.nameAr ? product.nameAr : product.name}
              </span>
            </nav>
          </CmsElementWrapper>
        )}

        {activePreset === 'sidebar-structured' ? (
          <>
            {/* MODEL 2: 3-Column Studio Technique Pro */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
              <CmsElementWrapper
                viewKey="productDetail"
                elemId="gallery"
                styleCfg={detailCfg.elementStyles?.gallery}
                className="w-full lg:col-span-5"
              >
                <ProductMediaViewer
                  images={Array.from(
                    new Set([
                      ...(product.images || []).map((im) => im.url),
                      ...(product.variants || []).map((v) => v.imageUrl).filter(Boolean) as string[],
                    ]),
                  )}
                  preferredImageUrl={selectedVariant?.imageUrl || null}
                  alt={locale === 'ar' && product.nameAr ? product.nameAr : product.name}
                  heightClassName="h-[340px] sm:h-[420px] lg:h-[460px]"
                  desktopHeightPx={detailCfg.galleryHeightPx}
                  roundedClassName="rounded-2xl"
                  enableZoomOnHover={detailCfg.enableImageZoom !== false}
                  defaultAutoPlay={detailCfg.enableImageAutoplay !== false}
                  showThumbnails
                  showFloatingDots={false}
                  displayMode="thumbnails-left"
                  animationMode={detailCfg.imageAnimation || 'zoom-hover'}
                  objectFit={detailCfg.imageObjectFit || 'cover'}
                  badgeOverlay={
                    hasPromo ? (
                      <div className="absolute top-3 start-3 z-20 px-3 py-1 rounded-full bg-rose-600 text-white text-[10px] font-extrabold uppercase tracking-widest shadow-sm">
                        {t('product.promo_badge')}
                      </div>
                    ) : null
                  }
                />
              </CmsElementWrapper>

              <div className="lg:col-span-4 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="px-2.5 py-0.5 rounded-md bg-[#FBF6E8] border border-[#E6D6A6] text-[10px] font-extrabold uppercase tracking-widest text-[var(--royal-gold-dark)]">
                    {product.brand?.name || 'Royal Official'}
                  </span>
                  <span className="font-mono text-[11px] text-neutral-400">
                    SKU: {selectedVariant?.sku || product.sku}
                  </span>
                </div>

                <h1 className="font-heading text-xl sm:text-2xl font-black text-[var(--royal-ink)] leading-snug">
                  {locale === 'ar' && product.nameAr ? product.nameAr : product.name}
                </h1>

                {detailCfg.showRatings !== false && (
                  <div className="flex items-center gap-2">
                    <div className="flex items-center gap-0.5 text-[var(--royal-primary)]">
                      {[...Array(5)].map((_, i) => (
                        <Star key={i} className={`w-3.5 h-3.5 ${i < roundedDisplayedRating ? 'fill-current' : 'text-neutral-300'}`} />
                      ))}
                    </div>
                    <span className="text-xs font-bold text-neutral-800">{displayedRating > 0 ? displayedRating.toFixed(1) : '0.0'}</span>
                    {reviewsData.totalReviews > 0 && <span className="text-xs text-neutral-400">({reviewsData.totalReviews})</span>}
                  </div>
                )}

                {(locale === 'ar' ? (product.shortDescAr || product.shortDescription) : product.shortDescription) && (
                  <p className="text-xs text-neutral-600 leading-relaxed border-t border-[#ECE8E0] pt-3">
                    {locale === 'ar' ? (product.shortDescAr || product.shortDescription) : product.shortDescription}
                  </p>
                )}

                <div className="border-t border-[#ECE8E0] pt-3.5">
                  {variantSelector}
                </div>

                <div className="grid grid-cols-1 gap-2 pt-2 text-[11px] text-neutral-700">
                  <div className="flex items-center gap-2 rounded-xl border border-[#ECE8E0] bg-white px-3 py-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>{t('product.delivery_bullet')}</span>
                  </div>
                  <div className="flex items-center gap-2 rounded-xl border border-[#ECE8E0] bg-white px-3 py-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>{warrantyText}</span>
                  </div>
                  <div className="flex items-center gap-2 rounded-xl border border-[#ECE8E0] bg-white px-3 py-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>{t('product.cod_bullet')}</span>
                  </div>
                </div>
              </div>

              {/* Sticky Right Buy-Box & Quick Order */}
              <aside className="lg:col-span-3 lg:sticky lg:top-24 rounded-2xl border border-[#ECE8E0] bg-white p-4 shadow-sm space-y-3.5">
                <div className="border-b border-[#F3F0EA] pb-3">
                  <div className="text-2xl font-heading font-black text-neutral-950">
                    {formatCurrency(activePrice, 'TND')}
                  </div>
                  {hasPromo && (
                    <div className="text-xs text-neutral-400 line-through">{formatCurrency(originalPrice, 'TND')}</div>
                  )}
                  <div className="mt-1.5 text-[11px] font-semibold text-emerald-700">
                    {selectedVariantStock === 0
                      ? 'Rupture sur cette variante'
                      : selectedVariantStock < 10
                      ? `Plus que ${selectedVariantStock} pièce(s)`
                      : t('product.in_stock')}
                  </div>
                </div>

                <form id="article-quick-order-form" onSubmit={handleStartQuickOrder} className="space-y-2.5">
                  {quickOrderFields.map((field) => {
                    const labelText = locale === 'ar' && field.labelAr ? field.labelAr : field.label;
                    return (
                      <label key={field.key} className="block space-y-1 text-[11px] font-semibold text-slate-600">
                        <span>{labelText} {field.required ? '*' : ''}</span>
                        {renderQuickOrderFieldControl(field, 'bg-[#FCFBF8]')}
                      </label>
                    );
                  })}

                  <div className="flex items-center justify-between py-1.5 text-xs">
                    <span className="text-slate-500 font-semibold">Qté</span>
                    <div className="flex items-center gap-1.5">
                      <button type="button" onClick={() => setQuantity((c) => Math.max(1, c - 1))} className="h-7 w-7 rounded-lg border border-[#E6E1D6] flex items-center justify-center cursor-pointer"><Minus className="w-3 h-3" /></button>
                      <span className="w-6 text-center font-bold">{quantity}</span>
                      <button type="button" onClick={() => setQuantity((c) => c + 1)} className="h-7 w-7 rounded-lg border border-[#E6E1D6] flex items-center justify-center cursor-pointer"><Plus className="w-3 h-3" /></button>
                    </div>
                  </div>

                  {directDeliveryQuote?.available && (
                    <div className="flex items-center justify-between rounded-lg bg-[#FAF8F4] border border-[#ECE8E0] px-2.5 py-1.5 text-[11px]">
                      <span className="font-semibold text-slate-600 truncate pr-2">{directDeliveryQuote.name}</span>
                      <span className="font-mono font-bold text-[#1D232E] shrink-0">
                        {Number(directDeliveryQuote.feeTnd || 0) === 0
                          ? 'Gratuite'
                          : formatCurrency(Number(directDeliveryQuote.feeTnd), 'TND')}
                      </span>
                    </div>
                  )}

                  {quickOrderFormError && (
                    <p role="alert" className="text-[11px] font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-2 py-1">{quickOrderFormError}</p>
                  )}
                  <button
                    type="submit"
                    disabled={submittingQuickOrder}
                    className="h-10 w-full rounded-xl bg-[var(--royal-primary)] hover:bg-[var(--royal-primary-hover)] disabled:opacity-60 text-[var(--royal-primary-text)] text-xs font-bold uppercase tracking-wider transition cursor-pointer"
                  >
                    {submittingQuickOrder
                      ? locale === 'ar'
                        ? 'جاري تأكيد الطلب...'
                        : 'Confirmation...'
                      : locale === 'ar'
                      ? 'اشترِ الآن'
                      : t('actions.buy')}
                  </button>
                  <button type="button" onClick={handleAddToCart} className="h-9 w-full rounded-xl border border-[#E6E1D6] bg-white hover:border-[var(--royal-primary)] text-xs font-bold text-[#1D232E] transition cursor-pointer">
                    {locale === 'ar' ? 'أضف إلى السلة' : t('product.add_to_cart')}
                  </button>
                </form>
              </aside>
            </div>
          </>
        ) : activePreset === 'editorial-luxe' ? (
          <>
            {/* MODEL 3: Éditorial Luxe & Expérience Split */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 xl:gap-14 items-start">
              <CmsElementWrapper
                viewKey="productDetail"
                elemId="gallery"
                styleCfg={detailCfg.elementStyles?.gallery}
                className="w-full lg:col-span-7"
              >
                <ProductMediaViewer
                  images={Array.from(
                    new Set([
                      ...(product.images || []).map((im) => im.url),
                      ...(product.variants || []).map((v) => v.imageUrl).filter(Boolean) as string[],
                    ]),
                  )}
                  preferredImageUrl={selectedVariant?.imageUrl || null}
                  alt={locale === 'ar' && product.nameAr ? product.nameAr : product.name}
                  heightClassName="h-[360px] sm:h-[460px] lg:h-[520px]"
                  desktopHeightPx={detailCfg.galleryHeightPx}
                  roundedClassName="rounded-3xl"
                  enableZoomOnHover={detailCfg.enableImageZoom !== false}
                  defaultAutoPlay={detailCfg.enableImageAutoplay !== false}
                  showThumbnails
                  showFloatingDots={false}
                  displayMode="thumbnails-bottom"
                  animationMode="fade"
                  objectFit={detailCfg.imageObjectFit || 'cover'}
                  badgeOverlay={
                    hasPromo ? (
                      <div className="absolute top-4 start-4 z-20 px-3.5 py-1 rounded-full bg-rose-600 text-white text-[11px] font-extrabold uppercase tracking-widest shadow-sm">
                        {t('product.promo_badge')}
                      </div>
                    ) : null
                  }
                />
              </CmsElementWrapper>

              <div className="lg:col-span-5 lg:sticky lg:top-24 space-y-5 bg-white rounded-3xl border border-[#ECE8E0] p-6 shadow-2xs">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="uppercase tracking-widest font-bold text-[var(--royal-gold-dark)]">{product.brand?.name || 'Royal Official'}</span>
                  <span className="font-mono text-neutral-400">SKU: {selectedVariant?.sku || product.sku}</span>
                </div>

                <h1 className="font-heading text-2xl sm:text-3xl font-black text-[var(--royal-ink)] leading-tight">
                  {locale === 'ar' && product.nameAr ? product.nameAr : product.name}
                </h1>

                <div className="flex items-baseline gap-3 border-b border-[#F3F0EA] pb-4">
                  <span className="text-2xl sm:text-3xl font-heading font-black text-neutral-950">
                    {formatCurrency(activePrice, 'TND')}
                  </span>
                  {hasPromo && <span className="text-sm text-neutral-400 line-through">{formatCurrency(originalPrice, 'TND')}</span>}
                </div>

                {(locale === 'ar' ? (product.shortDescAr || product.shortDescription) : product.shortDescription) && (
                  <p className="text-xs sm:text-sm text-neutral-600 leading-relaxed">
                    {locale === 'ar' ? (product.shortDescAr || product.shortDescription) : product.shortDescription}
                  </p>
                )}

                <div className="border-y border-[#F3F0EA] py-4">
                  {variantSelector}
                </div>

                <form id="article-quick-order-form" onSubmit={handleStartQuickOrder} className="space-y-3 bg-[#FCFBF8] rounded-2xl border border-[#ECE8E0] p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-[#1D232E]">Commande Express</span>
                    <div className="flex items-center gap-1.5">
                      <button type="button" onClick={() => setQuantity((c) => Math.max(1, c - 1))} className="h-7 w-7 rounded-lg border border-[#E6E1D6] bg-white flex items-center justify-center cursor-pointer"><Minus className="w-3 h-3" /></button>
                      <span className="w-6 text-center text-xs font-bold">{quantity}</span>
                      <button type="button" onClick={() => setQuantity((c) => c + 1)} className="h-7 w-7 rounded-lg border border-[#E6E1D6] bg-white flex items-center justify-center cursor-pointer"><Plus className="w-3 h-3" /></button>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {quickOrderFields.map((field) => {
                      const colCls = field.width === 'half' ? '' : 'sm:col-span-2';
                      return (
                        <div key={field.key} className={colCls}>
                          {renderQuickOrderFieldControl(field, 'bg-white', true)}
                        </div>
                      );
                    })}
                  </div>
                  {directDeliveryQuote?.available && (
                    <div className="flex items-center justify-between rounded-lg bg-white border border-[#ECE8E0] px-3 py-1.5 text-[11px]">
                      <span className="font-semibold text-slate-600 truncate pr-2">Livraison : {directDeliveryQuote.name}</span>
                      <span className="font-mono font-bold text-[#1D232E] shrink-0">
                        {Number(directDeliveryQuote.feeTnd || 0) === 0
                          ? 'Gratuite'
                          : formatCurrency(Number(directDeliveryQuote.feeTnd), 'TND')}
                      </span>
                    </div>
                  )}
                  {quickOrderFormError && (
                    <p role="alert" className="text-[11px] font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-2 py-1">{quickOrderFormError}</p>
                  )}
                  <div className="flex flex-col sm:flex-row gap-2">
                    <button
                      type="submit"
                      disabled={submittingQuickOrder}
                      className="h-10 flex-1 rounded-xl bg-[var(--royal-primary)] hover:bg-[var(--royal-primary-hover)] disabled:opacity-60 text-[var(--royal-primary-text)] text-xs font-bold uppercase tracking-wider transition cursor-pointer"
                    >
                      {submittingQuickOrder
                        ? locale === 'ar'
                          ? 'جاري تأكيد الطلب...'
                          : 'Confirmation...'
                        : locale === 'ar'
                        ? 'اشترِ الآن'
                        : t('actions.buy')}
                    </button>
                    <button type="button" onClick={handleAddToCart} className="h-10 rounded-xl border border-[#E6E1D6] bg-white hover:border-[var(--royal-primary)] px-4 text-xs font-bold text-[#1D232E] transition cursor-pointer">
                      {locale === 'ar' ? 'أضف إلى السلة' : t('product.add_to_cart')}
                    </button>
                  </div>
                </form>

                <div className="space-y-1.5 text-[11px] text-neutral-600 pt-1">
                  <div className="flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" /><span>{t('product.delivery_bullet')}</span></div>
                  <div className="flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" /><span>{warrantyText}</span></div>
                  <div className="flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" /><span>{t('product.cod_bullet')}</span></div>
                </div>
              </div>
            </div>
          </>
        ) : (
          <>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 xl:gap-14 items-start">
          {/* Article overview: gallery beside title, price, summary and delivery details */}
          <CmsElementWrapper
            viewKey="productDetail"
            elemId="gallery"
            styleCfg={detailCfg.elementStyles?.gallery}
            className={`w-full ${
              detailCfg.mediaColumnSpan === 8
                ? 'lg:col-span-7 xl:col-span-8'
                : detailCfg.mediaColumnSpan === 5
                ? 'lg:col-span-5'
                : detailCfg.mediaColumnSpan === 6
                ? 'lg:col-span-6'
                : 'lg:col-span-6 xl:col-span-7'
            }`}
          >
            <div className="w-full">
              <ProductMediaViewer
                images={Array.from(
                  new Set([
                    ...(product.images || []).map((im) => im.url),
                    ...(product.variants || []).map((v) => v.imageUrl).filter(Boolean) as string[],
                  ]),
                )}
                preferredImageUrl={selectedVariant?.imageUrl || null}
                alt={locale === 'ar' && product.nameAr ? product.nameAr : product.name}
                heightClassName="h-[320px] sm:h-[420px] lg:h-[460px]"
                desktopHeightPx={detailCfg.galleryHeightPx}
                roundedClassName="rounded-[24px] sm:rounded-[32px]"
                enableZoomOnHover={detailCfg.enableImageZoom !== false}
                defaultAutoPlay={detailCfg.enableImageAutoplay !== false}
                showThumbnails={
                  (detailCfg.imageDisplayMode || 'floating-dots') === 'thumbnails-left' ||
                  (detailCfg.imageDisplayMode || 'floating-dots') === 'thumbnails-bottom'
                }
                showFloatingDots={(detailCfg.imageDisplayMode || 'floating-dots') === 'floating-dots'}
                displayMode={detailCfg.imageDisplayMode || 'floating-dots'}
                animationMode={detailCfg.imageAnimation || (detailCfg.enableImageZoom ? 'zoom-hover' : 'none')}
                objectFit={detailCfg.imageObjectFit || 'cover'}
                badgeOverlay={
                  hasPromo ? (
                    <div className="absolute top-4 start-4 sm:top-5 sm:start-5 z-20 px-3.5 py-1 rounded-full bg-rose-600 text-white text-[11px] font-extrabold uppercase tracking-widest shadow-md">
                      {t('product.promo_badge')}
                    </div>
                  ) : null
                }
              />
            </div>
          </CmsElementWrapper>

          {/* Purchase Panel */}
          <CmsElementWrapper
            viewKey="productDetail"
            elemId="purchaseInfo"
            styleCfg={detailCfg.elementStyles?.purchaseInfo}
            className={`space-y-6 ${
              detailCfg.mediaColumnSpan === 8
                ? 'lg:col-span-5 xl:col-span-4'
                : detailCfg.mediaColumnSpan === 5
                ? 'lg:col-span-7'
                : detailCfg.mediaColumnSpan === 6
                ? 'lg:col-span-6'
                : 'lg:col-span-6 xl:col-span-5'
            }`}
          >
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] uppercase tracking-widest font-bold text-[var(--royal-gold-dark)]">
                  {product.brand?.name || 'Royal Official'}
                </span>
                <span className="font-mono text-xs text-neutral-400">
                  SKU: {selectedVariant?.sku || product.sku}
                </span>
              </div>

              <h1 className="font-heading text-2xl sm:text-3xl font-black text-[var(--royal-ink)] tracking-tight leading-snug">
                {locale === 'ar' && product.nameAr ? product.nameAr : product.name}
              </h1>

              {detailCfg.showRatings !== false && (
                <div className="flex items-center gap-2 mt-3">
                  <div className="flex items-center gap-0.5 text-[var(--royal-primary)]">
                    {[...Array(5)].map((_, i) => (
                      <Star
                        key={i}
                        className={`w-4 h-4 ${
                          i < roundedDisplayedRating ? 'fill-current' : 'text-neutral-300'
                        }`}
                      />
                    ))}
                  </div>
                  <span className="text-xs font-bold text-neutral-900 ml-1">
                    {displayedRating > 0 ? displayedRating.toFixed(1) : '0.0'}
                  </span>
                  {reviewsData.totalReviews > 0 && (
                    <span className="text-xs text-neutral-400">({reviewsData.totalReviews})</span>
                  )}
                </div>
              )}
            </div>

            <div className="py-4 border-y border-neutral-100 space-y-2.5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-baseline gap-2.5">
                    <span className="text-2xl sm:text-3xl font-heading font-black text-neutral-950 tracking-tight">
                      {formatCurrency(activePrice, 'TND')}
                    </span>
                    {hasPromo && (
                      <span className="text-base text-neutral-400 line-through">
                        {formatCurrency(originalPrice, 'TND')}
                      </span>
                    )}
                    {hasPromo && originalPrice > activePrice && (
                      <span className="px-2.5 py-0.5 rounded-full bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-extrabold">
                        {locale === 'ar'
                          ? `وفّر ${formatCurrency(originalPrice - activePrice, 'TND')} (-${Math.round(((originalPrice - activePrice) / originalPrice) * 100)}%)`
                          : `Économisez ${formatCurrency(originalPrice - activePrice, 'TND')} (-${Math.round(((originalPrice - activePrice) / originalPrice) * 100)}%)`}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 mt-1.5">
                    <span className="text-[11px] text-neutral-400">
                      {t('product.ttc_cod_note')}
                    </span>
                    {activePrice > 0 && (
                      <span className="text-[11px] font-semibold text-[var(--royal-gold-dark)] bg-[var(--royal-gold-light)] px-2 py-0.5 rounded-full border border-[var(--royal-border)]">
                        {locale === 'ar'
                          ? `≈ ${(activePrice / 365).toFixed(2)} د.ت / يوم`
                          : `Soit ≈ ${(activePrice / 365).toFixed(2)} DT / jour`}
                      </span>
                    )}
                    {growthMarketing?.installmentEstimator?.enabled &&
                      activePrice >= Number(growthMarketing.installmentEstimator.minOrderTnd || 0) && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 font-bold">
                          {growthMarketing.installmentEstimator.label || 'Paiement en 3x sans frais'} :{' '}
                          {(activePrice / Math.max(2, Number(growthMarketing.installmentEstimator.months || 3))).toFixed(3)}{' '}
                          TND/mois
                        </span>
                      )}
                  </div>
                </div>

                {(() => {
                  const totalStock = (product.variants || []).reduce(
                    (acc: number, v: any) => acc + Number(v.stockQuantity ?? v.stock ?? 0),
                    0,
                  );
                  const selectedStock = selectedVariant
                    ? Number((selectedVariant as any).stockQuantity ?? (selectedVariant as any).stock ?? 0)
                    : totalStock;
                  const displayQty = product.variants && product.variants.length > 1 ? selectedStock : totalStock;
                  const isLowStock = displayQty > 0 && displayQty <= 10;
                  return (
                    <span
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border shrink-0 ${
                        displayQty === 0
                          ? 'bg-rose-50 text-rose-700 border-rose-200'
                          : isLowStock
                          ? 'bg-amber-50 text-amber-800 border-amber-200'
                          : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                      }`}
                    >
                      <span
                        className={`w-2 h-2 rounded-full animate-pulse ${
                          displayQty === 0
                            ? 'bg-rose-500'
                            : isLowStock
                            ? 'bg-amber-500'
                            : 'bg-emerald-500'
                        }`}
                      />
                      <span>
                        {displayQty === 0
                          ? 'Rupture sur cette variante'
                          : displayQty < 10
                          ? locale === 'ar'
                            ? `متبقي ${displayQty} فقط`
                            : `Plus que ${displayQty} pièce(s) en stock`
                          : t('product.in_stock')}
                      </span>
                    </span>
                  );
                })()}
              </div>

              {/* Live Social Proof Bar (controlled by ROOT Growth Hub) */}
              {growthMarketing?.liveSocialProof?.enabled && (
                <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-600 bg-[#FBF9F4] border border-[#E6E1D6] rounded-xl px-3 py-2">
                  <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping" />
                  <span className="font-semibold text-[var(--royal-ink)]">
                    {(() => {
                      const minV = Math.max(1, Number(growthMarketing.liveSocialProof.minViewers || 5));
                      const maxV = Math.max(minV, Number(growthMarketing.liveSocialProof.maxViewers || 18));
                      const seed = String(product.sku || product.id || 'royal')
                        .split('')
                        .reduce((s, c) => s + c.charCodeAt(0), 0);
                      const viewers = minV + (seed % (maxV - minV + 1));
                      return locale === 'ar'
                        ? `${viewers} أشخاص يشاهدون هذا المنتج الآن`
                        : `${viewers} personnes consultent cet article en ce moment`;
                    })()}
                  </span>
                </div>
              )}
            </div>

            {(locale === 'ar' ? (product.shortDescAr || product.shortDescription) : product.shortDescription) && (
              <p className="text-xs sm:text-sm text-neutral-600 leading-relaxed font-normal">
                {locale === 'ar' ? (product.shortDescAr || product.shortDescription) : product.shortDescription}
              </p>
            )}

            <div className="space-y-2.5 py-1 text-xs text-neutral-700">
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{t('product.delivery_bullet')}</span>
              </div>
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{warrantyText}</span>
              </div>
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{t('product.cod_bullet')}</span>
              </div>
            </div>

          </CmsElementWrapper>
        </div>

        <section className="mt-8 grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
          <div className="rounded-2xl border border-[#ECE8E0] bg-white p-4 sm:p-5 shadow-2xs space-y-3.5">
            <div className="flex items-center justify-between gap-2 border-b border-[#F3F0EA] pb-2.5">
              <div>
                <h2 className="font-heading text-sm font-bold uppercase tracking-wider text-[#1D232E]">
                  {locale === 'ar' ? 'اختر النسخة' : 'Configuration & Variantes'}
                </h2>
              </div>
              <span className="text-[11px] text-slate-400">
                {locale === 'ar' ? 'اختر المواصفات' : 'Sélectionnez vos options'}
              </span>
            </div>
            {variantSelector}
          </div>

          <div className="rounded-2xl border border-[#ECE8E0] bg-[#FCFBF8] p-4 sm:p-5 shadow-2xs space-y-3.5">
            <div className="flex items-center justify-between gap-2 border-b border-[#F3F0EA] pb-2.5">
              <h2 className="font-heading text-sm font-bold uppercase tracking-wider text-[#1D232E]">
                {locale === 'ar' ? 'طلب سريع' : 'Commande Rapide'}
              </h2>
              <span className="text-[11px] font-medium text-emerald-700">
                {locale === 'ar' ? 'تأكيد فوري' : 'Validation express'}
              </span>
            </div>

            <form id="article-quick-order-form" onSubmit={handleStartQuickOrder} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {quickOrderFields.map((field) => {
                  const labelText = locale === 'ar' && field.labelAr ? field.labelAr : field.label;
                  const colCls = field.width === 'half' ? '' : 'sm:col-span-2';
                  return (
                    <label
                      key={field.key}
                      className={`block space-y-1 text-[11px] font-semibold text-slate-600 ${colCls}`}
                    >
                      <span>
                        {labelText} {field.required ? '*' : ''}
                      </span>
                      {renderQuickOrderFieldControl(field, 'bg-white')}
                    </label>
                  );
                })}
              </div>

              <div className="flex items-center justify-between gap-3 border-y border-[#ECE8E0] py-2.5">
                <div className="flex items-center gap-2.5">
                  <span className="text-[11px] font-semibold text-slate-500">{locale === 'ar' ? 'الكمية' : 'Qté'}</span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      aria-label={locale === 'ar' ? 'تقليل الكمية' : 'Diminuer la quantité'}
                      onClick={() => setQuantity((current) => Math.max(1, current - 1))}
                      className="h-7 w-7 rounded-lg border border-[#E6E1D6] bg-white flex items-center justify-center hover:border-[var(--royal-primary)] cursor-pointer"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="w-7 text-center text-xs font-bold">{quantity}</span>
                    <button
                      type="button"
                      aria-label={locale === 'ar' ? 'زيادة الكمية' : 'Augmenter la quantité'}
                      onClick={() => setQuantity((current) => current + 1)}
                      className="h-7 w-7 rounded-lg border border-[#E6E1D6] bg-white flex items-center justify-center hover:border-[var(--royal-primary)] cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <div className="flex items-baseline gap-2">
                  <span className="text-[11px] text-slate-500">{locale === 'ar' ? 'الإجمالي :' : 'Total :'}</span>
                  <span className="font-mono text-sm font-extrabold text-[#1D232E]">
                    {formatCurrency(activePrice * quantity, 'TND')}
                  </span>
                </div>
              </div>

              {quickOrderFormError && (
                <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] font-semibold text-rose-700">
                  {quickOrderFormError}
                </p>
              )}
              <DeliveryEstimatorWidget orderAmountTnd={activePrice * quantity} />
              {selectedVariant &&
                Number((selectedVariant as any).stockQuantity ?? (selectedVariant as any).stock ?? 0) <= 0 && (
                  <BackInStockAlertBox
                    productId={product.id}
                    productName={product.name}
                    sku={selectedVariant.sku || product.sku}
                    variantName={selectedVariant.name}
                  />
                )}
              <div className="flex flex-col sm:flex-row gap-2.5">
                <button
                  type="submit"
                  disabled={submittingQuickOrder}
                  className="h-10 flex-1 rounded-xl bg-[var(--royal-primary)] px-4 text-xs font-bold uppercase tracking-wider text-[var(--royal-primary-text)] shadow-xs hover:bg-[var(--royal-primary-hover)] disabled:opacity-60 transition cursor-pointer"
                >
                  {submittingQuickOrder
                    ? locale === 'ar'
                      ? 'جاري تأكيد الطلب...'
                      : 'Confirmation...'
                    : locale === 'ar'
                    ? 'اشترِ الآن'
                    : t('actions.buy')}
                </button>
                <button
                  type="button"
                  onClick={handleAddToCart}
                  className="h-10 rounded-xl border border-[#E6E1D6] bg-white px-4 text-xs font-bold text-[#1D232E] hover:border-[var(--royal-primary)] transition cursor-pointer"
                >
                  {locale === 'ar' ? 'أضف إلى السلة' : t('product.add_to_cart')}
                </button>
              </div>
              {ux.whatsappQuickOrder.enabled && (() => {
                const cleanPhone = String(ux.whatsappQuickOrder.phoneNumber || '+21648091914').replace(/[^0-9]/g, '');
                const msg = String(ux.whatsappQuickOrder.messageTemplate || '')
                  .replace('{name}', product.name)
                  .replace('{sku}', selectedVariant?.sku || product.sku)
                  .replace('{variant}', selectedVariant?.name || '')
                  .replace('{price}', formatCurrency(activePrice, 'TND'));
                return (
                  <a
                    href={`https://wa.me/${cleanPhone}?text=${encodeURIComponent(msg)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="h-9 w-full rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-[11px] font-bold flex items-center justify-center gap-2 transition"
                  >
                    <span>💬 {ux.whatsappQuickOrder.buttonLabel || 'Commander / Question via WhatsApp'}</span>
                  </a>
                );
              })()}
            </form>

            {addedToCartToast && (
              <div role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 p-2.5 text-[11px] font-semibold text-emerald-800">
                <span>{quantity} {t('product.added_banner')}</span>{' '}
                <Link href="/cart" className="underline font-bold">{t('product.view_cart')}</Link>
              </div>
            )}
          </div>
        </section>
          </>
        )}

        {activePreset === 'editorial-luxe' && (
          <section className="mt-6 rounded-3xl border border-[#E6E1D6] bg-white p-6 grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
            <div className="md:col-span-4 text-center md:text-start border-b md:border-b-0 md:border-e border-[#E6E1D6] pb-4 md:pb-0 md:pe-6">
              <div className="text-[11px] font-extrabold uppercase tracking-widest text-[var(--royal-gold-dark)]">
                Note Clients Vérifiés
              </div>
              <div className="text-4xl font-black font-mono text-[#1D232E] mt-1">
                {displayedRating > 0 ? displayedRating.toFixed(1) : '5.0'} <span className="text-base font-normal text-slate-400">/ 5</span>
              </div>
              <div className="text-xs text-slate-500 mt-1">{reviewsData.totalReviews} avis clients</div>
            </div>
            <div className="md:col-span-8 space-y-1.5">
              {[5, 4, 3, 2, 1].map((star) => {
                const count = reviewsData.reviews.filter((r) => Math.round(r.rating) === star).length;
                const pct = reviewsData.totalReviews > 0 ? Math.round((count / reviewsData.totalReviews) * 100) : star === 5 ? 100 : 0;
                return (
                  <div key={star} className="flex items-center gap-3 text-xs">
                    <span className="w-8 font-bold text-[#1D232E]">{star} ★</span>
                    <div className="flex-1 h-2 rounded-full bg-[#F8F9FA] overflow-hidden border border-[#E6E1D6]">
                      <div className="h-full bg-[var(--royal-primary)]" style={{ width: `${pct}%` }} />
                    </div>
                    <span className="w-10 text-end font-mono text-[11px] text-slate-500">{pct}%</span>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {growthMarketing?.smartUpsellBundles?.enabled &&
          cart?.items?.some(
            (item) =>
              item.productId === product.id ||
              item.variant?.product?.id === product.id,
          ) &&
          sameCategoryRecommendations.length > 0 && (
            <section
              className="mt-10 rounded-2xl border border-[#E6E1D6] bg-[#FBF9F4] p-4 sm:p-5 space-y-4"
            >
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-base sm:text-lg font-extrabold text-[var(--royal-ink)]">
                  {growthMarketing.smartUpsellBundles.title || 'Complétez votre équipement'}
                </h2>
                {Number(growthMarketing.smartUpsellBundles.bundleDiscountPct || 0) > 0 && (
                  <span className="shrink-0 px-2.5 py-1 rounded-full bg-[var(--royal-primary)] text-[var(--royal-primary-text)] text-[10px] font-black">
                    -{growthMarketing.smartUpsellBundles.bundleDiscountPct}% Pack
                  </span>
                )}
              </div>
              <div className="flex gap-3 overflow-x-auto pb-2 snap-x snap-mandatory">
                {sameCategoryRecommendations
                  .slice(0, Math.min(3, Math.max(1, Number(growthMarketing.smartUpsellBundles.maxItems || 3))))
                  .map((rp) => (
                    <Link
                      key={rp.id}
                      href={`/articles/${rp.slug}`}
                      className="shrink-0 w-40 sm:w-44 snap-start bg-white border border-[#E6E1D6] rounded-xl p-2.5 hover:border-[var(--royal-primary)] transition"
                    >
                      <img
                        src={rp.primaryImage || '/images/products/placeholder.jpg'}
                        alt={rp.name}
                        className="w-full h-24 object-contain rounded-lg bg-neutral-50"
                      />
                      <div className="mt-2 text-xs font-bold text-slate-900 line-clamp-2">{rp.name}</div>
                      <div className="mt-1 text-xs font-mono font-black text-[var(--royal-primary)]">
                        {formatCurrency(Number(rp.sellingPrice || 0))}
                      </div>
                    </Link>
                  ))}
              </div>
            </section>
          )}

        {/* Detailed Tabs: Description, technical sheet and reviews */}
        {(detailCfg.showDescription !== false ||
          detailCfg.showSpecs !== false ||
          detailCfg.showReviews !== false) && (
        <CmsElementWrapper viewKey="productDetail" elemId="tabs" styleCfg={detailCfg.elementStyles?.tabs}>
          <div className="mt-16 pt-10 border-t border-[var(--royal-border)]">
          <div className="flex flex-wrap gap-4 sm:gap-8 border-b border-neutral-200 pb-3">
            {detailCfg.showDescription !== false && (
              <button
                type="button"
                onClick={() => setActiveTab('desc')}
                className={`text-xs uppercase tracking-wider font-bold pb-2 border-b-2 transition cursor-pointer ${
                  activeTab === 'desc'
                    ? 'border-[var(--royal-primary)] text-[var(--royal-ink)]'
                    : 'border-transparent text-neutral-400 hover:text-[var(--royal-ink)]'
                }`}
              >
                {locale === 'ar' ? t('product.tab_desc') : (detailCfg.descriptionTabLabel || t('product.tab_desc'))}
              </button>
            )}
            {detailCfg.showSpecs !== false && (
              <button
                type="button"
                onClick={() => setActiveTab('specs')}
                className={`text-xs uppercase tracking-wider font-bold pb-2 border-b-2 transition cursor-pointer ${
                  activeTab === 'specs'
                    ? 'border-[var(--royal-primary)] text-[var(--royal-ink)]'
                    : 'border-transparent text-neutral-400 hover:text-[var(--royal-ink)]'
                }`}
              >
                {locale === 'ar' ? t('product.tab_specs') : (detailCfg.specsTabLabel || t('product.tab_specs'))}
              </button>
            )}
            {detailCfg.showReviews !== false && (
              <button
                type="button"
                onClick={() => setActiveTab('reviews')}
                className={`text-xs uppercase tracking-wider font-bold pb-2 border-b-2 transition cursor-pointer ${
                  activeTab === 'reviews'
                    ? 'border-[var(--royal-primary)] text-[var(--royal-ink)]'
                    : 'border-transparent text-neutral-400 hover:text-[var(--royal-ink)]'
                }`}
              >
                {locale === 'ar' ? t('product.tab_reviews') : (detailCfg.reviewsTabLabel || t('product.tab_reviews'))} ({reviewsData.totalReviews})
              </button>
            )}
          </div>

          <div className="py-8 text-xs sm:text-sm text-neutral-700 leading-relaxed max-w-4xl">
            {activeTab === 'desc' && (
              <div className="space-y-4">
                <p className="whitespace-pre-line">
                  {(locale === 'ar'
                    ? product.descriptionAr || product.shortDescAr || product.description || product.shortDescription
                    : product.description || product.shortDescription) || t('product.no_description')}
                </p>
              </div>
            )}

            {activeTab === 'specs' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="p-4 rounded-2xl bg-[#F8F9FA] border border-neutral-200">
                  <span className="text-neutral-400 block mb-1">{t('product.brand_label')}</span>
                  <span className="font-bold text-neutral-900">{product.brand?.name || 'Royal'}</span>
                </div>
                <div className="p-4 rounded-2xl bg-[#F8F9FA] border border-neutral-200">
                  <span className="text-neutral-400 block mb-1">{t('product.sku_label')}</span>
                  <span className="font-mono font-bold text-neutral-900">{product.sku}</span>
                </div>
                {product.dimensionsJson &&
                  Object.entries(product.dimensionsJson)
                    .filter(([k, v]) => !['stockQuantity', 'lowStockThreshold', 'allowBackorders'].includes(k) && v !== null && v !== undefined && String(v).trim() !== '')
                    .map(([k, v]) => (
                      <div key={k} className="p-4 rounded-2xl bg-[#F8F9FA] border border-neutral-200">
                        <span className="text-neutral-400 block mb-1">{CHAR_LABELS[k] || k} :</span>
                        <span className="font-semibold text-neutral-900">{String(v)}</span>
                      </div>
                    ))}
              </div>
            )}

            {activeTab === 'reviews' && (
              <div className="space-y-8">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-2xl bg-[#F8F9FA] border border-neutral-200">
                  <div>
                    <div className="text-xs font-bold uppercase tracking-wider text-neutral-500">
                      Note Globale Client
                    </div>
                    <div className="flex items-center gap-3 mt-1">
                      <span className="text-3xl font-black text-neutral-950 font-mono">
                        {reviewsData.averageRating > 0 ? reviewsData.averageRating.toFixed(1) : '—'}
                      </span>
                      <div className="flex text-amber-500">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <Star
                            key={star}
                            className={`w-4 h-4 ${
                              star <= Math.round(reviewsData.averageRating || 0) ? 'fill-current' : 'text-neutral-300'
                            }`}
                          />
                        ))}
                      </div>
                      <span className="text-xs text-neutral-500">
                        ({reviewsData.totalReviews} avis vérifié{reviewsData.totalReviews > 1 ? 's' : ''})
                      </span>
                    </div>
                    {growthMarketing?.installmentEstimator?.enabled &&
                      activePrice >= Number(growthMarketing.installmentEstimator.minOrderTnd || 0) && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 font-bold">
                          {growthMarketing.installmentEstimator.label || 'Paiement en 3x sans frais'} :{' '}
                          {(activePrice / Math.max(2, Number(growthMarketing.installmentEstimator.months || 3))).toFixed(3)}{' '}
                          TND/mois
                        </span>
                      )}
                  </div>
                </div>

                {/* Add / Edit Review Form */}
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!reviewComment.trim()) return;
                    setReviewSubmitting(true);
                    setReviewNotice(null);
                    try {
                      const res = await fetch(`/api/v1/storefront-cms/reviews/${product.id}`, {
                        method: 'POST',
                        headers: getCartHeaders(true),
                        body: JSON.stringify({
                          rating: reviewRating,
                          ...(!user ? { authorName: reviewAuthor.trim() || 'Client Royal' } : {}),
                          body: reviewComment.trim(),
                        }),
                      });
                      if (res.ok) {
                        const resJson = await res.json();
                        const wasEdit = Boolean(resJson?.data?.isEdit);
                        setReviewNotice(
                          wasEdit
                            ? 'Votre avis existant a bien été mis à jour !'
                            : 'Merci ! Votre avis a été publié et transmis à l’équipe Royal.'
                        );
                        const freshRes = await fetch(`/api/v1/storefront-cms/reviews/${product.id}`, {
                          headers: getCartHeaders(),
                        });
                        if (freshRes.ok) {
                          const freshJson = await freshRes.json();
                          const payload = freshJson?.data || freshJson;
                          if (payload) {
                            setReviewsData(payload);
                            if (payload.myReview) {
                              setReviewRating(Number(payload.myReview.rating) || 5);
                              setReviewComment(payload.myReview.body || '');
                            }
                          }
                        }
                      } else {
                        setReviewNotice("Impossible d'enregistrer votre avis pour le moment.");
                      }
                    } catch {
                      setReviewNotice('Erreur réseau.');
                    } finally {
                      setReviewSubmitting(false);
                    }
                  }}
                  className="p-5 rounded-2xl bg-white border border-neutral-200 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="font-bold text-sm text-neutral-900">
                      {reviewsData.myReview ? 'Modifier mon avis & ma note' : 'Laisser un avis & note'}
                    </h4>
                    {user && (
                      <span className="text-[11px] font-semibold text-neutral-500 bg-[#F8F9FA] px-3 py-1 rounded-full border border-neutral-200">
                        Connecté en tant que <strong className="text-neutral-900">{user.firstName} {user.lastName}</strong>
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-4">
                    <span className="text-xs font-semibold text-neutral-600">Votre note :</span>
                    <div className="flex items-center gap-1">
                      {[1, 2, 3, 4, 5].map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => setReviewRating(s)}
                          className="p-0.5 cursor-pointer"
                        >
                          <Star
                            className={`w-5 h-5 ${
                              s <= reviewRating ? 'text-amber-500 fill-current' : 'text-neutral-300'
                            }`}
                          />
                        </button>
                      ))}
                    </div>
                    {!user && (
                      <input
                        type="text"
                        value={reviewAuthor}
                        onChange={(e) => setReviewAuthor(e.target.value)}
                        placeholder="Votre nom (ex: Amine)"
                        className="px-3 py-1.5 rounded-xl border border-neutral-200 text-xs bg-[#F8F9FA]"
                      />
                    )}
                  </div>
                  <textarea
                    required={
                      getFormFields(formsConfig, 'review').find((f) => f.key === 'body')?.required ?? false
                    }
                    rows={3}
                    value={reviewComment}
                    onChange={(e) => setReviewComment(e.target.value)}
                    placeholder="Partagez votre expérience avec cet appareil..."
                    className="w-full p-3 rounded-xl border border-neutral-200 bg-[#F8F9FA] text-xs focus:outline-none focus:border-neutral-900"
                  />
                  <div className="flex items-center justify-between gap-3">
                    {reviewNotice ? (
                      <span className="text-xs font-semibold text-emerald-700">{reviewNotice}</span>
                    ) : (
                      <span />
                    )}
                    <button
                      type="submit"
                      disabled={reviewSubmitting}
                      className="px-5 py-2 rounded-full bg-[var(--royal-primary)] text-[var(--royal-primary-text)] hover:bg-[var(--royal-primary-hover)] text-xs font-bold transition cursor-pointer disabled:opacity-50"
                    >
                      {reviewSubmitting
                        ? 'Envoi...'
                        : reviewsData.myReview
                        ? 'Mettre à jour mon avis'
                        : 'Publier mon avis'}
                    </button>
                  </div>
                </form>

                {/* Reviews List */}
                {reviewsData.reviews.length === 0 ? (
                  <p className="text-xs text-neutral-500 italic">
                    Aucun commentaire pour le moment. Soyez le premier à donner votre avis sur cet article.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {reviewsData.reviews.map((rv) => (
                      <div key={rv.id} className="p-4 rounded-2xl bg-[#F8F9FA] border border-neutral-200 space-y-1.5">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-xs text-neutral-900">{rv.authorName}</span>
                            {rv.isVerifiedPurchase && (
                              <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">
                                Achat vérifié
                              </span>
                            )}
                          </div>
                          <span className="text-[11px] text-neutral-400">
                            {new Date(rv.createdAt).toLocaleDateString('fr-FR')}
                          </span>
                        </div>
                        <div className="flex text-amber-500">
                          {[1, 2, 3, 4, 5].map((s) => (
                            <Star key={s} className={`w-3.5 h-3.5 ${s <= rv.rating ? 'fill-current' : 'text-neutral-300'}`} />
                          ))}
                        </div>
                        <p className="text-xs text-neutral-700">{rv.body}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

          </div>
          </div>
        </CmsElementWrapper>
        )}

        {/* Recommended / Similar Products Section(s) */}
        {(() => {
          const resolveItems = (
            targetType?: string,
            categorySlugs?: string[],
            productIds?: string[],
            limit = 4,
          ): StorefrontProduct[] => {
            const pool = sameCategoryRecommendations;
            if (targetType === 'ARTICLES' && Array.isArray(productIds) && productIds.length > 0) {
              const explicit = productIds
                .map((id) => pool.find((p) => p.id === id))
                .filter(Boolean) as StorefrontProduct[];
              return explicit.slice(0, limit);
            }
            if (targetType === 'CATEGORIES' && Array.isArray(categorySlugs) && categorySlugs.length > 0) {
              const catItems = pool.filter((p) => p.category?.slug && categorySlugs.includes(p.category.slug));
              return catItems.slice(0, limit);
            }
            return pool.slice(0, limit);
          };

          const blocksToRender: Array<{
            id: string;
            title: string;
            subtitle?: string;
            displayMode: 'grid' | 'carousel';
            columns: '3' | '4';
            items: StorefrontProduct[];
          }> = [];

          if (detailCfg.showRelatedProducts !== false) {
            const primaryItems = resolveItems(
              detailCfg.relatedTargetType,
              detailCfg.relatedTargetCategorySlugs,
              detailCfg.relatedTargetProductIds,
              Math.min(3, Math.max(1, Number(detailCfg.relatedLimit || 3))),
            );
            if (primaryItems.length > 0) {
              blocksToRender.push({
                id: 'primary-related',
                title: detailCfg.relatedTitle || 'Vous aimerez aussi',
                subtitle: detailCfg.relatedSubtitle,
                displayMode: detailCfg.relatedDisplayMode || 'grid',
                columns: activePreset === 'classic' ? '3' : (detailCfg.relatedColumns || '4'),
                items: primaryItems,
              });
            }
          }

          if (Array.isArray(detailCfg.extraRecommendedBlocks)) {
            for (const blk of detailCfg.extraRecommendedBlocks) {
              if (blk.visible === false) continue;
              const items = resolveItems(blk.targetType, blk.targetCategorySlugs, blk.targetProductIds, blk.limit || 4);
              if (items.length > 0) {
                blocksToRender.push({
                  id: blk.id,
                  title: blk.title || 'Sélection Recommandée',
                  subtitle: blk.subtitle,
                  displayMode: blk.displayMode || 'grid',
                  columns: blk.columns || '4',
                  items,
                });
              }
            }
          }

          if (blocksToRender.length === 0) return null;

          return (
            <CmsElementWrapper viewKey="productDetail" elemId="related" styleCfg={detailCfg.elementStyles?.related}>
              {blocksToRender.map((block) => (
                <section key={block.id} className="mt-16 pt-12 border-t border-[var(--royal-border)] space-y-6">
                  <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                    <div>
                      <h2 className="font-heading text-2xl sm:text-3xl font-extrabold text-[var(--royal-ink)] tracking-tight">
                        {block.title}
                      </h2>
                      {block.subtitle && (
                        <p className="text-xs sm:text-sm text-neutral-500 mt-1 max-w-2xl">{block.subtitle}</p>
                      )}
                    </div>
                    <Link
                      href="/articles"
                      className="text-xs font-bold text-[#9A7414] hover:text-[#1D232E] hover:underline inline-flex items-center gap-1"
                    >
                      <span>Tout le catalogue</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>

                  {block.displayMode === 'carousel' ? (
                    <div className="flex gap-5 overflow-x-auto pb-3 snap-x snap-mandatory">
                      {block.items.map((item) => (
                        <div key={item.id} className="flex-shrink-0 w-[265px] sm:w-[295px] snap-start">
                          <ProductCard
                            product={item}
                            imageHeightPx={config.views.articles.cardImageHeightPx}
                            cardContext="articles"
                          />
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div
                      className={`grid grid-cols-1 sm:grid-cols-2 ${
                        block.columns === '3' ? 'lg:grid-cols-3' : 'lg:grid-cols-4'
                      } gap-5`}
                    >
                      {block.items.map((item) => (
                        <ProductCard
                          key={item.id}
                          product={item}
                          imageHeightPx={config.views.articles.cardImageHeightPx}
                          cardContext="articles"
                        />
                      ))}
                    </div>
                  )}
                </section>
              ))}
            </CmsElementWrapper>
          );
        })()}
        {Array.isArray(detailCfg.customBlocks) &&
          detailCfg.customBlocks.map((cb) => (
            <div key={cb.id}>
              <CmsCustomBlockRenderer block={cb} viewKey="productDetail" products={candidateRecommended} />
            </div>
          ))}
      </div>
      {product && (
        <>
          <ShareProductModal
            isOpen={isShareModalOpen}
            onClose={() => setIsShareModalOpen(false)}
            product={{
              id: product.id,
              sku: product.sku,
              name: product.name,
              slug: product.slug,
              sellingPrice: Number(product.sellingPrice),
              discountPrice: product.discountPrice ? Number(product.discountPrice) : null,
              primaryImage:
                product.images?.find((im) => im.isPrimary)?.url || product.images?.[0]?.url || '',
              brand: product.brand ? { name: product.brand.name } : null,
            }}
          />

          {/* Floating Interaction Rail (Desktop + Mobile, zero overlap with sticky buy bar & ScrollToTop) */}
          {(detailCfg.showLikeDislike !== false ||
            detailCfg.showWishlist !== false ||
            detailCfg.showCompare !== false ||
            detailCfg.showShareButton !== false) && (
            <div className="fixed right-3 bottom-[128px] lg:right-5 lg:bottom-auto lg:top-1/2 lg:-translate-y-1/2 z-30 flex flex-col items-center gap-1.5 bg-white/95 backdrop-blur-md border border-[#E6E1D6] rounded-full p-1.5 shadow-[0_10px_28px_rgba(15,23,42,0.12)] no-print">
              {detailCfg.showLikeDislike !== false && (
                <>
                  <button
                    type="button"
                    onClick={() => toggleReaction(product.id, 'LIKE', product.likeCount || 0, product.dislikeCount || 0)}
                    title={`${t('actions.like')} (${reactionCounts.likeCount})`}
                    aria-label={`${t('actions.like')} (${reactionCounts.likeCount})`}
                    className={`relative w-8 h-8 lg:w-9 lg:h-9 rounded-full flex items-center justify-center transition cursor-pointer ${
                      myReaction === 'LIKE'
                        ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-300'
                        : 'text-neutral-700 hover:bg-[#FBF9F4] hover:text-[var(--royal-primary)]'
                    }`}
                  >
                    <ThumbsUp className={`w-3.5 h-3.5 lg:w-4 lg:h-4 ${myReaction === 'LIKE' ? 'fill-current' : ''}`} />
                    {reactionCounts.likeCount > 0 && (
                      <span className="absolute -top-1 -left-1 min-w-[15px] h-[15px] px-0.5 rounded-full bg-emerald-600 text-white text-[9px] font-bold flex items-center justify-center">
                        {reactionCounts.likeCount}
                      </span>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleReaction(product.id, 'DISLIKE', product.likeCount || 0, product.dislikeCount || 0)}
                    title={`Je n'aime pas (${reactionCounts.dislikeCount})`}
                    aria-label={`Je n'aime pas (${reactionCounts.dislikeCount})`}
                    className={`relative w-8 h-8 lg:w-9 lg:h-9 rounded-full flex items-center justify-center transition cursor-pointer ${
                      myReaction === 'DISLIKE'
                        ? 'bg-rose-50 text-rose-700 ring-1 ring-rose-300'
                        : 'text-neutral-700 hover:bg-[#FBF9F4] hover:text-rose-600'
                    }`}
                  >
                    <ThumbsDown className={`w-3.5 h-3.5 lg:w-4 lg:h-4 ${myReaction === 'DISLIKE' ? 'fill-current' : ''}`} />
                    {reactionCounts.dislikeCount > 0 && (
                      <span className="absolute -top-1 -left-1 min-w-[15px] h-[15px] px-0.5 rounded-full bg-rose-600 text-white text-[9px] font-bold flex items-center justify-center">
                        {reactionCounts.dislikeCount}
                      </span>
                    )}
                  </button>
                </>
              )}
              {detailCfg.showWishlist !== false && (
                <button
                  type="button"
                  onClick={handleToggleWishlist}
                  title={t('actions.favorite')}
                  aria-label={t('actions.favorite')}
                  className={`w-8 h-8 lg:w-9 lg:h-9 rounded-full flex items-center justify-center transition cursor-pointer ${
                    inWishlist
                      ? 'bg-rose-50 text-rose-600 ring-1 ring-rose-300'
                      : 'text-neutral-700 hover:bg-[#FBF9F4] hover:text-rose-600'
                  }`}
                >
                  <Heart className={`w-3.5 h-3.5 lg:w-4 lg:h-4 ${inWishlist ? 'fill-current' : ''}`} />
                </button>
              )}
              {detailCfg.showCompare !== false && (
                <button
                  type="button"
                  onClick={handleToggleCompare}
                  title={t('actions.compare')}
                  aria-label={t('actions.compare')}
                  className={`w-8 h-8 lg:w-9 lg:h-9 rounded-full flex items-center justify-center transition cursor-pointer ${
                    inCompare
                      ? 'bg-[var(--royal-primary)] text-[var(--royal-primary-text)] shadow-sm'
                      : 'text-neutral-700 hover:bg-[#FBF9F4] hover:text-[var(--royal-primary)]'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5 lg:w-4 lg:h-4" />
                </button>
              )}
              {detailCfg.showShareButton !== false && (
                <button
                  type="button"
                  onClick={() => setIsShareModalOpen(true)}
                  title={t('actions.share')}
                  aria-label={t('actions.share')}
                  className="w-8 h-8 lg:w-9 lg:h-9 rounded-full flex items-center justify-center text-neutral-700 hover:bg-[#FBF9F4] hover:text-[var(--royal-primary)] transition cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5 lg:w-4 lg:h-4" />
                </button>
              )}
            </div>
          )}

          {/* Mobile Sticky Bottom Purchase Bar */}
          {ux.stickyMobileAtcBar?.enabled !== false && (
          <div className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#E6E1D6] px-3.5 py-2.5 shadow-[0_-4px_20px_rgba(0,0,0,0.08)] no-print">
            <div className="max-w-lg mx-auto flex items-center justify-between gap-2.5">
              <div className="min-w-0">
                <div className="text-sm font-black font-mono text-[var(--royal-primary)] leading-tight">
                  {formatCurrency(activePrice)}
                </div>
                {selectedVariant && (
                  <div className="flex items-center gap-1.5 text-[11px] text-neutral-600 truncate mt-0.5">
                    {selectedVariant.attributesJson?.colorHex && (
                      <span
                        className="w-2.5 h-2.5 rounded-full border border-black/20 shrink-0"
                        style={{ backgroundColor: selectedVariant.attributesJson.colorHex }}
                      />
                    )}
                    <span className="truncate font-semibold">{selectedVariant.name}</span>
                  </div>
                )}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleAddToCart}
                  title={ux.stickyMobileAtcBar?.buttonLabel || t('product.add_to_cart')}
                  aria-label={ux.stickyMobileAtcBar?.buttonLabel || t('product.add_to_cart')}
                  className="px-3 h-10 rounded-full border-[1.5px] border-[var(--royal-primary)] bg-white text-[var(--royal-primary)] text-xs font-bold flex items-center justify-center gap-1.5 shadow-2xs cursor-pointer"
                >
                  <ShoppingBag className="w-4 h-4" />
                  <span>{ux.stickyMobileAtcBar?.buttonLabel || 'Ajouter'}</span>
                </button>
                <button
                  type="button"
                  disabled={submittingQuickOrder}
                  onClick={handleMobileStickyBuyClick}
                  className="px-4 py-2.5 rounded-full bg-[var(--royal-primary)] hover:bg-[var(--royal-primary-hover)] disabled:opacity-60 text-[var(--royal-primary-text)] text-xs font-extrabold flex items-center gap-1.5 shadow-sm cursor-pointer"
                >
                  <Zap className="w-3.5 h-3.5" />
                  <span>
                    {submittingQuickOrder
                      ? '...'
                      : ux.stickyMobileAtcBar?.quickOrderLabel || t('actions.buy')}
                  </span>
                </button>
              </div>
            </div>
          </div>
          )}
        </>
      )}
    </div>
  );
}
