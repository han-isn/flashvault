export type GameSourceType =
  | "provider"
  | "downloaded"
  | "imported"
  | "creator-submitted"
  | "archive";

export type GameStatus =
  | "playable-online"
  | "downloadable"
  | "downloaded"
  | "imported"
  | "unavailable"
  | "broken";

export type DownloadStatus =
  | "queued"
  | "downloading"
  | "paused"
  | "failed"
  | "completed";

export type Game = {
  id: string;
  title: string;
  description?: string;
  providerId?: string;
  providerGameId?: string;
  sourceType: GameSourceType;
  sourceUrl?: string;
  playableUrl?: string;
  downloadUrl?: string;
  localFilePath?: string;
  coverUrl?: string;
  localCoverPath?: string;
  tags: string[];
  categories: string[];
  status: GameStatus;
  isFavorite: boolean;
  isDownloaded: boolean;
  isImported: boolean;
  lastPlayedAt?: string;
  playCount: number;
  createdAt: string;
  updatedAt: string;
};

export type Provider = {
  id: string;
  name: string;
  description: string;
  accent: string;
};

export type Collection = {
  id: string;
  name: string;
  description?: string;
  coverPath?: string;
  gameIds: string[];
  createdAt: string;
  updatedAt: string;
};

export type Download = {
  id: string;
  gameId: string;
  title: string;
  url: string;
  status: DownloadStatus;
  progress: number;
  totalBytes?: number;
  downloadedBytes?: number;
  error?: string;
  createdAt: string;
  updatedAt: string;
};
