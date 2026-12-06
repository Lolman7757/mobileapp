export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  graphql_public: {
    Tables: {
      [_ in never]: never;
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      graphql: {
        Args: {
          extensions?: Json;
          operationName?: string;
          query?: string;
          variables?: Json;
        };
        Returns: Json;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
  public: {
    Tables: {
      app_settings: {
        Row: {
          key: string;
          value: NonNullable<Json>;
        };
        ComputedFields: never;
        Insert: {
          key: string;
          value: NonNullable<Json>;
        };
        Update: {
          key?: string;
          value?: NonNullable<Json>;
        };
        Relationships: [];
      };
      bookings: {
        Row: {
          cancelled_at: string | null;
          client_id: string;
          created_at: string;
          id: string;
          status: Database["public"]["Enums"]["booking_status"];
          training_id: string;
        };
        ComputedFields: never;
        Insert: {
          cancelled_at?: string | null;
          client_id: string;
          created_at?: string;
          id?: string;
          status?: Database["public"]["Enums"]["booking_status"];
          training_id: string;
        };
        Update: {
          cancelled_at?: string | null;
          client_id?: string;
          created_at?: string;
          id?: string;
          status?: Database["public"]["Enums"]["booking_status"];
          training_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "bookings_client_id_fkey";
            columns: ["client_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "bookings_training_id_fkey";
            columns: ["training_id"];
            isOneToOne: false;
            referencedRelation: "trainings";
            referencedColumns: ["id"];
          },
        ];
      };
      coach_profiles: {
        Row: {
          bio: string;
          certificate_path: string | null;
          districts: string[];
          experience_years: number;
          reject_reason: string | null;
          reviewed_at: string | null;
          reviewed_by: string | null;
          status: Database["public"]["Enums"]["coach_status"];
          submitted_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          bio: string;
          certificate_path?: string | null;
          districts: string[];
          experience_years: number;
          reject_reason?: string | null;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          status?: Database["public"]["Enums"]["coach_status"];
          submitted_at?: string;
          user_id: string;
        };
        Update: {
          bio?: string;
          certificate_path?: string | null;
          districts?: string[];
          experience_years?: number;
          reject_reason?: string | null;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          status?: Database["public"]["Enums"]["coach_status"];
          submitted_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "coach_profiles_reviewed_by_fkey";
            columns: ["reviewed_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "coach_profiles_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: true;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      notifications: {
        Row: {
          attempts: number;
          created_at: string;
          data: NonNullable<Json>;
          dedupe_key: string | null;
          id: number;
          kind: Database["public"]["Enums"]["notification_kind"];
          last_error: string | null;
          sent_at: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          attempts?: number;
          created_at?: string;
          data?: NonNullable<Json>;
          dedupe_key?: string | null;
          id?: never;
          kind: Database["public"]["Enums"]["notification_kind"];
          last_error?: string | null;
          sent_at?: string | null;
          user_id: string;
        };
        Update: {
          attempts?: number;
          created_at?: string;
          data?: NonNullable<Json>;
          dedupe_key?: string | null;
          id?: never;
          kind?: Database["public"]["Enums"]["notification_kind"];
          last_error?: string | null;
          sent_at?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "notifications_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      profiles: {
        Row: {
          avatar_url: string | null;
          city: string;
          created_at: string;
          first_name: string;
          id: string;
          is_blocked: boolean;
          last_name: string;
          locale: Database["public"]["Enums"]["app_locale"];
          phone: string | null;
          role: Database["public"]["Enums"]["user_role"];
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          avatar_url?: string | null;
          city?: string;
          created_at?: string;
          first_name: string;
          id: string;
          is_blocked?: boolean;
          last_name: string;
          locale?: Database["public"]["Enums"]["app_locale"];
          phone?: string | null;
          role: Database["public"]["Enums"]["user_role"];
          updated_at?: string;
        };
        Update: {
          avatar_url?: string | null;
          city?: string;
          created_at?: string;
          first_name?: string;
          id?: string;
          is_blocked?: boolean;
          last_name?: string;
          locale?: Database["public"]["Enums"]["app_locale"];
          phone?: string | null;
          role?: Database["public"]["Enums"]["user_role"];
          updated_at?: string;
        };
        Relationships: [];
      };
      push_tokens: {
        Row: {
          platform: string;
          token: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          platform: string;
          token: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          platform?: string;
          token?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "push_tokens_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      trainings: {
        Row: {
          age_group: Database["public"]["Enums"]["age_group"];
          age_max: number;
          age_min: number;
          cancel_reason: string | null;
          capacity: number;
          coach_id: string;
          created_at: string;
          description: string;
          duration_min: number;
          id: string;
          is_hidden: boolean;
          level: Database["public"]["Enums"]["training_level"];
          price_uzs: number;
          series_id: string | null;
          starts_at: string;
          status: Database["public"]["Enums"]["training_status"];
          title: string;
          type: Database["public"]["Enums"]["training_type"];
          updated_at: string;
          venue_id: string;
          booked_count: number | null;
        };
        ComputedFields: "booked_count";
        Insert: {
          age_group: Database["public"]["Enums"]["age_group"];
          age_max: number;
          age_min: number;
          cancel_reason?: string | null;
          capacity: number;
          coach_id: string;
          created_at?: string;
          description?: string;
          duration_min: number;
          id?: string;
          is_hidden?: boolean;
          level: Database["public"]["Enums"]["training_level"];
          price_uzs: number;
          series_id?: string | null;
          starts_at: string;
          status?: Database["public"]["Enums"]["training_status"];
          title: string;
          type: Database["public"]["Enums"]["training_type"];
          updated_at?: string;
          venue_id: string;
        };
        Update: {
          age_group?: Database["public"]["Enums"]["age_group"];
          age_max?: number;
          age_min?: number;
          cancel_reason?: string | null;
          capacity?: number;
          coach_id?: string;
          created_at?: string;
          description?: string;
          duration_min?: number;
          id?: string;
          is_hidden?: boolean;
          level?: Database["public"]["Enums"]["training_level"];
          price_uzs?: number;
          series_id?: string | null;
          starts_at?: string;
          status?: Database["public"]["Enums"]["training_status"];
          title?: string;
          type?: Database["public"]["Enums"]["training_type"];
          updated_at?: string;
          venue_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "trainings_coach_id_fkey";
            columns: ["coach_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "trainings_venue_id_fkey";
            columns: ["venue_id"];
            isOneToOne: false;
            referencedRelation: "venues";
            referencedColumns: ["id"];
          },
        ];
      };
      venues: {
        Row: {
          address: string;
          coach_id: string;
          created_at: string;
          district: string;
          id: string;
          is_archived: boolean;
          lat: number | null;
          lng: number | null;
          name: string;
        };
        ComputedFields: never;
        Insert: {
          address: string;
          coach_id?: string;
          created_at?: string;
          district: string;
          id?: string;
          is_archived?: boolean;
          lat?: number | null;
          lng?: number | null;
          name: string;
        };
        Update: {
          address?: string;
          coach_id?: string;
          created_at?: string;
          district?: string;
          id?: string;
          is_archived?: boolean;
          lat?: number | null;
          lng?: number | null;
          name?: string;
        };
        Relationships: [
          {
            foreignKeyName: "venues_coach_id_fkey";
            columns: ["coach_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      admin_review_coach: {
        Args: { p_approve: boolean; p_reason?: string; p_user_id: string };
        Returns: {
          bio: string;
          certificate_path: string | null;
          districts: string[];
          experience_years: number;
          reject_reason: string | null;
          reviewed_at: string | null;
          reviewed_by: string | null;
          status: Database["public"]["Enums"]["coach_status"];
          submitted_at: string;
          user_id: string;
        };
        SetofOptions: {
          from: "*";
          to: "coach_profiles";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      admin_set_blocked: {
        Args: { p_blocked: boolean; p_user_id: string };
        Returns: {
          avatar_url: string | null;
          city: string;
          created_at: string;
          first_name: string;
          id: string;
          is_blocked: boolean;
          last_name: string;
          locale: Database["public"]["Enums"]["app_locale"];
          phone: string | null;
          role: Database["public"]["Enums"]["user_role"];
          updated_at: string;
        };
        SetofOptions: {
          from: "*";
          to: "profiles";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      admin_set_training_hidden: {
        Args: { p_hidden: boolean; p_id: string };
        Returns: {
          age_group: Database["public"]["Enums"]["age_group"];
          age_max: number;
          age_min: number;
          cancel_reason: string | null;
          capacity: number;
          coach_id: string;
          created_at: string;
          description: string;
          duration_min: number;
          id: string;
          is_hidden: boolean;
          level: Database["public"]["Enums"]["training_level"];
          price_uzs: number;
          series_id: string | null;
          starts_at: string;
          status: Database["public"]["Enums"]["training_status"];
          title: string;
          type: Database["public"]["Enums"]["training_type"];
          updated_at: string;
          venue_id: string;
        };
        SetofOptions: {
          from: "*";
          to: "trainings";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      admin_stats: { Args: Record<PropertyKey, never>; Returns: Json };
      assert_approved_coach: {
        Args: Record<PropertyKey, never>;
        Returns: undefined;
      };
      assert_own_venue: { Args: { p_venue_id: string }; Returns: undefined };
      book_training: {
        Args: { p_training_id: string };
        Returns: {
          cancelled_at: string | null;
          client_id: string;
          created_at: string;
          id: string;
          status: Database["public"]["Enums"]["booking_status"];
          training_id: string;
        };
        SetofOptions: {
          from: "*";
          to: "bookings";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      booked_count: {
        Args: {
          t: Omit<
            Database["public"]["Tables"]["trainings"]["Row"],
            Database["public"]["Tables"]["trainings"]["ComputedFields"]
          >;
        };
        Returns: number;
      };
      cancel_booking: {
        Args: { p_booking_id: string };
        Returns: {
          cancelled_at: string | null;
          client_id: string;
          created_at: string;
          id: string;
          status: Database["public"]["Enums"]["booking_status"];
          training_id: string;
        };
        SetofOptions: {
          from: "*";
          to: "bookings";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      cancel_training: {
        Args: { p_id: string; p_reason: string; p_whole_series?: boolean };
        Returns: number;
      };
      claim_notifications: {
        Args: { p_limit?: number };
        Returns: {
          data: Json;
          id: number;
          kind: Database["public"]["Enums"]["notification_kind"];
          locale: Database["public"]["Enums"]["app_locale"];
          tokens: string[];
        }[];
      };
      coach_public_profile: {
        Args: { p_coach_id: string };
        Returns: {
          avatar_url: string;
          bio: string;
          districts: string[];
          experience_years: number;
          first_name: string;
          id: string;
          last_name: string;
        }[];
      };
      complete_notifications: {
        Args: { p_dead_tokens: string[]; p_failed: Json; p_sent: number[] };
        Returns: undefined;
      };
      complete_onboarding: {
        Args: {
          p_avatar_url?: string;
          p_bio?: string;
          p_certificate_path?: string;
          p_districts?: string[];
          p_experience_years?: number;
          p_first_name: string;
          p_last_name: string;
          p_locale?: Database["public"]["Enums"]["app_locale"];
          p_role: Database["public"]["Enums"]["user_role"];
        };
        Returns: {
          avatar_url: string | null;
          city: string;
          created_at: string;
          first_name: string;
          id: string;
          is_blocked: boolean;
          last_name: string;
          locale: Database["public"]["Enums"]["app_locale"];
          phone: string | null;
          role: Database["public"]["Enums"]["user_role"];
          updated_at: string;
        };
        SetofOptions: {
          from: "*";
          to: "profiles";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      create_training: {
        Args: {
          p_age_group: Database["public"]["Enums"]["age_group"];
          p_age_max: number;
          p_age_min: number;
          p_capacity: number;
          p_description?: string;
          p_duration_min: number;
          p_level: Database["public"]["Enums"]["training_level"];
          p_price_uzs: number;
          p_repeat_weeks?: number;
          p_starts_at: string;
          p_title: string;
          p_type: Database["public"]["Enums"]["training_type"];
          p_venue_id: string;
        };
        Returns: {
          age_group: Database["public"]["Enums"]["age_group"];
          age_max: number;
          age_min: number;
          cancel_reason: string | null;
          capacity: number;
          coach_id: string;
          created_at: string;
          description: string;
          duration_min: number;
          id: string;
          is_hidden: boolean;
          level: Database["public"]["Enums"]["training_level"];
          price_uzs: number;
          series_id: string | null;
          starts_at: string;
          status: Database["public"]["Enums"]["training_status"];
          title: string;
          type: Database["public"]["Enums"]["training_type"];
          updated_at: string;
          venue_id: string;
        }[];
        SetofOptions: {
          from: "*";
          to: "trainings";
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      enqueue_notification: {
        Args: {
          p_data: Json;
          p_dedupe_key?: string;
          p_kind: Database["public"]["Enums"]["notification_kind"];
          p_user_id: string;
        };
        Returns: undefined;
      };
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean };
      is_blocked: { Args: Record<PropertyKey, never>; Returns: boolean };
      is_coach: { Args: Record<PropertyKey, never>; Returns: boolean };
      list_trainings: {
        Args: {
          p_age_group?: Database["public"]["Enums"]["age_group"];
          p_coach_id?: string;
          p_date?: string;
          p_district?: string;
          p_id?: string;
          p_level?: Database["public"]["Enums"]["training_level"];
          p_limit?: number;
          p_max_price?: number;
          p_offset?: number;
        };
        Returns: {
          age_group: Database["public"]["Enums"]["age_group"];
          age_max: number;
          age_min: number;
          cancel_reason: string;
          capacity: number;
          coach_avatar_url: string;
          coach_first_name: string;
          coach_id: string;
          coach_last_name: string;
          description: string;
          duration_min: number;
          id: string;
          level: Database["public"]["Enums"]["training_level"];
          my_booking_id: string;
          price_uzs: number;
          series_id: string;
          spots_left: number;
          starts_at: string;
          status: Database["public"]["Enums"]["training_status"];
          title: string;
          type: Database["public"]["Enums"]["training_type"];
          venue_address: string;
          venue_district: string;
          venue_lat: number;
          venue_lng: number;
          venue_name: string;
        }[];
      };
      mark_attendance: {
        Args: { p_attended: boolean; p_booking_id: string };
        Returns: {
          cancelled_at: string | null;
          client_id: string;
          created_at: string;
          id: string;
          status: Database["public"]["Enums"]["booking_status"];
          training_id: string;
        };
        SetofOptions: {
          from: "*";
          to: "bookings";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      my_bookings: {
        Args: Record<PropertyKey, never>;
        Returns: {
          booked_at: string;
          booking_id: string;
          booking_status: Database["public"]["Enums"]["booking_status"];
          cancel_reason: string;
          coach_first_name: string;
          coach_last_name: string;
          duration_min: number;
          price_uzs: number;
          starts_at: string;
          title: string;
          training_id: string;
          training_status: Database["public"]["Enums"]["training_status"];
          venue_address: string;
          venue_district: string;
          venue_name: string;
        }[];
      };
      register_push_token: {
        Args: { p_platform: string; p_token: string };
        Returns: undefined;
      };
      run_minutely_jobs: {
        Args: Record<PropertyKey, never>;
        Returns: undefined;
      };
      setting_int: {
        Args: { p_default: number; p_key: string };
        Returns: number;
      };
      tashkent_districts: {
        Args: Record<PropertyKey, never>;
        Returns: string[];
      };
      training_attendees: {
        Args: { p_training_id: string };
        Returns: {
          avatar_url: string;
          booked_at: string;
          booking_id: string;
          client_id: string;
          first_name: string;
          last_name: string;
          phone: string;
          status: Database["public"]["Enums"]["booking_status"];
        }[];
      };
      training_notification_data: {
        Args: { p_training_id: string };
        Returns: Json;
      };
      unregister_push_token: { Args: { p_token: string }; Returns: undefined };
      update_training: {
        Args: {
          p_age_group: Database["public"]["Enums"]["age_group"];
          p_age_max: number;
          p_age_min: number;
          p_capacity: number;
          p_description?: string;
          p_duration_min: number;
          p_id: string;
          p_level: Database["public"]["Enums"]["training_level"];
          p_price_uzs: number;
          p_starts_at: string;
          p_title: string;
          p_type: Database["public"]["Enums"]["training_type"];
          p_venue_id: string;
        };
        Returns: {
          age_group: Database["public"]["Enums"]["age_group"];
          age_max: number;
          age_min: number;
          cancel_reason: string | null;
          capacity: number;
          coach_id: string;
          created_at: string;
          description: string;
          duration_min: number;
          id: string;
          is_hidden: boolean;
          level: Database["public"]["Enums"]["training_level"];
          price_uzs: number;
          series_id: string | null;
          starts_at: string;
          status: Database["public"]["Enums"]["training_status"];
          title: string;
          type: Database["public"]["Enums"]["training_type"];
          updated_at: string;
          venue_id: string;
        };
        SetofOptions: {
          from: "*";
          to: "trainings";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
    };
    Enums: {
      age_group: "kids" | "adults";
      app_locale: "uz" | "ru";
      booking_status:
        | "booked"
        | "cancelled_by_client"
        | "cancelled_by_coach"
        | "attended"
        | "no_show"
        | "cancelled_by_admin";
      coach_status: "pending" | "approved" | "rejected";
      notification_kind:
        | "booking_new"
        | "booking_cancelled"
        | "training_cancelled"
        | "reminder"
        | "coach_approved"
        | "coach_rejected";
      training_level: "beginner" | "amateur" | "advanced";
      training_status: "published" | "cancelled" | "completed";
      training_type: "group" | "individual";
      user_role: "client" | "coach" | "admin";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<
  keyof Database,
  "public"
>];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      age_group: ["kids", "adults"],
      app_locale: ["uz", "ru"],
      booking_status: [
        "booked",
        "cancelled_by_client",
        "cancelled_by_coach",
        "attended",
        "no_show",
        "cancelled_by_admin",
      ],
      coach_status: ["pending", "approved", "rejected"],
      notification_kind: [
        "booking_new",
        "booking_cancelled",
        "training_cancelled",
        "reminder",
        "coach_approved",
        "coach_rejected",
      ],
      training_level: ["beginner", "amateur", "advanced"],
      training_status: ["published", "cancelled", "completed"],
      training_type: ["group", "individual"],
      user_role: ["client", "coach", "admin"],
    },
  },
} as const;
