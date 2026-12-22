import type { TutorialGuide } from '../types';

const cadastrarCongregacaoSteps = [
  'Clique em Congregações na barra lateral.',
  'Clique em Adicionar Congregação.',
  'Preencha o nome da congregação (obrigatório).',
  'Informe endereço, cidade e estado — a busca de cidade usa a base do IBGE.',
  '(Opcional) Informe o Líder no campo de texto (placeholder: Nome do líder da congregação).',
  'Clique em Criar Congregação.',
];

const cadastrarCongregacaoDetails = [
  'A congregação principal é criada automaticamente com o nome da igreja — você cadastra as demais congregações conforme necessário.',
  'Congregações aparecem depois nos formulários de membros e ministérios.',
  'O campo Líder é texto livre — pode ficar vazio e ser preenchido depois.',
];

export const congregacoesGuides: TutorialGuide[] = [
  {
    slug: 'congregacoes-cadastrar',
    title: 'Cadastrar uma congregação',
    module: 'congregacoes',
    role: 'editor',
    route: '/congregations',
    estimatedMinutes: 3,
    tags: ['cadastro', 'congregação'],
    steps: cadastrarCongregacaoSteps,
    details: cadastrarCongregacaoDetails,
    related: ['congregacoes-editar', 'membros-cadastrar'],
  },
  {
    slug: 'congregacoes-editar',
    title: 'Editar ou excluir congregação',
    module: 'congregacoes',
    role: 'editor',
    route: '/congregations',
    estimatedMinutes: 2,
    tags: ['editar', 'excluir', 'congregação'],
    steps: [
      'Na lista, clique no ícone de lápis da congregação para editar (clicar no card abre a visualização).',
      'Altere os campos necessários e clique em Salvar Alterações.',
      'Para excluir: clique no ícone de lixeira e confirme na janela.',
    ],
    details: [
      'Exclusão pode ser bloqueada se houver membros vinculados — verifique mensagem do sistema.',
      'A congregação principal da igreja não pode ser excluída.',
    ],
    related: ['congregacoes-cadastrar', 'congregacoes-exportar'],
  },
  {
    slug: 'congregacoes-exportar',
    title: 'Exportar lista de congregações',
    module: 'congregacoes',
    role: 'reader',
    route: '/congregations',
    estimatedMinutes: 2,
    tags: ['exportar', 'pdf', 'congregação'],
    steps: [
      '(Opcional) Use a busca para filtrar.',
      'Clique em Exportar PDF.',
      'Faça download do arquivo.',
    ],
    related: ['congregacoes-cadastrar', 'congregacoes-editar'],
  },
];
