'use client';

import {useRef,useState} from 'react';

export function PathwayForm({ current,busy,save }) {
  const [value,setValue] = useState(current?.pathway || 'pgr');
  return <details><summary>Registrar enquadramento</summary><form onSubmit={(e) => {
    e.preventDefault();save('/pathway',{pathway:value,grounds:new FormData(e.currentTarget).get('grounds'),revision:current?.revision || 0});
  }}>
    <label>Percurso documental<select value={value} onChange={(e) => setValue(e.target.value)}>
      <option value="pgr">Com PGR</option><option value="dispensa">Dispensa já registrada</option>
    </select></label>
    <label>Fundamento e referência<textarea name="grounds" required={value==='dispensa'} maxLength={2000} defaultValue={current?.grounds}/></label>
    <button disabled={busy}>Salvar enquadramento</button>
  </form></details>;
}

export function AEPForm({pathway,busy,save,report}){
  const uploadID=useRef(null);
  return <details><summary>Registrar original da AEP</summary><form onSubmit={async (e) => {
          e.preventDefault();const form=e.currentTarget;const fields=new FormData(form);const file=fields.get('file');
          if (!file?.size || file.size>4194304) {report('Anexe o original com até 4 MiB.');return;}
          try {
            const data=await new Promise((resolve,reject) => {const reader=new FileReader();reader.onload=() => resolve(reader.result.split(',')[1]);reader.onerror=reject;reader.readAsDataURL(file);});
            if (uploadID.current?.file!==file || uploadID.current?.title!==fields.get('title')) uploadID.current={file,title:fields.get('title'),id:crypto.randomUUID()};
            if (await save('/aep',{id:uploadID.current.id,pathwayRevision:pathway.revision,title:fields.get('title'),file:{name:file.name,data}})) {uploadID.current=null;form.reset();}
          } catch {report('Não foi possível ler o arquivo.');}
        }}><label>Título da avaliação<input name="title" required maxLength={200} defaultValue="Avaliação ergonômica preliminar"/></label>
          <label>Arquivo original da AEP<input type="file" name="file" required/></label>
          <button disabled={busy}>Guardar original da AEP</button></form></details>;
}
