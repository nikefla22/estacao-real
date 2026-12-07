// Pedido pelo site — Estação Real.
// Fluxo: prato → carrinho → identificação → confirmação → onde receber → endereço → pagamento → WhatsApp.
// Sem servidor: o pedido sai pronto no WhatsApp da casa. Nada é enviado a terceiros.
// Todo texto vindo do cliente é escapado antes de entrar no HTML (função esc).
(() => {
  "use strict";

  const quandoPronto = (fn) =>
    document.readyState !== "loading" ? fn() : document.addEventListener("DOMContentLoaded", fn);

  quandoPronto(() => {
    const C = window.CARDAPIO;
    const dlg = document.getElementById("pedido");
    if (!C || !dlg || typeof dlg.showModal !== "function") return;

    // ---------------------------------------------------------------- utilidades
    const $ = (sel, raiz = document) => raiz.querySelector(sel);
    const esc = (s) =>
      String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
    const brl = (n) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
    const ico = (nome, cls = "size-5") =>
      `<svg class="${cls}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><use href="#i-${nome}"></use></svg>`;
    const zap = (cls = "size-5") => `<svg class="${cls}" fill="currentColor" aria-hidden="true"><use href="#b-whatsapp"></use></svg>`;
    const lista = (a) => (a.length <= 1 ? a.join("") : `${a.slice(0, -1).join(", ")} e ${a[a.length - 1]}`);
    const sem_acento = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
    const clonar = (o) => JSON.parse(JSON.stringify(o));

    const guardar = {
      ler(chave, area = "local") {
        try { return JSON.parse(window[`${area}Storage`].getItem(chave)); } catch { return null; }
      },
      gravar(chave, valor, area = "local") {
        try { window[`${area}Storage`].setItem(chave, JSON.stringify(valor)); } catch { /* sem armazenamento */ }
      },
      apagar(chave, area = "local") {
        try { window[`${area}Storage`].removeItem(chave); } catch { /* sem armazenamento */ }
      },
    };

    const NOMES_DIA = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
    const diaHoje = () => {
      try {
        const w = new Intl.DateTimeFormat("en-US", { timeZone: "America/Sao_Paulo", weekday: "short" }).format(new Date());
        return { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }[w];
      } catch { return new Date().getDay(); }
    };
    const diasTexto = (dias) => lista([...dias].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)).map((d) => NOMES_DIA[d]));
    const disponivel = (it) => !it.dias || it.dias.includes(diaHoje());
    const lojaAbertaHoje = () => C.diasAbertos.includes(diaHoje());

    const ITENS = Object.fromEntries(C.itens.map((i) => [i.id, i]));
    const ADICIONAIS = C.grupos.adicionais ? C.grupos.adicionais.opcoes : [];
    const fotoSrc = (nome) => {
      if (!nome) return null;
      const img = document.querySelector(`img[data-foto="${nome}"]`);
      return img ? img.currentSrc || img.src : null;
    };
    const fotoHTML = (it, cls) => {
      const src = fotoSrc(it.foto);
      return src
        ? `<img src="${esc(src)}" alt="" class="${cls} object-cover" loading="lazy">`
        : `<span class="${cls} grid place-items-center bg-gradient-to-br from-tabua to-carvao text-brasa">${ico("flame", "size-1/3 max-h-16 max-w-16")}</span>`;
    };

    const CAMPO =
      "mt-2 w-full rounded-xl border border-linha bg-carvao px-4 py-3 text-base text-creme placeholder:text-fumaca/60 focus:border-ambar focus:outline-none";

    // ---------------------------------------------------------------- estado
    const S = {
      view: null,
      pilha: [],
      rascunho: null,
      carrinho: (guardar.ler("er-carrinho", "session") || []).filter((l) => ITENS[l.itemId]),
      cliente: guardar.ler("er-cliente") || { nome: "", tel: "" },
      lembrar: !!guardar.ler("er-cliente"),
      receber: null,
      endereco: guardar.ler("er-endereco"),
      endRasc: null,
      pagamento: null,
      troco: "",
      modal: false,
      link: "",
    };

    const salvarCarrinho = () => guardar.gravar("er-carrinho", S.carrinho, "session");

    // ---------------------------------------------------------------- preços
    const precoUnit = (l) => {
      const it = ITENS[l.itemId];
      if (it.preco == null) return null;
      let v = it.preco;
      for (const [id, q] of Object.entries(l.adicionais || {})) {
        if (!q) continue;
        const op = ADICIONAIS.find((o) => o.id === id);
        if (!op || op.preco == null) return null;
        v += op.preco * q;
      }
      return v;
    };
    const precoLinha = (l) => {
      const u = precoUnit(l);
      return u == null ? null : u * l.qtd;
    };
    const subtotal = () => {
      let t = 0;
      for (const l of S.carrinho) {
        const p = precoLinha(l);
        if (p == null) return null;
        t += p;
      }
      return t;
    };
    const bairroAtual = () => (S.endereco ? C.entrega.bairros.find((b) => b.nome === S.endereco.bairro) : null);
    const taxa = () => {
      if (S.receber === "retirada") return 0;
      if (S.receber === "entrega") return bairroAtual() ? bairroAtual().taxa : null;
      return undefined;
    };
    const total = () => {
      const s = subtotal();
      const t = taxa();
      return s == null || t == null || t === undefined ? null : s + t;
    };
    const valor = (v) => (v == null ? "a confirmar" : brl(v));
    const qtdItens = () => S.carrinho.reduce((n, l) => n + l.qtd, 0);

    // ---------------------------------------------------------------- opções do prato
    const resumoOpcoes = (l) => {
      const it = ITENS[l.itemId];
      const out = [];
      for (const gid of it.grupos) {
        const g = C.grupos[gid];
        const v = l.escolhas[gid];
        if (g.tipo === "um" && v) out.push(g.opcoes.find((o) => o.id === v)?.nome);
        if (g.tipo === "remover") {
          const tirados = g.opcoes.filter((o) => (v || []).includes(o.id)).map((o) => o.nome.toLowerCase());
          if (tirados.length) out.push(`Sem ${lista(tirados)}`);
        }
        if (g.tipo === "qtd") {
          for (const o of g.opcoes) {
            const q = (l.adicionais || {})[o.id];
            if (q) out.push(`${q}x ${o.nome}`);
          }
        }
      }
      if (l.obs) out.push(`Obs.: ${l.obs}`);
      return out.filter(Boolean);
    };
    const faltando = (r) => {
      const it = ITENS[r.itemId];
      for (const gid of it.grupos) {
        const g = C.grupos[gid];
        if (g.tipo === "um" && g.obrigatorio && !r.escolhas[gid]) return g;
      }
      return null;
    };

    // ---------------------------------------------------------------- telefone
    const digitos = (s) => String(s || "").replace(/\D/g, "").slice(0, 11);
    const mascaraTel = (s) => {
      const d = digitos(s);
      if (d.length <= 2) return d.length ? `(${d}` : "";
      if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
      if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
      return `(${d.slice(0, 2)}) ${d.slice(2, 3)} ${d.slice(3, 7)}-${d.slice(7)}`;
    };
    const telValido = () => [10, 11].includes(digitos(S.cliente.tel).length);
    const nomeValido = () => S.cliente.nome.trim().length >= 2;

    // ---------------------------------------------------------------- telas
    const secao = (titulo, conteudo, destaque = false) => `
      <section class="mx-4 mt-4 overflow-hidden rounded-2xl border ${destaque ? "border-brasa" : "border-linha"} bg-carvao/40">
        <h3 class="${destaque ? "bg-brasa text-carvao" : "bg-tabua text-creme"} px-4 py-3 text-sm font-bold">${titulo}</h3>
        ${conteudo}
      </section>`;

    const opcaoLinha = (inputHTML, titulo, sub = "", direita = "", icone = "") => `
      <label class="flex cursor-pointer items-center gap-3 border-t border-linha/60 px-4 py-4 first:border-t-0 has-checked:bg-brasa/10">
        ${icone ? `<span class="text-ambar">${icone}</span>` : ""}
        <span class="min-w-0 flex-1">
          <span class="block font-semibold">${titulo}</span>
          ${sub ? `<span class="mt-0.5 block text-xs text-fumaca">${sub}</span>` : ""}
        </span>
        ${direita ? `<span class="text-xs font-semibold">${direita}</span>` : ""}
        ${inputHTML}
      </label>`;

    const grupoHTML = (gid, r) => {
      const g = C.grupos[gid];
      const escolha = r.escolhas[gid];
      let selo = `<span class="rounded bg-white/10 px-2 py-0.5 text-[0.65rem] font-bold tracking-wider text-fumaca uppercase">Opcional</span>`;
      if (g.tipo === "um" && g.obrigatorio) {
        selo = escolha
          ? `<span class="flex items-center gap-1 rounded bg-zap/20 px-2 py-0.5 text-[0.65rem] font-bold tracking-wider text-zap uppercase">${ico("check", "size-3")} 1/1</span>`
          : `<span class="rounded bg-brasa px-2 py-0.5 text-[0.65rem] font-bold tracking-wider text-carvao uppercase">Obrigatório 0/1</span>`;
      }
      if (g.tipo === "remover") selo = `<span class="rounded bg-white/10 px-2 py-0.5 text-[0.65rem] font-bold tracking-wider text-fumaca uppercase">Incluso</span>`;
      const sub = g.subtitulo || (g.tipo === "um" ? "Escolha 1 item" : g.tipo === "qtd" ? `Até ${g.max} de cada` : "");

      const linhas = g.opcoes
        .map((o) => {
          if (g.tipo === "um") {
            return opcaoLinha(
              `<input type="radio" name="grupo-${gid}" value="${o.id}" ${escolha === o.id ? "checked" : ""} class="size-5 accent-brasa">`,
              esc(o.nome),
            );
          }
          if (g.tipo === "remover") {
            const tirado = (escolha || []).includes(o.id);
            return opcaoLinha(
              `<input type="checkbox" name="remover-${gid}" value="${o.id}" ${tirado ? "" : "checked"} class="size-5 accent-brasa">`,
              esc(o.nome),
            );
          }
          const q = (r.adicionais || {})[o.id] || 0;
          return `
            <div class="flex items-center gap-3 border-t border-linha/60 px-4 py-3 first:border-t-0">
              <span class="min-w-0 flex-1">
                <span class="block font-semibold">${esc(o.nome)}</span>
                <span class="text-xs text-fumaca">${o.preco != null ? `+ ${brl(o.preco)}` : "Valor a confirmar"}</span>
              </span>
              ${q ? `<button type="button" data-acao="add-menos" data-id="${o.id}" class="grid size-9 place-items-center rounded-full border border-linha text-ambar" aria-label="Tirar ${esc(o.nome)}">${ico("minus", "size-4")}</button>
                     <span class="w-5 text-center font-mono">${q}</span>` : ""}
              <button type="button" data-acao="add-mais" data-id="${o.id}" ${q >= g.max ? "disabled" : ""} class="grid size-9 place-items-center rounded-full bg-brasa text-carvao disabled:opacity-40" aria-label="Adicionar ${esc(o.nome)}">${ico("plus", "size-4")}</button>
            </div>`;
        })
        .join("");

      return `
        <section class="mt-3">
          <div class="flex items-center justify-between gap-3 bg-tabua px-5 py-3">
            <div><p class="font-bold">${esc(g.titulo)}</p>${sub ? `<p class="text-xs text-fumaca">${esc(sub)}</p>` : ""}</div>
            ${selo}
          </div>
          <div class="divide-y-0">${linhas}</div>
        </section>`;
    };

    const VIEWS = {
      produto() {
        const r = S.rascunho;
        const it = ITENS[r.itemId];
        const falta = faltando(r);
        const livre = disponivel(it);
        const u = precoUnit(r);
        const corpo = `
          <div class="relative">
            ${fotoHTML(it, "block aspect-[16/10] w-full")}
            <button type="button" data-acao="compartilhar" class="absolute top-3 right-3 grid size-10 place-items-center rounded-full bg-carvao/75 text-creme backdrop-blur" aria-label="Compartilhar este prato">${ico("share-2")}</button>
          </div>
          <div class="px-5 pt-5 pb-2">
            <p class="font-mono text-xs tracking-[0.2em] text-fumaca">Nº ${esc(it.num)}</p>
            <h3 class="mt-1 font-display text-3xl leading-none font-black uppercase">${esc(it.nome)}</h3>
            <p class="mt-3 text-fumaca">${esc(it.desc)}</p>
            <div class="mt-3 flex flex-wrap items-center gap-2">
              <span class="rounded border border-ambar/50 px-2 py-0.5 font-mono text-[0.7rem] tracking-[0.14em] text-ambar uppercase">${esc(it.tag)}</span>
              <span class="font-mono text-sm ${it.preco != null ? "text-creme" : "text-fumaca"}">${it.preco != null ? brl(it.preco) : "Preço a confirmar no WhatsApp"}</span>
            </div>
            ${livre ? "" : `<p class="mt-3 rounded-xl bg-brasa/15 px-3 py-2 text-sm text-ambar">Disponível só ${esc(diasTexto(it.dias))}. Hoje é ${NOMES_DIA[diaHoje()]}.</p>`}
          </div>
          ${it.grupos.map((gid) => grupoHTML(gid, r)).join("")}
          <div class="px-5 pt-5 pb-8">
            <label for="obs" class="font-bold">Alguma observação?</label>
            <textarea id="obs" name="obs" maxlength="140" rows="2" class="${CAMPO} resize-none" placeholder="Ex.: carne bem passada">${esc(r.obs)}</textarea>
          </div>`;
        const rotulo = !livre ? "Indisponível hoje" : falta ? esc(falta.titulo) : r.editIndex != null ? "Atualizar" : "Adicionar";
        const rodape = `
          <div class="flex items-center gap-3">
            <div class="flex items-center rounded-full border border-linha">
              <button type="button" data-acao="qtd-menos" ${r.qtd <= 1 ? "disabled" : ""} class="grid size-11 place-items-center text-ambar disabled:opacity-30" aria-label="Diminuir quantidade">${ico("minus")}</button>
              <span class="w-6 text-center font-mono text-lg" aria-live="polite">${r.qtd}</span>
              <button type="button" data-acao="qtd-mais" ${r.qtd >= 20 ? "disabled" : ""} class="grid size-11 place-items-center text-ambar disabled:opacity-30" aria-label="Aumentar quantidade">${ico("plus")}</button>
            </div>
            <button type="button" data-acao="adicionar" ${!livre || falta ? "disabled" : ""} class="flex min-h-12 flex-1 items-center justify-between gap-3 rounded-full bg-brasa px-5 font-bold text-carvao transition disabled:cursor-not-allowed disabled:bg-tabua disabled:text-fumaca">
              <span>${rotulo}</span><span class="font-mono text-sm">${u != null ? brl(u * r.qtd) : ""}</span>
            </button>
          </div>`;
        return { titulo: it.nome, corpo, rodape };
      },

      carrinho() {
        if (!S.carrinho.length) {
          return {
            titulo: "Carrinho",
            corpo: `
              <div class="grid place-items-center px-8 py-20 text-center">
                <span class="grid size-16 place-items-center rounded-full bg-tabua text-ambar">${ico("shopping-bag", "size-7")}</span>
                <p class="mt-5 font-display text-2xl font-extrabold uppercase">Carrinho vazio</p>
                <p class="mt-2 text-fumaca">Escolha um prato no painel de saídas para começar.</p>
              </div>`,
            rodape: `<button type="button" data-acao="mais-produtos" class="min-h-12 w-full rounded-full bg-brasa font-bold text-carvao">Ver o cardápio</button>`,
          };
        }
        const linhas = S.carrinho
          .map((l, i) => {
            const it = ITENS[l.itemId];
            const p = precoLinha(l);
            return `
              <li class="flex gap-3 px-5 py-4">
                ${fotoHTML(it, "size-16 shrink-0 overflow-hidden rounded-xl")}
                <div class="min-w-0 flex-1">
                  <div class="flex items-start justify-between gap-2">
                    <p class="font-bold uppercase">${l.qtd}x ${esc(it.nome)}</p>
                    <button type="button" data-acao="linha-editar" data-i="${i}" class="grid size-8 shrink-0 place-items-center rounded-full text-fumaca hover:text-creme" aria-label="Editar ${esc(it.nome)}">${ico("pencil", "size-4")}</button>
                  </div>
                  <ul class="mt-1 space-y-0.5 text-xs text-fumaca uppercase">${resumoOpcoes(l).map((o) => `<li>${esc(o)}</li>`).join("")}</ul>
                  <div class="mt-3 flex items-center justify-between">
                    <span class="font-mono text-sm">${valor(p)}</span>
                    <div class="flex items-center gap-1">
                      <button type="button" data-acao="${l.qtd === 1 ? "linha-remover" : "linha-menos"}" data-i="${i}" class="grid size-9 place-items-center rounded-full border border-linha text-ambar" aria-label="${l.qtd === 1 ? "Remover" : "Diminuir"} ${esc(it.nome)}">${ico(l.qtd === 1 ? "trash-2" : "minus", "size-4")}</button>
                      <span class="w-6 text-center font-mono">${l.qtd}</span>
                      <button type="button" data-acao="linha-mais" data-i="${i}" ${l.qtd >= 20 ? "disabled" : ""} class="grid size-9 place-items-center rounded-full bg-brasa text-carvao disabled:opacity-40" aria-label="Aumentar ${esc(it.nome)}">${ico("plus", "size-4")}</button>
                    </div>
                  </div>
                </div>
              </li>`;
          })
          .join("");

        const noCarrinho = new Set(S.carrinho.map((l) => l.itemId));
        const sugestoes = C.itens
          .filter((it) => !noCarrinho.has(it.id))
          .sort((a, b) => Number(disponivel(b)) - Number(disponivel(a)) || Number(!!b.foto) - Number(!!a.foto))
          .slice(0, 6);
        const cards = sugestoes
          .map(
            (it) => `
              <button type="button" data-acao="abrir-item" data-id="${it.id}" class="w-32 shrink-0 snap-start text-left">
                <span class="relative block">
                  ${fotoHTML(it, "block aspect-square w-full overflow-hidden rounded-xl")}
                  <span class="absolute right-2 bottom-2 grid size-8 place-items-center rounded-full bg-zap text-carvao shadow-lg">${ico("plus", "size-4")}</span>
                </span>
                <span class="mt-2 block text-xs leading-tight font-bold uppercase">${esc(it.nome)}</span>
                <span class="block text-xs text-fumaca">${disponivel(it) ? valor(it.preco) : "Só " + esc(diasTexto(it.dias))}</span>
              </button>`,
          )
          .join("");

        const corpo = `
          <ul class="divide-y divide-linha">${linhas}</ul>
          ${sugestoes.length ? `
            <div class="border-t border-linha bg-carvao/40 pt-5">
              <p class="px-5 font-display text-2xl font-extrabold uppercase">Peça também</p>
              <div class="flex snap-x gap-3 overflow-x-auto px-5 pt-4 pb-5">${cards}</div>
            </div>` : ""}
          <div class="px-5 py-5">
            <button type="button" data-acao="mais-produtos" class="min-h-12 w-full rounded-full border border-linha font-semibold text-ambar">Adicionar mais produtos</button>
          </div>`;
        const rodape = `
          <button type="button" data-acao="avancar-carrinho" class="flex min-h-12 w-full items-center justify-between rounded-full bg-brasa px-5 font-bold text-carvao">
            <span>Avançar</span><span class="font-mono text-sm">${subtotal() != null ? brl(subtotal()) : `${qtdItens()} ${qtdItens() === 1 ? "item" : "itens"}`}</span>
          </button>`;
        return { titulo: "Carrinho", corpo, rodape };
      },

      identificacao() {
        const corpo = `
          <form data-form="ident" class="space-y-6 px-5 py-6" novalidate>
            <div>
              <label for="tel" class="font-bold">Seu número de WhatsApp é:</label>
              <input id="tel" name="tel" type="tel" inputmode="numeric" autocomplete="tel-national" placeholder="(21) 9 0000-0000" value="${esc(S.cliente.tel)}" class="${CAMPO}">
            </div>
            <div>
              <label for="nome" class="font-bold">Seu nome e sobrenome:</label>
              <input id="nome" name="nome" type="text" autocomplete="name" maxlength="60" placeholder="Nome e sobrenome" value="${esc(S.cliente.nome)}" class="${CAMPO}">
            </div>
            <label class="flex cursor-pointer items-center gap-3 text-sm">
              <input type="checkbox" name="lembrar" ${S.lembrar ? "checked" : ""} class="size-5 accent-brasa">
              Lembrar meus dados neste aparelho
            </label>
            <p class="flex gap-2 text-sm text-fumaca">${ico("lock", "size-4 mt-0.5 shrink-0")} Usamos esses dados só para montar o pedido. Eles vão direto para o WhatsApp da Estação Real; o site não guarda nada em servidor.</p>
          </form>`;
        return { titulo: "Identifique-se", seguro: true, corpo, rodape: rodapeIdent() };
      },

      finalizar() {
        const fechadoHoje = !lojaAbertaHoje();
        const end = S.endereco;
        const b = bairroAtual();
        const t = taxa();

        const quem = `
          <div class="flex items-center gap-3 px-4 py-4">
            <span class="text-ambar">${ico("user")}</span>
            <div class="min-w-0 flex-1"><p class="truncate font-semibold">${esc(S.cliente.nome)}</p><p class="text-sm text-fumaca">${esc(mascaraTel(S.cliente.tel))}</p></div>
            <button type="button" data-acao="trocar-cliente" class="px-2 py-1 text-sm font-semibold text-ambar">Trocar</button>
          </div>`;

        const subEntrega = end ? esc(`${end.rua}, ${end.semNumero ? "s/n" : end.numero} — ${end.bairro}`) : "Nova Holanda, Parque União ou Sem Terra";
        const taxaEntrega = end ? (b && b.taxa != null ? brl(b.taxa) : "Taxa a confirmar") : "";
        let receber = opcaoLinha(
          `<input type="radio" name="receber" value="entrega" ${S.receber === "entrega" ? "checked" : ""} class="size-5 accent-brasa">`,
          "Entrega",
          subEntrega + (C.entrega.previsao ? ` · ${esc(C.entrega.previsao)}` : ""),
          taxaEntrega,
          ico("bike"),
        );
        if (C.retirada && C.retirada.ativa) {
          receber += opcaoLinha(
            `<input type="radio" name="receber" value="retirada" ${S.receber === "retirada" ? "checked" : ""} class="size-5 accent-brasa">`,
            esc(C.retirada.rotulo),
            esc(C.loja.endereco),
            `<span class="text-zap">Grátis</span>`,
            ico("store"),
          );
        }
        if (S.receber === "entrega") {
          receber += `<div class="border-t border-linha/60 px-4 py-3 text-right"><button type="button" data-acao="trocar-endereco" class="text-sm font-semibold text-ambar">${end ? "Trocar endereço" : "Cadastrar endereço"}</button></div>`;
        }

        let pagar = "";
        if (S.receber) {
          const linhasPg = C.pagamentos
            .map((pg) => {
              const icone = { pix: ico("qr-code"), cartao: ico("credit-card"), dinheiro: ico("banknote") }[pg.id] || ico("receipt");
              let html = opcaoLinha(
                `<input type="radio" name="pagamento" value="${pg.id}" ${S.pagamento === pg.id ? "checked" : ""} class="size-5 accent-brasa">`,
                esc(pg.nome),
                pg.detalhe ? esc(pg.detalhe) : "",
                "",
                icone,
              );
              if (pg.troco && S.pagamento === pg.id) {
                html += `
                  <div class="border-t border-linha/60 px-4 pt-3 pb-4">
                    <label for="troco" class="text-sm font-semibold">Troco para quanto? <span class="font-normal text-fumaca">(opcional)</span></label>
                    <input id="troco" name="troco" type="text" inputmode="decimal" maxlength="12" placeholder="Ex.: 100" value="${esc(S.troco)}" class="${CAMPO}">
                  </div>`;
              }
              return html;
            })
            .join("");
          pagar = secao(S.receber === "retirada" ? "Escolha como pagar · na retirada" : "Escolha como pagar · na entrega", linhasPg, !S.pagamento);
        }

        const itensResumo = S.carrinho.map((l) => `<li class="flex justify-between gap-3"><span>${l.qtd}x ${esc(ITENS[l.itemId].nome)}</span><span class="font-mono text-fumaca">${valor(precoLinha(l))}</span></li>`).join("");
        const resumo = `
          <div class="mx-4 mt-4 rounded-2xl border border-linha p-4 text-sm">
            <ul class="space-y-1.5">${itensResumo}</ul>
            <dl class="mt-4 space-y-1.5 border-t border-dashed border-linha pt-4">
              <div class="flex justify-between"><dt class="text-fumaca">Subtotal</dt><dd class="font-mono">${valor(subtotal())}</dd></div>
              ${S.receber ? `<div class="flex justify-between"><dt class="text-fumaca">${S.receber === "retirada" ? "Retirada" : "Taxa de entrega"}</dt><dd class="font-mono">${t === 0 ? "Grátis" : valor(t)}</dd></div>` : ""}
              <div class="flex justify-between text-base font-bold"><dt>Total</dt><dd class="font-mono">${valor(total())}</dd></div>
            </dl>
            ${total() == null ? `<p class="mt-3 text-xs text-fumaca">Os valores que faltam são confirmados pela Estação Real no WhatsApp.</p>` : ""}
          </div>`;

        const corpo = `
          ${fechadoHoje ? `<p class="mx-4 mt-4 rounded-xl bg-brasa/15 px-4 py-3 text-sm text-ambar">Hoje (${NOMES_DIA[diaHoje()]}) a estação está fechada. Você pode mandar o pedido; ele será respondido a partir de terça.</p>` : ""}
          ${secao(S.receber === "retirada" ? "Pedido de" : "Será entregue para", quem)}
          ${secao("Escolha onde receber", receber, !S.receber)}
          ${pagar}
          ${resumo}
          <p class="mx-5 mt-4 mb-8 flex gap-2 text-xs text-fumaca">${ico("lock", "size-4 shrink-0")} Ao enviar, o pedido abre no WhatsApp da Estação Real para você confirmar. O site não guarda seus dados${S.lembrar ? ", exceto neste aparelho, porque você pediu para lembrar" : ""}.</p>`;
        return { titulo: "Finalizar pedido", seguro: true, corpo, rodape: rodapeFinalizar() };
      },

      endereco() {
        const e = S.endRasc;
        const chip = (nome, valorAtual, nomeCampo) => `
          <label class="cursor-pointer rounded-full border border-linha px-4 py-2 text-sm font-semibold has-checked:border-brasa has-checked:bg-brasa has-checked:text-carvao">
            <input type="radio" name="${nomeCampo}" value="${esc(nome)}" ${valorAtual === nome ? "checked" : ""} class="sr-only">${esc(nome)}
          </label>`;
        const corpo = `
          <form data-form="endereco" class="space-y-6 px-5 py-6" novalidate>
            <fieldset>
              <legend class="font-bold">Bairro*</legend>
              <p class="text-xs text-fumaca">A Estação Real entrega nestes bairros</p>
              <div class="mt-3 flex flex-wrap gap-2">${C.entrega.bairros.map((b) => chip(b.nome, e.bairro, "bairro")).join("")}</div>
            </fieldset>
            <div>
              <label for="rua" class="font-bold">Rua*</label>
              <input id="rua" name="rua" type="text" autocomplete="address-line1" maxlength="80" placeholder="Nome da rua" value="${esc(e.rua)}" class="${CAMPO}">
            </div>
            <div class="flex items-end gap-4">
              <div class="flex-1">
                <label for="numero" class="font-bold">Número*</label>
                <input id="numero" name="numero" type="text" inputmode="numeric" maxlength="10" placeholder="Ex.: 49" value="${esc(e.numero)}" ${e.semNumero ? "disabled" : ""} class="${CAMPO} disabled:opacity-40">
              </div>
              <label class="flex cursor-pointer items-center gap-2 pb-3 text-sm font-semibold">
                <input type="checkbox" name="sem-numero" ${e.semNumero ? "checked" : ""} class="size-5 accent-brasa"> Sem número
              </label>
            </div>
            <div>
              <label for="complemento" class="font-bold">Complemento</label>
              <input id="complemento" name="complemento" type="text" autocomplete="address-line2" maxlength="60" placeholder="Casa, apto, bloco..." value="${esc(e.complemento)}" class="${CAMPO}">
            </div>
            <div>
              <label for="referencia" class="font-bold">Ponto de referência</label>
              <input id="referencia" name="referencia" type="text" maxlength="80" placeholder="Em frente ao..." value="${esc(e.referencia)}" class="${CAMPO}">
            </div>
            <fieldset>
              <legend class="font-bold">Nome do endereço</legend>
              <div class="mt-3 flex flex-wrap gap-2">${["Casa", "Trabalho", "Amigos"].map((n) => chip(n, e.apelido, "apelido")).join("")}</div>
            </fieldset>
          </form>`;
        return { titulo: "Novo endereço", seguro: true, corpo, rodape: rodapeEndereco() };
      },

      enviado() {
        const corpo = `
          <div class="grid place-items-center px-8 py-16 text-center">
            <span class="grid size-20 place-items-center rounded-full bg-zap text-carvao shadow-[0_0_60px_-10px] shadow-zap">${ico("check", "size-10")}</span>
            <p class="mt-6 font-display text-4xl leading-none font-black uppercase">Pedido montado!</p>
            <p class="mt-3 max-w-xs text-fumaca">Abrimos o WhatsApp da Estação Real com tudo preenchido. Confira e toque em <strong class="text-creme">enviar</strong> por lá.</p>
            <a href="${esc(S.link)}" target="_blank" rel="noopener noreferrer" class="mt-8 inline-flex items-center gap-2 rounded-full bg-zap px-6 py-3.5 font-bold text-carvao">${zap()} Abrir o WhatsApp de novo</a>
            <p class="mt-4 text-xs text-fumaca">A Estação Real confirma valores e horário pelo WhatsApp.</p>
          </div>`;
        return {
          titulo: "Pedido pronto",
          corpo,
          rodape: `<button type="button" data-acao="fechar" class="min-h-12 w-full rounded-full border border-linha font-semibold">Voltar ao site</button>`,
        };
      },

      pedidos() {
        const hist = guardar.ler("er-historico") || [];
        const fmt = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
        const corpo = hist.length
          ? `<ul class="divide-y divide-linha">${hist
              .map(
                (h, i) => `
                <li class="px-5 py-4">
                  <p class="font-mono text-xs tracking-wider text-fumaca">${esc(fmt.format(new Date(h.quando)))}</p>
                  <p class="mt-1 font-semibold">${esc(h.itens.filter((l) => ITENS[l.itemId]).map((l) => `${l.qtd}x ${ITENS[l.itemId].nome}`).join(" · "))}</p>
                  <button type="button" data-acao="repetir" data-i="${i}" class="mt-3 rounded-full border border-linha px-4 py-2 text-sm font-semibold text-ambar">Pedir de novo</button>
                </li>`,
              )
              .join("")}</ul>
             <p class="px-5 py-4 text-xs text-fumaca">O histórico fica só neste aparelho (sem nome, telefone ou endereço).</p>`
          : `<p class="px-8 py-20 text-center text-fumaca">Nenhum pedido feito por este aparelho ainda.</p>`;
        return {
          titulo: "Meus pedidos",
          corpo,
          rodape: hist.length ? `<button type="button" data-acao="apagar-historico" class="min-h-12 w-full rounded-full border border-linha text-sm font-semibold text-fumaca">Apagar histórico deste aparelho</button>` : "",
        };
      },
    };

    // ---------------------------------------------------------------- rodapés dinâmicos
    function rodapeIdent() {
      const ok = telValido() && nomeValido();
      const motivo = !telValido() ? "Informe seu WhatsApp" : !nomeValido() ? "Informe seu nome" : "Avançar";
      return `<button type="button" data-acao="avancar-ident" ${ok ? "" : "disabled"} class="min-h-12 w-full rounded-full bg-brasa font-bold text-carvao disabled:bg-tabua disabled:text-fumaca">${motivo}</button>`;
    }
    function rodapeFinalizar() {
      let motivo = "";
      if (!S.receber) motivo = "Escolha como receber o pedido";
      else if (S.receber === "entrega" && !S.endereco) motivo = "Cadastre o endereço de entrega";
      else if (!S.pagamento) motivo = "Selecione a forma de pagamento";
      return motivo
        ? `<button type="button" disabled class="min-h-12 w-full rounded-full bg-tabua font-bold text-fumaca">${motivo}</button>`
        : `<button type="button" data-acao="enviar" class="flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-zap font-bold text-carvao">${zap()} Enviar pedido pelo WhatsApp</button>`;
    }
    function enderecoValido(e) {
      return e && e.bairro && e.rua.trim().length >= 3 && (e.semNumero || e.numero.trim().length > 0);
    }
    function rodapeEndereco() {
      const e = S.endRasc;
      const motivo = !e.bairro ? "Escolha o bairro" : e.rua.trim().length < 3 ? "Informe a rua" : !(e.semNumero || e.numero.trim()) ? "Informe o número" : "Salvar endereço";
      return `<button type="button" data-acao="salvar-endereco" ${enderecoValido(e) ? "" : "disabled"} class="min-h-12 w-full rounded-full bg-brasa font-bold text-carvao disabled:bg-tabua disabled:text-fumaca">${motivo}</button>`;
    }

    // ---------------------------------------------------------------- render
    const corpoEl = $("#pedido-corpo");
    const rodapeEl = $("#pedido-rodape");
    const tituloEl = $("#pedido-titulo");
    const voltarEl = $("#pedido-voltar");
    const seguroEl = $("#pedido-seguro");
    const modalEl = $("#pedido-modal");

    function render(rolarTopo = false) {
      const v = VIEWS[S.view]();
      tituloEl.textContent = v.titulo;
      voltarEl.hidden = S.pilha.length === 0;
      seguroEl.hidden = !v.seguro;
      const topo = corpoEl.scrollTop;
      corpoEl.innerHTML = v.corpo;
      rodapeEl.innerHTML = v.rodape;
      rodapeEl.hidden = !v.rodape;
      corpoEl.scrollTop = rolarTopo ? 0 : topo;
      renderModal();
    }
    function atualizarRodape() {
      const v = VIEWS[S.view]();
      rodapeEl.innerHTML = v.rodape;
    }
    function renderModal() {
      if (!S.modal) {
        modalEl.hidden = true;
        modalEl.innerHTML = "";
        return;
      }
      modalEl.innerHTML = `
        <div class="absolute inset-0 bg-carvao/75 backdrop-blur-sm" data-acao="editar-dados"></div>
        <div class="pedido-folha absolute inset-x-0 bottom-0 rounded-t-3xl border-t border-linha bg-grelha p-6" role="dialog" aria-modal="true" aria-labelledby="confirme-titulo">
          <p id="confirme-titulo" class="font-display text-2xl font-extrabold uppercase">Confirme seus dados</p>
          <ul class="mt-4 divide-y divide-linha">
            <li class="flex items-center gap-3 py-3"><span class="text-ambar">${ico("user")}</span><div><p class="text-xs text-fumaca">Eu sou</p><p class="font-semibold">${esc(S.cliente.nome.trim())}</p></div></li>
            <li class="flex items-center gap-3 py-3"><span class="text-ambar">${ico("smartphone")}</span><div><p class="text-xs text-fumaca">Meu telefone é</p><p class="font-semibold">${esc(mascaraTel(S.cliente.tel))}</p></div></li>
          </ul>
          <button type="button" data-acao="confirmar-dados" class="mt-5 min-h-12 w-full rounded-full bg-brasa font-bold text-carvao">Confirmar</button>
          <button type="button" data-acao="editar-dados" class="mt-2 min-h-11 w-full font-semibold text-ambar">Editar informações</button>
        </div>`;
      modalEl.hidden = false;
      $("[data-acao=confirmar-dados]", modalEl).focus();
    }

    // ---------------------------------------------------------------- navegação
    function abrir(view) {
      S.pilha = [];
      S.view = view;
      render(true);
      if (!dlg.open) {
        dlg.showModal();
        document.documentElement.classList.add("pedido-aberto");
        corpoEl.focus({ preventScroll: true }); // evita o anel de foco no botão fechar
      }
    }
    function ir(view) {
      if (S.view && dlg.open) S.pilha.push(S.view);
      S.view = view;
      render(true);
      if (!dlg.open) abrir(view);
    }
    function voltar() {
      if (S.modal) { S.modal = false; renderModal(); return; }
      const anterior = S.pilha.pop();
      if (anterior) { S.view = anterior; render(true); } else dlg.close();
    }
    dlg.addEventListener("close", () => {
      document.documentElement.classList.remove("pedido-aberto");
      S.modal = false;
      if (location.hash.startsWith("#pedir-")) history.replaceState(null, "", location.pathname + location.search);
    });
    dlg.addEventListener("cancel", (ev) => {
      if (S.modal || S.pilha.length) { ev.preventDefault(); voltar(); }
    });

    function abrirItem(id, editIndex = null) {
      const it = ITENS[id];
      if (!it) return;
      const base = editIndex != null ? clonar(S.carrinho[editIndex]) : { itemId: id, qtd: 1, escolhas: {}, adicionais: {}, obs: "" };
      S.rascunho = { ...base, editIndex };
      if (dlg.open) ir("produto");
      else abrir("produto");
      if (editIndex == null) history.replaceState(null, "", `#pedir-${id}`);
    }

    // ---------------------------------------------------------------- barra do carrinho e aviso
    const barra = $("#carrinho-barra");
    const aviso = $("#toast");
    let avisoTimer = 0;
    function atualizarBarra() {
      const n = qtdItens();
      document.body.classList.toggle("tem-carrinho", n > 0);
      if (!barra) return;
      barra.hidden = n === 0;
      const s = subtotal();
      $("[data-barra=valor]", barra).textContent = s != null ? brl(s) : `${n} ${n === 1 ? "item" : "itens"}`;
      $("[data-barra=detalhe]", barra).textContent = s != null ? `${n} ${n === 1 ? "item" : "itens"} · sem entrega` : "Valores confirmados no WhatsApp";
    }
    function mostrarAviso(texto) {
      if (!aviso) return;
      $("[data-toast=texto]", aviso).textContent = texto;
      aviso.classList.add("is-on");
      clearTimeout(avisoTimer);
      avisoTimer = setTimeout(() => aviso.classList.remove("is-on"), 2600);
    }
    function atualizarMeusPedidos() {
      const btn = $("#btn-meus-pedidos");
      if (btn) btn.hidden = !(guardar.ler("er-historico") || []).length;
    }

    // ---------------------------------------------------------------- mensagem do WhatsApp
    function mensagem() {
      const L = [];
      const quando = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", weekday: "long", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).format(new Date());
      L.push(`*Pedido pelo site — ${C.loja.nome}*`, quando, "", "*Itens*");
      for (const l of S.carrinho) {
        const it = ITENS[l.itemId];
        const p = precoLinha(l);
        L.push(`${l.qtd}x ${it.nome}${p != null ? ` — ${brl(p)}` : ""}`);
        for (const o of resumoOpcoes(l)) L.push(`   • ${o}`);
      }
      L.push("", `*Subtotal:* ${valor(subtotal())}`);
      if (S.receber === "entrega") L.push(`*Taxa de entrega (${S.endereco.bairro}):* ${valor(taxa())}`);
      else L.push("*Retirada no local:* grátis");
      L.push(`*Total:* ${valor(total())}`, "");
      L.push(`*Cliente:* ${S.cliente.nome.trim()}`, `*WhatsApp:* ${mascaraTel(S.cliente.tel)}`, "");
      if (S.receber === "entrega") {
        const e = S.endereco;
        L.push("*Entrega*", `${e.rua.trim()}, ${e.semNumero ? "s/n" : e.numero.trim()} — ${e.bairro}`);
        if (e.complemento.trim()) L.push(`Complemento: ${e.complemento.trim()}`);
        if (e.referencia.trim()) L.push(`Referência: ${e.referencia.trim()}`);
        if (e.apelido) L.push(`(${e.apelido})`);
      } else {
        L.push(`*Retirada:* ${C.loja.endereco}`);
      }
      const pg = C.pagamentos.find((p) => p.id === S.pagamento);
      L.push("", `*Pagamento:* ${pg.nome}${pg.troco && S.troco.trim() ? ` — troco para R$ ${S.troco.trim()}` : ""}`);
      return L.join("\n");
    }

    function enviar() {
      S.link = `https://wa.me/${C.loja.whatsapp}?text=${encodeURIComponent(mensagem())}`;
      const a = document.createElement("a");
      a.href = S.link;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      document.body.appendChild(a);
      a.click();
      a.remove();

      const hist = guardar.ler("er-historico") || [];
      hist.unshift({ quando: Date.now(), itens: clonar(S.carrinho) });
      guardar.gravar("er-historico", hist.slice(0, 5));
      S.carrinho = [];
      salvarCarrinho();
      atualizarBarra();
      atualizarMeusPedidos();
      S.pilha = [];
      S.view = "enviado";
      render(true);
    }

    // ---------------------------------------------------------------- cliques
    dlg.addEventListener("click", (ev) => {
      if (ev.target === dlg) { dlg.close(); return; } // clique fora do painel
      const alvo = ev.target.closest("[data-acao]");
      if (!alvo || alvo.disabled) return;
      const i = Number(alvo.dataset.i);
      const r = S.rascunho;
      switch (alvo.dataset.acao) {
        case "voltar": voltar(); break;
        case "fechar": dlg.close(); break;
        case "qtd-mais": r.qtd = Math.min(20, r.qtd + 1); render(); break;
        case "qtd-menos": r.qtd = Math.max(1, r.qtd - 1); render(); break;
        case "add-mais": {
          const max = C.grupos.adicionais.max;
          r.adicionais[alvo.dataset.id] = Math.min(max, (r.adicionais[alvo.dataset.id] || 0) + 1);
          render();
          break;
        }
        case "add-menos": {
          const q = (r.adicionais[alvo.dataset.id] || 0) - 1;
          if (q > 0) r.adicionais[alvo.dataset.id] = q; else delete r.adicionais[alvo.dataset.id];
          render();
          break;
        }
        case "adicionar": {
          const { editIndex, ...linha } = r;
          linha.obs = (linha.obs || "").trim();
          if (editIndex != null) S.carrinho[editIndex] = linha; else S.carrinho.push(linha);
          salvarCarrinho();
          atualizarBarra();
          const msg = editIndex != null ? "Item atualizado" : "Adicionado com sucesso!";
          // Veio do carrinho (editar ou "Peça também"): volta para o carrinho. Veio do site: fecha.
          if (S.pilha.length) voltar(); else dlg.close();
          mostrarAviso(msg);
          break;
        }
        case "compartilhar": {
          const it = ITENS[r.itemId];
          const url = `${location.origin}${location.pathname}#pedir-${it.id}`;
          if (navigator.share) navigator.share({ title: `${it.nome} — Estação Real`, url }).catch(() => {});
          else if (navigator.clipboard) navigator.clipboard.writeText(url).then(() => mostrarAviso("Link copiado"), () => mostrarAviso(url));
          break;
        }
        case "abrir-item": abrirItem(alvo.dataset.id); break;
        case "linha-mais": S.carrinho[i].qtd = Math.min(20, S.carrinho[i].qtd + 1); salvarCarrinho(); atualizarBarra(); render(); break;
        case "linha-menos": S.carrinho[i].qtd -= 1; salvarCarrinho(); atualizarBarra(); render(); break;
        case "linha-remover": S.carrinho.splice(i, 1); salvarCarrinho(); atualizarBarra(); render(); break;
        case "linha-editar": abrirItem(S.carrinho[i].itemId, i); break;
        case "mais-produtos":
          dlg.close();
          document.getElementById("cardapio")?.scrollIntoView({ behavior: "smooth", block: "start" });
          break;
        case "avancar-carrinho": ir("identificacao"); break;
        case "avancar-ident": S.modal = true; renderModal(); break;
        case "editar-dados": S.modal = false; renderModal(); $("#tel")?.focus(); break;
        case "confirmar-dados":
          S.modal = false;
          S.cliente = { nome: S.cliente.nome.trim(), tel: mascaraTel(S.cliente.tel) };
          if (S.lembrar) guardar.gravar("er-cliente", S.cliente); else guardar.apagar("er-cliente");
          ir("finalizar");
          break;
        case "trocar-cliente": ir("identificacao"); break;
        case "trocar-endereco":
          S.endRasc = clonar(S.endereco || { bairro: "", rua: "", numero: "", semNumero: false, complemento: "", referencia: "", apelido: "" });
          ir("endereco");
          break;
        case "salvar-endereco":
          S.endereco = clonar(S.endRasc);
          S.receber = "entrega";
          if (S.lembrar) guardar.gravar("er-endereco", S.endereco);
          voltar();
          break;
        case "enviar": enviar(); break;
        case "repetir": {
          const h = (guardar.ler("er-historico") || [])[i];
          if (h) {
            S.carrinho = h.itens.filter((l) => ITENS[l.itemId]);
            salvarCarrinho();
            atualizarBarra();
            ir("carrinho");
          }
          break;
        }
        case "apagar-historico":
          guardar.apagar("er-historico");
          atualizarMeusPedidos();
          render();
          break;
      }
    });

    // ---------------------------------------------------------------- campos
    dlg.addEventListener("submit", (ev) => {
      ev.preventDefault();
      const acao = ev.target.dataset.form === "ident" ? "avancar-ident" : "salvar-endereco";
      $(`#pedido-rodape [data-acao="${acao}"]:not([disabled])`)?.click();
    });

    dlg.addEventListener("input", (ev) => {
      const el = ev.target;
      const n = el.name;
      if (!n) return;
      if (n === "obs") { S.rascunho.obs = el.value; return; }
      if (n === "tel") {
        const novo = mascaraTel(el.value);
        if (el.value !== novo) el.value = novo;
        S.cliente.tel = novo;
        atualizarRodape();
        return;
      }
      if (n === "nome") { S.cliente.nome = el.value; atualizarRodape(); return; }
      if (n === "troco") { S.troco = el.value.replace(/[^\d,.]/g, ""); if (el.value !== S.troco) el.value = S.troco; return; }
      if (["rua", "numero", "complemento", "referencia"].includes(n)) { S.endRasc[n] = el.value; atualizarRodape(); }
    });

    dlg.addEventListener("change", (ev) => {
      const el = ev.target;
      const n = el.name || "";
      if (n.startsWith("grupo-")) { S.rascunho.escolhas[n.slice(6)] = el.value; render(); return; }
      if (n.startsWith("remover-")) {
        const gid = n.slice(8);
        const tirados = new Set(S.rascunho.escolhas[gid] || []);
        if (el.checked) tirados.delete(el.value); else tirados.add(el.value);
        S.rascunho.escolhas[gid] = [...tirados];
        render();
        return;
      }
      if (n === "lembrar") {
        S.lembrar = el.checked;
        if (!S.lembrar) { guardar.apagar("er-cliente"); guardar.apagar("er-endereco"); }
        return;
      }
      if (n === "receber") {
        S.receber = el.value;
        if (S.receber === "entrega" && !S.endereco) {
          S.endRasc = { bairro: "", rua: "", numero: "", semNumero: false, complemento: "", referencia: "", apelido: "" };
          ir("endereco");
        } else render();
        return;
      }
      if (n === "pagamento") { S.pagamento = el.value; render(); if (el.value === "dinheiro") $("#troco")?.focus(); return; }
      if (n === "bairro" || n === "apelido") { S.endRasc[n] = el.value; atualizarRodape(); return; }
      if (n === "sem-numero") { S.endRasc.semNumero = el.checked; if (el.checked) S.endRasc.numero = ""; render(); }
    });

    // ---------------------------------------------------------------- ligações com o site
    document.addEventListener("click", (ev) => {
      const pedir = ev.target.closest("[data-pedir]");
      if (pedir) { ev.preventDefault(); abrirItem(pedir.dataset.pedir); return; }
      if (ev.target.closest("[data-abrir-carrinho]")) { ev.preventDefault(); abrir("carrinho"); return; }
      if (ev.target.closest("[data-meus-pedidos]")) { ev.preventDefault(); abrir("pedidos"); }
    });

    const busca = $("#busca-cardapio");
    if (busca) {
      const vazio = $("#busca-vazia");
      busca.addEventListener("input", () => {
        const q = sem_acento(busca.value.trim());
        let visiveis = 0;
        document.querySelectorAll("[data-item-painel]").forEach((li) => {
          const ok = !q || sem_acento(li.dataset.nome).includes(q);
          li.hidden = !ok;
          if (ok) visiveis += 1;
        });
        if (vazio) vazio.hidden = visiveis > 0;
      });
    }

    // Mostra disponibilidade de hoje no painel (ex.: churrasco só no fim de semana)
    document.querySelectorAll("[data-item-painel]").forEach((li) => {
      const it = ITENS[li.dataset.itemPainel];
      if (it && !disponivel(it)) li.classList.add("is-indisponivel");
    });

    const abrirPorHash = () => {
      const m = location.hash.match(/^#pedir-([\w-]+)$/);
      if (m && ITENS[m[1]]) abrirItem(m[1]);
    };
    window.addEventListener("hashchange", abrirPorHash);

    atualizarBarra();
    atualizarMeusPedidos();
    abrirPorHash();
  });
})();
