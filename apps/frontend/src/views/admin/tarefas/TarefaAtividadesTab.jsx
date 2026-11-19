import { Form, } from "react-bootstrap";

import { renderOptions, StandardArrayInput, StandardInput } from "../../../utils/formUtils";
import { toDateTimeLocal } from "../../../utils/dateUtils";
import { ENTIDADE, ESTADO_ATIVIDADE, MOTIVO } from "micro-agricultor";
import { useCache } from "../../../hooks/useCache";
import { useState } from "react";

export default function TarefaAtividadesTab({ formAtividades, setFormAtividades, tarefa }) {
  const { cachePlantas, cacheCanteiros, reading } = useCache([
    "plantas",
    "canteiros"
  ]);
  
  const [form, setForm] = useState({
    estado: ESTADO_ATIVIDADE.PENDENTE.id,
    entidadeId: "",
    tipoEventoId: tarefa.contexto.tipoEventoId,
    tipoEntidadeId: tarefa.contexto.tipoEntidadeId,
    caracteristicaId: tarefa.contexto.caracteristicaId,
    motivoId: "",
    execucao: {
      adquiridaEm: null,
      adquiridaAte: null,
      iniciadaEm: null,
      finalizadaEm: null,
      tentativas: 0,
      ultimoErro: "",
      maxTentativas: 3,
      agente: {
        tipo: "",
        id: "",
      },
    },
    vinculo: {
      tipo: ENTIDADE.tarefa.id,
      id: tarefa.id,
    }
  })

  const mapaEntidades = {
    [ENTIDADE.planta.id]: cachePlantas,
    [ENTIDADE.canteiro.id]: cacheCanteiros,
  }
  
  if (reading) return <></>
  const mapa = mapaEntidades[tarefa.contexto.tipoEntidadeId]?.map
  return (
    <StandardArrayInput
      form={formAtividades}
      setForm={setFormAtividades}
      inputLabel="Incluir atividade"
      inputData={form}
      colunas={[
        {rotulo: "Entidade", dataKey: "entidadeId", render: (a)=>mapa?.get(a.entidadeId)?.nome ?? a.entidadeId},
        {rotulo: "Motivo", dataKey: "motivoId", render: (a)=>MOTIVO[a.motivoId]?.nome ?? `id: ${a.motivoId}`},
        {rotulo: "Estado", dataKey: "estado", render: (a)=> ESTADO_ATIVIDADE[a.estado].nome},
      ]}
    >
      <StandardInput label="Entidade">
        <Form.Select
          value={form.entidadeId ?? ""}
          onChange={e => {
            setForm({...form, entidadeId: e.target.value});
          }}
        >
          {tarefa.contexto.entidadesId.map((e,idx)=>
            <option
              key={e ?? idx}
              value={e}
            >
              {mapa?.get(e).nome ?? e}
            </option>
          )}
        </Form.Select>
      </StandardInput>
      <StandardInput label="Motivo">
        <Form.Select
          value={form.motivoId ?? ""}
          onChange={e => setForm({...form, motivoId: e.target.value})}
        >
          {renderOptions({
            list: Object.values(MOTIVO ?? []),
            placeholder: "Selecione o motivo da atividade",
            loading: reading,
            nullOption: false,
          })}
        </Form.Select>
      </StandardInput>
      <StandardInput label="Estado">
        <Form.Select
          value={form.estado ?? ""}
          onChange={e => setForm({...form, estado: e.target.value})}
        >
          {renderOptions({
            list: Object.values(ESTADO_ATIVIDADE ?? []),
            placeholder: "Selecione o estado da atividade",
            loading: reading,
            nullOption: false,
          })}
        </Form.Select>
      </StandardInput>
      <StandardInput label="Adquirida em">
        <Form.Control
          type="datetime-local"
          value={toDateTimeLocal(form.execucao.adquiridaEm)}
          onChange={e => setForm({...form, execucao: {...form.execucao, adquiridaEm: new Date(e.target.value).getTime()}})}
        />
      </StandardInput>
      <StandardInput label="Adquirida até">
        <Form.Control
          type="datetime-local"
          value={toDateTimeLocal(form.execucao.adquiridaAte)}
          onChange={e => setForm({...form, execucao: {...form.execucao, adquiridaAte: new Date(e.target.value).getTime()}})}
        />
      </StandardInput>
      <StandardInput label="Inicado em">
        <Form.Control
          type="datetime-local"
          value={toDateTimeLocal(form.execucao.iniciadaEm)}
          onChange={e => setForm({...form, execucao: {...form.execucao, iniciadaEm: new Date(e.target.value).getTime()}})}
        />
      </StandardInput>
      <StandardInput label="Finalizado em">
        <Form.Control
          type="datetime-local"
          value={toDateTimeLocal(form.execucao.finalizadaEm)}
          onChange={e => setForm({...form, execucao: {...form.execucao, finelizadaEm: new Date(e.target.value).getTime()}})}
        />
      </StandardInput>
      <StandardInput label="Tentativas" unidade="execuções">
        <Form.Control
          type="number"
          value={form.execucao.tentativas}
          onChange={e => setForm({...form, execucao: {...form.execucao, tentativas: Number(e.target.value)}})}
        />
      </StandardInput>
      <StandardInput label="Máximo de tentativas" unidade="execuções">
        <Form.Control
          type="number"
          value={form.execucao.maxTentativas}
          onChange={e => setForm({...form, execucao: {...form.execucao, maxTentativas: Number(e.target.value)}})}
        />
      </StandardInput>
      <StandardInput label="Último Erro">
        <Form.Control
          value={form.execucao.ultimoErro}
          onChange={e => setForm({...form, execucao: {...form.execucao, ultimoErro: e.target.value}})}
        />
      </StandardInput>
    </StandardArrayInput>
  );
}
