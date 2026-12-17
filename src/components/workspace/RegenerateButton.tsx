'use client';

import { useState } from 'react';
import { Sparkles } from 'lucide-react';
import type { BuildStage } from '@/lib/types';
import { Button } from '@/components/ui/Button';
import { RegenerateDialog } from '@/components/ui/RegenerateDialog';
import { useBuild } from './BuildRunner';

export function RegenerateButton({
  stage,
  sectionLabel,
  size = 'md',
  disabled = false,
}: {
  stage: BuildStage;
  sectionLabel: string;
  size?: 'sm' | 'md';
  disabled?: boolean;
}) {
  const { regenerate, regenerating, regenError, clearRegenError, busy } = useBuild();
  const [open, setOpen] = useState(false);
  const loading = regenerating === stage;

  const handleOpen = () => {
    clearRegenError();
    setOpen(true);
  };

  return (
    <>
      <Button variant="secondary" size={size} onClick={handleOpen} disabled={disabled || busy} title={busy ? 'Espera a que termine la construcción' : undefined}>
        <Sparkles size={14} aria-hidden="true" />
        Regenerar con IA
      </Button>
      <RegenerateDialog
        open={open}
        sectionLabel={sectionLabel}
        loading={loading}
        error={regenError?.stage === stage ? regenError.message : null}
        onClose={() => {
          if (!loading) setOpen(false);
        }}
        onConfirm={async (instruction) => {
          const ok = await regenerate(stage, instruction);
          if (ok) setOpen(false);
        }}
      />
    </>
  );
}
