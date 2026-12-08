'use client';

import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  FileText,
  Plus,
  RotateCcw,
  Save,
  Trash2,
} from 'lucide-react';
import { Breadcrumb, Button, Input, Select, Toggle } from '@/components/ui';
import { fetchApi } from '@/lib/api';
import {
  DEFAULT_FORMS_CONFIG,
  DynamicFieldType,
  DynamicFormField,
  DynamicFormsConfig,
  mergeFormsConfig,
} from '@/lib/forms-config';

export default function RootFormsManagerPage() {
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);
  const addToast = (msg: string, type: 'success' | 'error') => {
    setToast({ type: type === 'success' ? 'ok' : 'err', msg });
    setTimeout(() => setToast(null), 4000);
  };
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [cfg, setCfg] = useState<DynamicFormsConfig>(DEFAULT_FORMS_CONFIG);
  const [activeTabId, setActiveTabId] = useState<string>('quickOrder');
  const [newFormTitle, setNewFormTitle] = useState('');
  const [addingForm, setAddingForm] = useState(false);

  useEffect(() => {
    let active = true;
    fetchApi('/storefront-cms/sys-config/formsConfig')
      .then((res: any) => {
        if (!active) return;
        const val = res?.value ?? res?.data?.value ?? res?.data ?? res;
        setCfg(mergeFormsConfig(val));
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const activeForm = cfg.forms.find((f) => f.id === activeTabId) || cfg.forms[0];

  const updateActiveFormFields = (updater: (fields: DynamicFormField[]) => DynamicFormField[]) => {
    setCfg((prev) => ({
      ...prev,
      forms: prev.forms.map((f) =>
        f.id === activeForm.id ? { ...f, fields: updater(f.fields) } : f,
      ),
    }));
  };

  const handleMoveField = (index: number, dir: -1 | 1) => {
    updateActiveFormFields((fields) => {
      const target = index + dir;
      if (target < 0 || target >= fields.length) return fields;
      const copy = [...fields];
      const [moved] = copy.splice(index, 1);
      copy.splice(target, 0, moved);
      return copy;
    });
  };

  const handleAddCustomField = () => {
    const uid = `custom_${Date.now().toString(36)}`;
    updateActiveFormFields((fields) => [
      ...fields,
      {
        key: uid,
        label: 'Nouveau Champ',
        labelAr: 'حقل جديد',
        placeholder: 'Saisir une valeur...',
        type: 'text',
        visible: true,
        required: false,
        width: 'full',
        isCustom: true,
      },
    ]);
  };

  const handleAddForm = () => {
    const cleanTitle = newFormTitle.trim();
    if (!cleanTitle) return;
    const id = cleanTitle
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '') || `form_${Date.now()}`;
    if (cfg.forms.some((f) => f.id === id)) {
      addToast('Ce formulaire existe déjà.', 'error');
      return;
    }
    setCfg((prev) => ({
      ...prev,
      forms: [
        ...prev.forms,
        {
          id,
          title: cleanTitle,
          description: 'Formulaire personnalisé administré dynamiquement.',
          fields: [
            {
              key: 'fullName',
              label: 'Nom Complet',
              labelAr: 'الاسم الكامل',
              placeholder: 'Votre nom',
              type: 'text',
              visible: true,
              required: true,
              width: 'half',
              isCustom: true,
            },
            {
              key: 'phone',
              label: 'Téléphone',
              labelAr: 'رقم الهاتف',
              placeholder: '+216 XX XXX XXX',
              type: 'tel',
              visible: true,
              required: true,
              width: 'half',
              isCustom: true,
            },
          ],
        },
      ],
    }));
    setActiveTabId(id);
    setNewFormTitle('');
    setAddingForm(false);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await fetchApi('/storefront-cms/sys-config/formsConfig', {
        method: 'PUT',
        body: JSON.stringify({ value: cfg }),
      });
      addToast('Configuration des formulaires enregistrée.', 'success');
    } catch (err: any) {
      addToast(err?.message || 'Erreur lors de la sauvegarde.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 pb-16">
      <div className="bg-white rounded-2xl border border-[#E6E1D6] p-6 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-[#FBF6E8] border border-[#E6D6A6] flex items-center justify-center text-[#9A7414]">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-black text-[#1D232E]">
                Gestion Dynamique des Formulaires (ROOT)
              </h1>
              <p className="text-xs sm:text-sm text-slate-500">
                Activez, rendez obligatoires, réordonnez ou ajoutez des champs sur chaque formulaire de la boutique.
              </p>
            </div>
          </div>
          <div className="mt-3">
            <Breadcrumb
              items={[
                { label: 'Tableau de bord', href: '/dashboard' },
                { label: 'Système', href: '/dashboard/settings' },
                { label: 'Formulaires Dynamiques' },
              ]}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setAddingForm((v) => !v)}
          >
            <Plus className="w-4 h-4" />
            <span>Nouveau formulaire</span>
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setCfg(DEFAULT_FORMS_CONFIG)}
          >
            <RotateCcw className="w-4 h-4" />
            <span>Réinitialiser</span>
          </Button>
          <Button
            variant="gold"
            size="sm"
            isLoading={saving}
            onClick={handleSave}
          >
            <Save className="w-4 h-4" />
            <span>Enregistrer</span>
          </Button>
        </div>
      </div>

      {toast && (
        <div
          role="status"
          className={`rounded-2xl border px-4 py-3 text-xs font-bold shadow-sm ${
            toast.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-rose-200 bg-rose-50 text-rose-700'
          }`}
        >
          {toast.msg}
        </div>
      )}

      {addingForm && (
        <div className="bg-white rounded-2xl border border-[#E6E1D6] p-4 shadow-sm flex flex-col sm:flex-row items-end gap-3">
          <div className="flex-1 w-full">
            <Input
              label="Titre du nouveau formulaire"
              placeholder="Ex: Demande Devis B2B / SAV Express..."
              value={newFormTitle}
              onChange={(e) => setNewFormTitle(e.target.value)}
            />
          </div>
          <Button variant="gold" size="sm" onClick={handleAddForm}>
            Créer l’onglet
          </Button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Vertical Tabs Sidebar (No Scroll) */}
        <aside className="lg:col-span-3 bg-white rounded-2xl border border-[#E6E1D6] p-3 shadow-sm">
          <div className="px-2 pb-2 mb-2 border-b border-[#E6E1D6] text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
            Formulaires ({cfg.forms.length})
          </div>
          <div className="flex flex-col gap-1.5" role="tablist" aria-orientation="vertical" aria-label="Formulaires">
            {cfg.forms.map((form) => {
              const active = form.id === activeForm?.id;
              const visibleCount = form.fields.filter((f) => f.visible).length;
              return (
                <button
                  key={form.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveTabId(form.id)}
                  className={`w-full px-3.5 py-2.5 rounded-xl text-xs font-bold flex items-center justify-between gap-2 text-left transition cursor-pointer ${
                    active
                      ? 'bg-[var(--royal-primary)] text-[var(--royal-primary-text)] shadow-sm'
                      : 'bg-[#F8F9FA] text-[#1D232E] hover:bg-[#FBF6E8]'
                  }`}
                >
                  <span className="truncate">{form.title}</span>
                  <span
                    className={`shrink-0 px-1.5 py-0.5 rounded-full text-[10px] font-mono ${
                      active ? 'bg-white/25 text-current' : 'bg-white border border-[#E6E1D6] text-slate-600'
                    }`}
                  >
                    {visibleCount}/{form.fields.length}
                  </span>
                </button>
              );
            })}
          </div>
        </aside>

        <div className="lg:col-span-9">
      {loading ? (
        <div className="bg-white rounded-2xl border border-[#E6E1D6] p-10 text-center text-sm text-slate-500">
          Chargement des formulaires...
        </div>
      ) : activeForm ? (
        <div className="bg-white rounded-2xl border border-[#E6E1D6] p-6 shadow-sm space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E6E1D6] pb-4">
            <div>
              <h2 className="text-lg font-extrabold text-[#1D232E]">{activeForm.title}</h2>
              {activeForm.description && (
                <p className="text-xs text-slate-500 mt-0.5">{activeForm.description}</p>
              )}
            </div>
            <Button variant="outline" size="sm" onClick={handleAddCustomField}>
              <Plus className="w-4 h-4" />
              <span>Ajouter un champ personnalisé</span>
            </Button>
          </div>

          <div className="space-y-3">
            {activeForm.fields.map((field, idx) => (
              <div
                key={field.key}
                className={`rounded-2xl border p-4 transition ${
                  field.visible
                    ? 'border-[#E6E1D6] bg-[#FBF9F4]'
                    : 'border-neutral-200 bg-neutral-50/70 opacity-75'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                  <div className="flex items-center gap-2.5">
                    <span className="px-2 py-0.5 rounded-md bg-white border border-[#E6E1D6] font-mono text-[11px] font-bold text-slate-700">
                      {field.key}
                    </span>
                    {field.isCustom && (
                      <span className="px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-bold">
                        Personnalisé
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-slate-700">Visible</span>
                      <Toggle
                        compact
                        size="sm"
                        checked={field.visible}
                        onChange={(val) =>
                          updateActiveFormFields((fields) =>
                            fields.map((f, i) => (i === idx ? { ...f, visible: val, required: val ? f.required : false } : f)),
                          )
                        }
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-slate-700">Obligatoire</span>
                      <Toggle
                        compact
                        size="sm"
                        disabled={!field.visible}
                        checked={field.visible && field.required}
                        onChange={(val) =>
                          updateActiveFormFields((fields) =>
                            fields.map((f, i) => (i === idx ? { ...f, required: val } : f)),
                          )
                        }
                      />
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleMoveField(idx, -1)}
                        disabled={idx === 0}
                        title="Monter"
                        className="w-8 h-8 rounded-lg border border-[#E6E1D6] bg-white flex items-center justify-center text-slate-600 hover:text-[#1D232E] disabled:opacity-40 cursor-pointer"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMoveField(idx, 1)}
                        disabled={idx === activeForm.fields.length - 1}
                        title="Descendre"
                        className="w-8 h-8 rounded-lg border border-[#E6E1D6] bg-white flex items-center justify-center text-slate-600 hover:text-[#1D232E] disabled:opacity-40 cursor-pointer"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      {field.isCustom && (
                        <button
                          type="button"
                          onClick={() =>
                            updateActiveFormFields((fields) => fields.filter((_, i) => i !== idx))
                          }
                          title="Supprimer ce champ"
                          className="w-8 h-8 rounded-lg border border-rose-200 bg-rose-50 flex items-center justify-center text-rose-600 hover:bg-rose-100 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                  <Input
                    label="Libellé (FR)"
                    value={field.label}
                    onChange={(e) =>
                      updateActiveFormFields((fields) =>
                        fields.map((f, i) => (i === idx ? { ...f, label: e.target.value } : f)),
                      )
                    }
                  />
                  <Input
                    label="Libellé (AR)"
                    value={field.labelAr || ''}
                    onChange={(e) =>
                      updateActiveFormFields((fields) =>
                        fields.map((f, i) => (i === idx ? { ...f, labelAr: e.target.value } : f)),
                      )
                    }
                  />
                  <Input
                    label="Placeholder"
                    value={field.placeholder || ''}
                    onChange={(e) =>
                      updateActiveFormFields((fields) =>
                        fields.map((f, i) => (i === idx ? { ...f, placeholder: e.target.value } : f)),
                      )
                    }
                  />
                  <Select
                    label="Type"
                    value={field.type}
                    onChange={(e) =>
                      updateActiveFormFields((fields) =>
                        fields.map((f, i) =>
                          i === idx ? { ...f, type: e.target.value as DynamicFieldType } : f,
                        ),
                      )
                    }
                    options={[
                      { value: 'text', label: 'Texte' },
                      { value: 'tel', label: 'Téléphone' },
                      { value: 'email', label: 'E-mail' },
                      { value: 'number', label: 'Nombre' },
                      { value: 'textarea', label: 'Zone texte' },
                    ]}
                  />
                  <Select
                    label="Largeur"
                    value={field.width || 'full'}
                    onChange={(e) =>
                      updateActiveFormFields((fields) =>
                        fields.map((f, i) =>
                          i === idx ? { ...f, width: e.target.value as 'half' | 'full' } : f,
                        ),
                      )
                    }
                    options={[
                      { value: 'half', label: 'Demi-ligne (1/2)' },
                      { value: 'full', label: 'Pleine largeur (1/1)' },
                    ]}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : null}
        </div>
      </div>
    </div>
  );
}
