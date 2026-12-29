export function questionLines(value) {
  return value.split('\n').map((q) => q.trim()).filter(Boolean);
}

export function cycleFields(form,sectors){
    const fields = Object.fromEntries(new FormData(form));
    fields.deadline = new Date(fields.deadline).toISOString();
    fields.eligible = Number(fields.eligible);
    fields.matrixSize = Number(fields.matrixSize);
    fields.additionalQuestions = questionLines(fields.additionalQuestions);
    fields.sectors = [];
    for (const sector of sectors) {
      const count = Number(fields[sector.id]);
      if (count > 0) fields.sectors.push({ id: sector.id, eligible: count });
      delete fields[sector.id];
    }
    if (fields.sectors.length && fields.eligible !== fields.sectors.reduce((n, s) => n + s.eligible, 0)) {
      throw new Error('A soma dos elegíveis por setor deve coincidir com o total do ciclo.');
    }
    return fields;
}

export default function PreparationFields({sectors,defaults}){
  return <>
          <label>Nome do ciclo<input name="name" required maxLength={150} /></label>
          <label>Finalidade<input name="purpose" required maxLength={500} /></label>
          {defaults && <p>Confira a população elegível e a matriz deste ciclo. Os valores iniciais usam o cadastro da empresa.</p>}
          <label>Pessoas elegíveis na empresa<input type="number" name="eligible" defaultValue={defaults?.workers || ''} required min="1" max="2147483647" /></label>
          {sectors.length > 0 && <fieldset><legend>Distribuição por setor (opcional)</legend>
            <p>Para coleta por setor, distribua o total de elegíveis entre os setores participantes.</p>
            {sectors.map((s) => <label key={s.id}>{s.name}<input type="number" name={s.id} min="0" max="2147483647" /></label>)}
          </fieldset>}
          <label>Prazo da coleta<input type="datetime-local" name="deadline" required /></label>
          <label>Matriz de risco<select name="matrixSize" key={defaults?.matrix || 4} defaultValue={defaults?.matrix || 4}><option value="4">4 × 4</option><option value="5">5 × 5</option></select></label>
          <label>Perguntas complementares (opcionais, uma por linha)<textarea name="additionalQuestions" rows="3" /></label>
          <label>Mensagem final personalizada (opcional)<textarea name="closingMessage" maxLength={1000} /></label>
  </>;
}
