'use client';

import * as React from 'react';
import { Banknote, ArrowDownLeft, ArrowUpRight, ArrowLeftRight, BarChart3, Download } from 'lucide-react';
import { Breadcrumb, Badge, DataTable, ColumnDef } from '@/components/ui';
import { formatTndCurrency } from '@/lib/utils';
import { fetchApi } from '@/lib/api';
import {
  RoyalStackedBarChart,
  RoyalAreaTrendChart,
  RoyalDonutChart,
  RoyalGaugeChart,
  RoyalSegmentedBarsChart,
  RoyalHorizontalBarsChart,
} from '@/components/dashboard/RoyalChartsSuite';

interface CaisseStatRow {
  name: string;
  encaissements: number;
  aEncaisserCod?: number;
  decaissements: number;
  transferts: number;
  fondsOuverture?: number;
}

export default function TreasuryReportsPage() {
  const [liveSales, setLiveSales] = React.useState(0);
  const [pendingCodTotal, setPendingCodTotal] = React.useState(0);
  const [totalFondsOuverture, setTotalFondsOuverture] = React.useState(0);
  const [caissesStats, setCaissesStats] = React.useState<CaisseStatRow[]>([]);
  const [cashflowTrend, setCashflowTrend] = React.useState<Array<{ label: string; value: number; secondaryValue?: number }>>([]);
  const [coverageScore, setCoverageScore] = React.useState(0);
  const [selectedNames, setSelectedNames] = React.useState<string[]>([]);

  const columns: ColumnDef<CaisseStatRow>[] = [
    {
      key: 'name',
      header: 'Caisse / Compte',
      sortable: true,
      sortValue: (c) => c.name,
      render: (c) => <span className="font-bold text-xs text-[#1D232E]">{c.name}</span>,
      printRender: (c) => c.name,
    },
    {
      key: 'encaissements',
      header: 'Encaissé Réel',
      sortable: true,
      sortValue: (c) => c.encaissements,
      className: 'text-right',
      render: (c) => <span className="font-mono font-bold text-xs text-emerald-700">{formatTndCurrency(c.encaissements)}</span>,
      printRender: (c) => formatTndCurrency(c.encaissements),
    },
    {
      key: 'aEncaisserCod',
      header: 'À Encaisser (COD)',
      sortable: true,
      sortValue: (c) => c.aEncaisserCod || 0,
      className: 'text-right',
      render: (c) => <span className="font-mono font-semibold text-xs text-amber-700">{formatTndCurrency(c.aEncaisserCod || 0)}</span>,
      printRender: (c) => formatTndCurrency(c.aEncaisserCod || 0),
    },
    {
      key: 'decaissements',
      header: 'Décaissements',
      sortable: true,
      sortValue: (c) => c.decaissements,
      className: 'text-right',
      render: (c) => <span className="font-mono font-bold text-xs text-rose-700">{formatTndCurrency(c.decaissements)}</span>,
      printRender: (c) => formatTndCurrency(c.decaissements),
    },
    {
      key: 'fondsOuverture',
      header: 'Fonds Caisse',
      sortable: true,
      sortValue: (c) => c.fondsOuverture || 0,
      className: 'text-right',
      render: (c) => <span className="font-mono text-xs text-slate-600">{formatTndCurrency(c.fondsOuverture || 0)}</span>,
      printRender: (c) => formatTndCurrency(c.fondsOuverture || 0),
    },
  ];

  React.useEffect(() => {
    fetchApi('/storefront-cms/treasury-report')
      .then((res) => {
        const payload = res?.caissesStats ? res : res?.data || res;
        if (payload?.salesTotal !== undefined) setLiveSales(Number(payload.salesTotal || 0));
        if (payload?.totalAEncaisserCod !== undefined) setPendingCodTotal(Number(payload.totalAEncaisserCod || 0));
        if (payload?.totalFondsOuverture !== undefined) setTotalFondsOuverture(Number(payload.totalFondsOuverture || 0));
        if (Array.isArray(payload?.caissesStats)) setCaissesStats(payload.caissesStats);
        if (Array.isArray(payload?.cashflowTrend)) setCashflowTrend(payload.cashflowTrend);
        if (payload?.coverageScore !== undefined) setCoverageScore(Number(payload.coverageScore || 0));
      })
      .catch(() => {
        setCaissesStats([]);
        setCashflowTrend([]);
        setCoverageScore(0);
      });
  }, []);

  const totalEncaissements = caissesStats.reduce((s, c) => s + c.encaissements, 0);
  const totalDecaissements = caissesStats.reduce((s, c) => s + c.decaissements, 0);
  const maxVal = Math.max(1, ...caissesStats.map((c) => c.encaissements + (c.aEncaisserCod || 0)));

  return (
    <div className="space-y-6 max-w-[1600px] mx-auto">
      <div className="bg-white p-6 rounded-3xl border border-[#E6E1D6] shadow-sm space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-[#FBF6E8] text-[#B8860B] border border-[#E6D6A6] rounded-2xl">
              <Banknote className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl font-heading font-black text-[#1D232E] tracking-tight">
                Rapports — Suivi &amp; Statistiques des Caisses
              </h1>
              <p className="text-xs text-slate-500">
                Encaissements réels confirmés, reste à encaisser COD, décaissements et fonds de caisse actifs.
              </p>
            </div>
          </div>
          <Badge variant="warning">CA Commandes Confirmées : {formatTndCurrency(liveSales)}</Badge>
        </div>
        <div className="pt-2 border-t border-slate-100">
          <Breadcrumb
            items={[
              { label: 'Rapports et statistiques', href: '/dashboard/section/reports' },
              { label: 'Suivi des caisses' },
            ]}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="bg-white p-5 rounded-3xl border border-[#E6E1D6] shadow-sm space-y-1.5">
          <div className="flex items-center justify-between text-xs font-bold uppercase text-slate-500">
            <span>Encaissé Réel</span>
            <ArrowDownLeft className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-heading font-black font-mono text-emerald-700">
            {formatTndCurrency(totalEncaissements)}
          </div>
          <div className="text-[11px] text-slate-500">Paiements validés (hors commandes supprimées)</div>
        </div>

        <div className="bg-white p-5 rounded-3xl border border-[#E6E1D6] shadow-sm space-y-1.5">
          <div className="flex items-center justify-between text-xs font-bold uppercase text-slate-500">
            <span>À Encaisser (COD)</span>
            <BarChart3 className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-2xl font-heading font-black font-mono text-amber-700">
            {formatTndCurrency(pendingCodTotal)}
          </div>
          <div className="text-[11px] text-slate-500">Commandes confirmées/livrées en attente de remise</div>
        </div>

        <div className="bg-white p-5 rounded-3xl border border-[#E6E1D6] shadow-sm space-y-1.5">
          <div className="flex items-center justify-between text-xs font-bold uppercase text-slate-500">
            <span>Total Décaissements</span>
            <ArrowUpRight className="w-4 h-4 text-rose-600" />
          </div>
          <div className="text-2xl font-heading font-black font-mono text-[#1D232E]">
            {formatTndCurrency(totalDecaissements)}
          </div>
          <div className="text-[11px] text-slate-500">Sorties, frais &amp; remboursements enregistrés</div>
        </div>

        <div className="bg-white p-5 rounded-3xl border border-[#E6E1D6] shadow-sm space-y-1.5">
          <div className="flex items-center justify-between text-xs font-bold uppercase text-slate-500">
            <span>Fonds de Caisse Ouverts</span>
            <ArrowLeftRight className="w-4 h-4 text-[#C59B27]" />
          </div>
          <div className="text-2xl font-heading font-black font-mono text-[#1D232E]">
            {formatTndCurrency(totalFondsOuverture)}
          </div>
          <div className="text-[11px] text-slate-500">Fonds d’ouverture des sessions POS actives</div>
        </div>
      </div>

      {/* Maximum Varied Treasury Charts Right Under KPIs */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7">
          <RoyalStackedBarChart
            title="Encaissé Réel vs À Encaisser COD vs Décaissements"
            subtitle="Flux réconciliés par caisse / canal depuis PostgreSQL (TND)"
            primaryLabel="Encaissé"
            secondaryLabel="À Encaisser COD"
            tertiaryLabel="Décaissements"
            unit="TND"
            data={caissesStats.map((c) => ({
              label: c.name.replace('Caisse Showroom ', '').replace('Encaissements ', ''),
              primary: c.encaissements,
              secondary: c.aEncaisserCod || 0,
              tertiary: c.decaissements,
            }))}
          />
        </div>
        <div className="lg:col-span-5">
          <RoyalDonutChart
            title="Contribution Encaissements par Caisse"
            subtitle="Poids relatif dans les entrées réelles validées"
            centerLabel="TND Réel"
            centerValue={Math.round(totalEncaissements).toLocaleString('fr-FR')}
            slices={caissesStats.map((c) => ({
              label: c.name.replace('Caisse Showroom ', ''),
              value: c.encaissements,
            }))}
          />
        </div>
        <div className="lg:col-span-5">
          <RoyalAreaTrendChart
            title="Dynamique Trésorerie (7 Derniers Jours)"
            subtitle="Flux quotidiens d’encaissements et décaissements"
            headlineValue={formatTndCurrency(totalEncaissements - totalDecaissements)}
            deltaLabel={`${caissesStats.length} compte(s) suivi(s)`}
            seriesName="Encaissements"
            secondarySeriesName="Décaissements"
            points={cashflowTrend}
          />
        </div>
        <div className="lg:col-span-3">
          <RoyalGaugeChart
            title="Ratio Couverture Cash"
            subtitle="Liquidités encaissées vs décaissements"
            score={coverageScore}
            statusText={`Solde net encaissé: ${formatTndCurrency(totalEncaissements - totalDecaissements)}.`}
          />
        </div>
        <div className="lg:col-span-4">
          <RoyalSegmentedBarsChart
            title="Volume Actif par Compte (Encaissé + COD)"
            subtitle="Part relative par caisse ou canal"
            items={caissesStats.map((c) => ({
              label: c.name.replace('Caisse Showroom ', ''),
              value: Math.round(((c.encaissements + (c.aEncaisserCod || 0)) / maxVal) * 100),
              unit: '%',
            }))}
          />
        </div>
        <div className="lg:col-span-12">
          <RoyalHorizontalBarsChart
            title="Classement Détaillé par Caisse / Canal"
            subtitle="Montant total confirmé (encaissé + COD à encaisser)"
            items={caissesStats.map((c) => ({
              label: c.name,
              value: Number((c.encaissements + (c.aEncaisserCod || 0)).toFixed(3)),
              unit: 'TND',
            }))}
          />
        </div>
      </div>

      <DataTable<CaisseStatRow>
        data={caissesStats}
        columns={columns}
        keyExtractor={(c) => c.name}
        searchPlaceholder="Rechercher une caisse ou un compte..."
        searchKeys={['name']}
        supportedModes={['table', 'list', 'matrix']}
        defaultMode="table"
        defaultPageSize={12}
        pageSizeOptions={[6, 12, 24, 48, 96]}
        enableMultiSelect={true}
        selectedKeys={selectedNames}
        onSelectionChange={setSelectedNames}
        renderBulkActions={() => (
          <button
            type="button"
            onClick={() => {
              const sel = caissesStats.filter((c) => selectedNames.includes(c.name));
              const csv = [
                ['Caisse', 'Encaissements TND', 'Décaissements TND', 'Transferts TND'],
                ...sel.map((c) => [`"${c.name.replace(/"/g, '""')}"`, c.encaissements, c.decaissements, c.transferts]),
              ]
                .map((r) => r.join(','))
                .join('\n');
              const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
              const url = URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url;
              a.download = `suivi_caisses_selection_${Date.now()}.csv`;
              a.click();
              URL.revokeObjectURL(url);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-neutral-100 text-neutral-800 hover:bg-neutral-200 border border-neutral-200 text-xs font-semibold cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Exporter CSV sélection ({selectedNames.length})</span>
          </button>
        )}
        exportFileName="rapports_suivi_caisses_royal"
        printTitle="Suivi & Statistiques des Caisses — Royal"
      />
    </div>
  );
}
