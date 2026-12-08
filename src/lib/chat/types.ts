export type ChatMessage = {
  id: string;
  senderId: string;
  content: string;
  createdAt: string;
  replyTo: string | null;
  imagePath: string | null;
  editedAt: string | null;
  deletedAt: string | null;
  readAt?: string | null;
  localPreview?: string | null;
  pending?: boolean;
  failed?: boolean;
};

export type Reaction = { messageId: string; userId: string; emoji: string };

export const QUICK_EMOJIS = ["👍", "❤️", "😂", "😮", "🙏", "🔥"] as const;
export const MAX_MESSAGE_LENGTH = 4000;
export const EDIT_WINDOW_MS = 30 * 60 * 1000;
