# Caminho Mais Barato

Aplicação web que encontra a **rota de menor custo entre duas capitais brasileiras**, somando o gasto com combustível e os pedágios. O grafo é montado como **lista de adjacências**, e a busca usa **Dijkstra com Heap**, comparado com **Bellman-Ford** em tempo de execução.

Trabalho de Desenvolvimento 02 (TD 02) da disciplina de **Teoria de Grafos**, curso de Ciência da Computação (UNESC).

Feito só com **HTML, CSS e JavaScript puro**: sem frameworks, sem bibliotecas e sem etapa de build.

![Tela da aplicação: rota mais barata de Porto Alegre a Fortaleza destacada no mapa do grafo](docs/screenshot.png)

## Funcionalidades

- **Seed do grafo** a partir do arquivo [`capitais.json`](capitais.json): 27 capitais (vértices) e 50 rotas (arestas).
- **Show**: lista cada capital com o pedágio e as capitais vizinhas, mostrada na página e no console.
- **Dijkstra com Heap** (heap binário de mínimo implementado à mão) para achar o caminho mais barato.
- **Bellman-Ford** para comparação, com o tempo médio de execução de cada algoritmo e a conferência de que os dois chegaram ao mesmo resultado.
- **Interface** com capital de origem e destino, preço do combustível (R$/L) e autonomia (km/L).
- **Resultado detalhado**: custo total, caminho, distância, litros de combustível, total de pedágios e o custo de cada trecho.
- **Mapa do grafo** desenhado em SVG, com o caminho mais barato destacado e animado.
- **Rota inexistente** tratada: Macapá não tem ligação com nenhuma capital, e a aplicação avisa quando não há caminho.

## Como o custo é calculado

O grafo é **não direcionado**, mas o custo de cada trecho depende do sentido, porque o pedágio é cobrado na capital onde se chega:

```
custo(A → B) = (distância ÷ autonomia) × preço do combustível + pedágio de B
```

O custo da viagem é a soma dos trechos. O pedágio da capital de origem não é cobrado, porque a viagem já começa nela.

> Exemplo: de **Porto Alegre a Fortaleza**, com combustível a R$ 6,29/L e autonomia de 12 km/L, o caminho mais barato passa por Florianópolis, Curitiba, São Paulo, Belo Horizonte, Salvador e Recife: 4.781 km e **R$ 2.836,04** no total (R$ 2.506,04 de combustível + R$ 330,00 de pedágios).

## Como executar

O navegador bloqueia a leitura do `capitais.json` quando o `index.html` é aberto direto do disco (`file://`). Por isso, rode com um servidor local:

**VS Code:** clique com o botão direito em `index.html` → **Open with Live Server** (extensão Live Server).

**Python:**

```bash
python3 -m http.server 8000
# e abra http://localhost:8000
```

Se mesmo assim abrir o `index.html` com dois cliques, a página mostra um aviso com o botão **Selecionar capitais.json** para carregar o arquivo manualmente.

## Estrutura do projeto

```
├── index.html      # estrutura da página
├── style.css       # estilos (layout responsivo)
├── grafo.js        # MinHeap e classe Grafo: seed, show, dijkstra, bellmanFord
├── app.js          # interface: formulário, resultados, medição de tempo e mapa
├── capitais.json   # dados das capitais, pedágios e distâncias
└── docs/
    └── screenshot.png
```

A parte de grafos fica separada da interface: o `grafo.js` não acessa a página, e o `app.js` só chama os métodos do grafo.

## Algoritmos

| Algoritmo | Complexidade | Observação |
|---|---|---|
| Dijkstra com Heap | O((V + E) log V) | Para assim que o destino sai do heap |
| Bellman-Ford | O(V · E) | Relaxa todas as arestas até V − 1 vezes (para antes se nada mudar) e verifica ciclos negativos |

Os dois recebem a mesma função de custo (`peso(de, para, distancia)`), então dá para trocar a regra de custo em um único lugar, no `app.js`.

**Medição de tempo:** uma execução leva poucos microssegundos, menos que a precisão do relógio do navegador (cerca de 0,1 ms). Por isso cada algoritmo é repetido por cerca de 50 ms com `performance.now()`, e a tela mostra a média por execução. Nos testes, o Dijkstra ficou entre 3 e 4 vezes mais rápido que o Bellman-Ford.

**Validação:** os dois algoritmos foram executados para todos os 702 pares de capitais e comparados com uma implementação de referência independente. Os custos coincidiram em todos os casos, e os 52 pares sem rota (todos envolvendo Macapá) foram identificados corretamente.
