# CodeNexus Analytics — Blox Fruits

Painel administrativo independente. Este projeto não substitui nem altera o site principal. Stack: React, TypeScript, Vite, Netlify Functions e Supabase.

## O que está incluído

- Dashboard com visitantes únicos, sessões ativas, page views, conversão, gráficos, dispositivos, navegadores e etapas.
- Login por Supabase Auth; somente contas com `app_metadata.role = admin` podem acessar os dados.
- Lista de solicitações com nick, fruta, avatar público opcional, protocolo e status editável.
- Atualização em tempo real via Supabase Realtime.
- Endpoints Netlify para eventos, registro de solicitações e teste administrativo do Discord.
- Script `public/analytics.js` para instalar no site principal.
- SQL com tabelas, índices, RLS e permissões necessárias.
- Cabeçalhos de segurança e instruções de implantação.

Os indicadores começam vazios e só exibem dados efetivamente recebidos. Não há leitura de mensagens, senhas, teclas digitadas, comprovantes ou conteúdo de campos pelo script de Analytics.

---

## 1. Criar e preparar o Supabase

1. Crie um projeto em https://supabase.com/.
2. No projeto, abra **SQL Editor → New query**.
3. Cole e execute todo o conteúdo de `supabase/schema.sql`.
4. Abra **Authentication → Users → Add user** e crie o administrador com e-mail e senha.
5. No SQL Editor, atribua o papel administrativo. Troque o e-mail pelo endereço cadastrado:

   ```sql
   update auth.users
   set raw_app_meta_data =
     coalesce(raw_app_meta_data, '{}'::jsonb) ||
     '{"role":"admin"}'::jsonb
   where email = 'SEU-EMAIL@DOMINIO.COM';
   ```

6. Saia e entre novamente no painel depois de atribuir a função, para renovar o token.
7. O SQL tenta adicionar automaticamente `analytics_events` e `site_requests` à publicação `supabase_realtime`, sem duplicar tabelas já incluídas. Confira em **Database → Publications** se ambas aparecem habilitadas.
8. Em **Project Settings → API**, copie:
   - Project URL;
   - anon/public key;
   - service_role key (somente para variável privada da Netlify).

**Importante:** nunca coloque a `service_role` key em arquivos do frontend, no GitHub público ou em variáveis com prefixo `VITE_`.

## 2. Publicar o painel na Netlify

1. Extraia o ZIP.
2. Envie a pasta `codenexus-analytics-blox-fruits` para um repositório GitHub novo, ou importe essa pasta/repositório na Netlify.
3. Na configuração de build da Netlify, use:
   - Build command: `npm run build`
   - Publish directory: `dist`
   - Functions directory: `netlify/functions`
4. Em **Site configuration → Environment variables**, cadastre:

   | Variável | Valor |
   |---|---|
   | `VITE_SUPABASE_URL` | URL do projeto Supabase |
   | `VITE_SUPABASE_ANON_KEY` | anon/public key |
   | `SUPABASE_URL` | URL do projeto Supabase |
   | `SUPABASE_SERVICE_ROLE_KEY` | service_role key |
   | `ALLOWED_SITE_ORIGINS` | domínio exato do site principal, incluindo `https://` |
   | `DISCORD_WEBHOOK_URL` | webhook do Discord (opcional) |

   Em `ALLOWED_SITE_ORIGINS`, use somente origens autorizadas, separadas por vírgula. O backend remove barras finais automaticamente. Exemplo:
   `https://SEU-SITE-PRINCIPAL.netlify.app`

   Se houver domínio próprio e domínio Netlify usados pelo site principal, inclua ambos. Não coloque caminho depois do domínio.

5. Faça o deploy. Quando terminar, abra o domínio do painel e entre com o usuário administrador criado no Supabase.

### Deploys futuros

Depois de alterar arquivos no GitHub, faça commit/push. Com a integração Git ativa, a Netlify inicia um novo deploy automaticamente. Mudanças em variáveis de ambiente exigem novo deploy.

## 3. Instalar Analytics no site principal

O arquivo `public/analytics.js` é servido pelo domínio do painel. No `index.html` do site principal, antes de `</body>`, adicione:

```html
<script src="https://SEU-PAINEL.netlify.app/analytics.js" defer></script>
```

Substitua `SEU-PAINEL` pelo subdomínio real da Netlify do painel. O endpoint de coleta usa automaticamente o mesmo domínio do script; não precisa editar o arquivo JS nem criar um endpoint manual.

O script registra page views, sessão anônima, dispositivo, navegador e mudanças de rota. Ele não lê formulários nem coleta nick, fruta, senha, texto digitado, imagem ou comprovante.

Para registrar etapas nos pontos adequados do fluxo do site, chame:

