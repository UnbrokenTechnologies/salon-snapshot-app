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
    PostgrestVersion: "14.17"
  }
  public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      salon_access: { Args: { p_user: string }; Returns: Json }
      salon_admin_overview: { Args: { p_branch: string }; Returns: Json }
      salon_appointment_detail: {
        Args: { p_appointment: string }
        Returns: Json
      }
      salon_availability: {
        Args: {
          p_branch: string
          p_date: string
          p_staff?: string
          p_variant_ids: string[]
        }
        Returns: Json
      }
      salon_branch_tz: { Args: { p_branch: string }; Returns: string }
      salon_calendar: {
        Args: { p_branch: string; p_date: string }
        Returns: Json
      }
      salon_cash_action: {
        Args: {
          p_action: string
          p_amount?: number
          p_branch: string
          p_reason?: string
          p_user: string
        }
        Returns: Json
      }
      salon_cash_register: { Args: { p_branch: string }; Returns: Json }
      salon_catalogue: { Args: never; Returns: Json }
      salon_catalogue_admin: { Args: { p_branch: string }; Returns: Json }
      salon_claim_owner: {
        Args: { p_full_name?: string; p_user: string }
        Returns: Json
      }
      salon_clock: {
        Args: { p_branch: string; p_staff: string }
        Returns: Json
      }
      salon_confirm_booking: {
        Args: { p_appointment: string; p_user?: string }
        Returns: Json
      }
      salon_create_invoice: {
        Args: {
          p_appointment: string
          p_branch: string
          p_customer: string
          p_lines: Json
          p_user: string
        }
        Returns: Json
      }
      salon_customer_detail: {
        Args: { p_customer: string; p_include_private?: boolean }
        Returns: Json
      }
      salon_customers: {
        Args: {
          p_branch: string
          p_limit?: number
          p_offset?: number
          p_search?: string
        }
        Returns: Json
      }
      salon_dashboard: {
        Args: { p_branch: string; p_date: string }
        Returns: Json
      }
      salon_expense_transition: {
        Args: {
          p_action: string
          p_expense: string
          p_reason?: string
          p_user: string
        }
        Returns: Json
      }
      salon_expenses: {
        Args: {
          p_branch: string
          p_from?: string
          p_limit?: number
          p_offset?: number
          p_status?: string
          p_to?: string
        }
        Returns: Json
      }
      salon_hold_booking: {
        Args: {
          p_branch: string
          p_customer_id: string
          p_items: Json
          p_note?: string
          p_source?: string
          p_starts_at: string
          p_user: string
        }
        Returns: Json
      }
      salon_inventory: { Args: { p_branch: string }; Returns: Json }
      salon_invoice_detail: { Args: { p_invoice: string }; Returns: Json }
      salon_invoices: {
        Args: {
          p_branch: string
          p_limit?: number
          p_offset?: number
          p_search?: string
          p_status?: string
        }
        Returns: Json
      }
      salon_issue_invoice: {
        Args: { p_invoice: string; p_user: string }
        Returns: Json
      }
      salon_my_account: { Args: { p_user: string }; Returns: Json }
      salon_pay_expense: {
        Args: {
          p_amount: number
          p_expense: string
          p_idempotency: string
          p_method: string
          p_reference: string
        }
        Returns: Json
      }
      salon_record_payment: {
        Args: {
          p_amount: number
          p_branch: string
          p_idempotency: string
          p_invoice: string
          p_method: string
          p_reference: string
          p_user: string
        }
        Returns: Json
      }
      salon_save_expense: {
        Args: { p_branch: string; p_payload: Json; p_user: string }
        Returns: Json
      }
      salon_save_service: {
        Args: { p_branch: string; p_payload: Json; p_user: string }
        Returns: Json
      }
      salon_save_settings: {
        Args: { p_branch: string; p_payload: Json; p_user: string }
        Returns: Json
      }
      salon_set_appointment_status: {
        Args: {
          p_appointment: string
          p_reason?: string
          p_status: string
          p_user: string
        }
        Returns: Json
      }
      salon_team: { Args: { p_branch: string }; Returns: Json }
      salon_upsert_customer: {
        Args: {
          p_birth_date?: string
          p_email: string
          p_full_name: string
          p_gender?: string
          p_marketing?: boolean
          p_phone: string
          p_user: string
        }
        Returns: Json
      }
      salon_void_invoice: {
        Args: { p_invoice: string; p_reason: string; p_user: string }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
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
    Enums: {},
  },
} as const
