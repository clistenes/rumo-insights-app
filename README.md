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

## Conferir a carteira com perfis fictícios

Carregue os [dados da demonstração](../bd/README.md#dados-fictícios-da-etapa-1). Na página inicial do container de desenvolvimento, escolha **Consultoria Horizonte** em **Perfil fictício** e clique em **Entrar na demonstração**. Para mudar de perfil use o seletor acima do título. Em telas de até 1.000 px, abra **Menu** para acessar os grupos da barra lateral.

1. Confira **Empresas e carteira**. Na carga inicial, a carteira mostra a **Empresa Alfa**.
2. Selecione **Administração Rumo** e revogue o vínculo entre a consultoria e Alfa. Abra novamente a visão da consultoria ou clique em **Atualizar acesso** em outra aba que já o exiba. A lista deixa de mostrar Alfa.
3. Para restaurar o cenário de demonstração, volte a **Administração Rumo**, selecione Horizonte e Alfa e clique em **Vincular à carteira**. Na carga da etapa 6, abra **Gestão da Horizonte** e atribua o acesso cadastral à consultora no novo vínculo. Cada vínculo tem seu próprio histórico de atribuições.
4. Selecione **Administração Alfa** ou **Administração Beta** para consultar e cadastrar contatos da respectiva empresa fictícia.

## Conferir o layout

As fontes Manrope e Bricolage Grotesque e os logotipos são servidos pela própria aplicação. A pasta `src/app/brand` contém as licenças das fontes. A [conferência do protótipo V8.1.12](../api/docs/aceite-layout-v8.md) mapeia as áreas, diferenças e condições de acesso. Para gerar capturas e relatórios com dados fictícios, prepare também as imagens de desenvolvimento da API e do banco e execute a partir de `app/`.

```sh
python3 -B ../api/tests/layout_containers.py --saida /tmp/rumo-layout
```

O [roteiro do Firefox instalado](../api/docs/aceite-firefox-local.md) percorre os menus com os dados da instalação local. Para testar as regras de busca e os rótulos sem abrir o navegador, execute `docker compose exec -T frontend node --test src/app/cycle-options.test.mjs src/app/portability-labels.test.mjs`.

## Encontrar um ciclo na demonstração

Em listas com mais de seis registros, procure pelo nome ou pelo código do ciclo. A busca ignora acentos e maiúsculas. Quando a situação da coleta aparece, é possível filtrar também por ela. Os botões **Anteriores** e **Próximos** percorrem até 40 opções por página. O item atual continua no seletor mesmo quando está fora dos filtros.

Em **Ciclos e links**, escolha o **Ciclo em foco** para consultar as ações disponíveis. O painel executivo acompanha a escolha dos ciclos oficiais. Para retornar de um teste isolado, use **Voltar ao ciclo oficial**. A busca em **Exportar documentação e histórico** conserva os ciclos marcados nas outras páginas. **Documentos NR-1** abre a documentação do ciclo.

## Conferir a coleta e a adesão

Aplique as [cargas fictícias das etapas 1 e 2](../bd/README.md#dados-fictícios-da-etapa-2) e abra a página inicial de desenvolvimento.

1. Escolha **Administração Alfa** e abra **Ciclos e links → Preparar novo ciclo**. Informe finalidade, elegíveis e prazo futuro. Para coletar por setor, distribua o total entre os setores. Para coletar na empresa toda, deixe as populações setoriais em branco.
2. Clique em **Iniciar teste**. Use o convite apresentado e envie uma resposta fictícia. É possível ajustar as perguntas complementares e a mensagem final na configuração do rascunho. Iniciar outro teste gera uma cópia vazia com essa configuração e encerra o teste anterior.
3. Clique em **Abrir coleta oficial** ou informe um horário em **Agendar abertura**. O convite antecipado começa a aceitar respostas quando o servidor abre o ciclo. Na abertura oficial, o contador começa em zero e o convite de teste deixa de aceitar respostas.
4. Distribua o link coletivo ou o QR Code exibido. O link coletivo de um ciclo setorial permite escolher um setor da abrangência. Em **Convite com setor predefinido**, gere um link que já traz o setor. **Substituir convite** gera outro link coletivo. **Revogar convites** desativa todos os links daquele ciclo.
5. No questionário, leia o termo, inicie e preencha os 40 itens. Ao concluir, **Iniciar para outra pessoa** abre uma sessão limpa no mesmo aparelho.
6. Na administração da Alfa, abra **Acesso do RH de acompanhamento**, selecione a conta e conceda acesso. Em outra aba, escolha **RH de acompanhamento Alfa**. Confira concluídos, elegíveis e percentual. Após revogar, clique em **Atualizar adesão** nessa mesma aba. A consulta também se atualiza a cada 15 segundos.
7. Suspenda, retome ou encerre a coleta e confira o comportamento do convite. O fim do prazo interrompe novos envios. Prorrogar um ciclo com prazo vencido restabelece a coleta que estava aberta. Uma coleta suspensa exige também a retomada.

O convite aponta para a origem usada no navegador. No Compose padrão, `localhost` identifica o próprio PC. O roteiro em um segundo aparelho depende de um ambiente que exponha o frontend e a API a esse aparelho e autorize a origem correspondente.

## Conferir a apuração

Aplique a [carga da etapa 3](../bd/README.md#apuração-da-etapa-3). Na página inicial, selecione **Revisão técnica Alfa**, abra um ciclo oficial encerrado e expanda **Apuração e encaminhamentos**. Ciclos com o nome *Aceite de apuração* são criados pelo teste HTTP da API.

1. Confira os resultados da empresa e os setores divulgáveis. A tela mostra as dimensões por domínio, as subdimensões e a mesma avaliação usada na matriz e no inventário. Quando a empresa possui menos de cinco válidas e há relato, a apuração apresenta somente o aviso geral.
2. Libere **Resultados do questionário**. Em outra aba, use **Administração Alfa** para consultar o que foi liberado. Volte ao perfil técnico para liberar **Matriz e inventário**. Uma revisão de perigo exige fonte, justificativa e referência de evidência. A revisão preserva o cálculo original e exige nova liberação da matriz.
3. Na administração da Alfa, confira o plano obrigatório e registre responsável e medida. Para concluir, selecione uma evidência de até 4 MiB e use **Concluir com evidência**. A empresa e a revisão técnica atribuída podem baixar o arquivo.
4. Os botões **Baixar extrato executivo** e **Baixar extrato técnico** produzem arquivos HTML conforme a permissão e a liberação atuais. O navegador pode abri-los diretamente.

Em um ciclo oficial encerrado, abra **Apuração e encaminhamentos → Escuta qualitativa**. No perfil Revisão técnica Alfa, abra um tema divulgável, registre a síntese coletiva e as fontes consideradas, salve e libere. Na Administração Alfa, confira o texto liberado. Ao salvar nova revisão ou retirar a liberação, a síntese deixa a consulta da cliente. Cada pessoa conta uma vez por tema, inclusive quando o menciona nas duas perguntas abertas.

Em **Escuta qualitativa → Caderno de campo da equipe técnica**, use o mesmo código para uma pessoa em diferentes registros do ciclo. Registre entrevistas, observações, grupos e documentos com notas coletivas. O caderno apresenta o denominador de campo e os participantes distintos por tema.

Em **Matriz e inventário**, expanda o perigo e abra **Caracterização no inventário**. O perfil técnico registra os sete campos da exposição e consulta as revisões anteriores. A cliente vê a caracterização vigente após a liberação de Matriz e inventário. O extrato técnico inclui os mesmos campos.

Em um ciclo oficial da Alfa, abra a Jornada e escolha a atividade. **Permissões e designações** controla o modo do ciclo e as pessoas designadas para a atividade atual. Com a carga da etapa 4, alterne entre os perfis de Carlos e Joana para conferir os três modos e a retirada da designação.

No **Plano de ação e prevenção**, registre a decisão da empresa, programe execuções da mesma medida por setor, atribua uma ou mais pessoas e confira os totais no Painel e no extrato do Plano. A administração do projeto pode escolher o modo geral ou restrito. No modo geral, a pessoa confirma antes de alterar a execução de outro responsável. A evidência fica disponível na linha da execução conforme o acesso vigente.
