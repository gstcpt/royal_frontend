'use client';

import * as React from 'react';
import {
  CheckSquare,
  ChevronDown,
  ChevronRight,
  ChevronsDownUp,
  ChevronsUpDown,
  Eye,
  Globe,
  Layers,
  Lock,
  Search,
  ShieldCheck,
  Sparkles,
  Unlock,
  Wand2,
} from 'lucide-react';
import { Badge, Button, Toggle } from '@/components/ui';
import {
  ACTION_FRENCH_TITLES,
  applyPresetToRoleState,
  DASHBOARD_VIEW_SECTIONS,
  formatModuleLabel,
  formatPermissionFrenchTitle,
  PERMISSION_DOMAINS,
  ROLE_PRESETS,
  RolePresetId,
} from '@/lib/rbac-catalog';

export interface StudioPermissionViewMeta {
  id?: string;
  permissionCode?: string;
  viewPath: string;
  viewLabelFr: string;
  sectionKey?: string;
  sectionOrder?: number;
  actionTitleFr?: string;
  backendRoute?: string | null;
}

export interface StudioPermissionItem {
  id: string;
  code: string;
  resource: string;
  action: string;
  description?: string | null;
  actionTitleFr?: string | null;
  views?: StudioPermissionViewMeta[];
}

export interface StudioRoleItem {
  id: string;
  name: string;
  displayName: string;
  description?: string | null;
  isSystem?: boolean;
  userCount?: number;
}

interface RoleStudioPanelProps {
  role: StudioRoleItem;
  roleDisplayName: string;
  roleDescription?: string | null;
  groupedPerms: Record<string, StudioPermissionItem[]>;
  permissionViews?: StudioPermissionViewMeta[];
  rolePermSet: Set<string>;
  roleViews: string[];
  visibilityMap: Record<string, 'PUBLIC' | 'PRIVATE'>;
  actionLabels?: Record<string, string>;
  onTogglePermission: (permId: string, autoEnableViewPath?: string) => void;
  onSetModulePerms: (permIds: string[], enabled: boolean, autoEnableViewPath?: string) => void;
  onSetRoleState: (permIds: Set<string>, views: string[]) => void;
  onToggleViewRoute: (routePath: string, defaultPermIdsToEnable?: string[]) => void;
  onToggleViewSection: (routePaths: string[], enableAll: boolean) => void;
  onMakeViewPublic?: (routePath: string) => void;
}

const READ_ACTIONS = ['read', 'read_list', 'read_detail', 'view'];

const ACTION_SORT_ORDER: Record<string, number> = {
  read: 1,
  read_list: 2,
  read_detail: 3,
  view: 4,
  create: 5,
  update: 6,
  adjust: 7,
  reserve: 8,
  operate: 9,
  approve: 10,
  dispatch: 11,
  receive: 12,
  cancel: 13,
  delete: 14,
  manage: 15,
};

// Fallback module association for any view whose permissions_views row hasn't been scanned yet
const VIEW_FALLBACK_MODULES: Record<string, string[]> = {
  '/dashboard': ['reports'],
  '/dashboard/root/growth-hub': ['settings'],
  '/dashboard/root/forms': ['settings'],
  '/dashboard/root/consent-popups': ['settings'],
  '/dashboard/root/storage': ['settings'],
  '/dashboard/root/ai': ['settings'],
  '/dashboard/root/smtp': ['settings'],
  '/dashboard/root/tva': ['settings'],
  '/dashboard/root/reference-prefixes': ['settings'],
  '/dashboard/root/print-templates': ['settings'],
  '/dashboard/root/delivery-settings': ['settings', 'deliveries'],
  '/dashboard/translations': ['settings'],
  '/dashboard/seo/pixels': ['settings'],
  '/dashboard/settings': ['settings'],
  '/dashboard/section/users': ['users'],
};

