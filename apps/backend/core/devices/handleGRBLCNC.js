import { adquirirAtividade, adquirirTarefa, concluirAtividade, concluirTarefa, entidadesAoAlcance, falharAtividade, falharTarefa, ferramentaCapaz, MACRO, ORIGEM, } from "micro-agricultor";
import { log } from "../logger/index.js";
import { atividadesService, dispositivosService, tarefasService } from "../../services/crud.js";
import { telemedir } from "micro-agricultor/application/entidades/telemedir.js";

export async function handleGRBLCNC(topic, message, dispositivo) {
    try {
        const payload = JSON.parse(message.toString());
        if (topic.includes("ack")) {}
        else if (topic.includes("estado")) handleMQTTEstado(payload, dispositivo);
        else if (topic.includes("evento")) handleMQTTEvento(payload);
        else if (topic.includes("comandos")) handleMQTTComando(payload, dispositivo);
        else if (topic.includes("ack"), handleMQTTAck(payload, dispositivo));
        else log(`MQTT ${message} no tópico ${topic} ignorada`);
    } catch (e) {
        log(`[handleGRBLCNC] Erro ao decodificar mensagem recebida: ${e}`);
    }
}

function handleMQTTEstado(payload, dispositivo) {
    const user = { uid: "handleGRBLCNC", nome: ORIGEM.BACKEND.id };
    const timestamp = Date.now();
    //Atualiza o estado do GRBL
    const grbl = payload.grbl || {};
    const posData = grbl.pos || { x: 0.0, y: 0.0, z: 0.0 };
    const telemetria = {}

    telemetria.grbl = {
        estado: grbl.est ?? 6,
        bf: grbl.bf ?? 0,
        fdc: grbl.fdc ?? "--", //TODO: PARSE XYZ
        pos: {
            x: posData.x,
            y: posData.y,
            z: posData.z
        }
    }
    
    // Atualiza o estado do Xylema
    const xylema = payload.xylema || {};
    telemetria.xylema = {
        estado: xylema.est ?? 0,
        bf: xylema.bf ?? 0,
        tarefaId: xylema.job ?? ""
    }
    
    telemetria.atuadores = []
    // Atualiza os estados dos atuadores ativos
    const atStateMQTT = payload.at || {};
    if (dispositivo && dispositivo.atuadores) Object.entries(dispositivo.atuadores)
        .forEach(([i, atFirebase]) => {
            if (atFirebase.ativo && atStateMQTT[i] !== undefined) telemetria.atuadores.push ({estado: atStateMQTT[i]});
            else telemetria.atuadores.push(null);
    });
    telemedir({
        services: {entidade: dispositivosService},
        entidade: dispositivo,
        estado: telemetria,
        timestamp,
        user
    })
    log(`[handleGRBL] Estado de GRBL ${dispositivo.id} recebido e atualizado`);
}
function handleMQTTEvento(payload) {
    try {
        const { ts, tipo, msg, origem } = payload;

        // Formatando o timestamp (ex: convertendo segundos para um formato legível ou exibindo diretamente)
        // Se 'ts' for em segundos, podemos multiplicá-lo por 1000 se precisarmos de milissegundos para o Date
        const dataHora = new Date(ts * 1000).toLocaleTimeString("pt-BR", {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
            fractionalSecondDigits: 3
        });

        // Monta a string de log formatada
        const logFormatado = `[${dataHora}] [${origem}] (Tipo ${tipo}): ${msg}`;

        // Exibe no console (ou envia para a sua interface)
        log(logFormatado);
    } catch (e) {
        console.error(`Erro ao processar log de evento: ${e}`);
    }
}
function handleMQTTComando(payload, dispositivo) {
    log(`[handleGRBLCNC] Comando do GRBLCNC ${dispositivo.id} recebido: ${payload.data}`);
}

// =====
// COMANDOS GRBL
// =====
function processarComando(template, variaveis) {
    return template.replace(/\{([^}]+)\}/g, (match, chave) => {
        // Se a variável existir no objeto, substitui; senão, mantém o original (ou vazio)
        return variaveis.hasOwnProperty(chave) ? variaveis[chave] : match;
    })
};
async function moverPara(filaGrbl, entidade = {}, atividadeId = "", eventos) {
    let eixosGCode = [];

    // Verifica cada eixo individualmente no objeto, diferenciando 0 de indefinido/nulo
    if (entidade.posicao.x !== undefined && entidade.posicao.x !== null) {
        eixosGCode.push(`X${
            filaGrbl.dispositivo.posicao.x - filaGrbl.dispositivo.dimensao.x/2 - entidade.posicao.x
        }0`);
    }
    if (entidade.posicao.y !== undefined && entidade.posicao.y !== null) {
        eixosGCode.push(`Y${
            filaGrbl.dispositivo.posicao.y - filaGrbl.dispositivo.dimensao.y/2 - entidade.posicao.y
        }0`);
    }
    if (entidade.dimensao.z !== undefined && entidade.dimensao.z !== null) {
        eixosGCode.push(`Z${entidade.dimensao.z - filaGrbl.dispositivo.dimensao.z}0`);
    }

    // Se nenhum eixo foi informado no objeto, retorna false
    if (eixosGCode.length === 0) {
        return false; 
    }

    const coordenadasStr = eixosGCode.join(" ");
    const data = `G90 G0 ${coordenadasStr}`;

    await filaGrbl.adicionar(atividadeId, data, false, {onError: eventos.onError});
    return true;
};
async function rodarMacro(filaGrbl, atividadeId, macroId, variaveis, eventos) {
    if (!macroId) return false;
    for (const code of MACRO[macroId].codeArray) {
        const comandoPronto = processarComando(code, variaveis);
        //console.log(`Fila-->${comandoPronto}`);
        await filaGrbl.adicionar(atividadeId, comandoPronto, false, {onError: eventos.onError});
    }
};
async function pegarFerramenta(filaGrbl, idxTroca, atividadeId = "", eventos) {
    const data = `PICK I${idxTroca}`;

    await filaGrbl.adicionar(atividadeId, data, false, {onError: eventos.onError});
    return true;
}
async function soltarFerramenta(filaGrbl, idxTroca, atividadeId = "", eventos) {
    const data = `DROP I${idxTroca}`;

    await filaGrbl.adicionar(atividadeId, data, false, {onError: eventos.onError});
    return true;
}

