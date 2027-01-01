'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  MapPin,
  Package,
  Truck,
  Store,
  Trash2,
  Save,
  ShieldCheck,
  Receipt,
} from 'lucide-react';
import { Modal } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { fetchApi } from '@/lib/api';
import { formatTndCurrency } from '@/lib/utils';

const TUNISIA_GOVERNORATES = [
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

export interface EditableOrderLine {
  id?: string;
  productId?: string;
  variantId?: string | null;
  productName: string;
  variantName: string;
  sku: string;
  unitPrice: number;
  quantity: number;
}

export interface OrderEditModalProps {
  isOpen: boolean;
  onClose: () => void;
  order: any | null;
  onSaved?: (updatedOrder: any) => void;
  onError?: (message: string) => void;
}

export function OrderEditModal({
  isOpen,
  onClose,
  order,
  onSaved,
  onError,
}: OrderEditModalProps) {
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [street, setStreet] = useState('');
  const [street2, setStreet2] = useState('');
  const [city, setCity] = useState('');
  const [stateGov, setStateGov] = useState('Tunis');
  const [postalCode, setPostalCode] = useState('');

  const [fulfillmentType, setFulfillmentType] = useState<'DELIVERY' | 'SHOWROOM_PICKUP'>('DELIVERY');
  const [deliveryCompanyId, setDeliveryCompanyId] = useState('');
  const [pickupShowroomId, setPickupShowroomId] = useState('');
  const [shippingAmount, setShippingAmount] = useState<string>('0');
  const [discountAmount, setDiscountAmount] = useState<string>('0');
  const [notes, setNotes] = useState('');
  const [editReason, setEditReason] = useState('');
  const [items, setItems] = useState<EditableOrderLine[]>([]);

  const [companies, setCompanies] = useState<any[]>([]);
  const [showrooms, setShowrooms] = useState<any[]>([]);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    Promise.all([
      fetchApi<any>('/deliveries/companies').catch(() => null),
      fetchApi<any>('/pos').catch(() => null),
    ]).then(([compRes, posRes]) => {
      if (!active) return;
      const cList = Array.isArray(compRes) ? compRes : compRes?.data || [];
      setCompanies(Array.isArray(cList) ? cList : []);
      const sList = Array.isArray(posRes) ? posRes : posRes?.data || [];
      setShowrooms(Array.isArray(sList) ? sList : []);
    });
    return () => {
      active = false;
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || !order) return;
    const addr = (order.shippingAddressJson || {}) as any;
    const fallbackName = String(
      order.guestName ||
        (order.customer
          ? `${order.customer.firstName || ''} ${order.customer.lastName || ''}`.trim()
          : '') ||
        order.customerName ||
        '',
    ).trim();
    const parts = fallbackName.split(/\s+/);

    setFirstName(String(addr.firstName ?? parts[0] ?? ''));
    setLastName(String(addr.lastName ?? parts.slice(1).join(' ') ?? ''));
    setPhone(String(addr.phone ?? order.guestPhone ?? order.customer?.phone ?? order.customerPhone ?? ''));
    setEmail(String(addr.email ?? order.guestEmail ?? order.customer?.email ?? order.customerEmail ?? ''));
    setStreet(String(addr.street ?? ''));
    setStreet2(String(addr.street2 ?? ''));
    setCity(String(addr.city ?? ''));
    setStateGov(String(addr.state ?? addr.city ?? 'Tunis'));
    setPostalCode(String(addr.postalCode ?? ''));

    setFulfillmentType(
      order.fulfillmentType === 'SHOWROOM_PICKUP' ? 'SHOWROOM_PICKUP' : 'DELIVERY',
    );
    setDeliveryCompanyId(String(order.deliveryCompanyId || order.deliveryCompany?.id || ''));
    setPickupShowroomId(String(order.pickupShowroomId || order.pickupShowroom?.id || ''));
    setShippingAmount(String(Number(order.shippingAmount ?? order.shippingFee ?? 0).toFixed(3)));
    setDiscountAmount(String(Number(order.discountAmount ?? 0).toFixed(3)));
    setNotes(String(order.notes ?? ''));
    setEditReason('');

    const mappedItems: EditableOrderLine[] = Array.isArray(order.items)
      ? order.items.map((it: any) => ({
          id: it.id,
          productId: it.productId,
          variantId: it.variantId || null,
          productName: String(it.productName || it.name || 'Article'),
          variantName: String(it.variantName || ''),
          sku: String(it.sku || ''),
          unitPrice: Number(it.unitPrice || 0),
          quantity: Math.max(1, Number(it.quantity || 1)),
        }))
      : [];
    setItems(mappedItems);
  }, [isOpen, order]);

  const subtotalTnd = useMemo(
    () =>
      items.reduce(
        (sum, it) => sum + Math.max(0, Number(it.unitPrice || 0)) * Math.max(1, Number(it.quantity || 1)),
        0,
      ),
    [items],
  );
  const parsedShipping = Math.max(0, Number(shippingAmount || 0) || 0);
  const parsedDiscount = Math.min(subtotalTnd, Math.max(0, Number(discountAmount || 0) || 0));
  const totalTtc = Math.max(0, subtotalTnd - parsedDiscount + parsedShipping);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!order?.id) return;
    if (items.length === 0) {
      onError?.('La commande doit contenir au moins un article.');
      return;
    }

    setIsSaving(true);
    try {
      const payload = {
        customerName: `${firstName} ${lastName}`.trim() || undefined,
        customerPhone: phone.trim() || undefined,
        customerEmail: email.trim() || undefined,
        shippingAddress: {
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          phone: phone.trim(),
          email: email.trim(),
          street: street.trim(),
          street2: street2.trim(),
          city: city.trim(),
          state: stateGov.trim(),
          postalCode: postalCode.trim(),
          country: 'TN',
        },
        fulfillmentType,
        deliveryCompanyId: fulfillmentType === 'DELIVERY' ? deliveryCompanyId || null : null,
        pickupShowroomId: fulfillmentType === 'SHOWROOM_PICKUP' ? pickupShowroomId || null : null,
        shippingAmount: parsedShipping,
        discountAmount: parsedDiscount,
        notes: notes.trim() || null,
        editReason: editReason.trim() || undefined,
        items: items.map((it) => ({
          id: it.id,
          productId: it.productId,
          variantId: it.variantId || null,
          productName: it.productName.trim() || 'Article',
          variantName: it.variantName.trim() || null,
          sku: it.sku.trim() || undefined,
          unitPrice: Math.max(0, Number(it.unitPrice || 0)),
          quantity: Math.max(1, Math.round(Number(it.quantity || 1))),
        })),
      };

      const updated = await fetchApi<any>(`/orders/${encodeURIComponent(order.id)}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      onSaved?.(updated);
      onClose();
    } catch (err: any) {
      onError?.(err?.message || 'Impossible de modifier la commande.');
    } finally {
      setIsSaving(false);
    }
  };

  if (!order) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      type="edit"
      size="4xl"
      title={
        <div className="flex items-center gap-2.5">
          <span className="w-9 h-9 rounded-xl bg-amber-500/10 text-amber-700 border border-amber-500/20 flex items-center justify-center">
            <ShieldCheck className="w-4 h-4" />
          </span>
          <div>
            <div className="font-heading font-bold text-base text-neutral-900">
              Édition Complète Commande — {order.reference}
            </div>
            <div className="text-[11px] text-neutral-500">
              Accès exclusif ROOT &amp; SUPER_ADMIN — Localisation, articles, prix et livraison
            </div>
          </div>
        </div>
      }
      footer={
        <div className="flex items-center justify-between w-full gap-2">
          <span className="text-[11px] text-neutral-500">
            Total recalculé : <strong className="font-mono text-neutral-900">{formatTndCurrency(totalTtc)}</strong>
          </span>
          <div className="flex items-center gap-2">
            <Button type="button" variant="outline" size="sm" onClick={onClose} disabled={isSaving}>
              Annuler
            </Button>
            <Button type="submit" form="royal-order-edit-form" variant="gold" size="sm" isLoading={isSaving}>
              <Save className="w-3.5 h-3.5" />
              <span>Enregistrer les modifications</span>
            </Button>
          </div>
        </div>
      }
    >
      <form id="royal-order-edit-form" onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-5 text-xs">
        {/* 1. Localisation & Client */}
        <div className="p-4 rounded-2xl bg-[#FBF9F4] border border-[#E8DFC8] space-y-3">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-neutral-800">
            <MapPin className="w-4 h-4 text-[#C59B27]" />
            <span>Destinataire &amp; Localisation de Livraison</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <Input
              label="Prénom"
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              placeholder="Prénom"
            />
            <Input
              label="Nom"
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              placeholder="Nom"
            />
            <Input
              label="Téléphone"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="ex: 22 000 000"
            />
            <Input
              label="E-mail"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="client@exemple.tn"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3">
            <div className="lg:col-span-5">
              <Input
                label="Adresse / Rue"
                value={street}
                onChange={(e) => setStreet(e.target.value)}
                placeholder="N°, Rue, Avenue..."
              />
            </div>
            <div className="lg:col-span-3">
              <Input
                label="Ville / Délégation"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="ex: La Marsa"
              />
            </div>
            <div className="lg:col-span-2">
              <Select
                label="Gouvernorat"
                value={stateGov}
                onChange={(e) => setStateGov(e.target.value)}
              >
                {!TUNISIA_GOVERNORATES.includes(stateGov) && stateGov && (
                  <option value={stateGov}>{stateGov}</option>
                )}
                {TUNISIA_GOVERNORATES.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </Select>
            </div>
            <div className="lg:col-span-2">
              <Input
                label="Code Postal"
                value={postalCode}
                onChange={(e) => setPostalCode(e.target.value)}
                placeholder="1000"
              />
            </div>
          </div>

          <Input
            label="Complément d'adresse / Repère"
            value={street2}
            onChange={(e) => setStreet2(e.target.value)}
            placeholder="Immeuble, étage, point de repère..."
          />
        </div>

        {/* 2. Mode & Frais de Livraison */}
        <div className="p-4 rounded-2xl bg-neutral-50 border border-neutral-200 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-neutral-800">
              <Truck className="w-4 h-4 text-[#C59B27]" />
              <span>Livraison &amp; Transporteur</span>
            </div>
            <div className="inline-flex rounded-xl border border-neutral-200 bg-white p-0.5">
              <button
                type="button"
                onClick={() => setFulfillmentType('DELIVERY')}
                className={`px-3 py-1 rounded-lg text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer transition ${
                  fulfillmentType === 'DELIVERY'
                    ? 'bg-[#C59B27] text-white'
                    : 'text-neutral-600 hover:bg-neutral-50'
                }`}
              >
                <Truck className="w-3.5 h-3.5" />
                <span>Livraison</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setFulfillmentType('SHOWROOM_PICKUP');
                  setShippingAmount('0.000');
                }}
                className={`px-3 py-1 rounded-lg text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer transition ${
                  fulfillmentType === 'SHOWROOM_PICKUP'
                    ? 'bg-[#C59B27] text-white'
                    : 'text-neutral-600 hover:bg-neutral-50'
                }`}
              >
                <Store className="w-3.5 h-3.5" />
                <span>Retrait Showroom</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
            <div className="sm:col-span-5">
              {fulfillmentType === 'DELIVERY' ? (
                <Select
                  label="Société de Livraison"
                  value={deliveryCompanyId}
                  onChange={(e) => setDeliveryCompanyId(e.target.value)}
                >
                  <option value="">— Non assignée / Transporteur standard —</option>
                  {companies.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.defaultMethod} • {Number(c.fixedPrice || 0).toFixed(3)} TND)
                    </option>
                  ))}
                </Select>
              ) : (
                <Select
                  label="Showroom de Retrait"
                  value={pickupShowroomId}
                  onChange={(e) => setPickupShowroomId(e.target.value)}
                >
                  <option value="">— Sélectionner un showroom —</option>
                  {showrooms.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.code})
                    </option>
                  ))}
                </Select>
              )}
            </div>

            <div className="sm:col-span-4">
              <Input
                label="Frais de Livraison (TND)"
                type="number"
                step="0.001"
                min="0"
                value={shippingAmount}
                onChange={(e) => setShippingAmount(e.target.value)}
              />
            </div>

            <div className="sm:col-span-3">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="w-full h-10 text-xs border-emerald-200 bg-emerald-50/70 text-emerald-700 hover:bg-emerald-100"
                onClick={() => setShippingAmount('0.000')}
              >
                Offrir Livraison (0.000 TND)
              </Button>
            </div>
          </div>
        </div>

        {/* 3. Articles & Prix */}
        <div className="p-4 rounded-2xl bg-white border border-neutral-200 space-y-3">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-neutral-800">
            <Package className="w-4 h-4 text-[#C59B27]" />
            <span>Articles, Prix Unitaires &amp; Remise ({items.length})</span>
          </div>

          <div className="space-y-2.5">
            {items.map((it, idx) => {
              const lineTotal =
                Math.max(0, Number(it.unitPrice || 0)) * Math.max(1, Number(it.quantity || 1));
              return (
                <div
                  key={it.id || idx}
                  className="p-3 rounded-xl bg-neutral-50 border border-neutral-200 grid grid-cols-1 md:grid-cols-12 gap-2.5 items-end"
                >
                  <div className="md:col-span-5">
                    <Input
                      label={`Article #${idx + 1} (${it.sku || 'SKU'})`}
                      value={it.productName}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((row, rIdx) =>
                            rIdx === idx ? { ...row, productName: e.target.value } : row,
                          ),
                        )
                      }
                    />
                  </div>
                  <div className="md:col-span-2">
                    <Input
                      label="Prix Unit. (TND)"
                      type="number"
                      step="0.001"
                      min="0"
                      value={String(it.unitPrice)}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((row, rIdx) =>
                            rIdx === idx
                              ? { ...row, unitPrice: Math.max(0, Number(e.target.value || 0)) }
                              : row,
                          ),
                        )
                      }
                    />
                  </div>
                  <div className="md:col-span-2">
                    <Input
                      label="Quantité"
                      type="number"
                      step="1"
                      min="1"
                      value={String(it.quantity)}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((row, rIdx) =>
                            rIdx === idx
                              ? { ...row, quantity: Math.max(1, Math.round(Number(e.target.value || 1))) }
                              : row,
                          ),
                        )
                      }
                    />
                  </div>
                  <div className="md:col-span-2 text-right pb-2">
                    <div className="text-[10px] font-bold uppercase text-neutral-400">Total Ligne</div>
                    <div className="font-mono font-bold text-neutral-900 text-xs">
                      {formatTndCurrency(lineTotal)}
                    </div>
                  </div>
                  <div className="md:col-span-1 flex justify-end pb-1">
                    {items.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setItems((prev) => prev.filter((_, rIdx) => rIdx !== idx))}
                        className="p-2 rounded-lg text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200 cursor-pointer"
                        title="Retirer cette ligne"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 pt-2 items-end">
            <div className="md:col-span-3">
              <Input
                label="Remise Globale (TND)"
                type="number"
                step="0.001"
                min="0"
                value={discountAmount}
                onChange={(e) => setDiscountAmount(e.target.value)}
              />
            </div>
            <div className="md:col-span-4">
              <Input
                label="Note / Instructions"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Instructions client ou livreur..."
              />
            </div>
            <div className="md:col-span-5">
              <Input
                label="Motif de la modification (Journal Audit)"
                value={editReason}
                onChange={(e) => setEditReason(e.target.value)}
                placeholder="Ex: Changement adresse vers Sousse + livraison offerte"
              />
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-[#FBF9F4] border border-[#E8DFC8] flex flex-wrap items-center justify-between gap-3 font-mono text-xs">
            <div className="flex items-center gap-2 text-neutral-700">
              <Receipt className="w-4 h-4 text-[#C59B27]" />
              <span>Sous-total : <strong>{formatTndCurrency(subtotalTnd)}</strong></span>
              <span>• Remise : <strong className="text-emerald-700">-{formatTndCurrency(parsedDiscount)}</strong></span>
              <span>• Livraison : <strong>{parsedShipping > 0 ? formatTndCurrency(parsedShipping) : '0.000 TND'}</strong></span>
            </div>
            <div className="text-sm font-bold text-neutral-900">
              Total Net TTC : {formatTndCurrency(totalTtc)}
            </div>
          </div>
        </div>
      </form>
    </Modal>
  );
}
