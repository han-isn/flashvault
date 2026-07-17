import { Link, useParams } from "react-router-dom";
import { GameDetailPanel } from "@/components/game/game-detail-panel";
import { EmptyState } from "@/components/ui/empty-state";
import { Button } from "@/components/ui/button";
import { Gamepad2 } from "lucide-react";
import { useVaultStore } from "@/stores/vault-store";

export function GameDetailPage() {
  const { gameId } = useParams();
  const vaultGame = useVaultStore((state) => state.getGameById(gameId ?? ""));
  const catalogGame = useVaultStore((state) => state.getCatalogGameById(gameId ?? ""));
  const game = vaultGame ?? catalogGame;
  const catalogOnly = !vaultGame && Boolean(catalogGame);

  if (!game) {
    return (
      <EmptyState
        icon={Gamepad2}
        title="Game not found"
        description="This title may have been removed from the library."
        action={
          <Button size="sm" asChild>
            <Link to="/discover">Browse Discover</Link>
          </Button>
        }
      />
    );
  }

  return <GameDetailPanel game={game} catalogOnly={catalogOnly} />;
}
