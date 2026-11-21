import { createFileRoute } from '@tanstack/react-router';
import { MatchPage } from '@/features/match';

export const Route = createFileRoute('/match/$id')({ component: () => <MatchPage id={Route.useParams().id} /> });