export function RoleStudioPanel({
  role,
  roleDisplayName,
  roleDescription,
  groupedPerms,
  permissionViews = [],
  rolePermSet,
  roleViews,
  visibilityMap,
  actionLabels = ACTION_FRENCH_TITLES,
  onTogglePermission,
  onSetModulePerms,
  onSetRoleState,
  onToggleViewRoute,
  onToggleViewSection,
  onMakeViewPublic,
}: RoleStudioPanelProps) {
  const [studioTab, setStudioTab] = React.useState<'unified' | 'modules'>('unified');
  const [searchQuery, setSearchQuery] = React.useState('');
  const [openSections, setOpenSections] = React.useState<Record<string, boolean>>({});
  const [openViews, setOpenViews] = React.useState<Record<string, boolean>>({});
  const [activeSectionFilter, setActiveSectionFilter] = React.useState<string>('ALL');

  const isRootRole = role.name === 'ROOT';
  const roleViewsSet = React.useMemo(() => new Set(roleViews), [roleViews]);
  const allModulesList = React.useMemo(
    () => Object.keys(groupedPerms).sort((a, b) => a.localeCompare(b)),
    [groupedPerms],
  );

  // Build View -> Deduplicated Sorted Functions map using SQL permissions_views + module fallbacks
  const permsByViewPath = React.useMemo(() => {
    const map = new Map<string, Array<StudioPermissionItem & { moduleName: string }>>();
    const seenPerView = new Map<string, Set<string>>();

    const pushPerm = (viewPath: string, perm: StudioPermissionItem, moduleName: string) => {
      if (!viewPath || !perm?.id) return;
      const seen = seenPerView.get(viewPath) || new Set<string>();
      if (seen.has(perm.id)) return;
      seen.add(perm.id);
      seenPerView.set(viewPath, seen);
      const list = map.get(viewPath) || [];
      list.push({ ...perm, moduleName });
      map.set(viewPath, list);
    };

    for (const [modName, modPerms] of Object.entries(groupedPerms)) {
      for (const perm of modPerms) {
        for (const v of perm.views || []) {
          if (v?.viewPath) pushPerm(v.viewPath, perm, modName);
        }
      }
    }

    for (const [viewPath, modNames] of Object.entries(VIEW_FALLBACK_MODULES)) {
      if ((map.get(viewPath)?.length || 0) === 0) {
        for (const modName of modNames) {
          for (const perm of groupedPerms[modName] || []) {
            pushPerm(viewPath, perm, modName);
          }
        }
      }
    }

    for (const [viewPath, list] of map.entries()) {
      list.sort((a, b) => {
        const oa = ACTION_SORT_ORDER[a.action] ?? 50;
        const ob = ACTION_SORT_ORDER[b.action] ?? 50;
        if (oa !== ob) return oa - ob;
        return a.code.localeCompare(b.code);
      });
      map.set(viewPath, list);
    }

    return map;
  }, [groupedPerms]);

  // Index backend route hints from permissionViews
  const viewMetaByPath = React.useMemo(() => {
    const map = new Map<string, { backendRoutes: Set<string> }>();
    for (const pv of permissionViews) {
      if (!pv?.viewPath) continue;
      const cur = map.get(pv.viewPath) || { backendRoutes: new Set() };
      if (pv.backendRoute) {
        pv.backendRoute
          .split('|')
          .map((s) => s.trim())
          .filter(Boolean)
          .forEach((ep) => cur.backendRoutes.add(ep));
      }
      map.set(pv.viewPath, cur);
    }
    return map;
  }, [permissionViews]);

  // Canonical 1..13 Sections combining Views -> Functions & Fallback Modules
  const canonicalSections = React.useMemo(() => {
    const knownSet = new Set(PERMISSION_DOMAINS.flatMap((d) => d.modules));
    const customModules = allModulesList.filter((m) => !knownSet.has(m));
    const viewBySectionId = new Map(DASHBOARD_VIEW_SECTIONS.map((s) => [s.id, s]));

    const ordered = PERMISSION_DOMAINS.map((dom) => {
      const viewSec = viewBySectionId.get(dom.id);
      return {
        order: dom.order,
        id: dom.id,
        label: dom.label,
        description: dom.description,
        modules: dom.modules.filter((m) => Boolean(groupedPerms[m]?.length)),
        routes: viewSec?.routes || [],
      };
    });

    if (customModules.length > 0) {
      ordered.push({
        order: 14,
        id: 'custom',
        label: '14. Modules personnalisés',
        description: 'Modules ajoutés manuellement ou spécifiques.',
        modules: customModules,
        routes: [],
      });
    }

    return ordered;
  }, [allModulesList, groupedPerms]);

  const visibleSections = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return canonicalSections
      .filter((sec) => activeSectionFilter === 'ALL' || sec.id === activeSectionFilter)
      .map((sec) => {
        if (!q) return sec;
        const secMatches =
          sec.label.toLowerCase().includes(q) || sec.description.toLowerCase().includes(q);
        if (secMatches) return sec;

        const matchingRoutes = sec.routes.filter((r) => {
          if (r.label.toLowerCase().includes(q) || r.path.toLowerCase().includes(q)) return true;
          const vPerms = permsByViewPath.get(r.path) || [];
          return vPerms.some(
            (p) =>
              p.code.toLowerCase().includes(q) ||
              formatPermissionFrenchTitle(p.moduleName, p.action, p.actionTitleFr)
                .toLowerCase()
                .includes(q),
          );
        });

        const matchingModules = sec.modules.filter((m) => {
          if (m.toLowerCase().includes(q) || formatModuleLabel(m).toLowerCase().includes(q)) {
            return true;
          }
          return (groupedPerms[m] || []).some(
            (p) =>
              p.code.toLowerCase().includes(q) ||
              formatPermissionFrenchTitle(m, p.action, p.actionTitleFr).toLowerCase().includes(q),
          );
        });

        return {
          ...sec,
          modules: matchingModules,
          routes: matchingRoutes,
        };
      })
      .filter((sec) => sec.modules.length > 0 || sec.routes.length > 0);
  }, [canonicalSections, activeSectionFilter, searchQuery, groupedPerms, permsByViewPath]);

  const toggleAccordion = (sectionId: string) => {
    setOpenSections((prev) => ({ ...prev, [sectionId]: !prev[sectionId] }));
  };

  const toggleViewCard = (viewPath: string) => {
    setOpenViews((prev) => ({ ...prev, [viewPath]: prev[viewPath] === false }));
  };

  const anySectionExpanded = React.useMemo(
    () => visibleSections.some((s) => Boolean(openSections[s.id])),
    [visibleSections, openSections],
  );

  const toggleExpandAll = () => {
    const nextState: Record<string, boolean> = {};
    const targetOpen = !anySectionExpanded;
    for (const s of canonicalSections) {
      nextState[s.id] = targetOpen;
    }
    setOpenSections(nextState);
  };

  const handleApplyPreset = (presetId: RolePresetId) => {
    if (isRootRole) return;
    const next = applyPresetToRoleState(presetId, groupedPerms, rolePermSet, roleViews);
    onSetRoleState(next.permIds, next.views);
  };

  return (
    <div className="bg-white rounded-3xl border border-[#E6E1D6] shadow-xs overflow-hidden">
      {/* Top Studio Header */}
      <div className="p-5 bg-[#FBF9F4] border-b border-[#E6E1D6] space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#9A7414]">
                Configuration par Rôle : Section → Vues → Fonctions
              </span>
              {isRootRole ? (
                <Badge variant="warning" size="sm">
                  <ShieldCheck className="w-3 h-3 mr-1" />
                  ROOT Verrouillé (100% Accès)
                </Badge>
              ) : (
                <Badge variant="neutral" size="sm">
                  {roleViews.length} vues accessibles · {rolePermSet.size} fonctions actives
                </Badge>
              )}
            </div>
            <h2 className="text-lg font-heading font-black text-[#1D232E]">{roleDisplayName}</h2>
            <p className="text-xs text-slate-500">
              {roleDescription ? `${roleDescription} — ` : ''}
              Activer une fonction dans une vue rend automatiquement cette vue accessible au rôle.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#C59B27] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Rechercher vue, URL ou fonction..."
                className="pl-9 pr-3 py-2 rounded-xl bg-white border border-[#E6E1D6] text-xs w-64 focus:outline-none focus:border-[#C59B27]"
              />
            </div>

            <div className="inline-flex p-1 rounded-xl bg-white border border-[#E6E1D6]">
              <button
                type="button"
                onClick={() => setStudioTab('unified')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer ${
                  studioTab === 'unified'
                    ? 'bg-[var(--royal-primary)] text-white shadow-2xs'
                    : 'text-slate-600 hover:text-[#1D232E]'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Sections → Vues → Fonctions</span>
              </button>
              <button
                type="button"
                onClick={() => setStudioTab('modules')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer ${
                  studioTab === 'modules'
                    ? 'bg-[var(--royal-primary)] text-white shadow-2xs'
                    : 'text-slate-600 hover:text-[#1D232E]'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Par Modules ({allModulesList.length})</span>
              </button>
            </div>
          </div>
        </div>

        {/* One-Click Presets Row */}
        {!isRootRole && (
          <div className="pt-3 border-t border-[#E6E1D6]/80 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#9A7414] mr-1">
              <Wand2 className="w-3.5 h-3.5" />
              <span>Modèles rapides (1 clic) :</span>
            </span>
            {ROLE_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => handleApplyPreset(preset.id)}
                title={preset.summary}
                className={`px-2.5 py-1 rounded-xl border text-[11px] font-bold transition cursor-pointer ${
                  preset.tone === 'gold'
                    ? 'bg-[#FBF6E8] border-[#C59B27]/60 text-[#8C6400] hover:bg-[#F3E9C9]'
                    : preset.tone === 'emerald'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100'
                      : preset.tone === 'rose'
                        ? 'bg-rose-50 border-rose-200 text-rose-700 hover:bg-rose-100'
                        : 'bg-white border-[#E6E1D6] text-slate-700 hover:border-[#C59B27]'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* TAB 1: SECTION -> VIEWS -> FUNCTIONS TREE */}
      {studioTab === 'unified' && (
        <div className="p-5 space-y-4">
          {/* Section Filter Pills + Expand/Collapse */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setActiveSectionFilter('ALL')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                  activeSectionFilter === 'ALL'
                    ? 'bg-[#1D232E] text-white border-[#1D232E]'
                    : 'bg-[#F8F9FA] text-slate-600 border-[#E6E1D6] hover:border-[#C59B27]'
                }`}
              >
                Toutes les sections ({canonicalSections.length})
              </button>
              {canonicalSections.map((sec) => {
                const secViewsCount = sec.routes.filter((r) => isRootRole || roleViewsSet.has(r.path)).length;
                return (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => {
                      setActiveSectionFilter(sec.id);
                      setOpenSections((prev) => ({ ...prev, [sec.id]: true }));
                    }}
                    className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition cursor-pointer inline-flex items-center gap-1.5 ${
                      activeSectionFilter === sec.id
                        ? 'bg-[var(--royal-primary)] text-white border-[var(--royal-primary)]'
                        : 'bg-white text-slate-600 border-[#E6E1D6] hover:border-[#C59B27]'
                    }`}
                  >
                    <span>{sec.label}</span>
                    <span className="text-[10px] opacity-80">
                      {secViewsCount}/{sec.routes.length}
                    </span>
                  </button>
                );
              })}
            </div>

            <Button variant="outline" size="sm" onClick={toggleExpandAll} className="shrink-0">
              {anySectionExpanded ? (
                <>
                  <ChevronsDownUp className="w-3.5 h-3.5 text-[#C59B27]" />
                  <span>Tout replier</span>
                </>
              ) : (
                <>
                  <ChevronsUpDown className="w-3.5 h-3.5 text-[#C59B27]" />
                  <span>Tout déplier</span>
                </>
              )}
            </Button>
          </div>

          {/* Hierarchical Sections -> Views -> Functions */}
          <div className="space-y-3">
            {visibleSections.map((sec) => {
              const routePaths = sec.routes.map((r) => r.path);
              const enabledViewsCount = isRootRole
                ? routePaths.length
                : routePaths.filter((p) => roleViewsSet.has(p)).length;
              const allViewsChecked =
                routePaths.length > 0 && enabledViewsCount === routePaths.length;

              const sectionPerms = Array.from(
                new Map(
                  sec.routes
                    .flatMap((r) => permsByViewPath.get(r.path) || [])
                    .map((p) => [p.id, p]),
                ).values(),
              );
              const enabledPermsCount = isRootRole
                ? sectionPerms.length
                : sectionPerms.filter((p) => rolePermSet.has(p.id)).length;

              const isExpanded = Boolean(openSections[sec.id]) || Boolean(searchQuery.trim());

              return (
                <div
                  key={sec.id}
                  className={`rounded-2xl border transition overflow-hidden ${
                    isExpanded
                      ? 'border-[#C59B27]/60 bg-white shadow-xs'
                      : 'border-[#E6E1D6] bg-white hover:border-[#C59B27]/50'
                  }`}
                >
                  {/* Section Accordion Header */}
                  <div className="px-4 py-3 bg-[#FBF9F4] flex flex-col md:flex-row md:items-center justify-between gap-2.5">
                    <button
                      type="button"
                      onClick={() => toggleAccordion(sec.id)}
                      aria-expanded={isExpanded}
                      className="flex items-start sm:items-center gap-3 text-left min-w-0 flex-1 cursor-pointer"
                    >
                      <span className="w-7 h-7 rounded-xl bg-white border border-[#E6E1D6] flex items-center justify-center text-[#9A7414] shrink-0">
                        {isExpanded ? (
                          <ChevronDown className="w-4 h-4" />
                        ) : (
                          <ChevronRight className="w-4 h-4" />
                        )}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="text-sm font-black text-[#1D232E]">{sec.label}</h3>
                          <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-white border border-[#E6E1D6] text-slate-700 font-bold">
                            {enabledViewsCount}/{routePaths.length} vues
                          </span>
                          {sectionPerms.length > 0 && (
                            <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-white border border-[#E6D6A6] text-[#9A7414] font-bold">
                              {enabledPermsCount}/{sectionPerms.length} fonctions
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500 mt-0.5 truncate">
                          {sec.description}
                        </p>
                      </div>
                    </button>

                    {!isRootRole && routePaths.length > 0 && (
                      <div className="flex items-center gap-2 shrink-0 pl-10 md:pl-0">
                        <button
                          type="button"
                          onClick={() => {
                            onToggleViewSection(routePaths, true);
                            const safePerms = sectionPerms
                              .filter((p) => p.action !== 'delete' && p.action !== 'manage')
                              .map((p) => p.id);
                            if (safePerms.length > 0) {
                              onSetModulePerms(safePerms, true);
                            }
                          }}
                          className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 text-[11px] font-bold cursor-pointer"
                        >
                          + Tout sans Supprimer
                        </button>
                        <div className="inline-flex items-center gap-1.5 pl-2 border-l border-[#E6E1D6]">
                          <span className="text-[10px] font-bold text-slate-500">Toutes vues</span>
                          <Toggle
                            compact
                            size="sm"
                            checked={allViewsChecked}
                            onChange={() => onToggleViewSection(routePaths, !allViewsChecked)}
                            ariaLabel={`Basculer toutes les vues ${sec.label}`}
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Views List inside this Section */}
                  {isExpanded && (
                    <div className="p-4 space-y-3 border-t border-[#E6E1D6] bg-[#FCFBF8]">
                      {sec.routes.length === 0 ? (
                        <p className="text-xs text-slate-400">Aucune vue dans cette section.</p>
                      ) : (
                        sec.routes.map((route) => {
                          const isGlobalPrivate = visibilityMap[route.path] === 'PRIVATE';
                          const isVisibilityRoute = route.path === '/dashboard/root/visibility';
                          const viewActive = isRootRole || roleViewsSet.has(route.path);
                          const viewFunctions = permsByViewPath.get(route.path) || [];
                          const enabledFuncsCount = isRootRole
                            ? viewFunctions.length
                            : viewFunctions.filter((p) => rolePermSet.has(p.id)).length;
                          const readPermIds = viewFunctions
                            .filter((p) => READ_ACTIONS.includes(p.action))
                            .map((p) => p.id);
                          const viewOpen = openViews[route.path] !== false;
                          const routeMeta = viewMetaByPath.get(route.path);

                          return (
                            <div
                              key={route.path}
                              className={`rounded-2xl border bg-white transition overflow-hidden ${
                                viewActive
                                  ? 'border-[#C59B27]/55 shadow-2xs'
                                  : 'border-[#E6E1D6] opacity-90'
                              }`}
                            >
                              {/* View Header Row */}
                              <div className="px-4 py-3 bg-[#F8F9FA]/75 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                                <button
                                  type="button"
                                  onClick={() => toggleViewCard(route.path)}
                                  className="flex items-start sm:items-center gap-2.5 text-left min-w-0 flex-1 cursor-pointer"
                                >
                                  <span className="w-6 h-6 rounded-lg bg-white border border-[#E6E1D6] flex items-center justify-center text-slate-500 shrink-0 mt-0.5 sm:mt-0">
                                    {viewOpen ? (
                                      <ChevronDown className="w-3.5 h-3.5" />
                                    ) : (
                                      <ChevronRight className="w-3.5 h-3.5" />
                                    )}
                                  </span>
                                  <div className="min-w-0 flex-1">
                                    <div className="flex items-center gap-2 flex-wrap">
                                      <span className="text-xs sm:text-sm font-extrabold text-[#1D232E]">
                                        {route.label}
                                      </span>
                                      {isGlobalPrivate ? (
                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-[10px] font-bold text-amber-800">
                                          <Lock className="w-2.5 h-2.5" />
                                          <span>PRIVÉ (Global)</span>
                                        </span>
                                      ) : (
                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[10px] font-bold text-emerald-700">
                                          <Globe className="w-2.5 h-2.5" />
                                          <span>PUBLIC</span>
                                        </span>
                                      )}
                                      <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-white border border-[#E6E1D6] text-[#9A7414] font-bold">
                                        {enabledFuncsCount}/{viewFunctions.length} fonctions
                                      </span>
                                    </div>
                                    <div
                                      className="text-[10px] font-mono text-slate-400 truncate mt-0.5"
                                      title={
                                        routeMeta
                                          ? Array.from(routeMeta.backendRoutes).join(' | ')
                                          : route.path
                                      }
                                    >
                                      {route.path}
                                    </div>
                                  </div>
                                </button>

                                <div className="flex flex-wrap items-center gap-2 shrink-0 pl-8 lg:pl-0">
                                  {isGlobalPrivate && !isVisibilityRoute && onMakeViewPublic && !isRootRole && (
                                    <button
                                      type="button"
                                      onClick={() => onMakeViewPublic(route.path)}
                                      title="Ouvrir cette vue en PUBLIC globalement pour qu'elle soit visible aux rôles autorisés"
                                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 text-[10px] font-bold cursor-pointer"
                                    >
                                      <Unlock className="w-3 h-3" />
                                      <span>Rendre Public</span>
                                    </button>
                                  )}

                                  {!isRootRole && viewFunctions.length > 0 && (
                                    <>
                                      {readPermIds.length > 0 && (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            onSetModulePerms(readPermIds, true, route.path)
                                          }
                                          className="px-2 py-1 rounded-lg border border-[#E6E1D6] bg-white hover:border-[#C59B27] text-[10px] font-bold text-slate-700 cursor-pointer"
                                        >
                                          Lecture
                                        </button>
                                      )}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          const allIds = viewFunctions.map((f) => f.id);
                                          const allOn = viewFunctions.every((f) =>
                                            rolePermSet.has(f.id),
                                          );
                                          onSetModulePerms(
                                            allIds,
                                            !allOn,
                                            !allOn ? route.path : undefined,
                                          );
                                        }}
                                        className="px-2 py-1 rounded-lg border border-[#E6E1D6] bg-white hover:border-[#C59B27] text-[10px] font-bold text-[#9A7414] cursor-pointer"
                                      >
                                        {viewFunctions.every((f) => rolePermSet.has(f.id))
                                          ? 'Tout décocher'
                                          : 'Tout activer'}
                                      </button>
                                    </>
                                  )}

                                  <div className="inline-flex items-center gap-1.5 pl-2 border-l border-[#E6E1D6]">
                                    <span className="text-[10px] font-bold text-slate-600 flex items-center gap-1">
                                      <Eye className="w-3 h-3 text-[#C59B27]" />
                                      <span>Vue</span>
                                    </span>
                                    <Toggle
                                      compact
                                      size="sm"
                                      disabled={isRootRole}
                                      checked={viewActive}
                                      onChange={() =>
                                        onToggleViewRoute(
                                          route.path,
                                          !viewActive ? readPermIds : undefined,
                                        )
                                      }
                                      ariaLabel={`Accès à la vue ${route.label} pour ${roleDisplayName}`}
                                    />
                                  </div>
                                </div>
                              </div>

                              {/* Functions Grid Inside This View */}
                              {viewOpen && (
                                <div className="p-3.5 border-t border-slate-100">
                                  {viewFunctions.length === 0 ? (
                                    <div className="text-xs text-slate-400 italic py-1">
                                      Vue d&apos;affichage (aucune permission API dédiée — contrôlée par le commutateur Vue ci-dessus).
                                    </div>
                                  ) : (
                                    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2">
                                      {viewFunctions.map((perm) => {
                                        const checked = isRootRole || rolePermSet.has(perm.id);
                                        const titleFr = formatPermissionFrenchTitle(
                                          perm.moduleName,
                                          perm.action,
                                          perm.actionTitleFr,
                                        );
                                        return (
                                          <div
                                            key={`${route.path}-${perm.id}`}
                                            className={`px-3 py-2 rounded-xl border flex items-center justify-between gap-2 transition ${
                                              checked
                                                ? 'bg-[#FBF6E8]/55 border-[#C59B27]/50'
                                                : 'bg-[#F8F9FA] border-[#E6E1D6]/80'
                                            }`}
                                          >
                                            <div className="min-w-0 flex-1">
                                              <div className="text-[11.5px] font-bold text-[#1D232E] leading-snug">
                                                {titleFr}
                                              </div>
                                              <div className="flex items-center gap-1.5 flex-wrap mt-0.5">
                                                <span className="text-[10px] font-mono text-slate-500">
                                                  {perm.code}
                                                </span>
                                                <span className="text-[9.5px] px-1.5 py-0.2 rounded bg-white border border-[#E6E1D6] text-[#9A7414] font-semibold">
                                                  {actionLabels[perm.action] || perm.action}
                                                </span>
                                              </div>
                                            </div>
                                            <Toggle
                                              compact
                                              size="sm"
                                              disabled={isRootRole}
                                              checked={checked}
                                              onChange={() =>
                                                onTogglePermission(perm.id, route.path)
                                              }
                                              ariaLabel={`${titleFr} dans ${route.label}`}
                                            />
                                          </div>
                                        );
                                      })}
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                          );
                        })
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 2: POWER-USER RAW MODULE VIEW (SECONDARY) */}
      {studioTab === 'modules' && (
        <div className="p-5 divide-y divide-slate-100 space-y-4">
          {allModulesList
            .filter((mod) => {
              const q = searchQuery.trim().toLowerCase();
              if (!q) return true;
              return (
                mod.toLowerCase().includes(q) ||
                formatModuleLabel(mod).toLowerCase().includes(q) ||
                (groupedPerms[mod] || []).some((p) => p.code.toLowerCase().includes(q))
              );
            })
            .map((mod) => {
              const modPerms = groupedPerms[mod] || [];
              const enabledCount = isRootRole
                ? modPerms.length
                : modPerms.filter((p) => rolePermSet.has(p.id)).length;
              return (
                <div key={mod} className="pt-4 first:pt-0 space-y-2.5">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-black text-[#1D232E]">
                        {formatModuleLabel(mod)}
                      </span>
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#F8F9FA] border border-[#E6E1D6] text-slate-500">
                        {mod}
                      </span>
                      <span className="text-[10px] font-mono font-bold text-[#9A7414]">
                        {enabledCount}/{modPerms.length}
                      </span>
                    </div>
                    {!isRootRole && (
                      <button
                        type="button"
                        onClick={() => {
                          const allOn = modPerms.every((p) => rolePermSet.has(p.id));
                          onSetModulePerms(
                            modPerms.map((p) => p.id),
                            !allOn,
                          );
                        }}
                        className="px-2.5 py-1 rounded-lg border border-[#E6E1D6] bg-white hover:border-[#C59B27] text-[11px] font-bold text-slate-700 cursor-pointer"
                      >
                        <CheckSquare className="w-3 h-3 inline mr-1 text-[#C59B27]" />
                        {modPerms.every((p) => rolePermSet.has(p.id))
                          ? 'Tout désactiver'
                          : 'Tout activer'}
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2">
                    {modPerms.map((perm) => {
                      const checked = isRootRole || rolePermSet.has(perm.id);
                      const titleFr = formatPermissionFrenchTitle(
                        mod,
                        perm.action,
                        perm.actionTitleFr,
                      );
                      const firstViewPath = perm.views?.[0]?.viewPath;
                      return (
                        <div
                          key={perm.id}
                          className={`px-3 py-2 rounded-xl border flex items-center justify-between gap-2 ${
                            checked
                              ? 'bg-[#FBF6E8]/45 border-[#C59B27]/50'
                              : 'bg-[#F8F9FA] border-[#E6E1D6]/80'
                          }`}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="text-[11.5px] font-bold text-[#1D232E] truncate">
                              {titleFr}
                            </div>
                            <div className="text-[10px] font-mono text-slate-500 truncate">
                              {perm.code}
                              {firstViewPath ? ` · ${firstViewPath}` : ''}
                            </div>
                          </div>
                          <Toggle
                            compact
                            size="sm"
                            disabled={isRootRole}
                            checked={checked}
                            onChange={() => onTogglePermission(perm.id, firstViewPath)}
                            ariaLabel={titleFr}
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
        </div>
      )}
    </div>
  );
}
