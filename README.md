# Estação Real — site

Site estático (uma página) da **Estação Real**: churrasco e almoço na brasa, de quarta a domingo, com entrega na Nova Holanda, no Parque União e no Sem Terra.

No ar em **https://nikefla22.github.io/estacao-real/**.

O conteúdo foi tirado do perfil público [@estaacao.reall](https://www.instagram.com/estaacao.reall/): bio, legendas, cardápio publicado em 4/jun/2022 e fotos dos posts.

## Pendências de conteúdo

| Item | Situação | Onde editar |
|---|---|---|
| Endereço (Rua Princesa Isabel, 49, esquina com Joaquim Nabuco) | Tirado de posts de **2022**. O link do mapa busca só "Rua Princesa Isabel, 49, Rio de Janeiro" | `src/index.html` (seção `#onde`) e `SITE.maps` em `scripts/build.mjs` |
| Horário de funcionamento | O perfil só diz **quarta a domingo**, sem horário de abertura e fechamento | `src/index.html` (seção `#horarios`) |
| Cardápio | Pratos do cardápio de 2022. **Preços ficaram de fora** de propósito, porque estão desatualizados | `src/index.html` (seção `#cardapio`) |
| Fotos | 6 fotos dos posts do próprio perfil, cortadas e convertidas para WebP | `public/img/` |
| WhatsApp | (21) 99700-3628, com mensagem pronta | `SITE.whatsapp` em `scripts/build.mjs` |

## Stack (tudo open source e com versão fixa)

| Ferramenta | Para quê | Licença |
|---|---|---|
| [Tailwind CSS](https://github.com/tailwindlabs/tailwindcss) 4.3.5 (CLI) | CSS compilado no build, sem CDN | MIT |
| [Lucide](https://github.com/lucide-icons/lucide) 1.76.0 (`lucide-static`) | Ícones, embutidos como SVG | ISC |
| [Simple Icons](https://github.com/simple-icons/simple-icons) 16.38.0 | Ícones do WhatsApp e do Instagram, embutidos como SVG | CC0-1.0 |
| [Fontsource](https://github.com/fontsource/font-files): Big Shoulders Display e IBM Plex Mono 5.3.0 | Fontes servidas pelo próprio site | OFL-1.1 |
| GitHub Actions + GitHub Pages | Build e hospedagem | — |

## Segurança

- **Nenhum JavaScript.** A página não tem nenhum script executável. A CSP usa `script-src 'none'`.
- **CSP estrita** via `<meta http-equiv="Content-Security-Policy">`: `default-src 'none'`. Só são liberados CSS, imagens e fontes do próprio domínio. O arquivo único usa hash SHA-256 do `<style>` em vez de `'unsafe-inline'`.
- **Nenhum recurso de terceiros em tempo de execução**: sem Google Fonts, sem CDN, sem iframe de mapa, sem pixel e sem analytics. O visitante só sai do site se clicar num link (WhatsApp, Instagram, Maps), e todos esses links usam `rel="noopener noreferrer"`.
- **Cadeia de suprimentos:**
  - dependências com versão exata (`save-exact`) e `package-lock.json`;
  - `ignore-scripts=true` no `.npmrc`, para nenhum pacote rodar script de instalação;
  - na hora de escolher as versões, só entraram releases com pelo menos 14 dias de publicação;
  - o CI roda `npm audit --audit-level=moderate` e `npm audit signatures` antes de cada deploy;
  - as Actions oficiais (`actions/*`) estão fixadas por **SHA de commit**;
  - o `GITHUB_TOKEN` tem permissão mínima por job, e o checkout usa `persist-credentials: false`;
  - o Dependabot abre PRs semanais de npm e Actions com *cooldown* de 7 dias.
- Hoje o `npm audit` dá **0 vulnerabilidades**.

> Limite do GitHub Pages: não dá para configurar cabeçalhos HTTP como `X-Frame-Options` ou `frame-ancestors`. Se precisar disso, publique o mesmo `dist/` atrás do Cloudflare Pages ou do Netlify e adicione um arquivo `_headers`.

## Rodar localmente

```bash
npm ci
npm run build          # gera dist/ e preview/estacao-real.html
npx serve dist         # ou qualquer servidor estático
```

O `preview/estacao-real.html` é a versão em arquivo único, com CSS, fontes e fotos embutidos. Abre direto no navegador, sem servidor.

## Publicar no GitHub Pages

1. Crie um repositório no GitHub e suba este projeto na branch `main`.
2. No repositório, vá em **Settings → Pages → Build and deployment → Source** e escolha **GitHub Actions**.
3. A cada push na `main`, o workflow `.github/workflows/deploy.yml` instala, audita, compila e publica.
4. Domínio próprio (opcional): em **Settings → Pages → Custom domain**, ative também **Enforce HTTPS**.

## Estrutura

```
src/index.html        → página (marcadores {{...}} são preenchidos no build)
src/input.css         → Tailwind + tema (cores, fontes, animação do letreiro)
public/img/           → fotos já cortadas e otimizadas em WebP
public/favicon.svg
scripts/build.mjs     → build sem dependências extras (Node puro + Tailwind CLI)
.github/workflows/    → deploy no GitHub Pages
.github/dependabot.yml
```

Ícones no HTML: `{{icon nome "classes"}}` usa o Lucide e `{{brand nome "classes"}}` usa o Simple Icons. Os nomes estão em lucide.dev e simpleicons.org.
