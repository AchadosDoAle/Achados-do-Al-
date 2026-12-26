# Login Instagram/Facebook para o app "Agente de Ofertas AN"

O site faz a parte do OAuth da Meta que precisa do `client_secret`. O app desktop
nunca vê o segredo; ele só abre uma URL no navegador e recebe o resultado numa
porta local.

## 1. App desktop abre no navegador

```
https://achadosdoale.com/instagram/conectar?porta=<PORTA>&app_state=<NONCE>
```

- `porta`: porta do servidor local do app (1024 a 65535).
- `app_state`: valor aleatório gerado pelo app (8 a 128 caracteres `A-Z a-z 0-9 _ -`).
  O app guarda e confere quando a resposta voltar.

O site gera um `state` assinado (HMAC, validade de 10 min) + cookie httpOnly e
redireciona para o diálogo de login da Meta. Permissões pedidas:
`instagram_basic, instagram_content_publish, pages_show_list, pages_read_engagement, business_management`.

## 2. Meta volta para o site

`GET /instagram/callback?code=...&state=...` — o site confere assinatura, validade e
cookie do `state`, troca o `code` por token (e depois pelo token de longa duração,
~60 dias) e busca as Páginas do Facebook com Instagram comercial vinculado.

## 3. Site devolve para o app

A página mostra "Conectado! Pode fechar esta janela" e, após 1 s, navega para:

```
http://127.0.0.1:<PORTA>/instagram/callback?status=ok
    &app_state=<NONCE>
    &access_token=<token do usuário, longa duração>
    &expires_in=<segundos>            (pode faltar)
    &ig_user_id=<id do Instagram comercial>
    &ig_username=<@ sem arroba>
    &page_id=<id da Página do Facebook>
    &page_name=<nome da Página>
    &contas=<base64url de JSON>        (só quando houver mais de uma conta)
```

`contas` é uma lista `[{ ig_user_id, ig_username, page_id, page_name }, ...]`; o mesmo
`access_token` serve para qualquer uma delas. Sem `contas`, use os campos de cima.

Em erro:

```
http://127.0.0.1:<PORTA>/instagram/callback?status=erro&motivo=<motivo>&app_state=<NONCE>
```

| motivo | quando |
|---|---|
| `cancelado` | usuário cancelou ou negou permissões |
| `sem_paginas` | nenhuma Página do Facebook foi liberada |
| `sem_instagram_comercial` | nenhuma Página tem Instagram Comercial/Criador vinculado |
| `codigo_expirado` | code expirado ou reutilizado |
| `falha` | qualquer outra falha com a Meta |

Se o `state` for inválido/expirado, o site **não** volta para o app (não dá para confiar
na porta); só mostra a mensagem de erro. O app deve ter um tempo limite de espera.

O que o app precisa fazer:
1. Conferir `app_state` igual ao que gerou; senão, ignorar.
2. Responder a esse GET com uma página simples ("Pronto, pode fechar esta janela").
3. Guardar o token localmente com segurança e avisar o usuário perto de vencer (~60 dias).

## Configuração (Vercel)

`META_APP_ID`, `META_APP_SECRET` (obrigatórias). Opcionais: `META_REDIRECT_URI`,
`META_GRAPH_VERSION`, `META_OAUTH_STATE_SECRET`. No app Meta, cadastre
`https://achadosdoale.com/instagram/callback` em "URIs de redirecionamento do OAuth válidos".
