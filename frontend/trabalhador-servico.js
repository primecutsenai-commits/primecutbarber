const nomeCache = "primecut-estatico-v1";
const paginaSemConexao = "/sem-conexao.html";
const recursosSemConexao = [
    paginaSemConexao,
    "/css/global.css",
    "/css/pwa.css",
    "/js/sem-conexao.js",
    "/imagens/simbolo.svg",
    "/imagens/icone-192.png",
    "/imagens/icone-512.png",
    "/imagens/icone-180.png"
];

self.addEventListener("install", (evento) => {
    // Somente arquivos públicos fixos entram no cache, nunca páginas da conta ou dados da API.
    evento.waitUntil((async () => {
        const armazenamento = await caches.open(nomeCache);
        await armazenamento.addAll(recursosSemConexao.map((caminho) => new Request(caminho, { cache: "reload" })));
    })());
});

self.addEventListener("activate", (evento) => {
    evento.waitUntil((async () => {
        const nomes = await caches.keys();
        await Promise.all(nomes.filter((nome) => nome.startsWith("primecut-estatico-") && nome !== nomeCache)
            .map((nome) => caches.delete(nome)));
        await self.clients.claim();
    })());
});

async function buscarPagina(requisicao) {
    try {
        // A navegação sempre usa a rede e seu conteúdo nunca é gravado no cache do PWA.
        return await fetch(requisicao);
    } catch {
        const armazenamento = await caches.open(nomeCache);
        const pagina = await armazenamento.match(paginaSemConexao);
        return pagina ?? new Response("Conexão indisponível. Conecte-se à internet e tente novamente.", {
            status: 503,
            headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" }
        });
    }
}

async function buscarRecurso(requisicao, caminho) {
    let resposta;
    try {
        resposta = await fetch(requisicao);
    } catch {
        const armazenamento = await caches.open(nomeCache);
        const recurso = await armazenamento.match(caminho);
        if (recurso) return recurso;
        return Response.error();
    }

    if (resposta.ok && !resposta.redirected && resposta.type === "basic") {
        try {
            const armazenamento = await caches.open(nomeCache);
            await armazenamento.put(caminho, resposta.clone());
        } catch {
            // Falta de espaço no cache não deve impedir uma resposta válida da rede.
            console.warn("Não foi possível atualizar um recurso público do PrimeCut no cache.");
        }
    }
    return resposta;
}

self.addEventListener("fetch", (evento) => {
    const requisicao = evento.request;
    const endereco = new URL(requisicao.url);

    // Requisições autenticadas, gravações e toda a API continuam exclusivamente na rede.
    if (requisicao.method !== "GET" || endereco.origin !== self.location.origin
        || requisicao.headers.has("Authorization") || /^\/api(?:\/|$)/.test(endereco.pathname)) return;

    if (requisicao.mode === "navigate") {
        evento.respondWith(buscarPagina(requisicao));
    } else if (!endereco.search && recursosSemConexao.includes(endereco.pathname)) {
        evento.respondWith(buscarRecurso(requisicao, endereco.pathname));
    }
});
