import { ESTADO_TAREFA, inspecionar, RECORRENCIA } from "micro-agricultor";
import { cacheService, atividadesService, tarefasService } from "../services";
import { log } from "../core/logger";

export async function inspetorTarefas() {
    const agente = {tipo: "inspector", id: "inspetorTarefas"}
    const user = { uid: "inspetorTarefas", nome: ORIGEM.BACKEND.id };
    const timestamp = Date.now();

  try {
    const tarefasPendentes = (await cacheService
        .getTarefas())
        .list
        .filter(t => t.estado === ESTADO_TAREFA.PENDENTE.id);

    if (!tarefasPendentes.length) {log("[inspetorTarefas] Nenhuma tarefa pendente."); return}

    // Inspeciona as tarefas para eliminar aquelas que foram concluídas
    // pelo registro das necessidades
    await inspecionar({
      tarefas: tarefasPendentes,
      agente,
      user,
      timestamp,
      services: {
        batch,
        necessidades: atividadesService,
        tarefas: tarefasService,
      }
    })
  }
  catch (error) {
    log('Erro ao inspecionar tarefas pendentes:', error);
  }
}

function ordenarPrioridades(tarefas) {
  return tarefas.sort((a, b) => {
    
    // Critério 1: Estado da atividade (ERRO > PENDENTE > Outros)
    const pesoEstado = (estado) => {
      if (estado === "ERRO") return 3;
      if (estado === "PENDENTE") return 2;
      return 1;
    };
    const estadoA = ESTADO_TAREFA[a.estado].prioridade;
    const estadoB = ESTADO_TAREFA[b.estado].prioridade;
    if (estadoA !== estadoB) return estadoB - estadoA; // Maior peso primeiro

    // Critério 2: Vencimento crescente
    const vencimentoA = a.planejamento?.venceEm ? new Date(a.planejamento.venceEm).getTime() : Infinity;
    const vencimentoB = b.planejamento?.venceEm ? new Date(b.planejamento.venceEm).getTime() : Infinity;
    if (vencimentoA !== vencimentoB) return vencimentoA - vencimentoB;

    // Critério 3: Planejamento / Prioridade numérica - Quanto menor, mais importante
    const prioA = a.planejamento?.prioridade ?? 999;
    const prioB = b.planejamento?.prioridade ?? 999;
    if (prioA !== prioB) return prioA - prioB;

    // Critério 4: Planejamento / Recorrência
    const recA = RECORRENCIA[a.planejamento?.tipoRecorrenciaId].prioridade;
    const recB = RECORRENCIA[b.planejamento?.tipoRecorrenciaId].prioridade;
    if (recA !== recB) return recB - recA; // Maior peso primeiro

    return 0;
  });

}