/*
 * Teoria de Grafos — TD 02: Caminho Mais Barato
 *
 * Este arquivo contém apenas a parte de grafos:
 *   - MinHeap: fila de prioridade usada pelo Dijkstra
 *   - Grafo:   lista de adjacências (não direcionado) com seed, show,
 *              dijkstra e bellmanFord
 *
 * A interface (app.js) só chama estes métodos.
 */

/* ------------------------------------------------------------------ */
/*  MinHeap (heap binário de mínimo)                                   */
/* ------------------------------------------------------------------ */

class MinHeap {
  constructor() {
    // Cada item: { prioridade, valor }. O menor fica sempre na posição 0.
    this.itens = [];
  }

  estaVazio() {
    return this.itens.length === 0;
  }

  inserir(prioridade, valor) {
    this.itens.push({ prioridade, valor });
    this.subir(this.itens.length - 1);
  }

  removerMinimo() {
    const itens = this.itens;
    const menor = itens[0];
    const ultimo = itens.pop();
    if (itens.length > 0) {
      itens[0] = ultimo;
      this.descer(0);
    }
    return menor;
  }

  // Sobe o item enquanto ele for menor que o pai.
  subir(i) {
    const itens = this.itens;
    while (i > 0) {
      const pai = Math.floor((i - 1) / 2);
      if (itens[pai].prioridade <= itens[i].prioridade) break;
      [itens[pai], itens[i]] = [itens[i], itens[pai]];
      i = pai;
    }
  }

  // Desce o item enquanto algum filho for menor que ele.
  descer(i) {
    const itens = this.itens;
    const n = itens.length;
    while (true) {
      const esquerda = 2 * i + 1;
      const direita = 2 * i + 2;
      let menor = i;
      if (esquerda < n && itens[esquerda].prioridade < itens[menor].prioridade) menor = esquerda;
      if (direita < n && itens[direita].prioridade < itens[menor].prioridade) menor = direita;
      if (menor === i) break;
      [itens[menor], itens[i]] = [itens[i], itens[menor]];
      i = menor;
    }
  }
}

/* ------------------------------------------------------------------ */
/*  Grafo (lista de adjacências, não direcionado)                      */
/* ------------------------------------------------------------------ */

class Grafo {
  constructor() {
    // Lista de adjacências:
    //   nome da capital -> { pedagio, vizinhos: [ { vertice, distancia }, ... ] }
    this.lista = new Map();
  }

  adicionarVertice(nome, pedagio = 0) {
    if (this.lista.has(nome)) {
      this.lista.get(nome).pedagio = pedagio;
    } else {
      this.lista.set(nome, { pedagio, vizinhos: [] });
    }
  }

  // Grafo não direcionado: a aresta entra na lista dos dois vértices.
  // Se ela já existir (o JSON lista cada rota nos dois sentidos), não duplica.
  adicionarAresta(a, b, distancia) {
    if (a === b) return;
    if (!this.lista.has(a)) this.adicionarVertice(a);
    if (!this.lista.has(b)) this.adicionarVertice(b);
    if (!this.existeAresta(a, b)) this.lista.get(a).vizinhos.push({ vertice: b, distancia });
    if (!this.existeAresta(b, a)) this.lista.get(b).vizinhos.push({ vertice: a, distancia });
  }

  existeAresta(a, b) {
    return this.lista.get(a).vizinhos.some((v) => v.vertice === b);
  }

  /**
   * Seed: monta o grafo a partir dos dados do capitais.json.
   * Formato esperado: [ { "Manaus": { toll, neighbors: { "Boa Vista": 785, ... } } }, ... ]
   */
  seed(dados) {
    this.lista.clear();

    const registros = Array.isArray(dados) ? dados : [dados];
    const capitais = [];
    for (const registro of registros) {
      for (const [nome, info] of Object.entries(registro)) {
        capitais.push([nome, info]);
      }
    }

    // 1ª passada: cria todos os vértices com o valor do pedágio
    for (const [nome, info] of capitais) {
      this.adicionarVertice(nome, Number(info.toll) || 0);
    }

    // 2ª passada: cria as arestas (rotas) com a distância em km
    for (const [nome, info] of capitais) {
      for (const [vizinho, distancia] of Object.entries(info.neighbors || {})) {
        this.adicionarAresta(nome, vizinho, Number(distancia));
      }
    }

    return this;
  }