async function incluirAtividadeFila(filaGrbl, atividade, entidades, ferramenta, eventos) {
    await filaGrbl.adicionar("", `JOB $${atividade.id}`, false, {onError: eventos.onError});

    for (const ent of entidades) {
        const variaveis = {
            indiceAtuador: ferramenta.indiceFerramenta,
            xDim: ent.dimensao.x * 10,
            yDim: ent.dimensao.y * 10,
            zDim: ent.dimensao.z * 10,
            xPos: ent.posicao.x * 10,
            yPos: ent.posicao.y * 10,
            zPos: ent.posicao.z * 10,
        };
        
        if (ferramenta.usarTroca) await pegarFerramenta(filaGrbl, ferramenta.indiceTroca, atividade.id, {onError: eventos.onError})
        if (ferramenta.usarMover) await moverPara(filaGrbl, ent, atividade.id, {onError: eventos.onError});
        if (ferramenta.usarMacro) await rodarMacro(filaGrbl, atividade.id, atividade.contexto.macroId, variaveis, {onError: eventos.onError});
        if (ferramenta.usarTroca) await soltarFerramenta(filaGrbl, ferramenta.indiceTroca, atividade.id, {onError: eventos.onError})
    }
    await filaGrbl.adicionar(atividade.id, `JOB |${atividade.id}`, false, {onComplete: eventos.onComplete, onError: eventos.onError});
}
export async function adquirirAtividadeGrbl({filaGrbl, atividade, cache, eventos, timestamp}) {
    // Busca o índice da ferramenta correspondente no GrblCNC capaz de rodar a macro
    const ferramenta = ferramentaCapaz({dispositivo: filaGrbl.dispositivo, atividade});
    if (!ferramenta) {
        log(`[handleGRBLCNC] Nenhum atuador/sensor capaz de realizar a atividade ${atividade.id} no dispositivo ${filaGrbl.dispositivo.id}.`);
        return false;
    }
    log(`[handleGRBLCNC] Ferramenta ${ferramenta.nome} (${ferramenta.indiceFerramenta}) capaz de realizar a tarefa ${atividade.id}`);

    // Busca as entidades que podem ser manejadas
    const entidade = cache.map.get(atividade.entidadesId);
    const entidadesAoAlcance = entidadesAoAlcance({dispositivo: filaGrbl.dispositivo, entidades: [entidade]});
    if (!entidadesAoAlcance.length) {
        log(`[handleGRBLCNC] Entidade da ${atividade.id} fora do alcance do GRBL ${filaGrbl.dispositivo.id}.`);
        return;
    }

    // Adquire a tarefa
    const atividadeAdquirida = adquirirAtividade({
        atividade: atividade,
        agente: {tipo: "GRBL", id: filaGrbl.dispositivo.id},
        timestamp,
    });
    if (!atividadeAdquirida){
        log(`[handleGRBLCNC] Falha na aquisição da atividade ${atividade.id} pelo dispositivo ${filaGrbl.dispositivo.id}.`);
        return;
    }
    atividadesService.update(atividadesService.getRefById(atividade.id), atividadeAdquirida, {nome: "BACKEND", uid:"adquirirAtividade"})
    log(`[handleGRBLCNC] Atividade adquirida no Firebase: ${atividade.id}`);

    await incluirAtividadeFila(filaGrbl, atividade, [entidade], ferramenta.indiceFerramenta, eventos)
}
export async function liberarAtividadeGrbl({atividade, dispositivo, erro}) {
    const timestamp = Date.now()
    let atividadeLiberada = {}
    if (erro) atividadeLiberada = falharAtividade({atividade, agente: dispositivo, erro, timestamp});
    else atividadeLiberada = concluirAtividade({atividade, agente: dispositivo, timestamp});    
    atividadesService.update(atividadesService.getRefById(atividade.id),atividadeLiberada, {nome: "BACKEND", uid:"liberarTarefa"})
    log(`[handleGRBLCNC] Atividade ${atividade.id} liberada no Firebase.`);
}