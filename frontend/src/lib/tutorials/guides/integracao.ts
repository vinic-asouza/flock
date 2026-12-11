import type { TutorialGuide } from '../types';

const cadastrarIntegranteSteps = [
  'Clique em Integração na barra lateral.',
  'Clique em Novo integrante.',
  'Preencha nome, data de nascimento e contatos básicos.',
  'Indique a Congregação prevista e, se souber, o Responsável / Discipulador.',
  'Clique em Cadastrar integrante.',
];

export const integracaoGuides: TutorialGuide[] = [
  {
    slug: 'integracao-cadastrar',
    title: 'Cadastrar um integrante manualmente',
    module: 'integracao',
    role: 'editor',
    route: '/integration',
    estimatedMinutes: 3,
    tags: ['cadastro', 'integração', 'visitante'],
    steps: cadastrarIntegranteSteps,
    related: ['integracao-converter', 'integracao-filtrar'],
  },
  {
    slug: 'integracao-converter',
    title: 'Converter integrante em membro',
    module: 'integracao',
    role: 'editor',
    route: '/integration',
    estimatedMinutes: 3,
    tags: ['converter', 'membro', 'integração'],
    steps: [
      'Em Integração, abra o integrante desejado.',
      'Clique em Integrar (o modal se intitula Integrar para membresia).',
      'Revise/complemente os dados no formulário de membro.',
      'Clique em Criar Membro.',
      'O integrante passa ao status integrado; o membro aparece em Membros.',
    ],
    details: [
      'Verifique se há vagas no plano — a conversão consome uma vaga de membro.',
    ],
    related: ['integracao-cadastrar', 'membros-cadastrar'],
  },
  {
    slug: 'integracao-filtrar',
    title: 'Filtrar integrantes',
    module: 'integracao',
    role: 'reader',
    route: '/integration',
    estimatedMinutes: 2,
    tags: ['filtro', 'integração'],
    steps: [
      'Use a busca por nome.',
      'No corpo da tela, filtre por Status; use Visualizando no topo para restringir por congregação.',
      'Chips de filtros ativos permitem limpar rapidamente.',
    ],
    related: ['integracao-cadastrar', 'integracao-descartar'],
  },
  {
    slug: 'integracao-descartar',
    title: 'Descartar um integrante',
    module: 'integracao',
    role: 'editor',
    route: '/integration',
    estimatedMinutes: 2,
    tags: ['descartar', 'integração'],
    steps: [
      'Abra o integrante.',
      'Selecione Descartar.',
      'Confirme a ação.',
    ],
    details: [
      'Use quando o candidato desistiu ou não prosseguirá — diferente de converter. Também existe a ação de Excluir integrante (exclusão permanente).',
    ],
    related: ['integracao-converter', 'integracao-filtrar'],
  },
];
