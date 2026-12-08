'use client';

import React, { useEffect, useState } from 'react';
import { Bookmark, Plus, X } from 'lucide-react';
import { useUxConfig } from '@/lib/ux-config';

export interface FilterPresetItem<T = Record<string, string>> {
  id: string;
  label: string;
  filters: T;
  builtIn?: boolean;
}

export function SavedFilterPresetsBar<T extends Record<string, string>>({
  scopeKey,
  defaultPresets,
  currentFilters,
  onApplyPreset,
}: {
  scopeKey: string;
  defaultPresets: FilterPresetItem<T>[];
  currentFilters: T;
  onApplyPreset: (filters: T) => void;
}) {
  const ux = useUxConfig();
  const storageKey = `royal_filter_presets_${scopeKey}`;
  const [customPresets, setCustomPresets] = useState<FilterPresetItem<T>[]>([]);
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState('');

  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setCustomPresets(parsed);
      }
    } catch {
      // ignore storage errors
    }
  }, [storageKey]);

  if (!ux.savedFilterPresets?.enabled) return null;

  const allPresets = [...defaultPresets, ...customPresets];

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const label = newName.trim();
    if (!label) return;
    const item: FilterPresetItem<T> = {
      id: `pst_${Date.now()}`,
      label,
      filters: currentFilters,
    };
    const next = [...customPresets, item];
    setCustomPresets(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      // ignore
    }
    setNewName('');
    setAdding(false);
  };

  const handleDelete = (id: string) => {
    const next = customPresets.filter((p) => p.id !== id);
    setCustomPresets(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-[#ECE8E0] bg-white px-3.5 py-2 text-xs">
      <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-500 mr-1">
        <Bookmark className="w-3.5 h-3.5 text-[#C59B27]" />
        <span>Vues rapides :</span>
      </div>
      {allPresets.map((p) => (
        <div
          key={p.id}
          className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 hover:border-[#C59B27] hover:bg-[#FBF8EF] px-2.5 py-1 transition-colors"
        >
          <button
            type="button"
            onClick={() => onApplyPreset(p.filters)}
            className="text-[11px] font-semibold text-slate-700 hover:text-slate-900 cursor-pointer"
          >
            {p.label}
          </button>
          {!p.builtIn && (
            <button
              type="button"
              onClick={() => handleDelete(p.id)}
              className="text-slate-400 hover:text-rose-600 cursor-pointer"
              title="Supprimer cette vue"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>
      ))}

      {adding ? (
        <form onSubmit={handleSave} className="inline-flex items-center gap-1.5">
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Nom du filtre..."
            autoFocus
            className="h-7 w-36 rounded-lg border border-slate-200 px-2 text-[11px] focus:outline-none focus:border-[#C59B27]"
          />
          <button
            type="submit"
            className="h-7 px-2.5 rounded-lg bg-slate-900 text-white text-[11px] font-bold cursor-pointer"
          >
            OK
          </button>
          <button
            type="button"
            onClick={() => setAdding(false)}
            className="h-7 px-2 text-[11px] text-slate-500 cursor-pointer"
          >
            Annuler
          </button>
        </form>
      ) : (
        <button
          type="button"
          onClick={() => setAdding(true)}
          className="inline-flex items-center gap-1 rounded-full border border-dashed border-[#C59B27]/60 px-2.5 py-1 text-[11px] font-semibold text-[#A07B16] hover:bg-[#FBF8EF] cursor-pointer"
        >
          <Plus className="w-3 h-3" />
          <span>Épingler filtre</span>
        </button>
      )}
    </div>
  );
}
