// ATIVIDADE é aquilo que precisa ser feito em algum momento e está vinculado a
// alguma coisa (evento, tarefa...). Ela tem uma chave natural, fica indexado em
// /atividade/[entidadeId]/[caracteristicaId]/[eventoTipoId]. Ela é a fonte de
// verdade relacionado com a necessidade de se fazer ou não alguma coisa e todas
// as ações que são tomadas estão registradas na chave correspondente.

import { EVENTO } from "../types/EVENTO.js";
import { MOTIVO } from "../types/MOTIVO.js";
import { mergeComValidacao } from "./rulesUtils.js";

export const ESTADO_ATIVIDADE = {
  PENDENTE:   { id: "PENDENTE",   nome: "Pendente" },
  ATRIBUIDA:  { id: "ATRIBUIDA",  nome: "Atribuída" },
  ADQUIRIDA:  { id: "ADQUIRIDA",  nome: "Adquirida" },
  EXECUTANDO: { id: "EXECUTANDO", nome: "Executando" },
  CONCLUIDA:  { id: "CONCLUIDA",  nome: "Concluída" },
  ERRO:       { id: "ERRO",       nome: "Erro" },
};

const atividadePadrao = {
  entidadeId: "",
  tipoEntidadeId: "",
  caracteristicaId: "",
  estado: ESTADO_ATIVIDADE.PENDENTE.id,
  tipoEventoId: EVENTO.COMANDO_DIRETO.id,
  motivoId: MOTIVO.MANUAL.id,
  estadoAtual: {
    valor: null,
    confianca: null,
  },
  execucao: {
    adquiridaEm: 0,
    adquiridaAte: 0,
    iniciadaEm: 0,
    finalizadaEm: 0,
    tentativas: 0,
    ultimoErro: null,
    maxTentativas: 3,
    // macroId: ""           // Usado na automação
    // comando: ""           // Usado na automação
    agente: {
      tipo: null,
      id: null,
    },
  },
  vinculo: {
    tipo: null,
    id: null,
  },
}

export const validarAtividade = (dataObj = {}) => {
    const valid = mergeComValidacao(atividadePadrao, dataObj);
    return valid;
}

export function criarAtividade (dataObj = {}) {
  const valid = validarAtividade(dataObj);
  // Outras regras de atividade
  return valid
}
export const vincularAtividade = ({atividade, vinculo}) => {
  return {
    ...atividade,
    estado: ESTADO_ATIVIDADE.ATRIBUIDA.id,
    vinculo: {
      tipo: vinculo.tipo || null,
      id: vinculo.id || null,
    }
  }
}

export const getAtividadeKey = ({ entidadeId, caracteristicaId, tipoEventoId }) => {
  if (!entidadeId) {console.error ("getAtividadeKey: entidadeId obrigatório para gerar chave de necessidade"); return false}
  if (!caracteristicaId) {console.error ("getAtividadeKey: caracteristicaId obrigatório para gerar chave de necessidade"); return false}
  if (!tipoEventoId) {console.error ("getAtividadeKey: tipoEventoId obrigatório para gerar chave de necessidade"); return false}
  return `${entidadeId}_${tipoEventoId}_${caracteristicaId}`;
}

