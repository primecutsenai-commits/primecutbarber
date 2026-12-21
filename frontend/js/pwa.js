const exibicaoInstalada = matchMedia("(display-mode: standalone)");
const dispositivoApple = /iPad|iPhone|iPod/.test(navigator.userAgent)
    || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
let conviteInstalacao;
let instaladoNestaPagina = false;

const areaInstalacao = document.createElement("aside");
areaInstalacao.className = "instalacao-aplicativo";
areaInstalacao.setAttribute("aria-label", "Aplicativo PrimeCut");
areaInstalacao.hidden = true;
const instalar = document.createElement("button");
instalar.type = "button";
instalar.className = "botao botao-secundario";
instalar.textContent = "Instalar PrimeCut";
const mensagem = document.createElement("p");
mensagem.className = "texto-secundario";
mensagem.setAttribute("role", "status");
areaInstalacao.append(instalar, mensagem);
document.body.append(areaInstalacao);

function atualizarInstalacao() {
    const instalado = instaladoNestaPagina || exibicaoInstalada.matches || navigator.standalone === true;
    instalar.hidden = !conviteInstalacao && !dispositivoApple;
    areaInstalacao.hidden = instalado || !isSecureContext || (!conviteInstalacao && !dispositivoApple && !mensagem.textContent);
}

window.addEventListener("beforeinstallprompt", (evento) => {
    evento.preventDefault();
    conviteInstalacao = evento;
    atualizarInstalacao();
});

window.addEventListener("appinstalled", () => {
    conviteInstalacao = null;
    instaladoNestaPagina = true;
    areaInstalacao.hidden = true;
});
exibicaoInstalada.addEventListener("change", atualizarInstalacao);

instalar.addEventListener("click", async () => {
    mensagem.textContent = "";
    if (!conviteInstalacao) {
        mensagem.textContent = "No iPhone ou iPad, abra o menu de compartilhamento do navegador e escolha Adicionar à Tela de Início. Se a opção não aparecer, abra este site no Safari.";
        return;
    }

    const convite = conviteInstalacao;
    conviteInstalacao = null;
    instalar.disabled = true;
    try {
        await convite.prompt();
        await convite.userChoice;
    } catch {
        mensagem.textContent = "Use a opção de instalar aplicativo no menu do navegador para tentar novamente.";
    } finally {
        instalar.disabled = false;
        // Um convite só pode ser usado uma vez; um novo evento pode disponibilizar outra tentativa.
        atualizarInstalacao();
    }
});

async function registrarTrabalhador() {
    try {
        await navigator.serviceWorker.register("/trabalhador-servico.js", { scope: "/", type: "module", updateViaCache: "none" });
    } catch {
        console.warn("Não foi possível ativar os recursos de instalação e de conexão do PrimeCut.");
    }
}

if ("serviceWorker" in navigator && isSecureContext) {
    if (document.readyState === "complete") registrarTrabalhador();
    else window.addEventListener("load", registrarTrabalhador, { once: true });
}

atualizarInstalacao();
