# Relatório — correção do Analytics (22/12/2026)

## Problemas encontrados
1. SQL sem GRANT para `service_role` (causa provável de nada ser gravado em projetos Supabase sem exposição automática de tabelas).
2. Etapas da jornada iam para `/api/track`, que não existe no site.
3. `public/analytics.js` enviava para o domínio do site, não para o painel.
4. ZIP do painel tinha uma pasta extra (se o repositório estiver assim e sem Base directory, as funções não são publicadas).
5. OPTIONS respondia 204 com corpo; Node sem versão fixada.
6. Painel: limite de 1000 linhas, datas em UTC, etapas contando eventos, sem atualização periódica.
7. Aba Solicitações: o site não chama `record-request` (não alterado).

## Arquivos alterados
Painel: public/analytics.js, netlify/functions/ingest-event.mjs, netlify/functions/record-request.mjs, src/App.tsx, netlify.toml, supabase/schema.sql, supabase/CORRECAO.sql (novo)
Site: public/cn-track.js, index.html, netlify.toml, src/components/RewardFlow.tsx

## Publicação (os dois projetos)
Base directory: vazio · Build: npm run build · Publish: dist · Functions: netlify/functions · Node: 22

## Variáveis
Painel: VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, ALLOWED_SITE_ORIGINS=https://bloxfruites.netlify.app, DISCORD_WEBHOOK_URL (opcional)
Site: DISCORD_WEBHOOK_URL

## Testes
Passaram (Supabase SIMULADO, servidor local): OPTIONS 204; POST 202; duplicado ignorado; inválido 400; origem não autorizada 403; GET 200; Chromium em 1280/800/390 px entre origens diferentes: session_start, page_view, entrada, navigation, escolha_fruta, session_end.
Sintaxe de App.tsx e RewardFlow.tsx: sem erros.
NÃO executados: build de produção (sem acesso ao npm), SQL (sem Postgres), site publicado, banco real, leitura pelo painel, cliques no fluxo real do site.