// ======
// CICLO DE VIDA DA ATIVIDADE
// TODO: usar regras de estado
// ======
export function atribuirAtividade({atividade, agente}) {
  if (!agente)   { console.error ("adquirirAtividade: agente obrigatório para adquirir atividade"); return false}
  
  if (atividade.estado === ESTADO_ATIVIDADE.ADQUIRIDA.id 
   || atividade.estado === ESTADO_ATIVIDADE.EXECUTANDO.id
   || atividade.estado === ESTADO_ATIVIDADE.CONCLUIDA.id) return false;

  return {
    ...atividade,
    estado: ESTADO_ATIVIDADE.ATRIBUIDA.id,
    execucao: {
      ...atividade.execucao,
      agente
    }
  };
}
export function adquirirAtividade({atividade, agente, timestamp, prazo = 600000}) {
  if (!agente)   { console.error ("adquirirAtividade: agente obrigatório para adquirir atividade"); return false}
  if (!timestamp){ console.error ("adquirirAtividade: timestamp obrigatório para adquirir atividade"); return false}
  
  if (!atividade.estado === ESTADO_ATIVIDADE.ATRIBUIDA.id) return false;
  
  return {
    ...atividade,
    estado: ESTADO_ATIVIDADE.ADQUIRIDA.id,
    execucao: {
      ...atividade.execucao,
      adquiridaEm: timestamp,
      adquiridaAte: timestamp + prazo,
      agente
    }
  };
}
export function iniciarAtividade({atividade, agente, timestamp}) {
  if (!agente)   { console.error ("iniciarAtividade: agente obrigatório para iniciar atividade"); return false}
  if (!timestamp){ console.error ("iniciarAtividade: timestamp obrigatório para iniciar atividade"); return false}

  if (!atividade.estado === ESTADO_ATIVIDADE.ADQUIRIDA.id) { console.error ("iniciarAtividade: atividade não adquirida"); return false}
  if (agente.id !== atividade.execucao?.agente?.id) { console.error ("iniciarAtividade: atividade adquirida por outro agente"); return false}
  
  return {
    ...atividade,
    execucao: {
      ...atividade.execucao,
      iniciadaEm: timestamp,
      tentativas: atividade.execucao.tentativas + 1,
    }
  };
}
export function falharAtividade({atividade, agente, timestamp, erro}) {
  if (!agente)   { console.error ("falharAtividade: agente obrigatório para falhar atividade"); return false}
  if (!timestamp){ console.error ("falharAtividade: timestamp obrigatório para falhar atividade"); return false}
  if (!erro)     { console.error ("falharAtividade: erro obrigatório para falhar atividade"); return false}

  if (!atividade.estado === ESTADO_ATIVIDADE.ADQUIRIDA.id) { console.error ("iniciarAtividade: atividade não adquirida"); return false}
  if (agente.id !== atividade.execucao?.agente?.id) { console.error ("falharAtividade: atividade adquirida por outro agente"); return false}
  
  // Se atingir o máximo de tentativas, a atividade deixa de estar pendente e
  // vira falha
  const pendente = atividade.execucao.maxTentativas > atividade.execucao.tentativas;
  const adquiridaAte = pendente ? atividade.execucao.adquiridaAte : timestamp;
  const estado = pendente ? atividade.estado : ESTADO_ATIVIDADE.ERRO.id;
 
  return {
    ...atividade,
    estado,
    execucao: {
      ...atividade.execucao,
      ultimoErro: erro,
      finalizadaEm: timestamp,
      adquiridaAte,
    }
  };
}
export function expirarAtividade({atividade, timestamp}) {
  if (!agente)   { console.error ("expirarAtividade: agente obrigatório para adquirir atividade"); return false}
  if (!timestamp){ console.error ("expirarAtividade: timestamp obrigatório para adquirir atividade"); return false}
  
  if (!atividade.estado === ESTADO_ATIVIDADE.ADQUIRIDA.id) { console.error ("expirarAtividade: atividade não adquirida"); return false}
  if (atividade.execucao.adquiridaAte <= timestamp) { console.error ("expirarAtividade: atividade com aquisição válida"); return false}
  
  return {
    ...atividade,
    estado: ESTADO_ATIVIDADE.PENDENTE.id,
    execucao: {
      ...atividade.execucao,
      adquiridaEm: timestamp,
      agente
    }
  };
}
export function concluirAtividade({atividade, agente, timestamp}) {
  if (!agente)   { console.error ("concluirAtividade: agente obrigatório para falhar atividade"); return false}
  if (!timestamp){ console.error ("concluirAtividade: timestamp obrigatório para falhar atividade"); return false}

  if (agente.id !== atividade.execucao?.agente?.id) { console.error ("concluirAtividade: atividade adquirida por outro agente"); return false}
  if (!atividade.execucao?.adquiridaEm) { console.error ("concluirAtividade: atividade não adquirida"); return false}
  if (!atividade.pendente) return false;
  
  return {
    ...atividade,
    estado: ESTADO_ATIVIDADE.CONCLUIDA.id,
    execucao: {
      ...atividade.execucao,
      adquiridaAte: timestamp,
      finalizadaEm: timestamp,
      agente
    }
  };
}

export function atividadeEstaVinculada({atividade}) {
  return atividade.vinculo?.tipo && atividade.vinculo.id
}

export function podeAdquirirAtividade({atividade, timestamp}) {
  if (!atividade) {console.error("Nenhuma atividade!"); return false;}
  if (atividade.estado === ESTADO_ATIVIDADE.ERRO.id &&
      atividade.execucao.tentativas < atividade.execucao.maxTentativas) return true;
  else if (atividade.estado === ESTADO_ATIVIDADE.PENDENTE.id) return true;
  else if (atividade.estado === ESTADO_ATIVIDADE.ADQUIRIDA.id &&
           atividade.execucao.adquiridaAte < timestamp) return true;

  return false
}