import type { TutorialGuide } from '../types';

const cadastrarMembroSteps = [
  'Clique em Membros na barra lateral.',
  'Clique em Adicionar Membro.',
  'Preencha pelo menos o nome completo e os campos marcados como obrigatórios (*).',
  'Selecione a congregação à qual o membro pertence.',
  'Revise contatos (telefone, e-mail) se disponíveis.',
  'Clique em Criar Membro.',
];

const cadastrarMembroDetails = [
  'Campos de endereço podem ser preenchidos automaticamente ao digitar o CEP.',
  'O plano da igreja define um limite de membros — o chip Limite aparece na barra lateral, acima de Versão Gratuita.',
  'Membros inativos continuam no sistema mas não entram nos relatórios padrão.',
];

export const membrosGuides: TutorialGuide[] = [
  {
    slug: 'membros-cadastrar',
    title: 'Como cadastrar um membro',
    module: 'membros',
    role: 'editor',
    route: '/members',
    estimatedMinutes: 3,
    tags: ['cadastro', 'membro'],
    steps: cadastrarMembroSteps,
    details: cadastrarMembroDetails,
    related: ['membros-editar', 'membros-filtrar'],
  },
  {
    slug: 'membros-editar',
    title: 'Editar dados de um membro',
    module: 'membros',
    role: 'editor',
    route: '/members',
    estimatedMinutes: 2,
    tags: ['editar', 'membro'],
    steps: [
      'Em Membros, localize o membro (busca ou filtros).',
      'Clique no ícone de olho do card (ou abra a ficha pelo atalho equivalente) para visualizar o membro.',
      'Clique em Editar.',
      'Altere os campos necessários.',
      'Clique em Salvar Alterações.',
    ],
    related: ['membros-cadastrar', 'membros-desativar'],
  },
  {
    slug: 'membros-desativar',
    title: 'Desativar ou reativar um membro',
    module: 'membros',
    role: 'editor',
    route: '/members',
    estimatedMinutes: 2,
    tags: ['desativar', 'membro'],
    steps: [
      'Abra o membro na lista.',
      'Escolha Alterar situação.',
      'Selecione a Nova situação e confirme com Confirmar (ou Cancelar para abortar).',
    ],
    details: [
      'Alterar a situação não exclui o registro — preserva histórico. Membros inativos saem dos relatórios padrão.',
    ],
    related: ['membros-editar', 'membros-filtrar'],
  },
  {
    slug: 'membros-filtrar',
    title: 'Buscar e filtrar membros',
    module: 'membros',
    role: 'reader',
    route: '/members',
    estimatedMinutes: 2,
    tags: ['busca', 'filtro', 'membro'],
    steps: [
      'Use a barra de busca para nome ou termos gerais.',
      'Use Visualizando no topo para restringir por congregação; nos filtros do corpo aplique status (ativo/inativo) e gênero.',
      'Abra Mais opções para Idade (de/até), Data de Recebimento, cidade, etc.',
      'Filtros ativos aparecem como chips — clique no X para remover.',
      'Alterne entre visualização em lista ou cards.',
    ],
    related: ['membros-cadastrar', 'membros-exportar'],
  },
  {
    slug: 'membros-importar',
    title: 'Importar membros via CSV',
    module: 'membros',
    role: 'editor',
    route: '/members',
    estimatedMinutes: 4,
    tags: ['importar', 'csv', 'membro'],
    steps: [
      'Clique no botão de importar (ícone de upload).',
      'Selecione um arquivo .csv (máx. 10 MB).',
      'Aguarde a validação — corrija erros exibidos no preview.',
      'Clique em Validar Arquivo (o botão fica disponível após escolher o arquivo).',
      'Verifique o resumo de registros importados.',
    ],
    details: [
      'Use o modelo de colunas esperado pelo sistema. Importação respeita limite do plano.',
    ],
    related: ['membros-cadastrar', 'membros-exportar'],
  },
  {
    slug: 'membros-exportar',
    title: 'Exportar lista de membros',
    module: 'membros',
    role: 'reader',
    route: '/members',
    estimatedMinutes: 2,
    tags: ['exportar', 'pdf', 'csv', 'membro'],
    steps: [
      'Aplique filtros desejados (opcional).',
      'Clique em Exportar PDF ou em Exportar CSV — são botões independentes.',
      'No fluxo escolhido, confirme as opções do modal (quando houver) e faça o download.',
    ],
    related: ['membros-filtrar', 'membros-importar'],
  },
  {
    slug: 'membros-aniversariantes',
    title: 'Ver aniversariantes do mês',
    module: 'membros',
    role: 'reader',
    route: '/members',
    estimatedMinutes: 2,
    tags: ['aniversário', 'membro'],
    steps: [
      'Clique em Membros na barra lateral.',
      'Localize a faixa Aniversariantes, acima da busca.',
      'Use as setas para ver outro mês.',
      'Se houver aniversariantes, clique em Ver.',
      'Clique no nome para abrir a ficha do membro.',
    ],
    details: [
      'A lista mostra apenas membros ativos.',
      'O filtro de congregação da lista também restringe os aniversariantes. Busca e status da lista não alteram essa faixa.',
    ],
    related: ['membros-filtrar', 'membros-cadastrar'],
  },
];

export { cadastrarMembroSteps, cadastrarMembroDetails };
