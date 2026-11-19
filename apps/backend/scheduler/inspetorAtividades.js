import { atribuirAtividade, entidadesAoAlcance, ESTADO_ATIVIDADE, ferramentaCapaz } from "micro-agricultor";
import { log } from "../core/logger";
import { atividadesService, cacheService } from "../services";

    export async function inspetorAtividades() {
        const agente = {tipo: "inspector", id: "inspetorAtividades"}
        const user = { uid: "inspetorAtividades", nome: ORIGEM.BACKEND.id };
        const timestamp = Date.now();
    
      try {
        cacheService.clearCache("atividades")
        const atividadesADistribuir = (await cacheService
            .getAtividades())
            .list
            .filter(t => t.estado === ESTADO_ATIVIDADE.PENDENTE.id)
            .filter(t => t.execucao.agente.id === "");
    
        if (!atividadesADistribuir.length) {log("[inspetorAtividades] Nenhuma atividade pendente sem agente."); return}

        const dispositivos = await cacheService.getDispositivos();
        const cacheEntidades = cacheService.getEntidades();

    // Percorre cada tarefa ordenada para verificar e atribuir um dispositivo
    // TODO: fazer um batch e um application
    for (const atividade of atividadesADistribuir) {
      const entidades = await cacheEntidades(atividade.tipoEntidadeId).map
      const atividadeComAgente = await atribuiAgente(atividade, dispositivos, entidades);

      if (atividadeComAgente) {
        atividadesService.update(
          atividadesService.getRefById(atividade.id),
          atividadeComAgente,
          user
        );
        log(`[inspetorAtividades] Atividade ${atividadeComAgente.id} distribuida para ${atividadeComAgente.execucao.agente.id}`)
      }
    }
  }
  catch (error) {
    log('Erro ao inspecionar atividades pendentes:', error);
  }
}

    async function atribuiAgente(atividade, dispositivos, mapEntidades) {
      const contexto = atividade.contexto || {};
    
      // Recupera a entidade
      const mapAtual = await mapEntidades[contexto.tipoEntidadeId]?.map;
      const entidadeAtividade = mapAtual?.get(atividade.entidadeId);
    
      // Verifica se há dispositivo com capacidade e alcance de realizar a tarefa
      const dispositivoApto = dispositivos.find(dispositivo => {
        if (!ferramentaCapaz({ dispositivo, atividade })) return false;
        if (entidadesAoAlcance({ dispositivo, entidades: [ entidadeAtividade ] }).length === 0) return false;
    
        return true;
      });
    
      // Retorna a tarefa atribuída ou falso
      if (dispositivoApto) {
        return atribuirAtividade ({
          atividade,
          agente: {
            tipo: dispositivoApto.tipo,
            id: dispositivoApto.id
          }
        })
      }
      return false;
    }
    