// efeitos/dailyMaintenance.scheduler.js

import cron from "node-cron";
import { runJob } from "../pipeline/runJob.js";
import { log } from "../core/logger/index.js";
import { cacheService } from "../services/cache.js";


async function runTasks(tasks, label) {
  const results = await Promise.allSettled(
    tasks.map(task => runJob(task.name))
  );

  results.forEach((result, index) => {
    if (result.status === "rejected") {
      log(`ERROR - [${label}] Erro em ${tasks[index].name}:`, result.reason);
    }
  });
}

export function tarefasDiarias() {
  log("[CRON] tarefasDiarias agendadas para 03h15");

  cron.schedule("15 3 * * *", async () => {
    log("[tarefasDiarias] Iniciando manutenção diária...");

    // A evolução de estados é feita antes de rodar as demais tarefas, para
    // garantir que as inspeções sejam feitas com dados mais atualizados
    await runTasks([
      { name: "evolucaoEstados" },
      ], "tarefasDiarias");
    await runTasks([
      { name: "evolucaoPlantas" }
      ], "tarefasDiarias");

    log("[tarefasDiarias] Finalizada a manutenção diária.");
  });
}

export function tarefasHorarias() {
  log("[CRON] tarefasHorarias agendadas para cada hora");
  
  cron.schedule("0 * * * *", async () => {
    cacheService.clearCache("variedades");
    cacheService.clearCache("plantas");
    cacheService.clearCache("canteiros");
    cacheService.clearCache("dispositivos");

    log("[tarefasHorarias] Iniciando manutenção horária...");

    await runTasks([
    { name: "inspetorEstados" },
    { name: "inspetorTarefas" },
    { name: "inspetorAtividades" },
    ], "tarefasHorarias");

    log("[tarefasHorarias] Finalizada a manutenção horária.");
  });
}

export function refreshCriticalCaches() {
  log("[CRON] refreshCriticalCaches agendado para cada 30 minutos");
  cron.schedule("*/30 * * * *", async () => {
    cacheService.clearCache("caracteristicas");
    cacheService.clearCache("necessidades");
    cacheService.clearCache("dispositivos");

    await Promise.all([
      cacheService.getCaracteristicas(),
      cacheService.getNecessidades(),
      cacheService.getDispositivos()
    ]);
  });

  log("[refreshCriticalCaches]: caches atualizados.")
}