  /**
   * Show: mostra os vértices e seus adjacentes.
   * Imprime no console e devolve os dados para a interface desenhar.
   */
  show() {
    const resultado = [];
    const linhas = [];

    for (const [nome, { pedagio, vizinhos }] of this.lista) {
      resultado.push({ vertice: nome, pedagio, vizinhos: [...vizinhos] });
      const adjacentes = vizinhos.map((v) => `${v.vertice} (${v.distancia} km)`).join(', ');
      linhas.push(`${nome} [pedágio R$ ${pedagio}] -> ${adjacentes || '(sem vizinhos)'}`);
    }

    console.log('Lista de adjacências:\n' + linhas.join('\n'));
    return resultado;
  }

  vertices() {
    return [...this.lista.keys()];
  }

  pedagio(nome) {
    return this.lista.get(nome).pedagio;
  }

  vizinhos(nome) {
    return this.lista.get(nome).vizinhos;
  }

  distancia(a, b) {
    const aresta = this.lista.get(a).vizinhos.find((v) => v.vertice === b);
    return aresta ? aresta.distancia : Infinity;
  }

  totalArestas() {
    let soma = 0;
    for (const { vizinhos } of this.lista.values()) soma += vizinhos.length;
    return soma / 2; // cada aresta aparece nas duas pontas
  }

  validarVertices(origem, destino) {
    if (!this.lista.has(origem)) throw new Error(`Capital de origem desconhecida: ${origem}`);
    if (!this.lista.has(destino)) throw new Error(`Capital de destino desconhecida: ${destino}`);
  }

  /**
   * Dijkstra com Heap.
   * `peso(de, para, distancia)` devolve o custo (R$) de ir de `de` até `para`.
   * Retorna { custo, caminho } ou null se não existir rota.
   */
  dijkstra(origem, destino, peso) {
    this.validarVertices(origem, destino);

    const custo = new Map();
    const anterior = new Map();
    for (const v of this.lista.keys()) custo.set(v, Infinity);
    custo.set(origem, 0);

    const heap = new MinHeap();
    heap.inserir(0, origem);
    const finalizados = new Set();

    while (!heap.estaVazio()) {
      const { prioridade: custoAtual, valor: u } = heap.removerMinimo();

      if (finalizados.has(u)) continue; // entrada antiga no heap, já processada
      finalizados.add(u);
      if (u === destino) break; // o custo do destino já é definitivo

      for (const { vertice: v, distancia } of this.lista.get(u).vizinhos) {
        if (finalizados.has(v)) continue;
        const novoCusto = custoAtual + peso(u, v, distancia);
        if (novoCusto < custo.get(v)) {
          custo.set(v, novoCusto);
          anterior.set(v, u);
          heap.inserir(novoCusto, v);
        }
      }
    }

    return this.montarResultado(origem, destino, custo, anterior);
  }

  /**
   * Bellman-Ford (para comparação com o Dijkstra).
   * Relaxa todas as arestas, nos dois sentidos, até V-1 vezes.
   * Retorna { custo, caminho } ou null se não existir rota.
   */
  bellmanFord(origem, destino, peso) {
    this.validarVertices(origem, destino);

    const custo = new Map();
    const anterior = new Map();
    for (const v of this.lista.keys()) custo.set(v, Infinity);
    custo.set(origem, 0);

    const totalVertices = this.lista.size;
    for (let i = 1; i < totalVertices; i++) {
      let houveMudanca = false;

      for (const [u, { vizinhos }] of this.lista) {
        const custoU = custo.get(u);
        if (custoU === Infinity) continue;
        for (const { vertice: v, distancia } of vizinhos) {
          const novoCusto = custoU + peso(u, v, distancia);
          if (novoCusto < custo.get(v)) {
            custo.set(v, novoCusto);
            anterior.set(v, u);
            houveMudanca = true;
          }
        }
      }

      if (!houveMudanca) break; // nada mudou nesta rodada: já convergiu
    }

    // Verificação de ciclo negativo (não acontece com custos positivos,
    // mas faz parte do algoritmo).
    for (const [u, { vizinhos }] of this.lista) {
      const custoU = custo.get(u);
      if (custoU === Infinity) continue;
      for (const { vertice: v, distancia } of vizinhos) {
        if (custoU + peso(u, v, distancia) < custo.get(v)) {
          throw new Error('O grafo possui um ciclo de custo negativo.');
        }
      }
    }

    return this.montarResultado(origem, destino, custo, anterior);
  }

  // Reconstrói o caminho voltando pelos "anteriores" a partir do destino.
  montarResultado(origem, destino, custo, anterior) {
    const custoTotal = custo.get(destino);
    if (custoTotal === Infinity) return null; // rota inexistente

    const caminho = [destino];
    while (caminho[0] !== origem) {
      caminho.unshift(anterior.get(caminho[0]));
    }
    return { custo: custoTotal, caminho };
  }
}
