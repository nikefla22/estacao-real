# Estação Real — site

Site estático (uma página) da **Estação Real**: churrasco e almoço na brasa, de terça a domingo (fechado às segundas), com entrega na Nova Holanda, no Parque União e no Sem Terra.

No ar em **https://estacao-real.vercel.app/** (hospedado na Vercel).

O conteúdo foi tirado do perfil público [@estaacao.reall](https://www.instagram.com/estaacao.reall/): bio, legendas, cardápio publicado em 4/jun/2022 e fotos dos posts.

## Pendências de conteúdo

| Item | Situação | Onde editar |
|---|---|---|
| Endereço (Rua Princesa Isabel, 49, esquina com Joaquim Nabuco) | Tirado de posts de **2022**. O link do mapa busca só "Rua Princesa Isabel, 49, Rio de Janeiro" | `src/index.html` (seção `#onde`) e `SITE.maps` em `scripts/build.mjs` |
| Horário de funcionamento | Terça a domingo, fechado às segundas (definido pelo dono). Falta o horário de abertura e fechamento | `src/index.html` (seção `#horarios`) |
| Cardápio e preços | Pratos do cardápio de 2022. **Preços ficaram de fora** de propósito, porque estão desatualizados: o pedido mostra "a confirmar" até o dono preencher | `src/cardapio.js` |
| Taxa de entrega por bairro | Ainda não informada ("a confirmar") | `src/cardapio.js` → `entrega.bairros` |
| Guarnição, retirada e dinheiro | Montados a partir do cardápio publicado. Confirmar: escolha da base, batata **ou** salada, se aceita retirada no local e se aceita dinheiro | `src/cardapio.js` |
| Fotos | 6 fotos dos posts do próprio perfil, cortadas e convertidas para WebP | `public/img/` |
| WhatsApp | (21) 99700-3628, com mensagem pronta | `SITE.whatsapp` em `scripts/build.mjs` |

## Stack (tudo open source e com versão fixa)

| Ferramenta | Para quê | Licença |
|---|---|---|
| [Tailwind CSS](https://github.com/tailwindlabs/tailwindcss) 4.3.5 (CLI) | CSS compilado no build, sem CDN | MIT |
| [Lucide](https://github.com/lucide-icons/lucide) 1.76.0 (`lucide-static`) | Ícones, embutidos como SVG | ISC |
| [Simple Icons](https://github.com/simple-icons/simple-icons) 16.38.0 | Ícones do WhatsApp e do Instagram, embutidos como SVG | CC0-1.0 |
| [Fontsource](https://github.com/fontsource/font-files): Big Shoulders Display e IBM Plex Mono 5.3.0 | Fontes servidas pelo próprio site | OFL-1.1 |
| Vercel | Hospedagem, HTTPS e cabeçalhos de segurança (`vercel.json`) | — |
| GitHub Actions | Auditoria de dependências e build em cada push | — |

## Segurança

- **Só scripts próprios e sem dependências:** `src/fx.js` (animações 3D), `src/cardapio.js` (dados do cardápio) e `src/pedido.js` (fluxo de pedido). Todo texto digitado pelo cliente é escapado antes de aparecer na tela, e nada é enviado a terceiros. A CSP só aceita scripts do próprio domínio (`script-src 'self'`); no arquivo único, só o script com o hash SHA-256 exato. Sem JavaScript, o site aparece inteiro, só sem movimento.
- **CSP estrita servida pelo servidor** (`vercel.json`) e repetida no `<meta http-equiv>`: `default-src 'none'`, `frame-ancestors 'none'`. Só são liberados CSS, imagens e fontes do próprio domínio. O arquivo único usa hash SHA-256 do `<style>` em vez de `'unsafe-inline'`.
- **Nenhum recurso de terceiros em tempo de execução**: sem Google Fonts, sem CDN, sem iframe de mapa, sem pixel e sem analytics. O visitante só sai do site se clicar num link (WhatsApp, Instagram, Maps), e todos esses links usam `rel="noopener noreferrer"`.
- **Cadeia de suprimentos:**
  - dependências com versão exata (`save-exact`) e `package-lock.json`;
  - `ignore-scripts=true` no `.npmrc`, para nenhum pacote rodar script de instalação;
  - na hora de escolher as versões, só entraram releases com pelo menos 14 dias de publicação;
  - o CI roda `npm audit --audit-level=moderate` e `npm audit signatures` antes de cada deploy;
  - as Actions oficiais (`actions/*`) estão fixadas por **SHA de commit**;
  - o `GITHUB_TOKEN` tem permissão mínima por job, e o checkout usa `persist-credentials: false`;
  - o Dependabot abre PRs semanais de npm e Actions com *cooldown* de 7 dias.
- **Cabeçalhos HTTP** na Vercel: CSP, HSTS, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy` e `Cross-Origin-Resource-Policy`.
- Hoje o `npm audit` dá **0 vulnerabilidades**.

## Pedido pelo site

O cliente monta o pedido no próprio site, no mesmo fluxo de um app de delivery, e ele chega **pronto e organizado no WhatsApp da casa**. Não existe servidor nem banco de dados.

1. **Prato:** toque em qualquer linha do painel ou no botão "Pedir" das fotos. Abre a ficha do prato com foto, base (baião ou arroz, feijão e macarrão), batata ou salada, o que já vem no prato (dá para tirar), adicionais com quantidade, observação e quantidade.
2. **Carrinho:** editar, aumentar, diminuir e remover itens, além de um "Peça também" com os outros pratos.
3. **Identifique-se:** WhatsApp (com máscara) e nome, seguidos da tela "Confirme seus dados".
4. **Finalizar pedido:** entrega (Nova Holanda, Parque União ou Sem Terra, com endereço completo) ou retirada no local; pagamento em PIX, cartão ou dinheiro (com troco); resumo com subtotal, taxa e total.
5. **Enviar:** abre o WhatsApp da Estação Real com o pedido escrito. A tela "Meus pedidos" deixa repetir um pedido anterior.

Também ficam de fora do servidor: a busca no painel ("Pesquise pelo nome"), o link direto para um prato (`#pedir-churrasco`) e o botão de compartilhar. Pratos que só saem no fim de semana ficam indisponíveis nos outros dias, e às segundas o site avisa que a casa está fechada.

**Privacidade:** nome, telefone e endereço só saem do aparelho quando o cliente toca em enviar, e vão direto para o WhatsApp. Se ele marcar "Lembrar meus dados neste aparelho", ficam salvos só no navegador dele. O histórico de "Meus pedidos" guarda só os itens.

### Como ajustar preços, taxas e opções

Tudo fica em **`src/cardapio.js`**:

- `preco: null` aparece como "a confirmar". Com `preco: 20`, o site mostra R$ 20,00 e soma o total sozinho.
- `taxa` de cada bairro, `previsao` de entrega, `retirada.ativa`, formas de pagamento e guarnições ficam no mesmo arquivo.
- Os pratos são os mesmos do painel. Para incluir um prato novo, ele precisa entrar no painel (`src/index.html`) e no `cardapio.js`.

## Animações 3D

Feitas com CSS 3D (perspectiva, `rotate`, `translate`) e o `src/fx.js`, mantendo a identidade de estação:

- **Painel de saídas:** as linhas do cardápio viram uma a uma, como placas de painel de estação (split-flap). Os números ficam em plaquinhas com a dobra no meio.
- **Topo:** o título entra girando, a foto entra em 3D e flutua, e o "bilhete" fica em relevo. No computador, a foto inclina seguindo o mouse.
- **Fotos:** os cards vêm do fundo girando em 3D, inclinam com o mouse e ganham um brilho que acompanha o cursor.
- **Quadro de horários:** os dias viram como placas, e o dia de hoje (fuso de São Paulo) ganha o selo "HOJE". O topo mostra se hoje é dia de estação aberta.
- **Detalhes:** letreiro em faixa inclinada, cards que levantam no hover e chama girando em 3D no cartão de pedido.
- **Acessibilidade:** quem ativa "reduzir movimento" no sistema vê tudo parado. No celular não há inclinação por toque.

## Rodar localmente

```bash
npm ci
npm run build          # gera dist/ e preview/estacao-real.html
npx serve dist         # ou qualquer servidor estático
```

O `preview/estacao-real.html` é a versão em arquivo único, com CSS, fontes e fotos embutidos. Abre direto no navegador, sem servidor.

## Publicação (Vercel)

1. O projeto `estacao-real` na Vercel está ligado a este repositório. Cada push na `main` vai ao ar sozinho; cada pull request ganha um link de prévia.
2. Build: `npm ci` → `npm run build` → pasta `dist/` (configurado em `vercel.json`).
3. Domínio próprio: em **Project → Settings → Domains**, adicione `estacaoreal.com.br` e `www.estacaoreal.com.br` e crie no Registro.br os registros DNS que a Vercel mostrar.
4. Plano: o plano Hobby da Vercel é só para uso pessoal não comercial. Para um site de negócio, o plano adequado é o Pro.

## Estrutura

```
src/index.html        → página (marcadores {{...}} são preenchidos no build)
src/input.css         → Tailwind + tema (cores, fontes) + animações 3D
src/fx.js             → script das animações (revelação ao rolar, inclinação, dia de hoje)
src/cardapio.js       → pratos, opções, preços, taxas e pagamentos do pedido
src/pedido.js         → fluxo de pedido (prato, carrinho, identificação, entrega, pagamento, WhatsApp)
public/img/           → fotos já cortadas e otimizadas em WebP
public/favicon.svg
scripts/build.mjs     → build sem dependências extras (Node puro + Tailwind CLI)
.github/workflows/    → CI: auditoria de dependências e build
vercel.json           → build e cabeçalhos de segurança da Vercel
.github/dependabot.yml
```

Ícones no HTML: `{{icon nome "classes"}}` usa o Lucide e `{{brand nome "classes"}}` usa o Simple Icons. Os nomes estão em lucide.dev e simpleicons.org.
