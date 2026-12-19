'use client';

import type { ReactNode } from 'react';
import { useParams } from 'next/navigation';
import { ProjectProvider } from '@/components/workspace/ProjectProvider';
import { BuildRunner } from '@/components/workspace/BuildRunner';
import { FundingRunner } from '@/components/workspace/FundingRunner';
import { WorkspaceShell } from '@/components/workspace/WorkspaceShell';

export default function TallerLayout({ children }: { children: ReactNode }) {
  const params = useParams<{ id: string }>();
  const id = typeof params.id === 'string' ? params.id : '';
  return (
    <ProjectProvider id={id}>
      <BuildRunner>
        <FundingRunner>
          <WorkspaceShell>{children}</WorkspaceShell>
        </FundingRunner>
      </BuildRunner>
    </ProjectProvider>
  );
}
