// Cardápio: lê cada linha de ingrediente ("500 g de carne"), descobre a seção do mercado
// e traz algumas receitas prontas para o primeiro uso. Sem React aqui para dar para testar no Node.

export const TIPOS_REF = [['cafe', 'Café'], ['almoco', 'Almoço'], ['lanche', 'Lanche'], ['jantar', 'Jantar']];
export const nomeTipo = id => (TIPOS_REF.find(x => x[0] === id) || TIPOS_REF[3])[1];
export const ordemTipo = id => Math.max(0, TIPOS_REF.findIndex(x => x[0] === id));

export const semAcento = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '');
const singular = w => w.length <= 3 ? w
  : /(oes|aes)$/.test(w) ? w.slice(0, -3) + 'ao'
  : /[rz]es$/.test(w) ? w.slice(0, -2)
  : w.endsWith('ns') ? w.slice(0, -2) + 'm'
  : w.endsWith('s') ? w.slice(0, -1) : w;
// Mesma chave para "Cebolas", "cebola" e "CEBOLA": é assim que o app sabe o que já está na lista
export const chave = s => semAcento(s).toLowerCase().replace(/\(.*?\)/g, ' ').replace(/[^a-z0-9-]+/g, ' ').trim().split(/\s+/).filter(Boolean).map(singular).join(' ');

const UNIDADES = ['kg', 'g', 'gr', 'gramas?', 'mg', 'ml', 'l', 'lt', 'litros?', 'x[ií]caras?(?: de ch[aá])?', 'xic',
  'colher(?:es)?(?: de (?:sopa|ch[aá]|sobremesa))?', 'latas?', 'latinhas?', 'caixas?', 'caixinhas?', 'pacotes?', 'pct', 'potes?', 'potinhos?',
  'dentes?', 'unidades?', 'un', 'ma[cç]os?', 'fatias?', 'pitadas?', 'copos?', 'bandejas?', 'sach[eê]s?', 'garrafas?', 'vidros?',
  'tabletes?', 'cabe[cç]as?', 'ramos?', 'folhas?', 'peda[cç]os?', 'fil[eé]s?', 'postas?', 'd[uú]zias?', 'punhados?', 'pe[cç]as?',
  'talos?', 'envelopes?', 'tubos?', 'barras?', 'saquinhos?', 'sacos?', 'rodelas?', 'p[eé]s?', 'bifes?'];
const EMBALADO = /^(latas?|latinhas?|caixas?|caixinhas?|pacotes?|pct|potes?|potinhos?|sach[eê]s?|garrafas?|vidros?|tabletes?|envelopes?|tubos?|barras?|saquinhos?|sacos?)$/i;
const NUM = '(\\d+(?:[.,]\\d+)?(?:\\s*\\/\\s*\\d+)?|[½¼¾⅓⅔]|(?:meia|meio|uma?|duas|dois|tr[eê]s|quatro|cinco|seis|sete|oito|dez|doze)(?=\\s))';
const RE = new RegExp(`^${NUM}\\s*(?:(${UNIDADES.join('|')})\\.?(?=\\s|$))?\\s*(?:(?:de|d[aeo]s?)\\s+)?(.*)$`, 'i');
// Coisas que quase toda casa tem (e o que é opcional): aparecem desmarcadas para não encher a lista à toa
const BASICOS = /^(sal|agua|oleo|azeite|acucar|pimenta|pimenta-do-reino|pimenta do reino|vinagre|oregano|sal e pimenta)$/;

const maiuscula = s => s ? s[0].toUpperCase() + s.slice(1) : s;

// "1 caixinha de creme de leite" -> { qtd: '1 caixinha', nome: 'Creme de leite', ... }
export function lerIngrediente(linha) {
  let s = String(linha ?? '').replace(/^\s*[-•*·–]+\s*/, '').replace(/\s+/g, ' ').trim();
  let opcional = false, aGosto = false;
  if (/\(?\bopcional\)?/i.test(s)) { opcional = true; s = s.replace(/\s*\(?\bopcional\)?\s*/i, ' ').trim(); }
  if (/\b(a gosto|q\.?\s?b\.?)\s*$/i.test(s)) { aGosto = true; s = s.replace(/\s*\b(a gosto|q\.?\s?b\.?)\s*$/i, '').trim(); }
  if (/^um pouco de\s+/i.test(s)) { aGosto = true; s = s.replace(/^um pouco de\s+/i, ''); }
  let qtd = '', unidade = '', nome = s;
  const m = s.match(RE);
  if (m && m[3]) { unidade = m[2] || ''; qtd = [m[1], unidade].filter(Boolean).join(' '); nome = m[3]; }
  nome = maiuscula(nome.replace(/[.;,]+$/, '').trim());
  const k = chave(nome);
  return { linha: String(linha ?? '').trim(), qtd, nome, unidade, k, opcional, aGosto, basico: BASICOS.test(k) || aGosto, secao: secao(nome, unidade) };
}
export const lerLista = texto => {
  const vistos = new Set(), out = [];
  for (const l of String(texto ?? '').split(/\n|;/)) {
    if (!l.trim()) continue;
    const i = lerIngrediente(l);
    if (!i.k || vistos.has(i.k)) continue;
    vistos.add(i.k); out.push(i);
  }
  return out;
};

