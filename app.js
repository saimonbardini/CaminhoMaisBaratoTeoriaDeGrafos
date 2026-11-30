/*
 * Interface da aplicação "Caminho Mais Barato".
 * Toda a lógica de grafos (seed, show, dijkstra, bellmanFord) está em grafo.js.
 */

const grafo = new Grafo();

// Uma execução sozinha leva microssegundos, abaixo da precisão do relógio do
// navegador (~0,1 ms). Por isso cada algoritmo é repetido até somar este tempo
// e o resultado mostrado é a média por execução.
const TEMPO_MINIMO_MS = 50;

const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const formatar = (numero, casas = 0) =>
  numero.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });

const el = {
  formulario: document.getElementById('formulario'),
  campos: document.getElementById('campos'),
  origem: document.getElementById('origem'),
  destino: document.getElementById('destino'),
  preco: document.getElementById('preco'),
  autonomia: document.getElementById('autonomia'),
  inverter: document.getElementById('inverter'),
  erro: document.getElementById('erro-formulario'),
  resumo: document.getElementById('resumo'),
  detalhes: document.getElementById('detalhes'),
  cartaoTrechos: document.getElementById('cartao-trechos'),
  tabelaTrechos: document.getElementById('tabela-trechos'),
  desempenho: document.getElementById('desempenho'),
  listaAdjacencias: document.getElementById('lista-adjacencias'),
  mapa: document.getElementById('mapa'),
  aviso: document.getElementById('aviso-carregamento'),
  arquivo: document.getElementById('arquivo-json'),
  qtdVertices: document.getElementById('qtd-vertices'),
  qtdArestas: document.getElementById('qtd-arestas'),
};

/* ------------------------------------------------------------------ */
/*  Carregamento do capitais.json                                      */
/* ------------------------------------------------------------------ */

async function iniciar() {
  try {
    const resposta = await fetch('capitais.json');
    if (!resposta.ok) throw new Error(`HTTP ${resposta.status}`);
    carregarDados(await resposta.json());
  } catch (erro) {
    // Abrindo o index.html direto do disco (file://) o navegador bloqueia o fetch.
    console.warn('Não foi possível carregar capitais.json:', erro);
    el.aviso.hidden = false;
  }
}

// Alternativa: o usuário escolhe o capitais.json manualmente.
el.arquivo.addEventListener('change', async () => {
  const arquivo = el.arquivo.files[0];
  if (!arquivo) return;
  try {
    carregarDados(JSON.parse(await arquivo.text()));
    el.aviso.hidden = true;
  } catch (erro) {
    alert('Não foi possível ler o arquivo: ' + erro.message);
  }
});

function carregarDados(dados) {
  grafo.seed(dados);
  if (grafo.vertices().length === 0) throw new Error('nenhuma capital encontrada.');

  el.qtdVertices.textContent = grafo.vertices().length;
  el.qtdArestas.textContent = grafo.totalArestas();

  preencherSelects();
  desenharMapa();
  mostrarListaAdjacencias();
  el.campos.disabled = false;
}

function preencherSelects() {
  const nomes = grafo.vertices().sort((a, b) => a.localeCompare(b, 'pt-BR'));
  for (const select of [el.origem, el.destino]) {
    select.length = 1; // mantém só o "Selecione…"
    for (const nome of nomes) select.add(new Option(nome, nome));
  }
}

/* ------------------------------------------------------------------ */
/*  Formulário                                                         */
/* ------------------------------------------------------------------ */

el.inverter.addEventListener('click', () => {
  [el.origem.value, el.destino.value] = [el.destino.value, el.origem.value];
});

el.formulario.addEventListener('submit', (evento) => {
  evento.preventDefault();

  const origem = el.origem.value;
  const destino = el.destino.value;
  const preco = el.preco.valueAsNumber;
  const autonomia = el.autonomia.valueAsNumber;

  const problema = validar(origem, destino, preco, autonomia);
  mostrarErro(problema);
  if (problema) return;

  // Custo (R$) de ir de "de" até "para":
  // combustível gasto no trecho + pedágio da capital onde se chega.
  const peso = (de, para, distancia) => (distancia / autonomia) * preco + grafo.pedagio(para);

  const dijkstra = medirTempo(() => grafo.dijkstra(origem, destino, peso));
  const bellmanFord = medirTempo(() => grafo.bellmanFord(origem, destino, peso));
  const resultado = dijkstra.resultado;

  if (resultado) {
    const trechos = calcularTrechos(resultado.caminho, preco, autonomia);
    mostrarResumo(resultado, trechos);
    mostrarTrechos(trechos);
  } else {
    mostrarSemRota(origem, destino);
  }

  destacarRota(resultado ? resultado.caminho : null, origem, destino);
  mostrarDesempenho(dijkstra, bellmanFord);

  el.cartaoTrechos.hidden = !resultado;
  el.detalhes.classList.toggle('somente-desempenho', !resultado);
  el.detalhes.hidden = false;
  el.resumo.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
});

