# OAuth 2.0 do Mercado Livre

## Redirect URI

Cadastre exatamente:

`https://achadosdoale.com/api/oauth/mercadolivre/callback`

A URI enviada na troca do authorization code é a mesma, sem query string.

## Variáveis de ambiente (somente servidor)

Configure na Vercel em **Project Settings → Environment Variables** para Production, Preview e Development conforme o ambiente:

- `MERCADOLIVRE_CLIENT_ID`: APP ID exibido no DevCenter do Mercado Livre.
- `MERCADOLIVRE_CLIENT_SECRET`: segredo da aplicação. Nunca use prefixo `NEXT_PUBLIC_`.
- `MERCADOLIVRE_REDIRECT_URI=https://achadosdoale.com/api/oauth/mercadolivre/callback`
- `MERCADOLIVRE_TOKEN_ENCRYPTION_KEY`: chave hexadecimal aleatória de 32 bytes (64 caracteres), usada com AES-256-GCM para criptografar access_token, refresh_token e PKCE verifier.

Gere a chave em ambiente seguro com `openssl rand -hex 32`. Guarde-a em um gerenciador de segredos e não a envie por chat, commit, issue ou log. Se a chave for perdida, os tokens já armazenados não poderão ser descriptografados e será necessário reconectar a conta.

## Fluxo implementado

1. Um administrador autenticado abre `/admin/mercadolivre` e inicia a conexão.
2. O servidor cria `state` aleatório de uso único, guarda somente seu SHA-256 e persiste o PKCE verifier criptografado por até 10 minutos.
3. O navegador é redirecionado para `https://auth.mercadolivre.com.br/authorization` com Authorization Code e PKCE S256.
4. O callback consome o state em uma única operação condicional. State ausente, inválido, expirado ou reutilizado é rejeitado.
5. O servidor troca o code em `POST https://api.mercadolibre.com/oauth/token`, enviando os parâmetros no body `application/x-www-form-urlencoded`, incluindo o mesmo redirect_uri e code_verifier.
6. Tokens são validados e criptografados com AES-256-GCM antes do armazenamento.
7. A renovação sob demanda usa `grant_type=refresh_token`, persiste o novo access_token e o novo refresh_token e adquire um lock no banco para impedir renovações concorrentes.
8. O teste de conexão consulta `GET https://api.mercadolibre.com/users/me` com o token no header Authorization.

O refresh_token do Mercado Livre é de uso único: cada renovação substitui o refresh_token anterior. A aplicação só tenta renovar quando o access_token está expirado ou a menos de 90 segundos de expirar. Se o Mercado Livre responder `invalid_grant`, a conexão muda para `reconnect_required`.

## Rotas

- `GET /api/oauth/mercadolivre/iniciar`: exige administrador e redireciona para consentimento.
- `GET /api/oauth/mercadolivre/callback`: callback OAuth público, protegido por state de uso único e PKCE.
- `GET /api/oauth/mercadolivre/status`: exige administrador; retorna metadados sem tokens.
- `POST /api/oauth/mercadolivre/testar`: exige administrador; verifica `/users/me`.

## Banco de dados

A migration `supabase/migrations/202611290001_mercadolivre_oauth.sql` cria duas tabelas privadas. RLS fica habilitado e não há policies para anon/authenticated. O acesso é feito apenas no servidor via service_role. A migration é aditiva e não altera tabelas existentes.

## Configuração no DevCenter

1. Abra a aplicação do Mercado Livre no DevCenter.
2. Configure a Redirect URI exatamente como a indicada acima.
3. Ative o fluxo **PKCE** na configuração da aplicação, usando o método S256, pois o fluxo do site envia `code_challenge`, `code_challenge_method=S256` e valida `code_verifier`.
4. Habilite os escopos mínimos `read` e `offline_access` na aplicação. O callback rejeita respostas que não tragam esses escopos. Adicione `write` somente se as operações de escrita forem realmente necessárias e estiverem autorizadas.
5. Copie APP ID e Client Secret para as variáveis de ambiente da Vercel.
6. Gere a chave de criptografia e configure as quatro variáveis.
7. Faça o deploy da branch/PR e, após o deploy, acesse **Administração → Mercado Livre → Conectar Mercado Livre**.

Não se assume que permissões de afiliados, publicação ou outros recursos estejam concedidas apenas por concluir OAuth. A disponibilidade depende das permissões habilitadas no DevCenter, da conta e dos requisitos de cada API.

## Testes e limites

Os testes automatizados e o build devem ser executados no pipeline do projeto antes do merge. O fluxo real depende de Client ID/Secret válidos, Redirect URI cadastrada e consentimento do titular da conta. O callback sem parâmetros deve responder HTTP 400; state inválido/expirado/reutilizado não troca o code.
