import { Response } from 'express';
import {
  beginPdfResponse,
  drawBarList,
  drawKpiRow,
  drawSectionTitle,
  endPdfResponse,
} from './index';

const AGE_RANGE_LABELS: Record<string, string> = {
  '0-12': 'Crianças (0-12 anos)',
  '13-17': 'Adolescentes (13-17 anos)',
  '18-25': 'Jovens (18-25 anos)',
  '26-35': 'Adultos jovens (26-35 anos)',
  '36-50': 'Adultos (36-50 anos)',
  '51-65': 'Meia-idade (51-65 anos)',
  '65+': 'Idosos (65+ anos)',
};

export function renderDashboardPdf(
  res: Response,
  options: {
    filename: string;
    churchName: string;
    reportTitle: string;
    reportSubtitle: string;
    reportsData: any;
    groupsList?: Array<{ name: string; count: number }>;
    hideCongregations?: boolean;
  }
): void {
  const { reportsData } = options;
  const summary = reportsData?.summary || {};
  const demographics = reportsData?.demographics || {};
  const timeline = reportsData?.timeline || {};
  const currentYear = new Date().getFullYear();

  const ctx = beginPdfResponse(res, options.filename, {
    orientation: 'portrait',
    churchName: options.churchName,
    title: options.reportTitle,
    subtitle: options.reportSubtitle,
  });

  drawSectionTitle(ctx, 'Resumo Geral');
  drawKpiRow(ctx, [
    { label: 'Total de membros', value: String(summary.totalMembers ?? 0) },
    { label: 'Ativos', value: String(summary.activeMembers ?? 0) },
    { label: 'Inativos', value: String(summary.inactiveMembers ?? 0) },
    {
      label: '% ativos',
      value: `${Number(summary.activePercentage ?? 0).toFixed(0)}%`,
    },
  ]);

  drawSectionTitle(ctx, `Estatísticas de ${currentYear}`);
  drawKpiRow(ctx, [
    {
      label: 'Batismos no ano',
      value: String(timeline.baptismsByYear?.[currentYear] ?? 0),
    },
    {
      label: 'Recebimentos no ano',
      value: String(timeline.admissionsByYear?.[currentYear] ?? 0),
    },
  ]);

  const toBarRows = (obj: Record<string, number> | undefined) =>
    Object.entries(obj || {}).map(([label, count]) => ({
      label,
      count: Number(count) || 0,
    }));

  drawSectionTitle(ctx, 'Distribuição por Gênero');
  drawBarList(ctx, toBarRows(demographics.gender));

  drawSectionTitle(ctx, 'Estado Civil');
  drawBarList(ctx, toBarRows(demographics.maritalStatus));

  drawSectionTitle(ctx, 'Filhos');
  const hasChildrenSource = demographics.hasChildren ?? {
    'Com filhos': 0,
    'Sem filhos': 0,
  };
  drawBarList(ctx, toBarRows(hasChildrenSource));

  drawSectionTitle(ctx, 'Faixa Etária');
  // Deve espelhar as chaves do painel/API (`51-65`, não `51-64`)
  const ageOrder = ['0-12', '13-17', '18-25', '26-35', '36-50', '51-65', '65+'];
  const ageRows = ageOrder
    .filter((k) => demographics.ageRanges?.[k] !== undefined)
    .map((k) => ({
      label: AGE_RANGE_LABELS[k] || k,
      count: Number(demographics.ageRanges[k]) || 0,
    }));
  drawBarList(ctx, ageRows.length ? ageRows : toBarRows(demographics.ageRanges));

  // Gráfico de Crescimento (últimos 12 meses civis, batismos + recebimentos)
  const growthRows: Array<{ label: string; count: number }> = [];
  const baptismsByMonth = timeline.baptismsByMonth || {};
  const admissionsByMonth = timeline.admissionsByMonth || {};
  const now = new Date();
  for (let i = 11; i >= 0; i -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const count =
      (Number(baptismsByMonth[key]) || 0) + (Number(admissionsByMonth[key]) || 0);
    growthRows.push({
      label: d.toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' }),
      count,
    });
  }
  drawSectionTitle(ctx, 'Gráfico de Crescimento (12 meses)');
  drawBarList(ctx, growthRows, { maxBars: 12, preserveOrder: true });

  if (!options.hideCongregations && reportsData?.churchStructure?.congregations) {
    drawSectionTitle(ctx, 'Congregações');
    const congRows = Object.entries(reportsData.churchStructure.congregations).map(
      ([label, data]: [string, any]) => ({
        label,
        count: Number(data?.count ?? data ?? 0) || 0,
      })
    );
    drawBarList(ctx, congRows);
  }

  drawSectionTitle(ctx, 'Cidades (Top 10)');
  drawBarList(ctx, toBarRows(demographics.cities), { maxBars: 10 });

  drawSectionTitle(ctx, 'Estados');
  drawBarList(ctx, toBarRows(demographics.states));

  drawSectionTitle(ctx, 'Ocupações (Top 10)');
  const occupations = Array.isArray(reportsData?.topOccupations)
    ? reportsData.topOccupations.map((o: any) => ({
        label: o.occupation || '—',
        count: Number(o.count) || 0,
      }))
    : [];
  drawBarList(ctx, occupations, { maxBars: 10 });

  if (reportsData?.integration?.totals) {
    drawSectionTitle(ctx, 'Integração');
    const tot = reportsData.integration.totals;
    drawKpiRow(ctx, [
      { label: 'Em progresso', value: String(tot.em_progresso ?? tot.inProgress ?? 0) },
      { label: 'Integrados', value: String(tot.integrado ?? tot.integrated ?? 0) },
      { label: 'Descartados', value: String(tot.descartado ?? tot.discarded ?? 0) },
    ]);
  }

  if (options.groupsList && options.groupsList.length > 0) {
    drawSectionTitle(ctx, 'Ministérios');
    drawBarList(
      ctx,
      options.groupsList.map((g) => ({ label: g.name, count: g.count })),
      { maxBars: 20 }
    );
  }

  endPdfResponse(ctx);
}
