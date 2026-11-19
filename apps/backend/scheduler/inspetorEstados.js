import { ENTIDADE, atividadeEstaVinculada, getAtividadeKey, getAtividadesCanteiro, getAtividadesPlanta, ORIGEM, vincularAtividade } from "micro-agricultor";
import { batchService, tarefasService, atividadesService, cacheService } from "../services/index.js";
import { log } from "../core/logger/index.js";

export async function inspetorEstados() {
  log("[inspetorEstados]: Iniciando inspeção dos estados atuais das entidades...");
  const user = { uid: "inspetorEstados", nome: ORIGEM.BACKEND.id };
  const timestamp = Date.now();

  //TODO: Tem uma regra de negócio acoplada na leitura dos fingerpirnts ativos
  //TODO: Melhorar a descrição de nova tarefa (caracteristicaNome e entidadeNome)
  const cacheCaracteristicas = await cacheService.getCaracteristicas();
  const cacheVariedades = await cacheService.getVariedades();
  const cacheAtividades = await cacheService.getAtividades();
  const cachePlantas = await cacheService.getPlantas();
  const cacheCanteiros = await cacheService.getCanteiros();
  
  // inicializa o mapa de tarefas
  const novasAtividades = [];
  const mapaTarefas = {}

  // Avalia as plantas, mutando o contexto (mapaTarefas), e inclui
  // todas as necessidades ao array de necessidades.
  log(`[inspetorEstados]: ${cachePlantas.list.length} plantas para inspecionar estado atual...`);
  for (const planta of cachePlantas.list) {
    if (!planta.requerMonitoramento) continue;
    novasAtividades.push(...getAtividadesPlanta({
      planta,
      timestamp,
      contexto: { mapaTarefas },
      mapaAtividades: cacheAtividades.map,
      mapaVariedades: cacheVariedades.map,       
      mapaCaracteristicas: cacheCaracteristicas.map
    }))
  }

  // Avalia os canteiros, mutando o contexto (mapaTarefas), e inclui
  // todas as necessidades ao array de necessidades.
  log(`[inspetorEstados]: ${cacheCanteiros.list.length} canteiros para inspecionar`);
  for (const canteiro of cacheCanteiros.list) {
    if (!canteiro.requerMonitoramento) continue;
    novasAtividades.push(...getAtividadesCanteiro({
      canteiro,
      plantas: cachePlantas.list,
      timestamp,
      contexto: { mapaTarefas },
      mapaAtividades: cacheAtividades.map,
      mapaVariedades: cacheVariedades.map,
      mapaCaracteristicas: cacheCaracteristicas.map
    }));
  }

  // Converte o mapa de tarefas em um array e cria os Ids no mapa
  const novasTarefas = Object.values(mapaTarefas);
  log(`[inspetorEstados]: Salvando ${novasTarefas.length} nova(s) tarefa(s) e suas atividades.`);
  let batch = batchService.create();

  // Mapeia as necessidades por caracteristica
  const atividadesPorCaracteristica = {};
  for (const n of novasAtividades) {
    if (!atividadesPorCaracteristica[n.caracteristicaId]) {
      atividadesPorCaracteristica[n.caracteristicaId] = [];
    }
    atividadesPorCaracteristica[n.caracteristicaId].push(n);
  }

  // Gera as tarefas no batch
  for (const tarefa of novasTarefas) {
    await batch.commitIfNeeded();

    //Gera o ref da tarefa
    const newRef = tarefasService.getCreateRef();
    tarefa.id = newRef.id;

    //Inclui tarefa no batch
    batch.add((b)=>tarefasService.batchCreate(tarefa, user, b, newRef));

    // Vincula as atividades da tarefa e inclui no batch
    const atividadesDaTarefa =
      atividadesPorCaracteristica[tarefa.contexto.caracteristicaId] || [];
    for (const atividade of atividadesDaTarefa) {
      if (!atividadeEstaVinculada({atividade})) vincularAtividade ({
        atividade,
        vinculo: {
          tipo: ENTIDADE.tarefa.id,
          id: tarefa.id
        }
      });

      //Inclui atividade no batch
      const atividadeKey = getAtividadeKey({
        entidadeId: atividade.entidadeId,
        tipoEventoId: atividade.tipoEventoId,
        caracteristicaId: atividade.caracteristicaId,
      });
      const atividadeRef = atividadesService.getRefById(atividadeKey);
      //Inclui atividade no batch
      batch.add((b)=>atividadesService.batchCreate(atividade, user, b, atividadeRef));
    };
  };
  await batch.commit();
  log(`[inspetorEstados]: Inspeção de estados atuais (plantas e canteiros) concluída.`);
}