## 2027-01-02 — Siga no Instagram

- Botão "Siga no Instagram" na página inicial, na página da oferta (abaixo do convite do canal) e na `/bio` (depois do canal e do aplicativo).
- Link com origem: `/instagram/ORIGEM` abre o perfil @achados.do.ale. Os cliques aparecem em Relatórios, separados por origem.
- O endereço do Instagram fica fixo em `lib/seo-brand.ts`. A variável `NEXT_PUBLIC_INSTAGRAM_URL` deixa de ser usada.
- Sem SQL.

## 2026-12-26 — Resgate de cupom da Shopee

- Cadastro de ofertas: chave "Resgate de cupom na Shopee" na seção de cupom e opção SHOPEE no benefício de frete grátis.
- A chave liga sozinha quando o texto da Shopee traz o link de resgate ou manda resgatar cupons. Vale também para ofertas que chegam por `/api/admin/ofertas/importar`.
- O link aparece na página da oferta e no texto da publicação e do botão Compartilhar, sempre depois do link do produto.
- Home do painel: campo para trocar o link padrão. Exige o SQL `20261226_link_resgate_shopee.sql`; sem ele, o site usa o link inicial.
- Correção: "CUPOM: RESGATE OS CUPONS NA PÁGINA" não vira mais o código de cupom "RESGATE".

## 2026-12-24 — Convites do canal e do app com origem

- Links com origem: `/grupo/ORIGEM` (canal do WhatsApp) e `/baixar/ORIGEM` (Play Store; no iPhone abre `/app/ios`). A origem é livre: letras, números e hífen. `/grupo` continua funcionando.
- Nova página `/bio` para a bio do Instagram, com canal, aplicativo, cupons e ofertas. Para outras redes, use `/bio/tiktok`, `/bio/facebook` etc.
- Convite do canal na página da oferta sobe para junto do preço.
- Relatórios: cliques para o canal e para o aplicativo, separados por origem. Eles não entram na contagem de visualizações.
- Correção: as visualizações e sessões do site não eram enviadas ao Supabase.
- Correção: cliques repetidos na mesma oferta ou cupom, vindos da mesma página, eram contados uma vez só.
- Sem SQL e sem novas variáveis na Vercel.

## 2026-11-08 — Estado estável da miniatura no WhatsApp

- **Estado confirmado como funcionando:** commit `12515e7f7d6559c1ac828c575b01f790b58619b1`.
- O problema estava nos metadados de compartilhamento do **site**, não no robô do WhatsApp.
- A `og:image` deve apontar primeiro para uma rota pública do próprio Achado do Alê em `/preview/oferta/CODIGO`, fora de `/api`.
- A rota pública tenta carregar a foto real do produto e, se a origem externa falhar, devolve uma imagem de fallback válida.
- O link curto compartilhado recebe uma versão (`?v=...`) para forçar nova leitura dos metadados e reduzir o efeito do cache antigo do WhatsApp.
- **Não voltar** a depender somente de `/api/preview/oferta/...`, nem somente da URL externa da loja, nem remover o versionamento do link curto sem novo teste.
- Esta configuração foi validada manualmente no WhatsApp em 08/11/2026 e a miniatura voltou a aparecer.

## 2026-10-07 — Patch único consolidado (páginas institucionais e melhorias)

- Reúne as alterações de vitrine, categorias, destaque temporário, cupons relâmpago, melhorias de postagem, lojas afiliadas e miniatura de compartilhamento das entregas de outubro.
- Inclui integralmente a página `/sobre` com a história do projeto e aplicativos ainda não lançados.
- Inclui integralmente `/afiliados`, a página independente de transparência sobre comissões comerciais.
- Substitui `/termos` pela versão detalhada dos Termos de Uso, até então ainda antiga; preserva `/privacidade` sem qualquer mudança.
- Ajusta o texto do link para `Termos de Uso` no rodapé.
- O ZIP contém apenas arquivos novos ou alterados em relação à base com menu ativo; não inclui `node_modules`, `.env` ou dados de produção.