function validar(origem, destino, preco, autonomia) {
  if (!origem) return { mensagem: 'Selecione a capital de origem.', campo: el.origem };
  if (!destino) return { mensagem: 'Selecione a capital de destino.', campo: el.destino };
  if (origem === destino) return { mensagem: 'A origem e o destino precisam ser capitais diferentes.', campo: el.destino };
  if (!(preco > 0)) return { mensagem: 'Informe um preço de combustível maior que zero.', campo: el.preco };
  if (!(autonomia > 0)) return { mensagem: 'Informe uma autonomia maior que zero.', campo: el.autonomia };
  return null;
}

function mostrarErro(problema) {
  el.erro.hidden = !problema;
  el.erro.textContent = problema ? problema.mensagem : '';
  if (problema) problema.campo.focus();
}

function medirTempo(executar) {
  const resultado = executar(); // 1ª execução: guarda o resultado e "aquece" o JavaScript

  let repeticoes = 0;
  let decorrido = 0;
  const inicio = performance.now();
  while (decorrido < TEMPO_MINIMO_MS && repeticoes < 200000) {
    for (let i = 0; i < 100; i++) executar();
    repeticoes += 100;
    decorrido = performance.now() - inicio;
  }
  return { resultado, repeticoes, mediaMs: decorrido / repeticoes };
}

function calcularTrechos(caminho, preco, autonomia) {
  const trechos = [];
  for (let i = 0; i < caminho.length - 1; i++) {
    const de = caminho[i];
    const para = caminho[i + 1];
    const distancia = grafo.distancia(de, para);
    const litros = distancia / autonomia;
    const combustivel = litros * preco;
    const pedagio = grafo.pedagio(para);
    trechos.push({ de, para, distancia, litros, combustivel, pedagio, subtotal: combustivel + pedagio });
  }
  return trechos;
}

function somar(trechos, campo) {
  return trechos.reduce((total, trecho) => total + trecho[campo], 0);
}

/* ------------------------------------------------------------------ */
/*  Resultados                                                         */
/* ------------------------------------------------------------------ */

function mostrarResumo(resultado, trechos) {
  const { caminho, custo } = resultado;
  const ultimo = caminho.length - 1;

  const paradas = caminho.map((capital, i) => {
    const classe = i === 0 ? 'origem' : i === ultimo ? 'destino' : '';
    return `<li><span class="parada ${classe}">${escapar(capital)}</span></li>`;
  }).join('');

  el.resumo.innerHTML = `
    <div class="aparecer">
      <p class="resumo-rotulo">Custo total da viagem</p>
      <p class="resumo-total">${moeda.format(custo)}</p>
      <ol class="rota" aria-label="Caminho mais barato">${paradas}</ol>
      <dl class="resumo-numeros">
        <div><dt>Distância</dt><dd>${formatar(somar(trechos, 'distancia'))} km</dd></div>
        <div><dt>Trechos</dt><dd>${trechos.length}<small>${caminho.length} capitais</small></dd></div>
        <div><dt>Combustível</dt><dd>${moeda.format(somar(trechos, 'combustivel'))}<small>${formatar(somar(trechos, 'litros'), 1)} litros</small></dd></div>
        <div><dt>Pedágios</dt><dd>${moeda.format(somar(trechos, 'pedagio'))}</dd></div>
      </dl>
    </div>`;
}

function mostrarSemRota(origem, destino) {
  const isoladas = [origem, destino].filter((capital) => grafo.vizinhos(capital).length === 0);
  let motivo = 'As duas capitais ficam em partes do grafo que não se conectam.';
  if (isoladas.length === 1) motivo = `${escapar(isoladas[0])} não possui nenhuma rota para outras capitais.`;
  if (isoladas.length === 2) motivo = 'Nenhuma das duas capitais possui rotas para outras capitais.';

  el.resumo.innerHTML = `
    <div class="sem-rota aparecer">
      <p class="sem-rota-titulo">Rota inexistente</p>
      <p>Não existe caminho entre <strong>${escapar(origem)}</strong> e <strong>${escapar(destino)}</strong>.</p>
      <p>${motivo}</p>
    </div>`;
}

