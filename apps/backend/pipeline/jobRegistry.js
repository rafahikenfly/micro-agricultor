import { mediaTaskInspector } from "../scheduler/mediaTaskInspector.js";
import { reportTaskInspector } from "../scheduler/reportTaskInspector.js";

import { inspetorEstados } from "../scheduler/inspetorEstados.js";
import { inspetorTarefas } from "../scheduler/inspetorTarefas.js"
import { evolucaoEstados } from "../scheduler/evolucaoEstados.js";
import { evolucaoPlantas } from "../scheduler/evolucaoPlantas.js";
import { inspetorAtividades } from "../scheduler/inspetorAtividades.js";

export const jobRegistry = {
  mediaTaskInspector,
  reportTaskInspector,
  inspetorEstados,            // Inspeciona os estados atuais para registrar novas necessidades e tarefas
  evolucaoEstados,            // Evolui as características de todas as entidades que têm algum tipo de evolução temporal no estado
  inspetorTarefas,            // Analisa todas as tarefas pendentes e avalia o estado a partir das atividades associadas
  inspetorAtividades,         // Avalia todas as atividades pendentes e atribui agentes, se possível
  evolucaoPlantas,            // Evolui o estágio e outras características das plantas, a partir de seu estado atual
};