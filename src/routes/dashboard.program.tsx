import { createFileRoute } from '@tanstack/react-router';
import { ProgramEditor } from '~/screens/Program';

export const Route = createFileRoute('/dashboard/program')({ component: ProgramEditor });
