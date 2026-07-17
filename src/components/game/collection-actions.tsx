import { FolderPlus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { useVaultStore } from "@/stores/vault-store";

type GameCardCollectionMenuProps = {
  gameId: string;
  className?: string;
  variant?: "card" | "detail";
};

export function GameCardCollectionMenu({
  gameId,
  className,
  variant = "card",
}: GameCardCollectionMenuProps) {
  const collections = useVaultStore((state) => state.collections);
  const addGameToCollection = useVaultStore((state) => state.addGameToCollection);
  const setCreateCollectionDialogOpen = useVaultStore(
    (state) => state.setCreateCollectionDialogOpen,
  );

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label="Add to collection"
          onClick={(event) => event.stopPropagation()}
          onMouseDown={(event) => event.stopPropagation()}
          className={cn(
            variant === "card"
              ? "flashvault-overlay-btn h-7 w-7"
              : "inline-flex h-9 items-center gap-2 rounded-lg border border-border-strong px-3 text-sm text-muted-foreground transition-colors hover:bg-white/[0.04] hover:text-foreground",
            className,
          )}
        >
          <FolderPlus className="h-3.5 w-3.5" />
          {variant === "detail" ? "Collection" : null}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" onClick={(event) => event.stopPropagation()}>
        <DropdownMenuLabel>Collections</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {collections.length === 0 ? (
          <DropdownMenuItem
            onSelect={() => setCreateCollectionDialogOpen(true)}
          >
            New collection…
          </DropdownMenuItem>
        ) : (
          collections.map((collection) => (
            <DropdownMenuItem
              key={collection.id}
              onSelect={() => {
                void addGameToCollection(collection.id, gameId).then(() => {
                  toast.success("Added", { description: collection.name });
                });
              }}
            >
              {collection.name}
            </DropdownMenuItem>
          ))
        )}
        {collections.length > 0 ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onSelect={() => setCreateCollectionDialogOpen(true)}
            >
              New collection…
            </DropdownMenuItem>
          </>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function AddToCollectionMenu({ gameId }: { gameId: string }) {
  return <GameCardCollectionMenu gameId={gameId} variant="detail" />;
}

export function DeleteGameButton({ gameId, title }: { gameId: string; title: string }) {
  const deleteGame = useVaultStore((state) => state.deleteGame);

  return (
    <Button
      variant="destructive"
      size="sm"
      onClick={() => {
        if (!window.confirm(`Remove "${title}" from your library?`)) return;
        void deleteGame(gameId).then(() => {
          toast.success("Removed from library");
        });
      }}
    >
      Remove
    </Button>
  );
}
