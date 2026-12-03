export type QaEnvironment = {
  id: string;
  name: string;
  url: string;
};
export type QaProject = {
  id: string;
  name: string;
  description: string;
  environments: readonly QaEnvironment[];
};

export const qaProjects: readonly QaProject[] = [
  {
    id: 'natura',
    name: 'Natura site principal',
    description: 'Navegação, busca e produtos da loja Natura.',
    environments: [
      {
        id: 'natura-public',
        name: 'Produção',
        url: 'https://www.natura.com.br/',
      },
    ],
  },
  {
    id: 'lp-cadastro',
    name: 'LP cadastro',
    description:
      'Landing page de cadastro da Consultoria de Beleza Natura e Avon.',
    environments: [
      {
        id: 'lp-cadastro-qa',
        name: 'QA',
        url: 'https://cadastro-experiencia-aibv-lp.qa.naturacloud.com/queroserconsultora',
      },
      {
        id: 'lp-cadastro-prd',
        name: 'Produção',
        url: 'https://cadastro-experiencia-aibv-lp.prd.naturacloud.com/queroserconsultora',
      },
    ],
  },
  {
    id: 'autocadastro',
    name: 'Autocadastro',
    description: 'Autocadastro de consultoria de beleza por país.',
    environments: [
      {
        id: 'autocadastro-qa',
        name: 'QA',
        url: 'https://cadastro-experiencia-omni-register.qa.naturacloud.com/document?company=natura&country=ec',
      },
    ],
  },
];

export function qaProject(id: string) {
  return qaProjects.find((project) => project.id === id);
}

export function qaEnvironment(id: string) {
  for (const project of qaProjects) {
    const environment = project.environments.find((entry) => entry.id === id);
    if (environment)
      return {
        ...environment,
        projectId: project.id,
        projectName: project.name,
      };
  }
  return undefined;
}

export function environmentLabel(id: string, includeProject = true) {
  const environment = qaEnvironment(id);
  if (!environment) return id;
  return includeProject
    ? `${environment.projectName} · ${environment.name}`
    : environment.name;
}
