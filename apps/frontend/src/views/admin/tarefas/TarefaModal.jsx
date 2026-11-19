import { useState, useEffect } from "react";
import { Modal, Form, Button, Tabs, Tab } from "react-bootstrap";
import { getAtividadeKey, validarTarefa, } from "micro-agricultor";

import { handleSaveForm } from "../../../utils/formUtils";

import TarefaDadosTab from "./TarefaDadosTab";
import TarefaContextoTab from "./TarefaContextoTab";
import TarefaPlanejamentoTab from "./TarefaPlanejamentoTab";
import TarefaAtividadesTab from "./TarefaAtividadesTab";
import TarefaResolucaoTab from "./TarefaResolucao";
import AparenciaTab from "../../../components/common/AparenciaTab";
import { atividadesService } from "../../../services/crudService";

export default function TarefaModal({ show, onSave, onClose, data, atividades, user }) {

  // Controle de tab
  const [tab, setTab] = useState("dados");
  
  // Formulário
  const [form, setForm] = useState(validarTarefa(data));

  // Atividades
  const salvarAtividades = (ats) => {
    ats.forEach(data => {
      const atKey = getAtividadeKey(data)
      const existe = atividades.some(atividade => atividade.id === atKey);
      const ref = atividadesService.getRefById(atKey);
      if (existe) atividadesService.update(ref, data, user);
      else        atividadesService.upsert(ref, data, user);
    });
  }
  // ========== CARREGAR DADOS ==========
  // Sanitiza data
  useEffect(() => { setForm(validarTarefa(data ?? {})); }, [data]);

  if (!show) return null;
  return (
    <Modal show onHide={onClose} size="lg">
      <Form onSubmit={(evt)=>handleSaveForm({
          evt,
          onSave,
          form,
          setForm,
          clearCache:"tarefas"
        })}
      >
        <Modal.Header closeButton>
          <Modal.Title>{data ? "Editar Tarefa" : "Nova Tarefa"}</Modal.Title>
        </Modal.Header>

        <Modal.Body>
          <Tabs
            activeKey={tab}
            onSelect={(k) => k && setTab(k)}
            className="mb-3"
          >
            <Tab eventKey="dados" title="Tarefa">
              <TarefaDadosTab
                form={form}
                setForm={setForm}
              />
            </Tab>
            <Tab eventKey="contexto" title="Contexto">
              <TarefaContextoTab
                formContexto={form.contexto}
                setFormContexto={(contexto)=>setForm({...form, contexto})}
              />
            </Tab>
            <Tab eventKey="planejamento" title="Planejamento">
              <TarefaPlanejamentoTab
                formPlanejamento={form.planejamento}
                setFormPlanejamento={(planejamento)=>setForm({...form, planejamento})}
              />
            </Tab>
            <Tab eventKey="atividades" title="Atividades">
              <TarefaAtividadesTab
                formAtividades={atividades.filter((at)=>at.vinculo?.id === data.id)}
                setFormAtividades={salvarAtividades}
                tarefa={data}
              />
            </Tab>
            <Tab eventKey="resolucao" title="Resolução">
              <TarefaResolucaoTab
                formResolucao={form.resolucao}
                setFormResolucao={(resolucao)=>setForm({...form, resolucao})}
              />
            </Tab>
            <Tab eventKey="aparencia" title="Aparência Padrão">
              <AparenciaTab
                formAparencia={form.aparencia}
                setFormAparencia={(aparencia) => setForm({ ...form, aparencia })} />
            </Tab>
          </Tabs>
        </Modal.Body>
        
        <Modal.Footer>
          <Button variant="secondary" onClick={onClose}>Cancelar</Button>
          <Button variant="success" type="submit">Salvar</Button>
        </Modal.Footer>
      </Form>
    </Modal>
  )
}