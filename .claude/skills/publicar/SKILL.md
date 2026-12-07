---
name: publicar
description: Publica uma versão nova da evolium-toolkit no npm — valida, mostra a versão anterior e a nova, pede confirmação, corre a pipeline local do release.yml e abre o PR de release (ramo release/vX.Y.Z, commit "chore(release)"), porque o main só aceita PRs aprovados. Depois do merge, o workflow tag-release.yml cria a tag e o release.yml publica após aprovação; --tag é o recurso manual se a tag automática falhar. Usar quando o utilizador pedir para publicar, lançar, fazer release ou enviar uma versão nova da toolkit.
argument-hint: vX.Y.Z [--tag]
---

# /publicar

Argumentos recebidos: `$ARGUMENTS`

Formato:

- `/publicar vX.Y.Z` — **fase 1**: abre o PR de release. Depois do merge, a
  tag é criada sozinha (`.github/workflows/tag-release.yml`) e o
  `release.yml` publica no npm depois da aprovação do environment `release`.
- `/publicar vX.Y.Z --tag` — **fase 2 manual**, só se a tag automática não
  tiver aparecido depois do merge.

Este comando é um invólucro de `tools/publicar.mjs` (`npm run publicar`), que
faz o trabalho e as validações todas. **Nunca** substituir o script por
comandos git/npm à mão, e **nunca** correr `npm publish` (regra inviolável 7):
quem publica é o GitHub Actions, por causa da tag.

Porquê duas fases: o `main` está protegido por um ruleset da organização
`evolium-ao` (PR obrigatório, aprovação de uma equipa designada dada depois do
último push). Um push directo para o `main` é recusado. Detalhe em
`docs/contributing.md`, "Publicar uma versão nova".

## 0. Que fase?

- Sem `--tag`: fase 1 (passos 1 a 5).
- Com `--tag`: fase 2 (passo 6).
- Se não for claro, vê o estado: `projects/toolkit/package.json` no `main`
  já tem a versão pedida e o CHANGELOG já tem `## [X.Y.Z]`? Então o PR entrou:
  confirma se a tag `vX.Y.Z` existe (`git ls-remote --tags origin vX.Y.Z`) e
  se há um run do Release à espera de aprovação. Só sem tag é a fase 2 manual.
  Existe `release/vX.Y.Z` no origin com PR aberto? Então falta a aprovação e
  o merge.

## 1. Versão

Se faltar a versão ou não for `vX.Y.Z`, pára e mostra o formato acima, com a
versão actual (`projects/toolkit/package.json`) e a sugestão do próximo patch,
minor e major. Não adivinhes a versão.

## 2. Pré-verificações da fase 1 (rápidas, sem alterar nada)

- Ramo `main`, actualizado (`git pull`).
- `git status --porcelain` vazio. Se houver alterações, não as metas no PR de
  release: elas vão num PR próprio, antes.
- A secção `## [Não publicado]` do `CHANGELOG.md` tem conteúdo. Se estiver
  vazia, propõe um texto (Keep a Changelog, em português, a partir de
  `git log v<anterior>..HEAD`). Como o `main` só muda por PR, esse texto tem
  de entrar por um PR próprio antes do de release, ou acordar com o
  utilizador incluí-lo à mão no ramo `release/vX.Y.Z` antes da aprovação.

## 3. Confirmação da fase 1 (PARAGEM OBRIGATÓRIA)

Mostra ao utilizador, e pergunta com `AskUserQuestion` (Abrir o PR / Dry-run
primeiro / Cancelar):

- **Versão anterior → versão nova**;
- as notas de `## [Não publicado]` que vão para `## [X.Y.Z] - <hoje>`;
- o que acontece: pipeline completa (alguns minutos), ramo `release/vX.Y.Z`,
  commit, push e PR. **Nada é publicado nesta fase.**

Não avances sem resposta explícita.

## 4. Correr a fase 1

- **Abrir o PR:** `npm run publicar -- --version vX.Y.Z --yes` (o `--yes`
  porque a confirmação já foi feita aqui). Corre em primeiro plano com
  timeout longo (até 10 min).
- **Dry-run primeiro:** `npm run publicar -- --version vX.Y.Z --dry-run`;
  mostra o resultado e volta ao passo 3.

Se o script falhar, mostra a mensagem real (`✖ …`) e o passo em que parou.
Não tentes contornar a validação (ex.: `--no-verify`, apagar tags ou ramos
remotos, `push --force`); explica a causa e o que o utilizador pode fazer.

## 5. Depois da fase 1

Diz ao utilizador, com o link do PR:

1. pedir a aprovação a alguém da equipa designada pelo ruleset (o autor não
   pode aprovar o próprio PR);
2. **não fazer mais pushes para o ramo** — anulam a aprovação;
3. fazer merge. O workflow **Tag de release** cria a tag `vX.Y.Z` e arranca o
   **Release** sozinho;
4. aprovar a publicação em **Actions → Release (vX.Y.Z) → Review deployments →
   release → Approve and deploy**. Uma versão publicada só pode ser retirada
   nas primeiras 72 h.

Para confirmar no fim: `npm view @evolium-kit/toolkit version`. Num pacote ou
versão acabados de publicar, o índice do registry pode dar 404 durante uns
minutos; o documento da versão
(`https://registry.npmjs.org/@evolium-kit/toolkit/X.Y.Z`) aparece primeiro.

## 6. Fase 2 manual: tag (só se a automática falhar)

Só quando o PR já entrou e a tag `vX.Y.Z` **não** existe no origin (ex.: o
workflow **Tag de release** falhou, ou um ruleset de tags recusou o bot).

1. Confirma com `AskUserQuestion` (Criar a tag / Cancelar): tag `vX.Y.Z` no
   `HEAD` do `main` actualizado; o release.yml corre a pipeline, **espera
   pela aprovação do environment `release`** e publica no npm público.
2. Corre `npm run publicar -- --version vX.Y.Z --tag --yes` (timeout longo:
   acompanha o workflow, que fica parado até à aprovação).
3. Diz ao utilizador para aprovar em **Actions → (o run) → Review
   deployments → release**.

Se o script disser "o workflow de release falhou" logo a seguir a um erro de
rede do `gh` (`wsarecv`, `failed to get run`), não é verdade: confirma com
`gh run view <id>` antes de concluir o que quer que seja.

## 7. Resumo

No fim: versão publicada, PR e tag, resultado do workflow, e como actualizar
no projecto consumidor:

```bash
npm install @evolium-kit/toolkit@X.Y.Z
```
