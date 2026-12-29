# Rumo Insights | Frontend

Frontend Next.js 16.4.6 em Docker para o ambiente de desenvolvimento. Os comandos abaixo partem da raiz de `app/`, com `api/` e `bd/` como diretórios irmãos. Docker e Compose fornecem o ambiente Node.js do projeto.

[Desenvolvimento](#construir-e-iniciar) · [Produção no Amplify Hosting](#produção-no-amplify-hosting)

## Construir e iniciar

Suba o PostgreSQL e configure o [acesso individual em DEV](../api/README.md#login-individual-em-dev). Use no navegador as origens HTTPS do proxy local configurado na API. No exemplo, o proxy encaminha `https://localhost:3443` para o frontend e `https://localhost:8443` para a API.

```sh
export NEXT_PUBLIC_API_BASE_URL=https://localhost:8443
docker compose up -d --build --wait frontend
```

O Compose ativa o login individual por padrão. Acesse `https://localhost:3443` e clique em **Entrar com minha conta**. Se a API ainda não tiver um provedor OIDC, configure-o antes de entrar. Para conferir só a conexão HTTP local, execute `NEXT_PUBLIC_RUMO_LOGIN=false NEXT_PUBLIC_API_BASE_URL=http://localhost:8080 docker compose up -d --wait frontend` e abra `http://localhost:3000`.

## Primeiro acesso

Cadastre os usuários pelo [assistente do banco](../bd/README.md#primeiro-acesso-e-empresas) no host do PostgreSQL. Na pasta `bd/`, execute `./create-first-admin.sh`, escolha DEV ou produção e use **Primeiro admin Rumo**. Para Rosalina, escolha **Nova empresa com admin** com a conta individual dela. Para outra pessoa da mesma empresa, use **Admin em empresa existente** com o UUID retornado.

Na entrada, cada pessoa autentica no provedor com MFA. Confira **Administração Rumo** ou **Administração da cliente** em **Acessos ativos**. Uma empresa recém-criada começa sem ciclos. Não há seletor de usuários fictícios ou senha padrão.

Antes de preparar uma avaliação, confira a [publicação do instrumento e os perfis necessários](../bd/README.md#perfis-e-credenciais). No acesso da cliente, abra **Empresa e campos**. O cadastro simples reúne razão social, CNPJ, CNAE principal e preferências de novos ciclos. O completo inclui população, outros CNAEs e responsáveis. Aguarde a confirmação do rascunho privado para retomar mais tarde ou escolha **Salvar cadastro** para publicar. A matriz e a população servem como valores iniciais na preparação. Confirme os elegíveis de cada ciclo e o enquadramento de cada percurso documental.

Para incluir alguém na equipe, use **Convidar pessoas para a empresa**. Depois do aceite, abra **Usuários e permissões** para buscar a pessoa, alterar os perfis ou revogar o acesso. O [guia de acesso individual](../api/docs/acesso-individual.md#perfis-depois-do-aceite) explica os efeitos da alteração.

## Acompanhar e atualizar

| Tarefa | Comando |
| --- | --- |
| Consultar o status | `docker compose ps frontend` |
| Acompanhar os logs | `docker compose logs -f frontend` |
| Reconstruir após alterar dependências, o Dockerfile ou `next.config.mjs` | `docker compose up -d --build --wait frontend` |
| Parar o frontend | `docker compose stop frontend` |

O diretório `src/` está montado no container. Alterações nele são recarregadas pelo Next.js em desenvolvimento.

A API é chamada pelo navegador e usa `http://localhost:8080` por padrão. Se mudar a porta da API, ajuste `NEXT_PUBLIC_API_BASE_URL`. Se usar outra porta para o frontend via `RUMO_FRONTEND_PORT`, ajuste `RUMO_FRONTEND_ORIGIN` na API para a URL que o navegador vai usar.

Para validar a compilação estática localmente no mesmo container de desenvolvimento:

```sh
docker compose run --rm --no-deps frontend npm run build
```

## Produção no Amplify Hosting

A produção usa o **frontend estático no AWS Amplify Hosting**. O [PostgreSQL](../bd/README.md#produção) e a [API Go](../api/README.md#produção-no-lightsail) ficam em containers no mesmo Lightsail. Execute o deploy desses dois serviços primeiro. A interface chama a API pública diretamente do navegador.

### Domínios e variáveis

1. Reserve dois subdomínios HTTPS do mesmo site, por exemplo `app.exemplo.com` e `api.exemplo.com`. No Amplify, associe o [domínio personalizado](https://docs.aws.amazon.com/amplify/hosting/userguide/custom-domains.html) e conclua a configuração do DNS e do certificado. No Lightsail, configure o proxy HTTPS da API.
2. Na API, defina `RUMO_FRONTEND_ORIGIN=https://app.exemplo.com` e `RUMO_API_ORIGIN=https://api.exemplo.com`, sem barra final. O domínio temporário `amplifyapp.com` fica em outro site e pode impedir o envio do cookie de sessão para o domínio próprio da API.
3. Configure as [variáveis de build](https://docs.aws.amazon.com/amplify/hosting/userguide/setting-env-vars.html) da branch de produção ou exporte os mesmos valores na máquina que gera o pacote estático.

| Variável | Valor de exemplo |
| --- | --- |
| `NEXT_PUBLIC_API_BASE_URL` | `https://api.exemplo.com` |
| `NEXT_PUBLIC_RUMO_LOGIN` | `true` |

A URL da API precisa ser a origem pública, sem `/v1`, `/auth` ou barra final. As variáveis `NEXT_PUBLIC_*` ficam visíveis no navegador e exigem novo build a cada alteração. DSN, senhas e chaves ficam somente no servidor. Com o login desativado, a entrada de produção oferece apenas a verificação da conexão.

### Publicação da exportação estática

O [next.config.mjs](next.config.mjs) usa `output: 'export'` e `trailingSlash: true`. O [build do Next.js](https://nextjs.org/docs/app/guides/static-exports) gera HTML, CSS, JavaScript e imagens em `out/`. Para uma [publicação manual no Amplify](https://docs.aws.amazon.com/amplify/hosting/userguide/manual-deploys.html), use Node.js 24 e `zip` em uma cópia limpa de `app/`.

```bash
export NEXT_PUBLIC_API_BASE_URL=https://api.exemplo.com
export NEXT_PUBLIC_RUMO_LOGIN=true
npm ci
npm run build
test -s out/index.html && test -s out/coleta/index.html && test -s out/documentos/index.html
pacote="$(mktemp -d)/rumo-app.zip"
(cd out && zip -qr "$pacote" .)
echo "$pacote"
```

No Amplify Hosting, crie uma aplicação sem provedor Git para publicação manual e envie o ZIP. O arquivo `index.html` deve ficar na raiz do ZIP. Para atualizar, gere outro pacote e publique na mesma aplicação e branch. Guarde o pacote anterior para retorno.

### Publicação contínua pelo repositório

Se usar uma aplicação de hospedagem de conteúdo estático conectada ao Git, selecione o repositório `app` e a branch de produção. Use o [amplify.yml](amplify.yml) na raiz, com Node.js 24, `npm ci`, `npm run build` e artefatos em `out`. Confira as [opções do buildspec](https://docs.aws.amazon.com/amplify/hosting/userguide/yml-specification-syntax.html), as variáveis da branch e os logs da publicação. A cada atualização da branch, verifique o resultado do novo build.

Se o assistente detectar automaticamente o modo gerenciado do Next.js, a [configuração de plataforma da AWS](https://docs.aws.amazon.com/cli/latest/reference/amplify/create-app.html#options) para Next.js 14 ou superior usa `WEB_COMPUTE` e `.next`. Para manter o fluxo estático deste repositório, publique o conteúdo exportado de `out/` conforme a seção anterior. Não misture o diretório de saída da exportação com o modo gerenciado.

### Conferência após publicar

- Acesse `https://app.exemplo.com/` e teste **Entrar com minha conta**, o retorno do provedor e a saída.
- Abra `/coleta/` e `/documentos/` diretamente e recarregue a página. Preserve as páginas próprias de cada caminho e evite uma regra global que reescreva todas as URLs para o HTML da página inicial.
- Confirme a origem liberada pela API. Espere HTTP 204 e `Access-Control-Allow-Origin` com o domínio do app.

```bash
curl -i -H 'Origin: https://app.exemplo.com' https://api.exemplo.com/readyz
```

## Conferir o layout

As fontes Manrope e Bricolage Grotesque e os logotipos são servidos pela própria aplicação. A pasta `src/app/brand` contém as licenças das fontes. A [conferência do protótipo V8.1.12](../api/docs/aceite-layout-v8.md) mapeia as áreas, diferenças e condições de acesso. Para gerar capturas e relatórios com dados fictícios, prepare também as imagens de desenvolvimento da API e do banco e execute a partir de `app/`.

```sh
python3 -B ../api/tests/layout_containers.py --saida /tmp/rumo-layout
```

Para testar as regras de busca e os rótulos, execute `docker compose exec -T frontend node --test src/app/cycle-options.test.mjs src/app/portability-labels.test.mjs`. Os [cenários históricos](tests/fixtures/README.md) usam a página exclusiva dos testes isolados.