// Seção do mercado pelo nome. A ordem importa: "batata palha" é Mercado, "batata" é Hortifrúti
const SECOES = [
  ['Mercado', /\b(palha|molho|extrato|caldo|creme de leite|leite|lata|conserva|pelad|polpa|ralad|farinha|massa|macarr|espaguete|penne|talharim|lasanha|arroz|feij|azeite|oleo|vinagre|ketchup|catchup|mostarda|maionese|shoyu|tempero|sazon|requeij|queijo|mussarela|mucarela|parmes|cheddar|presunto|peito de peru|iogurte|manteiga|margarina|ovos?\b|acucar|sal\b|fermento|chocolate|aveia|granola|cafe\b|cha\b|milho|ervilha|azeitona|atum|sardinha|grao|lentilha|amendoim|castanha|nozes|coco\b|cream cheese|tortilha|wrap|pao de forma|biscoito|bolacha|gelatina|amido|maisena|barbecue|crouton|tapioca|vinho|cerveja|suco|mel\b)/],
  ['Padaria', /\b(pao|paes|baguete|ciabatta|croissant|torrada|bisnaga|broa|bolo)s?\b/],
  ['Açougue', /\b(carne|frango|peito|coxa|sobrecoxa|asa|file|alcatra|patinho|acem|musculo|costela|picanha|maminha|fraldinha|cupim|contrafile|linguica|bacon|calabresa|peixe|salmao|salmoes|tilapia|camarao|camaroes|porco|lombo|pernil|bisteca|coxao|moida|hamburguer|bife|cordeiro|pescada|bacalhau|merluza|lula|polvo|paio|chourico)s?\b/],
  ['Hortifrúti', /\b(cebola|alho|tomate|batata|cenoura|abobrinha|abobora|berinjela|pimentao|pimentoes|alface|rucula|agriao|couve|brocolis|espinafre|cheiro|salsinha|salsa|cebolinha|coentro|manjericao|hortela|alecrim|tomilho|limao|limoes|laranja|banana|maca|mamao|abacate|abacaxi|mandioca|aipim|macaxeira|inhame|chuchu|pepino|repolho|cogumelo|champignon|shimeji|shitake|gengibre|mandioquinha|beterraba|quiabo|vagem|morango|uva|kiwi|manga|maracuja|melancia|melao|pera|pessego|ameixa|acelga|aspargo|rabanete|jilo|fruta|legume|verdura|salada)s?\b/]
];
export function secao(nome, unidade = '') {
  if (unidade && EMBALADO.test(unidade)) return 'Mercado';
  const n = semAcento(nome).toLowerCase();
  for (const [s, re] of SECOES) if (re.test(n)) return s;
  return 'Mercado';
}

