import { elemento, nomesPerfis } from "./interface.js";
import { iniciarPainel, cartao } from "./componentes.js";
const contexto = await iniciarPainel("Meu perfil", ["proprietario", "gerente", "recepcionista", "barbeiro", "administrador_plataforma"]);
if (contexto) {
    const perfil = cartao("Sua conta");
    for (const [rotulo, valor] of [["Nome", contexto.usuario.nome], ["E-mail", contexto.usuario.email], ["Perfil", nomesPerfis[contexto.usuario.perfil]]]) perfil.append(elemento("p", "", `${rotulo}: ${valor}`));
    perfil.append(elemento("p", "nota", "Ao sair, todas as sessões da conta serão encerradas.")); contexto.conteudo.append(perfil);
}
