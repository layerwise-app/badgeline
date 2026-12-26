import { createFileRoute } from '@tanstack/react-router';
import { ProgramEditor } from '~/screens/Program';

export const Route = createFileRoute('/demo/program')({ component: ProgramEditor });
