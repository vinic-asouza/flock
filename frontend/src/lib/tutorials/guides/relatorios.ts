import type { TutorialGuide } from '../types';

export const relatoriosGuides: TutorialGuide[] = [
  {
    slug: 'relatorios-filtrar',
    title: 'Filtrar relatórios por congregação',
    module: 'relatorios',
    role: 'reader',
    route: '/',
    estimatedMinutes: 2,
    tags: ['filtro', 'congregação', 'dashboard'],
    steps: [
      'Acesse Painel.',
      'No seletor Visualizando, escolha Todas as igrejas ou uma congregação específica.',
      'Se escolher uma congregação, selecione qual na lista do seletor.',
      'Os gráficos e cards atualizam automaticamente.',
    ],
    details: ['Exportação PDF respeita o filtro ativo.'],
    related: ['relatorios-exportar', 'pp-01-conhecer-painel'],
  },
  {
    slug: 'relatorios-exportar',
    title: 'Exportar relatório em PDF',
    module: 'relatorios',
    role: 'reader',
    route: '/',
    estimatedMinutes: 2,
    tags: ['exportar', 'pdf', 'dashboard'],
    steps: [
      'Acesse Painel e aplique o filtro desejado em Visualizando.',
      'Clique no botão PDF (ícone de download).',
      'Aguarde o download do arquivo no navegador.',
    ],
    details: [
      'A exportação funciona em Todas as igrejas e também com uma congregação selecionada em Visualizando.',
    ],
    related: ['relatorios-filtrar', 'relatorios-interpretar'],
  },
  {
    slug: 'relatorios-interpretar',
    title: 'Entender os gráficos do Painel',
    module: 'relatorios',
    role: 'reader',
    route: '/',
    estimatedMinutes: 3,
    tags: ['gráficos', 'analytics', 'dashboard'],
    steps: [
      'Cards de resumo — totais rápidos (Membros Ativos, Membros Inativos, Histórico, Novos Membros, Em Integração).',
      'Demografia — distribuição por gênero, faixa etária e estado civil.',
      'Congregações — membros por congregação.',
      'Ministérios — participação por área de serviço.',
      'Gráfico de Crescimento / Estatísticas de Membresia — evolução ao longo do tempo; batismos ficam em Batismo e Recebimento.',
      'Distribuição Geográfica — barras (Cidades, Estados) e donut Por cidade (sem mapa).',
      'Ocupações — Distribuição por Profissão (cards).',
    ],
    details: ['Dados refletem membros ativos no escopo do filtro selecionado em Visualizando.'],
    related: ['relatorios-filtrar', 'pp-01-conhecer-painel'],
  },
];
