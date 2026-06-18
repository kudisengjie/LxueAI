export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: { id: string; email: string | null; display_name: string | null; role: string; created_at: string; updated_at: string };
        Insert: { id: string; email?: string | null; display_name?: string | null; role?: string; created_at?: string; updated_at?: string };
        Update: { email?: string | null; display_name?: string | null; role?: string; updated_at?: string };
        Relationships: [];
      };
      chat_sessions: {
        Row: { id: string; user_id: string; title: string; model: string; pinned: boolean; archived_at: string | null; created_at: string; updated_at: string };
        Insert: { id?: string; user_id: string; title?: string; model?: string; pinned?: boolean; archived_at?: string | null; created_at?: string; updated_at?: string };
        Update: { title?: string; model?: string; pinned?: boolean; archived_at?: string | null; updated_at?: string };
        Relationships: [];
      };
      chat_messages: {
        Row: { id: string; session_id: string; user_id: string; role: string; content: string; parts: Json | null; metadata: Json | null; created_at: string };
        Insert: { id?: string; session_id: string; user_id: string; role: string; content: string; parts?: Json | null; metadata?: Json | null; created_at?: string };
        Update: { content?: string; parts?: Json | null; metadata?: Json | null };
        Relationships: [];
      };
      knowledge_documents: {
        Row: { id: string; user_id: string; file_name: string; mime_type: string | null; byte_size: number; storage_path: string | null; text_preview: string | null; status: string; created_at: string; updated_at: string };
        Insert: { id?: string; user_id: string; file_name: string; mime_type?: string | null; byte_size: number; storage_path?: string | null; text_preview?: string | null; status?: string; created_at?: string; updated_at?: string };
        Update: { status?: string; text_preview?: string | null; updated_at?: string };
        Relationships: [];
      };
      knowledge_chunks: {
        Row: { id: string; document_id: string; user_id: string; chunk_index: number; content: string; token_estimate: number; embedding: string | null; metadata: Json | null; created_at: string };
        Insert: { id?: string; document_id: string; user_id: string; chunk_index: number; content: string; token_estimate?: number; embedding?: string | null; metadata?: Json | null; created_at?: string };
        Update: { content?: string; token_estimate?: number; embedding?: string | null; metadata?: Json | null };
        Relationships: [];
      };
      message_attachments: {
        Row: {
          id: string;
          user_id: string;
          session_id: string;
          message_id: string | null;
          kind: "image";
          mime_type: string;
          byte_size: number;
          storage_path: string;
          width: number | null;
          height: number | null;
          analysis: Json | null;
          status: "uploaded" | "analyzing" | "ready" | "failed";
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          session_id: string;
          message_id?: string | null;
          kind?: "image";
          mime_type: string;
          byte_size: number;
          storage_path: string;
          width?: number | null;
          height?: number | null;
          analysis?: Json | null;
          status?: "uploaded" | "analyzing" | "ready" | "failed";
          created_at?: string;
        };
        Update: {
          message_id?: string | null;
          width?: number | null;
          height?: number | null;
          analysis?: Json | null;
          status?: "uploaded" | "analyzing" | "ready" | "failed";
        };
        Relationships: [
          {
            foreignKeyName: "message_attachments_message_id_fkey";
            columns: ["message_id"];
            isOneToOne: false;
            referencedRelation: "chat_messages";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "message_attachments_session_id_fkey";
            columns: ["session_id"];
            isOneToOne: false;
            referencedRelation: "chat_sessions";
            referencedColumns: ["id"];
          },
        ];
      };
      tool_invocations: {
        Row: { id: string; session_id: string | null; user_id: string; tool_name: string; input: Json | null; output: Json | null; created_at: string };
        Insert: { id?: string; session_id?: string | null; user_id: string; tool_name: string; input?: Json | null; output?: Json | null; created_at?: string };
        Update: { output?: Json | null };
        Relationships: [];
      };
      usage_events: {
        Row: { id: string; user_id: string; event_type: string; quantity: number; metadata: Json | null; created_at: string };
        Insert: { id?: string; user_id: string; event_type: string; quantity?: number; metadata?: Json | null; created_at?: string };
        Update: never;
        Relationships: [];
      };
      web_search_events: {
        Row: {
          id: string;
          user_id: string;
          session_id: string | null;
          query: string;
          provider: string;
          results: Json;
          duration_ms: number;
          status: "success" | "failed";
          error_code: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          session_id?: string | null;
          query: string;
          provider: string;
          results?: Json;
          duration_ms?: number;
          status: "success" | "failed";
          error_code?: string | null;
          created_at?: string;
        };
        Update: never;
        Relationships: [
          {
            foreignKeyName: "web_search_events_session_id_fkey";
            columns: ["session_id"];
            isOneToOne: false;
            referencedRelation: "chat_sessions";
            referencedColumns: ["id"];
          },
        ];
      };
      user_quotas: {
        Row: { user_id: string; daily_messages: number; storage_bytes: number; max_file_bytes: number; created_at: string; updated_at: string };
        Insert: { user_id: string; daily_messages?: number; storage_bytes?: number; max_file_bytes?: number; created_at?: string; updated_at?: string };
        Update: { daily_messages?: number; storage_bytes?: number; max_file_bytes?: number; updated_at?: string };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      match_knowledge_chunks: {
        Args: { query_embedding: string; match_user_id: string; match_count?: number };
        Returns: Array<{ id: string; document_id: string; file_name: string; content: string; similarity: number; chunk_index: number }>;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
