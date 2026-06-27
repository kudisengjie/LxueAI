export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

type ProviderKind = "llm" | "search" | "custom";
type ProviderCapability = "chat" | "reasoning" | "vision" | "tools" | "embedding" | "web_search";
type ProviderModelSource = "provider_api" | "official_catalog";
type ProviderAvailability = "available" | "unverified" | "unavailable";
type CredentialValidationStatus = "unverified" | "valid" | "invalid" | "unavailable";
type ModelPreferenceScope = "user" | "platform";
type CredentialScope = "user_first" | "platform";
type CredentialSource = "user" | "platform";
type ProviderUsageStatus = "success" | "failed" | "aborted";

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: { id: string; email: string | null; phone: string | null; display_name: string | null; role: string; created_at: string; updated_at: string };
        Insert: { id: string; email?: string | null; phone?: string | null; display_name?: string | null; role?: string; created_at?: string; updated_at?: string };
        Update: { email?: string | null; phone?: string | null; display_name?: string | null; role?: string; updated_at?: string };
        Relationships: [];
      };
      ai_providers: {
        Row: {
          id: string;
          slug: string;
          display_name: string;
          kind: ProviderKind;
          official_url: string;
          api_key_url: string;
          default_base_url: string | null;
          enabled: boolean;
          user_configurable: boolean;
          supports_dynamic_discovery: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          slug: string;
          display_name: string;
          kind: ProviderKind;
          official_url: string;
          api_key_url: string;
          default_base_url?: string | null;
          enabled?: boolean;
          user_configurable?: boolean;
          supports_dynamic_discovery?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          slug?: string;
          display_name?: string;
          kind?: ProviderKind;
          official_url?: string;
          api_key_url?: string;
          default_base_url?: string | null;
          enabled?: boolean;
          user_configurable?: boolean;
          supports_dynamic_discovery?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      ai_provider_models: {
        Row: {
          id: string;
          provider_id: string;
          model_id: string;
          display_name: string;
          capabilities: ProviderCapability[];
          context_window: number | null;
          source: ProviderModelSource;
          availability: ProviderAvailability;
          admin_enabled: boolean;
          catalog_version: string;
          last_discovered_at: string | null;
          metadata: Json;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          provider_id: string;
          model_id: string;
          display_name: string;
          capabilities?: ProviderCapability[];
          context_window?: number | null;
          source: ProviderModelSource;
          availability?: ProviderAvailability;
          admin_enabled?: boolean;
          catalog_version: string;
          last_discovered_at?: string | null;
          metadata?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          provider_id?: string;
          model_id?: string;
          display_name?: string;
          capabilities?: ProviderCapability[];
          context_window?: number | null;
          source?: ProviderModelSource;
          availability?: ProviderAvailability;
          admin_enabled?: boolean;
          catalog_version?: string;
          last_discovered_at?: string | null;
          metadata?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "ai_provider_models_provider_id_fkey";
            columns: ["provider_id"];
            isOneToOne: false;
            referencedRelation: "ai_providers";
            referencedColumns: ["id"];
          },
        ];
      };
      platform_provider_credentials: {
        Row: {
          id: string;
          provider_id: string;
          encrypted_secret: string;
          encryption_nonce: string;
          encryption_tag: string;
          encryption_version: number;
          secret_fingerprint: string;
          secret_last4: string;
          base_url: string | null;
          enabled: boolean;
          allow_fallback: boolean;
          last_validation_status: CredentialValidationStatus;
          last_validated_at: string | null;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          provider_id: string;
          encrypted_secret: string;
          encryption_nonce: string;
          encryption_tag: string;
          encryption_version?: number;
          secret_fingerprint: string;
          secret_last4: string;
          base_url?: string | null;
          enabled?: boolean;
          allow_fallback?: boolean;
          last_validation_status?: CredentialValidationStatus;
          last_validated_at?: string | null;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          provider_id?: string;
          encrypted_secret?: string;
          encryption_nonce?: string;
          encryption_tag?: string;
          encryption_version?: number;
          secret_fingerprint?: string;
          secret_last4?: string;
          base_url?: string | null;
          enabled?: boolean;
          allow_fallback?: boolean;
          last_validation_status?: CredentialValidationStatus;
          last_validated_at?: string | null;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "platform_provider_credentials_provider_id_fkey";
            columns: ["provider_id"];
            isOneToOne: true;
            referencedRelation: "ai_providers";
            referencedColumns: ["id"];
          },
        ];
      };
      user_provider_credentials: {
        Row: {
          id: string;
          user_id: string;
          provider_id: string;
          encrypted_secret: string;
          encryption_nonce: string;
          encryption_tag: string;
          encryption_version: number;
          secret_fingerprint: string;
          secret_last4: string;
          base_url: string | null;
          enabled: boolean;
          allow_platform_fallback: boolean;
          last_validation_status: CredentialValidationStatus;
          last_validated_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          provider_id: string;
          encrypted_secret: string;
          encryption_nonce: string;
          encryption_tag: string;
          encryption_version?: number;
          secret_fingerprint: string;
          secret_last4: string;
          base_url?: string | null;
          enabled?: boolean;
          allow_platform_fallback?: boolean;
          last_validation_status?: CredentialValidationStatus;
          last_validated_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          provider_id?: string;
          encrypted_secret?: string;
          encryption_nonce?: string;
          encryption_tag?: string;
          encryption_version?: number;
          secret_fingerprint?: string;
          secret_last4?: string;
          base_url?: string | null;
          enabled?: boolean;
          allow_platform_fallback?: boolean;
          last_validation_status?: CredentialValidationStatus;
          last_validated_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "user_provider_credentials_provider_id_fkey";
            columns: ["provider_id"];
            isOneToOne: false;
            referencedRelation: "ai_providers";
            referencedColumns: ["id"];
          },
        ];
      };
      credential_models: {
        Row: {
          id: string;
          user_credential_id: string | null;
          platform_credential_id: string | null;
          provider_id: string;
          provider_model_id: string;
          model_id: string;
          display_name: string;
          capabilities: ProviderCapability[];
          context_window: number | null;
          source: ProviderModelSource;
          metadata: Json;
          enabled: boolean;
          discovery_status: ProviderAvailability;
          last_checked_at: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_credential_id?: string | null;
          platform_credential_id?: string | null;
          provider_id: string;
          provider_model_id: string;
          model_id: string;
          display_name: string;
          capabilities?: ProviderCapability[];
          context_window?: number | null;
          source: ProviderModelSource;
          metadata?: Json;
          enabled?: boolean;
          discovery_status?: ProviderAvailability;
          last_checked_at?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_credential_id?: string | null;
          platform_credential_id?: string | null;
          provider_id?: string;
          provider_model_id?: string;
          model_id?: string;
          display_name?: string;
          capabilities?: ProviderCapability[];
          context_window?: number | null;
          source?: ProviderModelSource;
          metadata?: Json;
          enabled?: boolean;
          discovery_status?: ProviderAvailability;
          last_checked_at?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "credential_models_platform_credential_provider_fkey";
            columns: ["platform_credential_id", "provider_id"];
            isOneToOne: false;
            referencedRelation: "platform_provider_credentials";
            referencedColumns: ["id", "provider_id"];
          },
          {
            foreignKeyName: "credential_models_provider_id_fkey";
            columns: ["provider_id"];
            isOneToOne: false;
            referencedRelation: "ai_providers";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "credential_models_provider_model_provider_fkey";
            columns: ["provider_model_id", "provider_id"];
            isOneToOne: false;
            referencedRelation: "ai_provider_models";
            referencedColumns: ["id", "provider_id"];
          },
          {
            foreignKeyName: "credential_models_user_credential_provider_fkey";
            columns: ["user_credential_id", "provider_id"];
            isOneToOne: false;
            referencedRelation: "user_provider_credentials";
            referencedColumns: ["id", "provider_id"];
          },
        ];
      };
      model_preferences: {
        Row: {
          id: string;
          scope: ModelPreferenceScope;
          user_id: string | null;
          capability: ProviderCapability;
          provider_model_id: string;
          credential_scope: CredentialScope;
          fallback_order: number;
          enabled: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          scope: ModelPreferenceScope;
          user_id?: string | null;
          capability: ProviderCapability;
          provider_model_id: string;
          credential_scope: CredentialScope;
          fallback_order?: number;
          enabled?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          scope?: ModelPreferenceScope;
          user_id?: string | null;
          capability?: ProviderCapability;
          provider_model_id?: string;
          credential_scope?: CredentialScope;
          fallback_order?: number;
          enabled?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "model_preferences_provider_model_id_fkey";
            columns: ["provider_model_id"];
            isOneToOne: false;
            referencedRelation: "ai_provider_models";
            referencedColumns: ["id"];
          },
        ];
      };
      ai_platform_settings: {
        Row: {
          id: true;
          user_credentials_enabled: boolean;
          custom_openai_enabled: boolean;
          user_key_bypasses_daily_quota: boolean;
          updated_by: string | null;
          updated_at: string;
        };
        Insert: {
          id?: true;
          user_credentials_enabled?: boolean;
          custom_openai_enabled?: boolean;
          user_key_bypasses_daily_quota?: boolean;
          updated_by?: string | null;
          updated_at?: string;
        };
        Update: {
          id?: true;
          user_credentials_enabled?: boolean;
          custom_openai_enabled?: boolean;
          user_key_bypasses_daily_quota?: boolean;
          updated_by?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      provider_usage_events: {
        Row: {
          id: string;
          user_id: string | null;
          session_id: string | null;
          provider_id: string;
          provider_model_id: string | null;
          capability: ProviderCapability;
          credential_source: CredentialSource;
          status: ProviderUsageStatus;
          error_code: string | null;
          duration_ms: number;
          input_tokens: number | null;
          output_tokens: number | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string | null;
          session_id?: string | null;
          provider_id: string;
          provider_model_id?: string | null;
          capability: ProviderCapability;
          credential_source: CredentialSource;
          status: ProviderUsageStatus;
          error_code?: string | null;
          duration_ms?: number;
          input_tokens?: number | null;
          output_tokens?: number | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string | null;
          session_id?: string | null;
          provider_id?: string;
          provider_model_id?: string | null;
          capability?: ProviderCapability;
          credential_source?: CredentialSource;
          status?: ProviderUsageStatus;
          error_code?: string | null;
          duration_ms?: number;
          input_tokens?: number | null;
          output_tokens?: number | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "provider_usage_events_provider_id_fkey";
            columns: ["provider_id"];
            isOneToOne: false;
            referencedRelation: "ai_providers";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "provider_usage_events_provider_model_provider_fkey";
            columns: ["provider_model_id", "provider_id"];
            isOneToOne: false;
            referencedRelation: "ai_provider_models";
            referencedColumns: ["id", "provider_id"];
          },
          {
            foreignKeyName: "provider_usage_events_session_id_fkey";
            columns: ["session_id"];
            isOneToOne: false;
            referencedRelation: "chat_sessions";
            referencedColumns: ["id"];
          },
        ];
      };
      admin_audit_events: {
        Row: {
          id: string;
          admin_user_id: string | null;
          action: string;
          target_type: string;
          target_id: string | null;
          safe_metadata: Json;
          created_at: string;
        };
        Insert: {
          id?: string;
          admin_user_id?: string | null;
          action: string;
          target_type: string;
          target_id?: string | null;
          safe_metadata?: Json;
          created_at?: string;
        };
        Update: {
          id?: string;
          admin_user_id?: string | null;
          action?: string;
          target_type?: string;
          target_id?: string | null;
          safe_metadata?: Json;
          created_at?: string;
        };
        Relationships: [];
      };
      api_rate_limit_events: {
        Row: {
          id: string;
          user_id: string | null;
          ip_hash: string;
          action: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string | null;
          ip_hash: string;
          action: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string | null;
          ip_hash?: string;
          action?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      chat_sessions: {
        Row: {
          id: string;
          user_id: string;
          title: string;
          model: string;
          provider_model_id: string | null;
          pinned: boolean;
          archived_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          title?: string;
          model?: string;
          provider_model_id?: string | null;
          pinned?: boolean;
          archived_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          title?: string;
          model?: string;
          provider_model_id?: string | null;
          pinned?: boolean;
          archived_at?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "chat_sessions_provider_model_id_fkey";
            columns: ["provider_model_id"];
            isOneToOne: false;
            referencedRelation: "ai_provider_models";
            referencedColumns: ["id"];
          },
        ];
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

