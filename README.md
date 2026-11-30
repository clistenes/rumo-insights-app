# Rumo Insights | Frontend

Frontend Next.js 16.4.6 em Docker para o ambiente de desenvolvimento. Os comandos abaixo partem da raiz de `app/`, com `api/` e `bd/` como diretórios irmãos. Docker e Compose fornecem o ambiente Node.js do projeto.

## Construir e iniciar

Para usar a verificação de conexão da página inicial, primeiro suba o PostgreSQL e a API conforme o [guia da API](../api/README.md). Depois construa e inicie o frontend.

```sh
docker compose up -d --build --wait frontend
```

Abra `http://localhost:3000` e clique em **Verificar conexão**. A mensagem **API conectada ao banco** confirma que o navegador chegou à API e que ela conseguiu acessar o PostgreSQL.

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
