export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      account_controls: {
        Row: {
          admin_note: string
          funding_restricted: boolean
          trading_restricted: boolean
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          admin_note?: string
          funding_restricted?: boolean
          trading_restricted?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          admin_note?: string
          funding_restricted?: boolean
          trading_restricted?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "account_controls_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      activity_feed: {
        Row: {
          created_at: string
          id: string
          kind: string
          message: string
          who: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          kind: string
          message: string
          who: string
        }
        Update: {
          created_at?: string
          id?: string
          kind?: string
          message?: string
          who?: string
        }
        Relationships: []
      }
      admin_audit_logs: {
        Row: {
          action: string
          actor_id: string | null
          after_data: Json | null
          before_data: Json | null
          created_at: string
          id: string
          reason: string
          subject: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          after_data?: Json | null
          before_data?: Json | null
          created_at?: string
          id?: string
          reason: string
          subject: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          after_data?: Json | null
          before_data?: Json | null
          created_at?: string
          id?: string
          reason?: string
          subject?: string
        }
        Relationships: []
      }
      balance_corrections: {
        Row: {
          account_type: string
          after_balance: number
          amount: number
          authorized_by: string
          before_balance: number
          created_at: string
          id: string
          reason: string
          reference: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          account_type: string
          after_balance: number
          amount: number
          authorized_by: string
          before_balance: number
          created_at?: string
          id?: string
          reason: string
          reference: string
          user_id: string
        }
        Update: {
          account_type?: string
          after_balance?: number
          amount?: number
          authorized_by?: string
          before_balance?: number
          created_at?: string
          id?: string
          reason?: string
          reference?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "balance_corrections_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      brokerage_accounts: {
        Row: {
          balance: number
          created_at: string
          currency: string
          execution_source: string
          id: string
          leverage: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          balance?: number
          created_at?: string
          currency?: string
          execution_source?: string
          id?: string
          leverage?: number
          user_id: string
        }
        Update: {
          balance?: number
          created_at?: string
          currency?: string
          execution_source?: string
          id?: string
          leverage?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "brokerage_accounts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      brokerage_candles: {
        Row: {
          close: number
          high: number
          low: number
          open: number
          symbol: string
          time: number
          timeframe: number
        }
        ComputedFields: never
        Insert: {
          close: number
          high: number
          low: number
          open: number
          symbol: string
          time: number
          timeframe: number
        }
        Update: {
          close?: number
          high?: number
          low?: number
          open?: number
          symbol?: string
          time?: number
          timeframe?: number
        }
        Relationships: [
          {
            foreignKeyName: "brokerage_candles_symbol_fkey"
            columns: ["symbol"]
            isOneToOne: false
            referencedRelation: "brokerage_instruments"
            referencedColumns: ["symbol"]
          },
        ]
      }
      brokerage_instruments: {
        Row: {
          commission_per_lot: number
          decimals: number
          enabled: boolean
          name: string
          phase: number
          pip_size: number
          reference_note: string
          reference_price: number
          spread_pips: number
          symbol: string
          volatility: number
        }
        ComputedFields: never
        Insert: {
          commission_per_lot?: number
          decimals: number
          enabled?: boolean
          name: string
          phase: number
          pip_size: number
          reference_note?: string
          reference_price: number
          spread_pips?: number
          symbol: string
          volatility?: number
        }
        Update: {
          commission_per_lot?: number
          decimals?: number
          enabled?: boolean
          name?: string
          phase?: number
          pip_size?: number
          reference_note?: string
          reference_price?: number
          spread_pips?: number
          symbol?: string
          volatility?: number
        }
        Relationships: []
      }
      brokerage_orders: {
        Row: {
          account_id: string
          created_at: string
          execution_source: string
          fill_price: number
          id: string
          kind: string
          position_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          account_id: string
          created_at?: string
          execution_source?: string
          fill_price: number
          id?: string
          kind: string
          position_id: string
          status?: string
        }
        Update: {
          account_id?: string
          created_at?: string
          execution_source?: string
          fill_price?: number
          id?: string
          kind?: string
          position_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "brokerage_orders_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "brokerage_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "brokerage_orders_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "brokerage_positions"
            referencedColumns: ["id"]
          },
        ]
      }
      brokerage_positions: {
        Row: {
          account_id: string
          checked_at: string
          close_price: number | null
          close_reason: string | null
          closed_at: string | null
          execution_source: string
          id: string
          lots: number
          margin: number
          open_price: number
          opened_at: string
          pnl: number | null
          side: string
          spread_pips: number
          status: string
          stop_loss: number | null
          symbol: string
          take_profit: number | null
        }
        ComputedFields: never
        Insert: {
          account_id: string
          checked_at?: string
          close_price?: number | null
          close_reason?: string | null
          closed_at?: string | null
          execution_source?: string
          id?: string
          lots: number
          margin: number
          open_price: number
          opened_at?: string
          pnl?: number | null
          side: string
          spread_pips: number
          status?: string
          stop_loss?: number | null
          symbol: string
          take_profit?: number | null
        }
        Update: {
          account_id?: string
          checked_at?: string
          close_price?: number | null
          close_reason?: string | null
          closed_at?: string | null
          execution_source?: string
          id?: string
          lots?: number
          margin?: number
          open_price?: number
          opened_at?: string
          pnl?: number | null
          side?: string
          spread_pips?: number
          status?: string
          stop_loss?: number | null
          symbol?: string
          take_profit?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "brokerage_positions_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "brokerage_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "brokerage_positions_symbol_fkey"
            columns: ["symbol"]
            isOneToOne: false
            referencedRelation: "brokerage_instruments"
            referencedColumns: ["symbol"]
          },
        ]
      }
      brokerage_transactions: {
        Row: {
          account_id: string
          amount: number
          balance_after: number
          created_at: string
          id: string
          note: string
          position_id: string | null
          type: string
        }
        ComputedFields: never
        Insert: {
          account_id: string
          amount: number
          balance_after: number
          created_at?: string
          id?: string
          note?: string
          position_id?: string | null
          type: string
        }
        Update: {
          account_id?: string
          amount?: number
          balance_after?: number
          created_at?: string
          id?: string
          note?: string
          position_id?: string | null
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "brokerage_transactions_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "brokerage_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "brokerage_transactions_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "brokerage_positions"
            referencedColumns: ["id"]
          },
        ]
      }
      market_candles: {
        Row: {
          pair: string
          points: NonNullable<Json>
          span: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          pair: string
          points?: NonNullable<Json>
          span: number
          updated_at?: string
        }
        Update: {
          pair?: string
          points?: NonNullable<Json>
          span?: number
          updated_at?: string
        }
        Relationships: []
      }
      market_feed: {
        Row: {
          id: number
          last_attempt_at: string
          last_error: string | null
          last_success_at: string | null
          plan_checked_at: string | null
          refresh_seconds: number
        }
        ComputedFields: never
        Insert: {
          id: number
          last_attempt_at?: string
          last_error?: string | null
          last_success_at?: string | null
          plan_checked_at?: string | null
          refresh_seconds?: number
        }
        Update: {
          id?: number
          last_attempt_at?: string
          last_error?: string | null
          last_success_at?: string | null
          plan_checked_at?: string | null
          refresh_seconds?: number
        }
        Relationships: []
      }
      market_quotes: {
        Row: {
          pair: string
          percent_change: number
          price: number
          quoted_at: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          pair: string
          percent_change?: number
          price: number
          quoted_at?: string
          updated_at?: string
        }
        Update: {
          pair?: string
          percent_change?: number
          price?: number
          quoted_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      platform_settings: {
        Row: {
          id: number
          settings: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id?: number
          settings?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          id?: number
          settings?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: []
      }
      positions: {
        Row: {
          close_price: number | null
          closed_at: string | null
          id: string
          lots: number
          open_price: number
          opened_at: string
          pair: string
          pnl: number | null
          price_source: string
          side: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          close_price?: number | null
          closed_at?: string | null
          id?: string
          lots: number
          open_price: number
          opened_at?: string
          pair: string
          pnl?: number | null
          price_source?: string
          side: string
          status?: string
          user_id: string
        }
        Update: {
          close_price?: number | null
          closed_at?: string | null
          id?: string
          lots?: number
          open_price?: number
          opened_at?: string
          pair?: string
          pnl?: number | null
          price_source?: string
          side?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "positions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          account_no: number
          balance: number
          country: string
          created_at: string
          email: string
          full_name: string
          id: string
          phone: string
          status: string
        }
        ComputedFields: never
        Insert: {
          account_no?: number
          balance?: number
          country?: string
          created_at?: string
          email?: string
          full_name?: string
          id: string
          phone?: string
          status?: string
        }
        Update: {
          account_no?: number
          balance?: number
          country?: string
          created_at?: string
          email?: string
          full_name?: string
          id?: string
          phone?: string
          status?: string
        }
        Relationships: []
      }
      site_texts: {
        Row: {
          original: string
          replacement: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          original: string
          replacement: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          original?: string
          replacement?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      super_admin_members: {
        Row: {
          user_id: string
        }
        ComputedFields: never
        Insert: {
          user_id: string
        }
        Update: {
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "super_admin_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      transactions: {
        Row: {
          amount: number
          created_at: string
          id: string
          method: string
          note: string
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          id?: string
          method?: string
          note?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          type: string
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          id?: string
          method?: string
          note?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "transactions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      website_content: {
        Row: {
          draft: NonNullable<Json>
          id: number
          published: NonNullable<Json>
          published_at: string | null
          revision: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          draft?: NonNullable<Json>
          id?: number
          published?: NonNullable<Json>
          published_at?: string | null
          revision?: number
          updated_at?: string
        }
        Update: {
          draft?: NonNullable<Json>
          id?: number
          published?: NonNullable<Json>
          published_at?: string | null
          revision?: number
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_review_transaction: {
        Args: { _approve: boolean; _id: string }
        Returns: undefined
      }
      admin_set_account_status: {
        Args: { _status: string; _user: string }
        Returns: undefined
      }
      available_balance: { Args: { _uid: string }; Returns: number }
      brokerage_activate: { Args: Record<PropertyKey, never>; Returns: string }
      brokerage_amend: {
        Args: { _id: string; _sl: number; _tp: number }
        Returns: undefined
      }
      brokerage_close: { Args: { _id: string }; Returns: undefined }
      brokerage_exit: {
        Args: { _side: string; _spread: number; _symbol: string; _time: number }
        Returns: number
      }
      brokerage_finish: {
        Args: { _at: string; _id: string; _price: number; _reason: string }
        Returns: undefined
      }
      brokerage_fund: {
        Args: { _amount: number; _type: string }
        Returns: string
      }
      brokerage_mid: {
        Args: { _symbol: string; _time: number }
        Returns: number
      }
      brokerage_open: {
        Args: {
          _lots: number
          _side: string
          _sl?: number
          _symbol: string
          _tp?: number
        }
        Returns: string
      }
      brokerage_pnl: {
        Args: {
          _exit: number
          _lots: number
          _open: number
          _side: string
          _symbol: string
        }
        Returns: number
      }
      brokerage_set_spread: {
        Args: { _pips: number; _symbol: string }
        Returns: undefined
      }
      brokerage_snapshot: {
        Args: { _page?: number; _symbol?: string; _timeframe?: number }
        Returns: Json
      }
      brokerage_sync: { Args: { _account: string }; Returns: boolean }
      claim_market_refresh: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      close_position: { Args: { _id: string }; Returns: number }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_public_activity_safe: {
        Args: { _kind: string; _message: string; _who: string }
        Returns: boolean
      }
      is_super_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      live_feed_active: { Args: Record<PropertyKey, never>; Returns: boolean }
      masked_name: { Args: { _uid: string }; Returns: string }
      open_position: {
        Args: { _lots: number; _pair: string; _side: string }
        Returns: string
      }
      provision_user: {
        Args: { _email: string; _name: string; _uid: string }
        Returns: undefined
      }
      public_website: { Args: Record<PropertyKey, never>; Returns: Json }
      request_transaction: {
        Args: { _amount: number; _method: string; _type: string }
        Returns: string
      }
      reset_site_text: { Args: { _original?: string }; Returns: undefined }
      sample_price: { Args: { _pair: string }; Returns: number }
      set_site_text: {
        Args: { _original: string; _replacement: string }
        Returns: undefined
      }
      super_admin_action: {
        Args: { _action: string; _data: Json; _reason: string }
        Returns: Json
      }
      super_admin_totals: { Args: Record<PropertyKey, never>; Returns: Json }
    }
    Enums: {
      app_role: "admin" | "user"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "user"],
    },
  },
} as const