function mostrarTrechos(trechos) {
  const linhas = trechos.map((t, i) => `
    <tr>
      <td><span class="trecho-numero">${i + 1}</span></td>
      <td class="trecho-nome">${escapar(t.de)} → ${escapar(t.para)}</td>
      <td class="num">${formatar(t.distancia)} km</td>
      <td class="num">${moeda.format(t.combustivel)}<small>${formatar(t.litros, 1)} L</small></td>
      <td class="num">${moeda.format(t.pedagio)}<small>${escapar(t.para)}</small></td>
      <td class="num"><strong>${moeda.format(t.subtotal)}</strong></td>
    </tr>`).join('');

  el.tabelaTrechos.innerHTML = `
    <thead>
      <tr>
        <th>#</th><th>Trecho</th><th class="num">Distância</th>
        <th class="num">Combustível</th><th class="num">Pedágio</th><th class="num">Subtotal</th>
      </tr>
    </thead>
    <tbody>${linhas}</tbody>
    <tfoot>
      <tr>
        <td></td><td>Total</td>
        <td class="num">${formatar(somar(trechos, 'distancia'))} km</td>
        <td class="num">${moeda.format(somar(trechos, 'combustivel'))}</td>
        <td class="num">${moeda.format(somar(trechos, 'pedagio'))}</td>
        <td class="num">${moeda.format(somar(trechos, 'subtotal'))}</td>
      </tr>
    </tfoot>`;
}

function formatarTempo(ms) {
  return ms < 1 ? `${formatar(ms * 1000, 2)} µs` : `${formatar(ms, 3)} ms`;
}

function mostrarDesempenho(dijkstra, bellmanFord) {
  const algoritmos = [
    { ...dijkstra, nome: 'Dijkstra com Heap', classe: 'dijkstra', complexidade: 'O((V + E) log V)' },
    { ...bellmanFord, nome: 'Bellman-Ford', classe: 'bellman-ford', complexidade: 'O(V · E)' },
  ];
  const maior = Math.max(dijkstra.mediaMs, bellmanFord.mediaMs) || 1;

  const blocos = algoritmos.map((a) => `
    <div class="algoritmo ${a.classe}">
      <div class="algoritmo-topo">
        <span class="algoritmo-nome">${a.nome}</span>
        <span class="algoritmo-tempo">${formatarTempo(a.mediaMs)}</span>
      </div>
      <div class="barra"><span style="width: ${Math.max(2, (a.mediaMs / maior) * 100)}%"></span></div>
      <p class="algoritmo-detalhe">
        ${a.complexidade} · ${a.resultado ? `custo ${moeda.format(a.resultado.custo)}` : 'sem rota'}
        · ${formatar(a.repeticoes)} execuções
      </p>
    </div>`).join('');

  const [rapido, lento] = dijkstra.mediaMs <= bellmanFord.mediaMs
    ? [algoritmos[0], algoritmos[1]]
    : [algoritmos[1], algoritmos[0]];
  const vezes = lento.mediaMs / rapido.mediaMs;
  let veredito = `<strong>${rapido.nome}</strong> foi ${formatar(vezes, 1)}× mais rápido nesta busca.`;
  if (!Number.isFinite(vezes)) veredito = `<strong>${rapido.nome}</strong> foi mais rápido nesta busca.`;
  if (dijkstra.mediaMs === bellmanFord.mediaMs) veredito = 'Os dois algoritmos levaram o mesmo tempo.';

  el.desempenho.innerHTML = `
    ${blocos}
    <p class="veredito">${veredito}</p>
    ${conferirResultados(dijkstra.resultado, bellmanFord.resultado)}
    <p class="nota">Tempo médio por execução, medido com <code>performance.now()</code>.
      Cada algoritmo é repetido por cerca de ${TEMPO_MINIMO_MS} ms, porque uma execução
      sozinha é rápida demais para o relógio do navegador.</p>`;
}

// Confere se os dois algoritmos chegaram à mesma resposta.
function conferirResultados(d, b) {
  if (!d && !b) return '<p class="conferencia ok">✓ Os dois algoritmos concluíram que não existe rota.</p>';
  if (d && b && Math.abs(d.custo - b.custo) < 0.005) {
    const mesmoCaminho = d.caminho.join('|') === b.caminho.join('|');
    return `<p class="conferencia ok">✓ Os dois algoritmos encontraram o mesmo custo mínimo${
      mesmoCaminho ? ' e o mesmo caminho' : ' (por caminhos diferentes, empatados)'}.</p>`;
  }
  return '<p class="conferencia alerta">⚠ Os algoritmos encontraram resultados diferentes.</p>';
}

