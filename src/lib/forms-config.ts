'use client';

import { useEffect, useState } from 'react';
import { fetchApi } from './api';

export type DynamicFieldType = 'text' | 'email' | 'tel' | 'textarea' | 'number' | 'select';

export interface DynamicFormField {
  key: string;
  label: string;
  labelAr?: string;
  placeholder?: string;
  type: DynamicFieldType;
  visible: boolean;
  required: boolean;
  width?: 'half' | 'full';
  isCustom?: boolean;
  options?: string[];
}

export interface DynamicFormDefinition {
  id: string;
  title: string;
  description?: string;
  fields: DynamicFormField[];
}

export interface DynamicFormsConfig {
  forms: DynamicFormDefinition[];
}

export const DEFAULT_FORMS_CONFIG: DynamicFormsConfig = {
  forms: [
    {
      id: 'quickOrder',
      title: 'Commande Rapide (Fiche Produit)',
      description: 'Formulaire express affiché sur la fiche article et dans la modale Achat Rapide.',
      fields: [
        { key: 'firstName', label: 'Prénom', labelAr: 'الاسم', placeholder: 'Votre prénom', type: 'text', visible: true, required: true, width: 'half' },
        { key: 'lastName', label: 'Nom', labelAr: 'اللقب', placeholder: 'Votre nom', type: 'text', visible: true, required: true, width: 'half' },
        { key: 'phone', label: 'Téléphone', labelAr: 'رقم الهاتف', placeholder: '+216 XX XXX XXX', type: 'tel', visible: true, required: true, width: 'full' },
        { key: 'email', label: 'E-mail', labelAr: 'البريد الإلكتروني', placeholder: 'exemple@email.com', type: 'email', visible: false, required: false, width: 'full' },
        { key: 'state', label: 'Gouvernorat', labelAr: 'الولاية', placeholder: 'Sélectionnez votre gouvernorat', type: 'text', visible: false, required: false, width: 'half' },
        { key: 'city', label: 'Ville / Délégation', labelAr: 'المدينة', placeholder: 'Votre ville', type: 'text', visible: false, required: false, width: 'half' },
        { key: 'street', label: 'Adresse détaillée', labelAr: 'العنوان', placeholder: 'Rue, numéro, repère...', type: 'text', visible: false, required: false, width: 'full' },
        { key: 'notes', label: 'Note de livraison', labelAr: 'ملاحظة', placeholder: 'Instructions éventuelles...', type: 'textarea', visible: false, required: false, width: 'full' },
      ],
    },
    {
      id: 'checkout',
      title: 'Checkout Panier',
      description: 'Champs du tunnel de validation finale de commande (/checkout).',
      fields: [
        { key: 'firstName', label: 'Prénom', labelAr: 'الاسم', placeholder: 'Votre prénom', type: 'text', visible: true, required: true, width: 'half' },
        { key: 'lastName', label: 'Nom', labelAr: 'اللقب', placeholder: 'Votre nom', type: 'text', visible: true, required: true, width: 'half' },
        { key: 'phone', label: 'Téléphone', labelAr: 'رقم الهاتف', placeholder: '+216 XX XXX XXX', type: 'tel', visible: true, required: true, width: 'half' },
        { key: 'email', label: 'E-mail', labelAr: 'البريد الإلكتروني', placeholder: 'client@email.com', type: 'email', visible: true, required: false, width: 'half' },
        { key: 'state', label: 'Gouvernorat', labelAr: 'الولاية', placeholder: 'Gouvernorat', type: 'text', visible: true, required: true, width: 'half' },
        { key: 'city', label: 'Ville', labelAr: 'المدينة', placeholder: 'Ville / Délégation', type: 'text', visible: true, required: true, width: 'half' },
        { key: 'street', label: 'Adresse', labelAr: 'العنوان', placeholder: 'Rue, résidence...', type: 'text', visible: true, required: true, width: 'full' },
        { key: 'postalCode', label: 'Code Postal', labelAr: 'الترقيم البريدي', placeholder: 'Ex: 5100', type: 'text', visible: true, required: false, width: 'half' },
        { key: 'notes', label: 'Instructions de livraison', labelAr: 'ملاحظات التوصيل', placeholder: 'Disponibilité, étage...', type: 'textarea', visible: true, required: false, width: 'full' },
      ],
    },
    {
      id: 'contact',
      title: 'Formulaire Contact',
      description: 'Page publique /contact pour les demandes clients et SAV.',
      fields: [
        { key: 'fullName', label: 'Nom Complet', labelAr: 'الاسم الكامل', placeholder: 'Ex: Ahmed Ben Ali', type: 'text', visible: true, required: true, width: 'half' },
        { key: 'phone', label: 'Téléphone', labelAr: 'رقم الهاتف', placeholder: '+216 XX XXX XXX', type: 'tel', visible: true, required: true, width: 'half' },
        { key: 'email', label: 'E-mail', labelAr: 'البريد الإلكتروني', placeholder: 'vous@exemple.tn', type: 'email', visible: true, required: false, width: 'full' },
        { key: 'subject', label: 'Objet', labelAr: 'الموضوع', placeholder: "Demande d'information, SAV...", type: 'text', visible: true, required: true, width: 'full' },
        { key: 'message', label: 'Message', labelAr: 'الرسالة', placeholder: 'Décrivez votre besoin...', type: 'textarea', visible: true, required: true, width: 'full' },
      ],
    },
    {
      id: 'newsletter',
      title: 'Inscription Newsletter',
      description: 'Collecte d’abonnés dans le footer et les sections marketing.',
      fields: [
        { key: 'email', label: 'Adresse E-mail', labelAr: 'البريد الإلكتروني', placeholder: 'votre@email.com', type: 'email', visible: true, required: true, width: 'full' },
        { key: 'firstName', label: 'Prénom', labelAr: 'الاسم', placeholder: 'Votre prénom', type: 'text', visible: false, required: false, width: 'half' },
        { key: 'phone', label: 'Téléphone WhatsApp', labelAr: 'واتساب', placeholder: '+216 XX XXX XXX', type: 'tel', visible: false, required: false, width: 'half' },
      ],
    },
    {
      id: 'review',
      title: 'Avis Client (Produit)',
      description: 'Formulaire d’avis et notation sur les fiches articles.',
      fields: [
        { key: 'authorName', label: 'Nom affiché', labelAr: 'الاسم', placeholder: 'Votre nom', type: 'text', visible: true, required: true, width: 'half' },
        { key: 'body', label: 'Commentaire', labelAr: 'التعليق', placeholder: 'Partagez votre expérience...', type: 'textarea', visible: true, required: true, width: 'full' },
      ],
    },
    {
      id: 'trackOrder',
      title: 'Suivi de Commande',
      description: 'Formulaire public /track-order.',
      fields: [
        { key: 'reference', label: 'Référence Commande', labelAr: 'مرجع الطلب', placeholder: 'CMD-...', type: 'text', visible: true, required: true, width: 'half' },
        { key: 'contact', label: 'Téléphone ou E-mail', labelAr: 'الهاتف أو البريد', placeholder: '+216... ou email', type: 'text', visible: true, required: true, width: 'half' },
      ],
    },
    {
      id: 'register',
      title: 'Inscription Client',
      description: 'Formulaire de création de compte client (/register).',
      fields: [
        { key: 'firstName', label: 'Prénom', labelAr: 'الاسم', placeholder: 'Prénom', type: 'text', visible: true, required: true, width: 'half' },
        { key: 'lastName', label: 'Nom', labelAr: 'اللقب', placeholder: 'Nom', type: 'text', visible: true, required: true, width: 'half' },
        { key: 'email', label: 'E-mail', labelAr: 'البريد الإلكتروني', placeholder: 'client@email.com', type: 'email', visible: true, required: true, width: 'full' },
        { key: 'phone', label: 'Téléphone', labelAr: 'رقم الهاتف', placeholder: '+216 XX XXX XXX', type: 'tel', visible: true, required: false, width: 'full' },
      ],
    },
  ],
};

