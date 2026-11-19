import { ENTIDADE, podeAdquirirAtividade, podeAdquirirTarefa } from "micro-agricultor";
import { log } from "../core/logger/index.js";
import { db } from "../infra/firebase.js";
import { cacheService } from "../services/cache.js";
import { getFila } from "../core/mqtt/index.js";
import { adquirirAtividadeGrbl, liberarAtividadeGrbl } from "../core/devices/handleGRBLCNC.js";

export async function supervisorAtividades() {
  const cacheEntidades = cacheService.getEntidades();
  
  db.collection("atividades").onSnapshot(
    async (snapshot) => {
      for (const change of snapshot.docChanges()) {
        const timestamp = Date.now();
        const atividade = change.doc.data();
        if (podeAdquirirAtividade({ atividade, timestamp})) {
          //Tarefas que podem ser adquiridas e que têm tipo de agente já definido, são encaminhadas
          switch (atividade.execucao?.agente?.tipo) {
            case "GRBL":
              if (change.type === "added")    await encaminhaAtividadeGrbl({tarefa: atividade, timestamp});
              if (change.type === "modified") await encaminhaAtividadeGrbl({tarefa: atividade, timestamp});
              if (change.type === "removed")  log(`Tarefa removida no firebase: ${atividade.id}`);
              break;
            default:
              log(`Sem tipo de agente definido na tarefa ${atividade.id}`);
              break;
          }
        }        
      };
    },
    (error) => {
      log(`Erro no listener do Firestore: ${error.message}`);
    }
  );
  log("Listener de tarefas online");

  async function encaminhaAtividadeGrbl ({atividade, timestamp, dispositivo}) {
    const fila = getFila(dispositivo.id)
    if (fila) {
      log(`[supervisorTarefas] Atividade ${atividade.id} encaminhada para ${dispositivo.id}`);
      await adquirirAtividadeGrbl({
        filaGrbl: fila,
        atividade,
        cache: await cacheEntidades(atividade.tipoEntidadeId),
        eventos: {
            onError: (erro)=>{console.log(erro), liberarAtividadeGrbl({atividade, dispositivo, erro})},
            onQueue: ()=>{},
            onComplete: ()=>{console.log(`Tarefa ${atividade.id} completa`); liberarAtividadeGrbl({atividade, dispositivo})},
        },
        timestamp
      });
    }
    else {
      log(`[supervisorTarefas] Fila ${dispositivo.id} inexistente.`);
    }
  }

}