```js
window.CodeNexusAnalytics?.track('entrada');
window.CodeNexusAnalytics?.track('navegacao');
window.CodeNexusAnalytics?.track('escolha_fruta');
window.CodeNexusAnalytics?.track('formulario');
window.CodeNexusAnalytics?.track('concluido');
```

Use somente os nomes acima. Não passe dados pessoais para `track`.

## 4. Integrar as solicitações enviadas pelo formulário

O ZIP recebido é o projeto do painel e **não contém o código-fonte do formulário/site principal**. Por isso, não é possível inserir automaticamente a chamada no arquivo real de envio sem o ZIP/repositório atual do site principal.

Para alimentar a aba **Solicitações**, o site principal deve chamar o endpoint depois que o envio original tiver sido confirmado com sucesso. Exemplo de integração no ponto de sucesso do formulário:

```js
// Execute somente depois de confirmar que submit-proof foi concluído com sucesso.
try {
  await fetch('https://SEU-PAINEL.netlify.app/.netlify/functions/record-request', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      submission_id: protocoloUnico,
      roblox_nick: nickRoblox,
      fruit: frutaEscolhida,
      avatar_url: avatarPublicoRoblox || null
    })
  });
} catch (error) {
  // Não interrompa nem reverta o envio principal por falha do Analytics.
  console.error('Analytics de solicitação indisponível');
}
```

Troque `protocoloUnico`, `nickRoblox`, `frutaEscolhida` e `avatarPublicoRoblox` pelos nomes reais já usados no seu formulário. O `submission_id` deve ser único por envio. O avatar é opcional e só aceita URL pública Roblox no domínio `tr.rbxcdn.com`.

A chamada complementar não deve enviar comprovante, senha, token, mensagem privada ou qualquer credencial. O endpoint só aceita a origem configurada em `ALLOWED_SITE_ORIGINS`, valida os campos e aplica limitação básica de requisições. A chamada deve ocorrer apenas depois do sucesso do fluxo principal.

**Não remova nem substitua a função `submit-proof` ou a webhook atual do site principal.** Esta integração é complementar e não muda o fluxo de envio existente.

## 5. Configurar e testar o Discord

1. Crie/recupere a webhook no Discord.
2. Na Netlify do painel, defina `DISCORD_WEBHOOK_URL` com a URL completa.
3. Faça novo deploy.
4. Entre no painel com administrador e abra **Integração → Testar conexão**.

A URL da webhook fica somente no backend. O teste envia uma mensagem simples ao canal. Webhooks do Discord são de entrada: não permitem ler histórico nem mensagens anteriores.

## 6. Desenvolvimento local

Crie um arquivo `.env` a partir de `.env.example` e preencha as credenciais. Depois:

```bash
npm install
npm run dev
```

Para executar as Netlify Functions localmente, instale a Netlify CLI e use `netlify dev`, com as variáveis de ambiente configuradas no ambiente local.

## 7. Privacidade, segurança e operação

- Publique um aviso de privacidade no site principal informando analytics anônimo e, separadamente, a finalidade de tratamento do nick/fruta/avatar quando a solicitação for enviada.
- O painel usa a anon key no navegador; a service role e a webhook permanecem nas funções server-side.
- RLS restringe leitura e alteração de status a contas autenticadas com `app_metadata.role = admin`.
- A tabela de eventos não guarda IP, geolocalização, fingerprint, texto de formulário ou arquivos.
- A limitação de requisições das funções usa memória da instância Netlify; ela é uma proteção básica e não um rate limiter distribuído.
- Retenção sugerida: analytics por 90 dias e solicitações por 30 dias. O SQL contém comandos de exemplo comentados; configure uma rotina agendada no Supabase para aplicar a retenção que sua política de privacidade informar.
- O dashboard mostra no máximo 1.500 eventos no período e 200 solicitações na tabela por consulta.
- O painel não importa o histórico antigo do Discord. Solicitações aparecem a partir da integração após o deploy.
- Sessões ativas são sessões com evento nos últimos cinco minutos. Métricas dependem da instalação do script e dos eventos reais.

## Checklist antes de considerar publicado

- [ ] SQL executado no projeto Supabase.
- [ ] Usuário criado e papel `admin` atribuído.
- [ ] Realtime habilitado nas duas tabelas.
- [ ] Variáveis de ambiente cadastradas na Netlify do painel.
- [ ] `ALLOWED_SITE_ORIGINS` contém a origem real do site principal.
- [ ] Deploy do painel concluído e login administrativo testado.
- [ ] Script Analytics instalado no `index.html` do site principal.
- [ ] Chamada complementar de solicitações integrada no sucesso real do formulário.
- [ ] Aviso de privacidade publicado.
- [ ] Webhook testada (se utilizada).