## 2026-10-07 — Foto de produto na prévia do WhatsApp
- Os metadados Open Graph de ofertas e links curtos passam a apontar somente para uma miniatura servida no domínio do Achado do Alê.
- A rota pública de prévia busca a mesma imagem principal cadastrada e entrega um PNG de marca com título, loja e preço se o servidor não conseguir acessar a foto externa.
- Mantidos texto de compartilhamento, título, preço, loja e URL curta da oferta; sem SQL ou mudanças nos aplicativos.
- Imagem de prévia versionada conforme última edição para reduzir cache antigo.

## 2026-10-07 — Novas lojas afiliadas no painel web
- Incluídas Adidas, Nike, Dafiti, Sephora, L'Oréal, Samsung, ShopTIMÃO e Loja NBA na lista suspensa de lojas do cadastro e edição de ofertas e cupons.
- O reconhecimento de loja aceita variações de L'Oréal/Loreal, ShopTIMÃO/Shop Timao e Loja NBA/NBA Store.
- Evita confundir marcas de produto (Adidas, Nike, Samsung e L'Oréal) com a loja responsável pela oferta quando o vendedor não está explicitado.
- Não exige SQL, novas colunas ou migrações no Supabase.


## 2026-10-07 — Promoção imperdível, cupons relâmpago e cadastro rápido
- Destaque temporário na Home com validade máxima de 24h e fallback automático para a oferta mais recente.
- Cupons relâmpago com seção dedicada e microanimação no hover.
- Cadastro de ofertas reorganizado com texto e prévia lado a lado no desktop.
- Reconhecimento automático aprimorado para POR = preço à vista, DE = preço antigo e tamanhos/numerações.
- Campo opcional de observação do preço.
- Sem integração com IA externa para manter o fluxo sem custo e sem dependência de cotas.

## 2026-10-05 — Mini relatório de cupons mais enxuto

- Trechos formatados em negrito com `**...**` nas observações/termos são omitidos do mini relatório compartilhável.
- Informações curtas não destacadas continuam aparecendo junto da validade.
- Quando não sobra nenhum termo curto, o relatório mostra apenas `VALIDADE: data e hora`.
- Nenhuma alteração de banco de dados é necessária.

## 2026-10-01 — Carimbo imutável, Oferta Black e detalhes do produto
## 2026-10-01 — Ajuste da faixa Oferta Black
- A faixa `OFERTA BLACK` passou a ficar ancorada na borda esquerda da imagem da promoção, tanto nos cards públicos quanto na página de detalhes.
- O selo de percentual de desconto continua no canto superior direito, evitando sobreposição e melhorando a leitura no mobile.


- Ofertas passam a tratar `publicado_em` como carimbo imutável da primeira publicação; republicações preservam a data.
- Cupons ganham `publicado_em` com proteção por trigger no Supabase.
- Datas de postagem aparecem de forma discreta nas páginas públicas e nas listagens administrativas.
- Nova opção administrativa **Oferta Black Friday**, persistida em `offers.oferta_black`.
- Ofertas marcadas exibem faixa preta **OFERTA BLACK** com texto dourado, desenhada em CSS.
- Marca, modelo, cor, tamanho, voltagem e capacidade passam a aparecer na página pública quando preenchidos.
- No desktop, as características ficam abaixo da foto; no mobile, aparecem em bloco compacto junto às informações do produto.
- Pesquisa administrativa passa a percorrer o histórico em lotes, incluindo registros além do limite padrão de 1.000 linhas do PostgREST.
- Migration `20261001_carimbo_black_friday.sql` adicionada sem apagar dados existentes.

## 2026-10-01 — Frete grátis com MELI+ e Amazon Prime

- Adicionados dois radio buttons opcionais no cadastro de ofertas: **MELI+** e **AMAZON PRIME**.
- Selecionar uma das opções ativa **Frete grátis** e preenche automaticamente **Detalhes do frete grátis**.
- O campo permanece editável para condições manuais e nenhuma das opções é obrigatória.
- Adicionado comando **Limpar seleção** para voltar ao estado sem benefício pré-selecionado.
- Desmarcar Frete grátis remove somente condições automáticas MELI+/Amazon Prime, preservando textos manuais.
- Nenhuma alteração de banco de dados é necessária; o fluxo reutiliza `freteCondicao`.

## 2026-10-01 — Contagem básica de visualizações independente do consentimento

- Corrigido o cenário em que o painel podia exibir cliques normalmente, mas `0` visualizações quando visitantes não aceitavam métricas avançadas.
- Novo `BasicPageviewTracker` registra somente página + horário nas rotas públicas, sem criar identificador persistente.
- Rotas `/admin` e `/login` continuam fora da contagem.
- `track_basic_pageview(...)` grava os pageviews operacionais em `analytics_pageviews`, mantendo compatibilidade com relatórios existentes.
- `track_analytics_visit(...)` passa a atualizar apenas sessões detalhadas, evitando dupla contagem quando o visitante aceita métricas.
- Origem, dispositivo, campanhas UTM, presença online e Google Analytics continuam condicionados ao consentimento.
- Relatório web atualizado para separar visualizações operacionais de métricas detalhadas.
- Política de Privacidade e banner de consentimento atualizados para refletir a nova separação.
- Migration `20261001_contagem_basica_visualizacoes.sql` adicionada sem apagar dados históricos.

## 2026-09-26 — Paginação no admin de ofertas e cupons

- Listagens administrativas passam a exibir no máximo **30 cards por página**.
- A listagem normal agora consulta somente os 30 registros da página atual no Supabase, reduzindo tráfego, renderização e peso do DOM.
- Contagem total usa `count: exact` e paginação por intervalo (`range`) no PostgREST/Supabase.
- Controles de **Anterior**, páginas numeradas e **Próxima** foram adicionados ao final das listagens.
- Em dispositivos móveis, a paginação usa versão compacta com indicador `página/total`.
- A pesquisa continua ignorando acentos e aceitando partes do texto; seus resultados também são divididos em páginas de 30 cards.
- Ao excluir, duplicar, publicar ou republicar uma oferta, a página atual é recarregada sem voltar desnecessariamente ao início.

## 2026-09-26 — Publicar e republicar direto da lista administrativa

## 2026-09-26 - Layout compacto no admin de ofertas e cupons

- Em telas de tablet/desktop, título e ação principal ficam ao lado do campo de pesquisa, reduzindo espaço vertical.
- Em dispositivos móveis, o layout continua empilhado e confortável para toque.
- Grade de ofertas e cupons passa a usar duas colunas a partir de telas grandes (`lg`), aproveitando melhor notebooks e desktops.
- Cards recebem espaçamento interno e vertical ligeiramente menores apenas fora do mobile.


- Ofertas em `rascunho` ganham botão **PUBLICAR** ao lado de **Excluir**.
- Ofertas `expiradas`, `arquivadas` ou com validade vencida ganham botão **REPUBLICAR** ao lado de **Excluir**.
- A publicação/republicação acontece direto na listagem, sem precisar abrir a tela de edição.
- Ao republicar uma oferta cuja validade já passou, a validade antiga é removida para evitar que ela continue aparecendo como vencida.
- Ofertas expiradas por avisos de visitantes zeram os avisos anteriores antes de voltar ao ar.
- A republicação remove agendamento pendente e mantém os demais dados; a partir da atualização de 01/10/2026, `publicado_em` preserva a primeira publicação.


## 2026-09-26 — Correção do owner inicial

- Corrigido bloqueio em que o único administrador cadastrado podia permanecer com papel `admin` e ficar sem acesso ao Gerenciador de Usuários.
- Quando existe exatamente um administrador, o backend garante automaticamente que ele seja `owner`.
- Adicionada migration de reparo para bancos já publicados.
- A migration original do Gerenciador de Usuários agora promove somente um owner inicial quando necessário, em vez de elevar todos os admins.

# Changelog

## Profissionalização 2026-09-21
- acesso administrativo por função de admin
- APIs administrativas protegidas
- avisos de promoção com validação no servidor e rate limit
- cliques de afiliado registrados em todas as ofertas
- cron de agendamento a cada hora e horário de Brasília
- Home mais leve, busca sem acentos e filtros rápidos
- favoritos usando o mesmo conversor das ofertas
- categorias com páginas SEO próprias
- Open Graph dinâmico por promoção
- CTA fixo no mobile
- páginas Sobre, Afiliados, Privacidade e Termos
- código antigo de geração por IA removido
- SQL de segurança consolidado em supabase/profissionalizacao.sql

## 2026-09-22 — Arquivo de promoções e microinterações
- Home passa a exibir somente ofertas ativas e publicadas.
- Nova página `/perdeu` (“Veja o que já perdeu!”) reúne promoções vencidas/expiradas.
- Categorias também escondem promoções encerradas, mantendo o arquivo separado.
- Painel administrativo ganha atalho “Reativar na Home” para ofertas encerradas.
- Botões, CTAs, navegação e cards receberam hover, feedback de clique, brilho e foco acessível.
- Navegação desktop/mobile ganha acesso ao arquivo de promoções.

## 2026-09-22 — Google Consent Mode v2
- Google tag agora é carregada globalmente para permitir detecção pelo Google/Tag Assistant.
- Consentimento padrão mantém Analytics e publicidade em `denied`.
- Ao aceitar o banner, apenas `analytics_storage` muda para `granted`.
- Tags de publicidade permanecem negadas.
- Pageviews completos continuam sendo enviados apenas após o aceite do usuário.

## 2026-09-26 — Gerenciador de usuários administrativos
- Nova página `/admin/usuarios` para gerenciar quem pode acessar o painel administrativo e o app.
- Dois níveis de permissão: `owner` e `admin`.
- Usuários `owner` podem listar, adicionar, alterar o papel e remover o acesso de outros administradores.
- Criação de usuário pelo painel com senha temporária quando o e-mail ainda não existe no Supabase Auth.
- Contas já existentes no Supabase Auth podem receber acesso administrativo sem troca de senha.
- Proteção para impedir a remoção ou o rebaixamento do último `owner`.
- Novas rotas protegidas em `/api/admin/usuarios` e `/api/admin/usuarios/[id]`.
- `lib/admin-auth.ts` ampliado para identificar o administrador logado e seu papel.
- Migration `20260926_gerenciador_usuarios.sql` adicionada para `nome`, `role`, índice e função `is_owner()`.
- Navegação do painel passa a incluir o atalho “Usuários”.
- Integração preserva o tema atual do painel: fundo cinza-claro e botões mostarda.

## 2026-09-26 — Cadastro rápido: categorias, marca e modelo
- Lista administrativa ampliada para 34 categorias e reorganizada em ordem alfabética.
- Seletor de categoria substituído por radio buttons pesquisáveis, com busca sem acentos.
- Novas ofertas não recebem mais uma categoria padrão silenciosa; se a detecção falhar, a categoria fica vazia e precisa ser escolhida antes de salvar.
- Reconhecimento automático de categoria refeito com pontuação por palavras-chave e maior peso para o título do produto.
- Reconhecimento de marca ampliado com dezenas de marcas conhecidas e regras para evitar inferências indevidas em acessórios.
- Reconhecimento de modelo ampliado para famílias e códigos comuns, ignorando especificações que poderiam ser confundidas com modelo.
- Categoria, Marca e Modelo não reconhecidos recebem aviso visual para revisão antes da publicação.
- Ícones públicos atualizados para as novas categorias.

## 2026-09-26 — Compartilhamento com link curto e prévia social

- Criada rota curta de compartilhamento no formato `/p/CODIGO` usando o código final do slug existente, sem alterar o banco de dados.
- O botão **Compartilhar** agora envia nome do produto, preço, loja e o link curto no próprio texto, evitando mensagens que chegam apenas com a URL.
- Metadados Open Graph das ofertas foram reforçados com título contendo produto + preço e descrição com preço/loja.
- A foto cadastrada do produto passa a ser a primeira imagem social; o card Open Graph gerado pelo site fica como fallback.
- A rota curta possui metadados próprios para WhatsApp, Facebook, Telegram e outros aplicativos de mensagem e redireciona o visitante para a página completa da oferta.

## 2026-09-26 — Pesquisa nas listagens administrativas

- Adicionado campo de pesquisa na listagem de **Ofertas** do painel administrativo.
- Adicionado campo de pesquisa na listagem de **Cupons** do painel administrativo.
- A pesquisa pode ser executada pelo botão **Pesquisar** ou pela tecla **Enter**.
- A busca ignora acentos, maiúsculas/minúsculas e pontuação.
- É possível pesquisar usando apenas parte do texto; vários termos podem ser combinados.
- Ofertas podem ser encontradas por título, loja, categoria, marca, modelo, cupom, status e outros dados cadastrados.
- Cupons podem ser encontrados por código, loja, descrição, desconto, status e demais informações cadastradas.
- Resultado da busca mantém os mesmos botões de edição, exclusão, publicação e republicação da listagem normal.

## 2026-09-28 — Reconhecimento de ofertas, categorias, imagens e compartilhamento

- Reconhecimento de preços ampliado para valores com ou sem centavos, incluindo `DE R$`, `POR R$`, Pix e parcelamento.
- O padrão `DE R$...` passa a ter prioridade explícita para preencher o preço antigo.
- Reconhecimento de título, loja, categoria, marca e modelo reforçado para textos de afiliados e publicações prontas.
- Adicionadas as categorias **Bebidas** e **Cuidados Pessoais**.
- Seletor administrativo de categoria convertido para lista suspensa (`select`), evitando textos estourando os botões.
- Busca automática de imagem reforçada com user-agents sociais, Open Graph, Twitter Cards, JSON-LD, JSON serializado, `srcset`, lazy-loading, redirects HTML/JS, canonical e links de redirecionamento.
- Quando a loja bloqueia o download da imagem, o painel pode usar diretamente a imagem pública descoberta no preview como fallback.
- Compartilhamento de cupons reformulado com nome do cupom em destaque, benefício, loja, validade e link do Achado do Alê.
- Criada rota intermediária curta `/c/CODIGO` para cupons, com Open Graph próprio e redirecionamento para a página externa do cupom.
- Compartilhamento de ofertas reformulado com nome em destaque, preço antigo, menor preço disponível, loja e link curto do site.
- O preço social de ofertas agora usa o menor valor entre preço atual e Pix.

## 2026-09-28 — Login administrativo
- Reformulação visual da tela de login do painel administrativo.
- Correção dos campos de e-mail e senha para manter fundo claro e texto legível mesmo com `color-scheme: dark` global.
- Adição de botão com ícone de olho para mostrar/ocultar a senha.
- Melhoria de foco, placeholders, autofill/autocomplete e mensagens de erro/recuperação.

## 2026-09-28 — Ajuste do ícone de senha no login administrativo
- Reduzido o botão de mostrar/ocultar senha para 28x28 px.
- Ícone centralizado verticalmente dentro do campo, sem ultrapassar os limites do input.
- Reduzido o ícone do olho para 16x16 px e ajustado o espaço interno do campo de senha.

## 2026-09-28 — Ajuste do botão de visibilidade da senha

- Mantém o botão do olho fixo e centralizado dentro do campo de senha.
- Remove o deslocamento vertical herdado da animação global de botões.
- Mantém apenas uma interação sutil de cor/sombra no hover e leve escala no clique.

## 2026-10-01 - Atualizacao ao vivo da vitrine publica
- Adicionado listener global do Supabase Realtime para `offers` e `coupons`.
- Paginas publicas passam a receber novas publicacoes e alteracoes sem recarregar o navegador.
- Atualizacao usa `router.refresh()` do Next.js, evitando reload completo da pagina.
- Pagina de categoria marcada com `revalidate = 0` para garantir dados atuais em cada refresh.
- Favoritos refaz sua consulta quando uma oferta recebe alteracao em tempo real.
- Adicionada sincronizacao ao retornar para uma aba que ficou em segundo plano.
- Listener fica desativado em `/admin` e `/login` para nao interferir em formularios administrativos.
- Adicionada migration idempotente para habilitar `offers` e `coupons` na publication `supabase_realtime`.

## 2026-10-02 — Características opcionais sempre visíveis no admin
- A seção "Características opcionais" da Etapa 5 do cadastro/edição de ofertas deixou de ser recolhível.
- Voltagem, Cor, Tamanho e Capacidade permanecem sempre visíveis no painel administrativo, sem alterar o funcionamento ou a obrigatoriedade dos campos.

## 2026-10-05 — Mini relatório de cupons selecionados (web admin)
- Adiciona seleção manual de cupons em `/admin/cupons`.
- Gera relatório textual dos cupons selecionados com benefício, termos, validade com hora e link curto do site.
- Adiciona compartilhamento via Web Share API e cópia para área de transferência.
- Seleção persiste entre páginas da listagem administrativa.
- Alteração somente web; sem mudanças no Supabase ou nos aplicativos.
\n## 2026-10-06 — Mini relatório de cupons ultracompacto\n- O compartilhamento de cupons selecionados passou a usar apenas nome do cupom em negrito, benefício, validade e link curto.\n- Observações e termos de uso deixaram de ser incluídos no mini relatório para reduzir o tamanho da mensagem.\n- Quando existir um benefício textual em `valorCupom` (ex.: `22% OFF`), ele é preservado; caso contrário, usa-se o percentual cadastrado.\n
## 2026-10-06 — Política de Privacidade completa
- Expande a página `/privacidade` com escopo para site, Android e iOS.
- Documenta LGPD, bases legais, cookies, armazenamento local, métricas, cliques, avisos de ofertas, administradores, apps móveis, operadores, transferências internacionais, afiliados, retenção, segurança, direitos dos titulares e crianças/adolescentes.
- Inclui links para referências oficiais da ANPD, LGPD e Marco Civil da Internet.

## 2026-10-06 — Destaque da página atual no menu

- O menu superior agora destaca a seção em que o visitante está navegando.
- `Categorias` permanece destacado também dentro de páginas `/categoria/...`.
- `Cupons`, `Favoritos` e `Já perdeu?` recebem estado ativo apenas em suas respectivas páginas.
- `Início` permanece sem destaque na Home, conforme solicitado.
- A navegação mobile recebeu o mesmo comportamento para manter consistência visual.

## 2026-10-06 — Categorias com emojis e animações
- Adiciona emoji próprio em cada botão da página pública de categorias.
- Adiciona entrada suave, elevação discreta, brilho leve e microanimação dos emojis no hover/touch.
- Mantém a grade, rotas e conteúdo das categorias inalterados.

## 2026-10-07 — História do projeto e transparência comercial
- Reformulada a página pública `/sobre` com a trajetória do criador, origem do projeto em agosto de 2026, desenvolvimento independente com apoio de IA e perspectivas dos apps Android/iOS.
- Ampliada a página pública `/afiliados` para explicar indicações, comissionamento, responsabilidades comerciais e ciência do usuário em linguagem acessível.
- A página `/privacidade` foi preservada, sem misturar divulgação comercial com política de tratamento de dados.
- Nenhuma alteração em banco de dados, sistemas de administração ou aplicativos.