// Algumas receitas para o primeiro uso (para 2 pessoas). Ao usar, viram receitas da família e dá para editar
export const RECEITAS_PRONTAS = [
  { nome: 'Strogonoff de frango', ingredientes: '500 g de peito de frango\n1 cebola\n2 dentes de alho\n1 caixinha de creme de leite\n3 colheres de sopa de ketchup\n1 colher de sopa de mostarda\n1 vidro de champignon (opcional)\nBatata palha\nArroz\nSal a gosto',
    modo: 'Doure o frango em cubos com a cebola e o alho. Junte ketchup, mostarda e champignon e deixe 5 minutos. Desligue o fogo, misture o creme de leite e sirva com arroz e batata palha.' },
  { nome: 'Strogonoff de carne', ingredientes: '500 g de alcatra\n1 cebola\n2 dentes de alho\n1 caixinha de creme de leite\n3 colheres de sopa de ketchup\n1 colher de sopa de mostarda\n1 vidro de champignon (opcional)\nBatata palha\nArroz\nSal a gosto',
    modo: 'Sele a carne em tiras em fogo alto, aos poucos. Refogue cebola e alho, volte a carne, junte ketchup, mostarda e champignon. No fim, o creme de leite fora do fogo.' },
  { nome: 'Macarrão à bolonhesa', ingredientes: '500 g de carne moída\n1 pacote de espaguete\n2 caixinhas de molho de tomate\n1 cebola\n2 dentes de alho\nQueijo ralado\nSal a gosto',
    modo: 'Refogue cebola e alho, doure a carne moída, junte o molho e deixe apurar 15 minutos. Cozinhe o macarrão e misture. Queijo ralado por cima.' },
  { nome: 'Lasanha à bolonhesa', ingredientes: '1 pacote de massa para lasanha\n500 g de carne moída\n2 caixinhas de molho de tomate\n300 g de mussarela fatiada\n200 g de presunto fatiado\n1 cebola\nQueijo ralado',
    modo: 'Faça o molho à bolonhesa. Monte em camadas: molho, massa, presunto e mussarela. Termine com molho e queijo ralado. Forno a 200 °C por 35 minutos.' },
  { nome: 'Frango assado com batatas', ingredientes: '1 kg de coxa e sobrecoxa\n500 g de batata\n1 limão\n3 dentes de alho\nAlecrim\nAzeite a gosto\nSal a gosto',
    modo: 'Tempere o frango com limão, alho, alecrim e sal (de véspera fica melhor). Asse com as batatas a 200 °C por cerca de 50 minutos, virando na metade.' },
  { nome: 'Arroz, feijão, bife e salada', ingredientes: '4 bifes de contrafilé\nArroz\nFeijão\nAlface\n2 tomates\n1 cebola\nSal a gosto',
    modo: 'Bife em frigideira bem quente, 2 minutos de cada lado. Salada de alface, tomate e cebola.' },
  { nome: 'Carne de panela com batata', ingredientes: '800 g de acém\n3 batatas\n2 cenouras\n1 cebola\n2 tomates\n2 dentes de alho\nSal a gosto',
    modo: 'Sele a carne em pedaços, refogue cebola, alho e tomate, cubra com água e cozinhe na pressão 30 minutos. Junte batata e cenoura e cozinhe mais 10.' },
  { nome: 'Escondidinho de carne seca', ingredientes: '500 g de carne seca\n1 kg de mandioca\n1 caixinha de creme de leite\n1 cebola\n150 g de mussarela\nManteiga',
    modo: 'Dessalgue e desfie a carne seca e refogue com cebola. Purê de mandioca com manteiga e creme de leite. Monte: carne embaixo, purê em cima, mussarela, forno até gratinar.' },
  { nome: 'Frango xadrez', ingredientes: '500 g de peito de frango\n1 pimentão vermelho\n1 pimentão verde\n1 cebola\nShoyu\n50 g de amendoim\nArroz',
    modo: 'Doure o frango em cubos, junte cebola e pimentões em cubos, shoyu e um pouco de amido dissolvido em água. Amendoim no final. Sirva com arroz.' },
  { nome: 'Salmão com legumes', ingredientes: '2 postas de salmão\n1 brócolis\n2 cenouras\n1 abobrinha\n1 limão\nAzeite a gosto\nSal a gosto',
    modo: 'Tempere o salmão com limão e sal. Asse junto com os legumes em pedaços regados com azeite, 200 °C por 20 a 25 minutos.' },
  { nome: 'Moqueca de peixe', ingredientes: '600 g de filé de tilápia\n1 pimentão\n2 tomates\n1 cebola\n1 vidro de leite de coco\nAzeite de dendê\nCoentro\nArroz',
    modo: 'Em camadas na panela: cebola, tomate, pimentão e peixe temperado. Regue com leite de coco e dendê, tampe e cozinhe 15 minutos. Coentro no fim.' },
  { nome: 'Yakisoba', ingredientes: '1 pacote de macarrão para yakisoba\n300 g de alcatra\n1 brócolis\n2 cenouras\n1/4 de repolho\n1 cebola\nShoyu',
    modo: 'Cozinhe o macarrão. Doure a carne em tiras, junte os legumes (os mais duros primeiro), shoyu com um pouco de amido e água. Misture o macarrão.' },
  { nome: 'Hambúrguer caseiro', ingredientes: '500 g de carne moída\n4 pães de hambúrguer\n4 fatias de queijo cheddar\n1 tomate\nAlface\n1 cebola roxa\nBacon (opcional)',
    modo: 'Faça 4 discos de carne só com sal e pimenta. Grelhe 3 minutos de cada lado, queijo por cima no final. Monte no pão tostado.' },
  { nome: 'Panqueca de carne', ingredientes: '1 xícara de farinha de trigo\n2 ovos\n300 ml de leite\n400 g de carne moída\n1 caixinha de molho de tomate\nQueijo ralado',
    modo: 'Bata farinha, ovos e leite e faça os discos. Recheie com carne moída refogada, enrole, cubra com molho e queijo e leve ao forno 15 minutos.' },
  { nome: 'Omelete', ingredientes: '4 ovos\n100 g de queijo\n100 g de presunto\n1 tomate\nCebolinha',
    modo: 'Bata os ovos com sal, despeje na frigideira untada, recheie de um lado e dobre.' },
  { nome: 'Sopa de legumes', ingredientes: '2 batatas\n2 cenouras\n1 abobrinha\n1 chuchu\n1 cebola\n300 g de músculo (opcional)\nCheiro-verde',
    modo: 'Refogue a cebola (e o músculo, se usar), junte os legumes em cubos e água. Cozinhe até ficarem macios. Cheiro-verde no fim.' }
];
