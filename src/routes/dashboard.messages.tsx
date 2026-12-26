import { createFileRoute } from '@tanstack/react-router';
import { Messages } from '~/screens/Messages';

export const Route = createFileRoute('/dashboard/messages')({ component: Messages });
