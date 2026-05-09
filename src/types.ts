/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface UserProfile {
  uid: string;
  displayName: string | null;
  email: string | null;
  photoURL: string | null;
  createdAt: string;
}

export type EchoStatus = 'distilling' | 'ready';

export interface Echo {
  id: string;
  ownerId: string;
  name: string;
  relationship: string;
  distilledCore: string;
  status: EchoStatus;
  createdAt: string;
  updatedAt: string;
}

export type ShardType = 'chat_log' | 'memory_note' | 'vibe_description';

export interface Shard {
  id: string;
  echoId: string;
  content: string;
  type: ShardType;
  timestamp: string;
}

export interface Interaction {
  id: string;
  echoId: string;
  userId: string;
  message: string;
  role: 'user' | 'model';
  timestamp: string;
}

export interface Group {
  id: string;
  ownerId: string;
  name: string;
  participantEchoIds: string[];
  createdAt: string;
  updatedAt: string;
}

export interface GroupMessage {
  id: string;
  groupId: string;
  content: string;
  authorId: string;
  authorName: string;
  authorType: 'user' | 'echo';
  timestamp: string;
}