/* ------------------------------------------------------------------ */
/*  Lista de adjacências (função show do grafo)                        */
/* ------------------------------------------------------------------ */

function mostrarListaAdjacencias() {
  const vertices = grafo.show().sort((a, b) => a.vertice.localeCompare(b.vertice, 'pt-BR'));

  el.listaAdjacencias.innerHTML = vertices.map(({ vertice, pedagio, vizinhos }) => {
    const adjacentes = vizinhos.length
      ? `<ul>${vizinhos.map((v) => `
          <li><span>${escapar(v.vertice)}</span><span>${formatar(v.distancia)} km</span></li>`).join('')}
        </ul>`
      : '<p class="vertice-vazio">Sem rotas (vértice isolado)</p>';

    return `
      <article class="vertice">
        <header class="vertice-topo">
          <h3>${escapar(vertice)}</h3>
          <span class="selo">pedágio ${moeda.format(pedagio)}</span>
        </header>
        ${adjacentes}
      </article>`;
  }).join('');
}

/* ------------------------------------------------------------------ */
/*  Mapa (desenho do grafo em SVG)                                     */
/* ------------------------------------------------------------------ */

// Coordenadas aproximadas [latitude, longitude], usadas só para desenhar.
const COORDENADAS = {
  'manaus': [-3.10, -60.02],
  'boa vista': [2.82, -60.67],
  'porto velho': [-8.76, -63.90],
  'rio branco': [-9.97, -67.81],
  'cuiaba': [-15.60, -56.10],
  'campo grande': [-20.47, -54.62],
  'goiania': [-16.68, -49.25],
  'brasilia': [-15.79, -47.88],
  'sao luis': [-2.53, -44.30],
  'teresina': [-5.09, -42.80],
  'belem': [-1.46, -48.49],
  'macapa': [0.03, -51.07],
  'palmas': [-10.18, -48.33],
  'fortaleza': [-3.73, -38.52],
  'natal': [-5.79, -35.21],
  'joao pessoa': [-7.12, -34.86],
  'recife': [-8.05, -34.88],
  'maceio': [-9.67, -35.74],
  'aracaju': [-10.91, -37.07],
  'salvador': [-12.97, -38.50],
  'belo horizonte': [-19.92, -43.94],
  'sao paulo': [-23.55, -46.63],
  'rio de janeiro': [-22.91, -43.17],
  'vitoria': [-20.32, -40.34],
  'curitiba': [-25.43, -49.27],
  'florianopolis': [-27.59, -48.55],
  'porto alegre': [-30.03, -51.23],
};

// Lado do nome em relação ao ponto: e = esquerda, c = cima, b = baixo (padrão: direita).
const LADO_ROTULO = {
  'manaus': 'e', 'boa vista': 'e', 'rio branco': 'b', 'cuiaba': 'e', 'campo grande': 'e',
  'goiania': 'b', 'sao luis': 'c', 'teresina': 'e', 'belem': 'c', 'macapa': 'c',
  'palmas': 'e', 'fortaleza': 'c', 'belo horizonte': 'c', 'sao paulo': 'e',
};

const SVG_NS = 'http://www.w3.org/2000/svg';
const mapa = { posicoes: new Map(), nos: new Map(), camadaRota: null };

function normalizar(nome) {
  return nome.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}

function criarSvg(tag, atributos, pai) {
  const elemento = document.createElementNS(SVG_NS, tag);
  for (const [nome, valor] of Object.entries(atributos)) elemento.setAttribute(nome, valor);
  pai.appendChild(elemento);
  return elemento;
}

// Posição de cada capital no desenho. Se o JSON tiver alguma capital sem
// coordenada conhecida, usa um layout em círculo para não quebrar o mapa.
function calcularLayout() {
  const nomes = grafo.vertices();
  const posicoes = new Map();
  const lados = new Map();
  const largura = 620;

  if (nomes.every((nome) => COORDENADAS[normalizar(nome)])) {
    const margem = { esquerda: 40, direita: 90, cima: 28, baixo: 34 };
    const lats = nomes.map((nome) => COORDENADAS[normalizar(nome)][0]);
    const lons = nomes.map((nome) => COORDENADAS[normalizar(nome)][1]);
    const maxLat = Math.max(...lats);
    const minLon = Math.min(...lons);
    const escala = (largura - margem.esquerda - margem.direita) / (Math.max(...lons) - minLon || 1);
    const altura = (maxLat - Math.min(...lats)) * escala + margem.cima + margem.baixo;

    for (const nome of nomes) {
      const [lat, lon] = COORDENADAS[normalizar(nome)];
      posicoes.set(nome, {
        x: margem.esquerda + (lon - minLon) * escala,
        y: margem.cima + (maxLat - lat) * escala,
      });
      lados.set(nome, LADO_ROTULO[normalizar(nome)] || 'd');
    }
    return { posicoes, lados, largura, altura };
  }

  const altura = 620;
  const raio = 220;
  nomes.forEach((nome, i) => {
    const angulo = (2 * Math.PI * i) / nomes.length - Math.PI / 2;
    const x = largura / 2 + raio * Math.cos(angulo);
    posicoes.set(nome, { x, y: altura / 2 + raio * Math.sin(angulo) });
    lados.set(nome, x < largura / 2 - 1 ? 'e' : 'd');
  });
  return { posicoes, lados, largura, altura };
}