export function mergeFormsConfig(raw?: Partial<DynamicFormsConfig> | null): DynamicFormsConfig {
  const incoming = Array.isArray(raw?.forms) ? raw!.forms : [];
  const merged = DEFAULT_FORMS_CONFIG.forms.map((defForm) => {
    const found = incoming.find((f) => f?.id === defForm.id);
    if (!found) return defForm;
    const foundFields = Array.isArray(found.fields) ? found.fields : [];
    const baseKeys = new Set(defForm.fields.map((f) => f.key));
    const mergedBase = defForm.fields.map((df) => {
      const ov = foundFields.find((f) => f?.key === df.key);
      return ov ? { ...df, ...ov } : df;
    });
    const customFields = foundFields.filter((f) => f?.key && !baseKeys.has(f.key));
    return {
      ...defForm,
      ...found,
      fields: [...mergedBase, ...customFields],
    };
  });
  const defIds = new Set(DEFAULT_FORMS_CONFIG.forms.map((f) => f.id));
  const extraForms = incoming.filter((f) => f?.id && !defIds.has(f.id));
  return { forms: [...merged, ...extraForms] };
}

export function getFormFields(config: DynamicFormsConfig, formId: string): DynamicFormField[] {
  const form = config.forms.find((f) => f.id === formId) || DEFAULT_FORMS_CONFIG.forms.find((f) => f.id === formId);
  return form?.fields || [];
}

let cachedFormsConfig: DynamicFormsConfig | null = null;
let cachedFormsConfigTs = 0;
let inFlightFormsPromise: Promise<DynamicFormsConfig | null> | null = null;
const FORMS_TTL_MS = 60_000;

function fetchSharedFormsConfig(): Promise<DynamicFormsConfig | null> {
  const now = Date.now();
  if (cachedFormsConfig && now - cachedFormsConfigTs < FORMS_TTL_MS) {
    return Promise.resolve(cachedFormsConfig);
  }
  if (!inFlightFormsPromise) {
    inFlightFormsPromise = fetchApi('/storefront-cms/public-forms-config', { cache: 'no-store' })
      .then((res: any) => {
        const payload = res?.data ?? res;
        if (payload && Array.isArray(payload.forms)) {
          const merged = mergeFormsConfig(payload);
          cachedFormsConfig = merged;
          cachedFormsConfigTs = Date.now();
          return merged;
        }
        return null;
      })
      .catch(() => null)
      .finally(() => {
        inFlightFormsPromise = null;
      });
  }
  return inFlightFormsPromise;
}

export function useFormsConfig() {
  const [formsConfig, setFormsConfig] = useState<DynamicFormsConfig>(cachedFormsConfig || DEFAULT_FORMS_CONFIG);

  useEffect(() => {
    let active = true;
    fetchSharedFormsConfig().then((merged) => {
      if (!active || !merged) return;
      setFormsConfig(merged);
    });
    return () => {
      active = false;
    };
  }, []);

  return formsConfig;
}
