// Animações 3D da Estação Real — código próprio, sem dependências.
// Melhoria progressiva: sem JavaScript o site aparece inteiro, só sem movimento.
(() => {
  "use strict";
  const root = document.documentElement;
  const reduzir = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  root.classList.add("fx");

  const quandoPronto = (fn) =>
    document.readyState !== "loading" ? fn() : document.addEventListener("DOMContentLoaded", fn);

  quandoPronto(() => {
    // 1. Escalonamento: cada filho de um grupo entra um pouco depois do anterior.
    document.querySelectorAll("[data-fx-group]").forEach((grupo) => {
      Array.from(grupo.children)
        .filter((el) => el.hasAttribute("data-fx"))
        .forEach((el, i) => el.style.setProperty("--d", `${i * 75}ms`));
    });

    // 2. Revelação ao rolar (placas virando, cards girando em 3D).
    const alvos = document.querySelectorAll("[data-fx]");
    if (reduzir || !("IntersectionObserver" in window)) {
      alvos.forEach((el) => el.classList.add("is-in"));
    } else {
      const io = new IntersectionObserver(
        (entradas) => {
          for (const e of entradas) {
            if (e.isIntersecting) {
              e.target.classList.add("is-in");
              io.unobserve(e.target);
            }
          }
        },
        { rootMargin: "0px 0px -8% 0px", threshold: 0.12 },
      );
      alvos.forEach((el) => io.observe(el));
    }

    // 3. Inclinação 3D seguindo o mouse (só em computador, nunca no toque).
    if (!reduzir && window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
      document.querySelectorAll("[data-tilt]").forEach((el) => {
        const max = Number(el.dataset.tilt) || 8;
        let quadro = 0;
        el.addEventListener("pointermove", (ev) => {
          const r = el.getBoundingClientRect();
          const x = (ev.clientX - r.left) / r.width;
          const y = (ev.clientY - r.top) / r.height;
          cancelAnimationFrame(quadro);
          quadro = requestAnimationFrame(() => {
            el.style.setProperty("--ry", `${((x - 0.5) * 2 * max).toFixed(2)}deg`);
            el.style.setProperty("--rx", `${((0.5 - y) * 2 * max).toFixed(2)}deg`);
            el.style.setProperty("--mx", `${(x * 100).toFixed(1)}%`);
            el.style.setProperty("--my", `${(y * 100).toFixed(1)}%`);
          });
        });
        el.addEventListener("pointerleave", () => {
          cancelAnimationFrame(quadro);
          el.style.setProperty("--rx", "0deg");
          el.style.setProperty("--ry", "0deg");
        });
      });
    }

    // 4. Destaque do dia de hoje (fuso de São Paulo). Só dias, sem horário inventado.
    const indice = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
    let semana;
    try {
      semana = new Intl.DateTimeFormat("en-US", { timeZone: "America/Sao_Paulo", weekday: "short" }).format(new Date());
    } catch {
      semana = "";
    }
    const hoje = indice[semana];
    if (hoje === undefined) return;

    const chaves = ["dom", "seg", "ter", "qua", "qui", "sex", "sab"];
    const nomes = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
    const abre = hoje !== 1; // fechado só às segundas

    const placa = document.querySelector(`[data-dia="${chaves[hoje]}"]`);
    if (placa) placa.classList.add("is-hoje");

    const aviso = document.getElementById("status-hoje");
    if (aviso) {
      let texto = abre ? `Hoje é ${nomes[hoje]}: dia de estação aberta` : `Hoje é ${nomes[hoje]}: estação fechada`;
      if (hoje === 0 || hoje === 6) texto += " · churrasco no almoço";
      aviso.textContent = texto;
      aviso.dataset.estado = abre ? "aberto" : "fechado";
      aviso.hidden = false;
    }
  });
})();
