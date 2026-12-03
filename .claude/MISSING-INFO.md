# Informação em falta

O que só o humano resolve: credenciais, decisões de negócio, acessos. Nada
disto é um problema de código — é trabalho ou decisão que precisa de alguém
com autoridade ou acesso que um agente não tem.

Convenção de estado: 🔴 bloqueia trabalho a jusante · 🟡 tem um valor
provisório em uso, decisão real ainda pendente · 🟢 resolvido, mantido como
registo.

---

## 🟢 Publicação — resolvido

`0.1.0` publicado em 2026-09-23, `0.1.1` em 2026-09-24. O repositório remoto
está ligado e o `release.yml` corre normalmente por tag `v*.*.*`.

---

## 🔴 Não existe backend real — só o mock do playground

**Bloqueia:** qualquer teste de integração real do plugin de autenticação ou
de qualquer plugin de recurso.

Todo o desenvolvimento corre contra `src/app/demo-api.interceptor.ts`, que
simula `/auth/login`, `/auth/refresh`, etc. em memória, sem rede. O contrato
exacto que o plugin de autenticação espera está documentado no
`INSTALL.md` (passo 10) e em `docs/plugins.md`, mas **nunca foi validado
contra uma API real**.

**Quem resolve:** a equipa de backend, confirmando:

- o URL base de produção/staging da API de autenticação;
- se o formato de resposta (`access_token`, `expires_in`,
  `user.full_name`, `user.roles`) corresponde exactamente ao que a toolkit
  espera, ou se os mappers em `auth.mappers.ts` precisam de ajuste;
- a política real de expiração de sessão (ver item de negócio abaixo).

---

## 🟢 Token do GitHub Packages por programador — resolvido

Decidido em 2026-12-03: a toolkit passa a ser publicada no **npm público**
(organização `evolium-kit` no npmjs.com), por isso quem instala deixa de
precisar de token, `.npmrc` ou conta na organização do GitHub. A
publicação usa o secret `NPM_TOKEN` do environment `release`. Por fazer:
trocá-lo por Trusted Publishing (OIDC), ver `docs/contributing.md`.

---

## 🟡 `environment: release` existe — falta confirmar o aprovador

O environment `release` existe em `evolium-ao/evolium-toolkit` (confirmado
em 2026-12-03 com `gh api …/environments`) e guarda o secret `NPM_TOKEN`.
**Confirmado em 2026-12-03: não tem nenhuma regra de protecção**
(`protection_rules: []`). Qualquer push de tag `v*.*.*` publica no npm
público sem aprovação de ninguém, e uma versão publicada só pode ser
retirada nas primeiras 72 h.

**Quem resolve:** quem administra o repositório. Decisão associada: quem
deve ser o aprovador designado desse environment?

---

## 🟡 Paleta de cores — escolha técnica, sem validação de marca

**Não bloqueia, mas devia ser confirmado antes de um rollout largo.**

A paleta "flat design" em `theme/src/lib/default-theme.ts` foi escolhida
tecnicamente (contraste WCAG AA verificado, documentado em
`docs/theming.md`), **não** por decisão de marca/design da Evolium. As cores
primárias (`#2563eb` claro / `#60a5fa` escuro) são um azul genérico, não
necessariamente a cor institucional da Evolium.

**Quem resolve:** a equipa de design/marketing da Evolium — confirma se
esta paleta serve como omissão, ou se deve ser substituída antes de qualquer
projecto cliente-facing a usar. Substituir é uma alteração isolada a
`default-theme.ts` e `styles/evolium-theme.css`; não afecta a arquitectura.

---

## 🟡 Política de expiração de sessão — usa omissões, não uma decisão

**Não bloqueia o desenvolvimento actual, mas afecta produção.**

`EvoAuthConfig.refreshSkewSeconds` tem omissão `0` (sem margem de segurança
antes de considerar o token expirado). Não há nenhuma decisão de produto
registada sobre:

- duração da sessão (`expires_in`, controlado pelo backend);
- margem de segurança antes de renovar (`refreshSkewSeconds`, controlado
  pelo consumidor);
- se sessões devem expirar por inactividade, e não só por tempo absoluto.

**Quem resolve:** quem for dono do produto do projecto consumidor — cada
projecto configura isto no seu próprio `withPlugin(authPlugin(), { … })`, não
é uma decisão da toolkit em si, mas vale a pena ter uma recomendação por
omissão da Evolium.

---

## 🟢 Licença do pacote: Apache-2.0 — resolvido

Decidido em 2026-12-03, junto com a passagem para o npm público: a licença
passa de `UNLICENSED` a **Apache-2.0**. Foi escolhida em vez da MIT pela
concessão explícita de patentes e por não dar direito à marca "Evolium". O
texto oficial está em `LICENSE` (raiz) e em `projects/toolkit/LICENSE`, que
vai no pacote (o `verify-dist.mjs` confirma).

**Ainda em aberto (não bloqueia):** a linha de copyright/`NOTICE` com a
designação legal exacta da empresa. Hoje não existe `NOTICE`.
