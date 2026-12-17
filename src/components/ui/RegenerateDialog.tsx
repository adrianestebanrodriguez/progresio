'use client';

import { useEffect, useState } from 'react';
import { Button } from './Button';
import { Field } from './Field';
import { Modal } from './Modal';

export function RegenerateDialog({
  open,
  sectionLabel,
  loading = false,
  error = null,
  onClose,
  onConfirm,
}: {
  open: boolean;
  sectionLabel: string;
  loading?: boolean;
  error?: string | null;
  onClose: () => void;
  onConfirm: (instruction: string) => void;
}) {
  const [instruction, setInstruction] = useState('');

  useEffect(() => {
    if (open) setInstruction('');
  }, [open]);

  return (
    <Modal
      open={open}
      onClose={() => {
        if (!loading) onClose();
      }}
      title={`Regenerar ${sectionLabel} con IA`}
      description="La IA reemplazará el contenido actual de esta sección. Podrás editarlo después."
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={loading}>
            Cancelar
          </Button>
          <Button variant="primary" loading={loading} onClick={() => onConfirm(instruction.trim())}>
            Regenerar sección
          </Button>
        </>
      }
    >
      {error ? (
        <div className="alert alert-error mb-3" role="alert">
          {error}
        </div>
      ) : null}
      <Field
        label="Indicación para la IA"
        htmlFor="regen-instruction"
        optional
        hint="Si la dejas vacía, se regenera con el mismo contexto. Si escribes una indicación, se aplicará con prioridad."
      >
        <textarea
          id="regen-instruction"
          data-autofocus
          className="textarea"
          rows={3}
          value={instruction}
          maxLength={600}
          disabled={loading}
          placeholder="Ej.: enfócate en la población rural dispersa, usa tono técnico y mantén los mismos componentes."
          onChange={(e) => setInstruction(e.target.value)}
        />
      </Field>
    </Modal>
  );
}
