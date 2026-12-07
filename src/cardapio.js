// Cardápio de pedidos da Estação Real.
// É AQUI que o dono ajusta preços, taxas de entrega e opções.
//   preco: null  → aparece "a confirmar" e o valor é combinado no WhatsApp.
//   preco: 20    → aparece R$ 20,00 e o total é calculado sozinho.
// Os pratos são exatamente os do painel do site (não inventar itens aqui).
window.CARDAPIO = {
  loja: {
    nome: "Estação Real",
    whatsapp: "5521997003628",
    telefoneExibicao: "(21) 99700-3628",
    endereco: "Rua Princesa Isabel, 49 — esquina com Joaquim Nabuco",
  },

  // 0 = domingo ... 6 = sábado. Fechado só às segundas.
  diasAbertos: [0, 2, 3, 4, 5, 6],

  entrega: {
    // taxa: null = "a confirmar". Ex.: { nome: "Nova Holanda", taxa: 5 }
    bairros: [
      { nome: "Nova Holanda", taxa: null },
      { nome: "Parque União", taxa: null },
      { nome: "Sem Terra", taxa: null },
    ],
    previsao: null, // ex.: "40 a 60 min"
  },

  retirada: { ativa: true, rotulo: "Retirar no local" },

  pagamentos: [
    { id: "pix", nome: "PIX" },
    { id: "cartao", nome: "Cartão", detalhe: "Crédito ou débito, na entrega" },
    { id: "dinheiro", nome: "Dinheiro", troco: true },
  ],

  // Grupos de opções (guarnições do cardápio publicado pela casa).
  grupos: {
    base: {
      titulo: "Escolha a base",
      tipo: "um",
      obrigatorio: true,
      opcoes: [
        { id: "baiao", nome: "Baião de dois" },
        { id: "arroz-feijao-macarrao", nome: "Arroz, feijão e macarrão" },
      ],
    },
    lado: {
      titulo: "Batata frita ou salada",
      tipo: "um",
      obrigatorio: true,
      opcoes: [
        { id: "batata", nome: "Batata frita" },
        { id: "salada", nome: "Salada" },
      ],
    },
    inclusos: {
      titulo: "Já vem no prato",
      subtitulo: "Desmarque o que não quiser",
      tipo: "remover",
      opcoes: [
        { id: "farofa", nome: "Farofa" },
        { id: "maionese", nome: "Maionese" },
        { id: "campanha", nome: "Molho à campanha" },
      ],
    },
    adicionais: {
      titulo: "Adicionais",
      subtitulo: "Cobrados à parte",
      tipo: "qtd",
      max: 5,
      opcoes: [
        { id: "farofa-extra", nome: "Farofa extra", preco: null },
        { id: "molho-extra", nome: "Molho extra", preco: null },
        { id: "maionese-extra", nome: "Maionese extra", preco: null },
      ],
    },
  },

  categorias: [
    { id: "pratos", nome: "Pratos com guarnição" },
    { id: "porcoes", nome: "Porções e brasa" },
  ],

  // foto: nome da foto do site (img/<foto>.webp). Sem foto própria = null.
  // dias: só nesses dias (0 = domingo, 6 = sábado).
  itens: [
    {
      id: "churrasco", num: "01", nome: "Churrasco", cat: "pratos",
      tag: "Sáb · Dom · almoço", dias: [0, 6], foto: "churrasco-completo", preco: null,
      desc: "Churrasco na brasa com guarnição. Sábado e domingo, no almoço.",
      grupos: ["base", "lado", "inclusos", "adicionais"],
    },
    {
      id: "carne-de-sol", num: "02", nome: "Carne de sol c/ aipim e queijo coalho", cat: "porcoes",
      tag: "Carro-chefe", foto: "carne-de-sol", preco: null,
      desc: "O carro-chefe da casa: carne de sol com aipim e queijo coalho no capricho.",
      grupos: ["adicionais"],
    },
    {
      id: "carne-ensopada", num: "03", nome: "Carne ensopada", cat: "pratos",
      tag: "Com guarnição", foto: null, preco: null,
      desc: "Carne ensopada com guarnição.",
      grupos: ["base", "lado", "inclusos", "adicionais"],
    },
    {
      id: "file-de-frango", num: "04", nome: "Filé de frango", cat: "pratos",
      tag: "Com guarnição", foto: null, preco: null,
      desc: "Filé de frango com guarnição.",
      grupos: ["base", "lado", "inclusos", "adicionais"],
    },
    {
      id: "frango-ensopado", num: "05", nome: "Frango ensopado", cat: "pratos",
      tag: "Com guarnição", foto: null, preco: null,
      desc: "Frango ensopado com guarnição.",
      grupos: ["base", "lado", "inclusos", "adicionais"],
    },
    {
      id: "costelinha", num: "06", nome: "Costelinha na brasa", cat: "porcoes",
      tag: "Direto do espeto", foto: "costelinha-na-brasa", preco: null,
      desc: "Costelinha na brasa, direto do espeto.",
      grupos: ["adicionais"],
    },
    {
      id: "costela-suina", num: "07", nome: "Costela suína", cat: "porcoes",
      tag: "Na brasa", foto: null, preco: null,
      desc: "Costela suína na brasa.",
      grupos: ["adicionais"],
    },
    {
      id: "porcao-carne", num: "08", nome: "Porção só de carne", cat: "porcoes",
      tag: "Quem já comeu, sabe", foto: "porcao-de-carne", preco: null,
      desc: "Porção só de carne. Quem já comeu, sabe que é de qualidade.",
      grupos: ["adicionais"],
    },
    {
      id: "porcao-churrasco", num: "09", nome: "Porção de churrasco", cat: "porcoes",
      tag: "Todo fim de semana", dias: [0, 6], foto: "porcao-de-churrasco", preco: null,
      desc: "Porção de churrasco. Todo fim de semana.",
      grupos: ["adicionais"],
    },
  ],
};