function posicaoRotulo(x, y, lado) {
  if (lado === 'e') return { x: x - 10, y: y + 4, 'text-anchor': 'end' };
  if (lado === 'c') return { x, y: y - 11, 'text-anchor': 'middle' };
  if (lado === 'b') return { x, y: y + 19, 'text-anchor': 'middle' };
  return { x: x + 10, y: y + 4, 'text-anchor': 'start' };
}

function desenharMapa() {
  const svg = el.mapa;
  svg.replaceChildren();
  const { posicoes, lados, largura, altura } = calcularLayout();
  svg.setAttribute('viewBox', `0 0 ${largura} ${Math.round(altura)}`);
  mapa.posicoes = posicoes;
  mapa.nos.clear();

  const camadaArestas = criarSvg('g', {}, svg);
  mapa.camadaRota = criarSvg('g', {}, svg);
  const camadaNos = criarSvg('g', {}, svg);

  // Arestas: cada rota é desenhada uma única vez (o grafo é não direcionado).
  const desenhadas = new Set();
  for (const a of grafo.vertices()) {
    for (const { vertice: b, distancia } of grafo.vizinhos(a)) {
      const chave = [a, b].sort().join('|');
      if (desenhadas.has(chave)) continue;
      desenhadas.add(chave);

      const p = posicoes.get(a);
      const q = posicoes.get(b);
      const grupo = criarSvg('g', { class: 'aresta' }, camadaArestas);
      criarSvg('line', { class: 'aresta-linha', x1: p.x, y1: p.y, x2: q.x, y2: q.y }, grupo);
      criarSvg('line', { class: 'aresta-alvo', x1: p.x, y1: p.y, x2: q.x, y2: q.y }, grupo);
      criarSvg('title', {}, grupo).textContent = `${a} ↔ ${b}: ${formatar(distancia)} km`;
    }
  }

  // Vértices
  for (const nome of grafo.vertices()) {
    const { x, y } = posicoes.get(nome);
    const grupo = criarSvg('g', { class: 'no' }, camadaNos);
    if (grafo.vizinhos(nome).length === 0) grupo.classList.add('isolado');
    criarSvg('circle', { cx: x, cy: y, r: 6 }, grupo);
    criarSvg('text', posicaoRotulo(x, y, lados.get(nome)), grupo).textContent = nome;
    criarSvg('title', {}, grupo).textContent =
      `${nome} · pedágio ${moeda.format(grafo.pedagio(nome))} · ${grafo.vizinhos(nome).length} vizinhos`;
    mapa.nos.set(nome, grupo);
  }
}

function destacarRota(caminho, origem, destino) {
  mapa.camadaRota.replaceChildren();
  for (const grupo of mapa.nos.values()) grupo.classList.remove('na-rota', 'origem', 'destino');
  el.mapa.classList.add('com-rota');

  if (caminho) {
    for (const capital of caminho) mapa.nos.get(capital).classList.add('na-rota');

    // Cada trecho é "desenhado" em sequência, da origem para o destino.
    for (let i = 0; i < caminho.length - 1; i++) {
      const p = mapa.posicoes.get(caminho[i]);
      const q = mapa.posicoes.get(caminho[i + 1]);
      const comprimento = Math.hypot(q.x - p.x, q.y - p.y);
      const linha = criarSvg('line', { class: 'trecho-rota', x1: p.x, y1: p.y, x2: q.x, y2: q.y }, mapa.camadaRota);
      linha.style.strokeDasharray = comprimento;
      linha.style.strokeDashoffset = comprimento;
      linha.style.animationDelay = `${i * 0.2}s`;
    }
  }

  mapa.nos.get(origem).classList.add('origem');
  mapa.nos.get(destino).classList.add('destino');
}

/* ------------------------------------------------------------------ */

function escapar(texto) {
  return String(texto).replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));
}

iniciar();
